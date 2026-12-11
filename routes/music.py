from flask import Blueprint, jsonify, request
from database.supabase_client import supabase
from database.db import get_db
from models.auth_helpers import get_current_user_data_id
from models.dev_mode import DEV_MODE
from database.retry_handler import retry_supabase_read
from logging_config import get_logger

music_bp = Blueprint("music", __name__)
logger = get_logger(__name__)


PREVIEW_BUCKET = "music-preview"
FULL_BUCKET = "music-full"


# ==========================================
# AMBIENT SOUNDS - PRIVATE SUPABASE STORAGE
# ==========================================

AMBIENT_FILES = {
    "rain": "Rain.mp3",
    "fire": "Fire.mp3",
    "forest": "Enchanted forest.mp3",
    "meditation": "Meditation.mp3",
}


@music_bp.route("/api/music/ambient/<sound_name>", methods=["GET"])
def get_ambient_sound_url():
    sound_name = request.view_args["sound_name"].lower()

    file_name = AMBIENT_FILES.get(sound_name)

    if not file_name:
        return jsonify({
            "success": False,
            "message": "Ambient sound not found."
        }), 404

    try:
        signed = retry_supabase_read(
            lambda: supabase.storage.from_(
                FULL_BUCKET
            ).create_signed_url(file_name, 3600)
        )

        audio_url = (
            signed.get("signedURL")
            or signed.get("signedUrl")
        )

        if not audio_url:
            raise Exception("Could not create signed URL.")

        return jsonify({
            "success": True,
            "audio_url": audio_url
        }), 200

    except Exception as e:
        logger.exception("Ambient audio request failed.")

        return jsonify({
            "success": False,
            "message": "Could not load ambient sound."
        }), 500



# ==========================================
# MARKET MUSIC
# ==========================================

@music_bp.route("/api/music", methods=["GET"])
def get_music():
    try:
        response = retry_supabase_read(
            lambda: (
                supabase.table("tracks")
                .select("id, title, artist, price, preview_path")
                .eq("is_active", True)
                .order("title")
                .execute()
            )
        )

        tracks = []

        excluded_ambient_tracks = {
            "rain",
            "fire",
            "enchanted forest",
            "meditation"
        }

        for track in response.data:
            if track["title"].strip().lower() in excluded_ambient_tracks:
                continue
            preview_url = None

            if track.get("preview_path"):
                preview_url = supabase.storage.from_(
                    PREVIEW_BUCKET
                ).get_public_url(track["preview_path"])

            tracks.append({
                "id": track["id"],
                "title": track["title"],
                "artist": track["artist"],
                "price": track["price"],
                "preview_url": preview_url
            })

        return jsonify(tracks), 200

    except Exception as e:
        logger.exception("Music API request failed.")
        return jsonify({"error": "Could not load music"}), 500


# ==========================================
# PURCHASE MUSIC
# ==========================================

@music_bp.route("/api/music/buy", methods=["POST"])
def buy_music():
    user_data_id = get_current_user_data_id()
    if user_data_id is None:
        return jsonify({"success": False, "auth_required": True, "message": "Please sign in first."}), 401
    conn = get_db()

    try:
        payload = request.get_json(silent=True) or {}
        track_id = payload.get("track_id")

        if not track_id:
            return jsonify({
                "success": False,
                "message": "Track ID is required."
            }), 400

        track_response = (
            supabase.table("tracks")
            .select("id, title, price, is_active")
            .eq("id", track_id)
            .eq("is_active", True)
            .execute()
        )

        if not track_response.data:
            return jsonify({
                "success": False,
                "message": "Track not found."
            }), 404

        track = track_response.data[0]
        price = int(track["price"])

        existing = (
            supabase.table("purchased_tracks")
            .select("id")
            .eq("user_id", user_data_id)
            .eq("track_id", track_id)
            .execute()
        )

        if existing.data:
            return jsonify({
                "success": False,
                "message": "You already own this track."
            }), 400

        # Developer Mode: grant the track without changing the real point balance.
        # Normal mode: deduct points and refund them if Supabase registration fails.
        if not DEV_MODE:
            conn.execute("BEGIN IMMEDIATE")
            result = conn.execute(
                """
                UPDATE user_data
                SET points = points - ?
                WHERE id = ? AND points >= ?
                """,
                (price, user_data_id, price)
            )

            if result.rowcount == 0:
                conn.rollback()
                return jsonify({
                    "success": False,
                    "message": "Not enough points."
                }), 400
            conn.commit()

        try:
            supabase.table("purchased_tracks").insert({
                "user_id": user_data_id,
                "track_id": track_id,
                "price_paid": 0 if DEV_MODE else price
            }).execute()
        except Exception:
            logger.exception("Could not register purchased track; attempting point refund.")
            if not DEV_MODE:
                conn.execute(
                    "UPDATE user_data SET points = points + ? WHERE id = ?",
                    (price, user_data_id)
                )
                conn.commit()
            raise

        user = conn.execute(
            "SELECT points FROM user_data WHERE id = ?",
            (user_data_id,)
        ).fetchone()

        return jsonify({
            "success": True,
            "message": "Track purchased successfully.",
            "track_id": track_id,
            "points": user["points"],
            "dev_mode": DEV_MODE
        }), 200

    except Exception as e:
        conn.rollback()
        logger.exception("Music purchase failed.")

        return jsonify({
            "success": False,
            "message": "Could not purchase track."
        }), 500

    finally:
        conn.close()


# ==========================================
# MY MUSIC - OWNED TRACKS
# ==========================================

@music_bp.route("/api/music/library", methods=["GET"])
def get_music_library():
    user_data_id = get_current_user_data_id()
    if user_data_id is None:
        return jsonify({"tracks": []}), 200
    try:
        purchases = retry_supabase_read(
            lambda: (
                supabase.table("purchased_tracks")
                .select("track_id")
                .eq("user_id", user_data_id)
                .execute()
            )
        )

        track_ids = [item["track_id"] for item in purchases.data]

        if not track_ids:
            return jsonify({"tracks": []}), 200

        response = retry_supabase_read(
            lambda: (
                supabase.table("tracks")
                .select("id, title, artist, audio_path")
                .in_("id", track_ids)
                .execute()
            )
        )

        tracks = []

        for track in response.data:
            signed = retry_supabase_read(
                lambda: supabase.storage.from_(
                    FULL_BUCKET
                ).create_signed_url(track["audio_path"], 3600)
            )

            audio_url = (
                signed.get("signedURL")
                or signed.get("signedUrl")
            )

            tracks.append({
                "id": track["id"],
                "title": track["title"],
                "artist": track["artist"],
                "audio_url": audio_url
            })

        return jsonify({"tracks": tracks}), 200

    except Exception as e:
        logger.exception("Music library request failed.")
        return jsonify({"error": "Could not load music library"}), 500


# ==========================================
# FAVORITES - OWNED MUSIC ONLY
# ==========================================

@music_bp.route("/api/music/favorites", methods=["GET"])
def get_favorites():
    user_data_id = get_current_user_data_id()
    if user_data_id is None:
        return jsonify({"favorites": []}), 200
    try:
        response = retry_supabase_read(
            lambda: (
                supabase.table("favorites")
                .select("track_id")
                .eq("user_id", user_data_id)
                .execute()
            )
        )

        return jsonify({
            "favorites": [item["track_id"] for item in response.data]
        }), 200

    except Exception as e:
        logger.exception("Favorites request failed.")
        return jsonify({"error": "Could not load favorites"}), 500


@music_bp.route("/api/music/favorites/toggle", methods=["POST"])
def toggle_favorite():
    user_data_id = get_current_user_data_id()
    if user_data_id is None:
        return jsonify({"success": False, "auth_required": True, "message": "Please sign in first."}), 401
    try:
        payload = request.get_json(silent=True) or {}
        track_id = payload.get("track_id")

        if not track_id:
            return jsonify({
                "success": False,
                "message": "Track ID is required."
            }), 400

        owned = (
            supabase.table("purchased_tracks")
            .select("id")
            .eq("user_id", user_data_id)
            .eq("track_id", track_id)
            .execute()
        )

        if not owned.data:
            return jsonify({
                "success": False,
                "message": "You must own this track first."
            }), 403

        existing = (
            supabase.table("favorites")
            .select("id")
            .eq("user_id", user_data_id)
            .eq("track_id", track_id)
            .execute()
        )

        if existing.data:
            supabase.table("favorites").delete().eq(
                "id", existing.data[0]["id"]
            ).execute()

            return jsonify({
                "success": True,
                "is_favorite": False
            }), 200

        supabase.table("favorites").insert({
            "user_id": user_data_id,
            "track_id": track_id
        }).execute()

        return jsonify({
            "success": True,
            "is_favorite": True
        }), 200

    except Exception as e:
        logger.exception("Favorite toggle failed.")
        return jsonify({
            "success": False,
            "message": "Could not update favorite."
        }), 500


# ==========================================
# WISHLIST - MARKET MUSIC
# ==========================================

@music_bp.route("/api/music/wishlist", methods=["GET"])
def get_wishlist():
    user_data_id = get_current_user_data_id()
    if user_data_id is None:
        return jsonify({"wishlist": []}), 200
    try:
        response = retry_supabase_read(
            lambda: (
                supabase.table("wishlist")
                .select("track_id")
                .eq("user_id", user_data_id)
                .execute()
            )
        )

        return jsonify({
            "wishlist": [item["track_id"] for item in response.data]
        }), 200

    except Exception as e:
        logger.exception("Wishlist request failed.")
        return jsonify({"error": "Could not load wishlist"}), 500


@music_bp.route("/api/music/wishlist/toggle", methods=["POST"])
def toggle_wishlist():
    user_data_id = get_current_user_data_id()
    if user_data_id is None:
        return jsonify({"success": False, "auth_required": True, "message": "Please sign in first."}), 401
    try:
        payload = request.get_json(silent=True) or {}
        track_id = payload.get("track_id")

        if not track_id:
            return jsonify({
                "success": False,
                "message": "Track ID is required."
            }), 400

        existing = (
            supabase.table("wishlist")
            .select("id")
            .eq("user_id", user_data_id)
            .eq("track_id", track_id)
            .execute()
        )

        if existing.data:
            supabase.table("wishlist").delete().eq(
                "id", existing.data[0]["id"]
            ).execute()

            return jsonify({
                "success": True,
                "is_wishlisted": False
            }), 200

        supabase.table("wishlist").insert({
            "user_id": user_data_id,
            "track_id": track_id
        }).execute()

        return jsonify({
            "success": True,
            "is_wishlisted": True
        }), 200

    except Exception as e:
        logger.exception("Wishlist toggle failed.")
        return jsonify({
            "success": False,
            "message": "Could not update wishlist."
        }), 500