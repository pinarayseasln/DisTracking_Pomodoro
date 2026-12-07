import re
from datetime import datetime, timezone, timedelta


from flask import Blueprint, jsonify, request, session
from database.db import get_db
from models.user import get_user_data, get_user_profile
from models.city import GREEN_VALLEY_ID, REBUILD_STAGES

user_bp = Blueprint("user", __name__)

ISTANBUL_TZ = timezone(timedelta(hours=3))
# Temporary selectable placeholders. These IDs will remain stable when the
# illustrated avatar collection is added.
AVATAR_IDS = {f"avatar-{i:03d}" for i in range(1, 39)} | {f"avatar-{i:02d}" for i in range(1, 13)}
EMBLEM_FILES = {
    "01_Royal_Crown.png",
    "03_Tree_of_Life.png",
    "04_Phoenix.png",
    "05_Pathfinder_Compass.png",
    "06_Timekeeper_Hourglass.png",
    "07_Arcane_Crystal.png",
    "08_Laureate_Wreath.png",
    "09_Obsidian_Moon.png",
}
USERNAME_RE = re.compile(r"^[A-Za-z0-9_]{3,16}$")

def _get_profile_study_stats(user_data):
    if user_data is None:
        return {
            "total_study_seconds": 0,
            "current_streak": 0,
            "active_days": 0,
            "completed_tasks": 0,
            "longest_streak": 0,
        }

    conn = get_db()

    try:
        sessions = conn.execute(
            """
            SELECT completed_at, duration_seconds
            FROM pomodoro_sessions
            WHERE user_data_id = ?
              AND mode = 'focus'
              AND status = 'completed'
              AND completed_at IS NOT NULL
            """,
            (user_data["id"],)
        ).fetchall()

        task_count = conn.execute(
            """
            SELECT COUNT(*) AS total
            FROM task_completions
            WHERE user_data_id = ?
            """,
            (user_data["id"],)
        ).fetchone()["total"]

    finally:
        conn.close()

    total_study_seconds = sum(
        row["duration_seconds"] for row in sessions
    )

    study_dates = set()

    for row in sessions:
        completed_at = datetime.fromtimestamp(
            float(row["completed_at"]),
            tz=timezone.utc
        ).astimezone(ISTANBUL_TZ)

        study_dates.add(completed_at.date())

    sorted_dates = sorted(study_dates)

    # Active study days
    active_days = len(sorted_dates)

    # Current streak
    today = datetime.now(ISTANBUL_TZ).date()
    current_streak = 0

    if sorted_dates:
        latest_date = sorted_dates[-1]

        if latest_date >= today - timedelta(days=1):
            current_streak = 1
            previous_date = latest_date

            for study_date in reversed(sorted_dates[:-1]):
                if previous_date - study_date == timedelta(days=1):
                    current_streak += 1
                    previous_date = study_date
                else:
                    break

    # Longest streak
    longest_streak = 0
    running_streak = 0
    previous_date = None

    for study_date in sorted_dates:
        if (
            previous_date is not None
            and study_date - previous_date == timedelta(days=1)
        ):
            running_streak += 1
        else:
            running_streak = 1

        longest_streak = max(longest_streak, running_streak)
        previous_date = study_date

    return {
        "total_study_seconds": total_study_seconds,
        "current_streak": current_streak,
        "active_days": active_days,
        "completed_tasks": task_count,
        "longest_streak": longest_streak,
    }

def _profile_payload(profile, stats=None):
    study_stats = _get_profile_study_stats(stats)

    payload = {
        "authenticated": True,
        "user_id": profile["id"],
        "username": profile["username"],
        "avatar_id": profile["avatar_id"] or "avatar-01",
        "left_emblem": profile["left_emblem"] or "",
        "right_emblem": profile["right_emblem"] or "",
        "email": profile["email"],

        "points": stats["points"] if stats else 0,
        "completed_sessions": stats["completed_sessions"] if stats else 0,

        **study_stats,
    }

    return payload


@user_bp.route("/api/user")
def user_info():
    user = get_user_data()
    profile = get_user_profile()
    if user is None or profile is None:
        return jsonify({"authenticated": False, "auth_required": True, "error": "Authentication required"}), 401
    return jsonify(_profile_payload(profile, user))


@user_bp.route("/api/user/session")
def user_session():
    profile = get_user_profile()
    if profile is None:
        return jsonify({"authenticated": False}), 200
    return jsonify(_profile_payload(profile, get_user_data()))

@user_bp.route("/api/user/public/<int:profile_user_id>", methods=["GET"])
def public_user_profile(profile_user_id):
    viewer_id = session.get("user_id")

    if not viewer_id:
        return jsonify({
            "success": False,
            "auth_required": True,
            "message": "Please sign in first."
        }), 401

    conn = get_db()

    try:
        profile = conn.execute("""
            SELECT id, username, avatar_id, left_emblem, right_emblem
            FROM users
            WHERE id = ?
        """, (profile_user_id,)).fetchone()

        if profile is None:
            return jsonify({
                "success": False,
                "message": "User not found."
            }), 404

        stats = conn.execute("""
            SELECT id, points, completed_sessions
            FROM user_data
            WHERE user_id = ?
        """, (profile_user_id,)).fetchone()

        # City visibility: only the owner or an accepted friend.
        is_friend = str(viewer_id) == str(profile_user_id)

        if not is_friend:
            friendship = conn.execute("""
                SELECT 1
                FROM friendships
                WHERE status = 'accepted'
                AND (
                    (sender_id = ? AND receiver_id = ?)
                    OR
                    (sender_id = ? AND receiver_id = ?)
                )
                LIMIT 1
            """, (
                viewer_id,
                profile_user_id,
                profile_user_id,
                viewer_id
            )).fetchone()

            is_friend = friendship is not None

        city_preview = {"visible": False}

        if is_friend and stats is not None:
            progress = conn.execute("""
                SELECT stage
                FROM city_rebuild_progress
                WHERE user_data_id = ? AND city_id = ?
            """, (
                stats["id"],
                GREEN_VALLEY_ID
            )).fetchone()

            total_stages = len(REBUILD_STAGES)

            stage = int(progress["stage"]) if progress else 0
            stage = max(0, min(stage, total_stages))

            completed_count = conn.execute("""
                SELECT COUNT(*) AS total
                FROM city_rebuild_tasks
                WHERE user_data_id = ? AND city_id = ?
            """, (
                stats["id"],
                GREEN_VALLEY_ID
            )).fetchone()["total"]

            city_preview = {
                "visible": True,
                "name": "Green Valley",
                "stage": stage,
                "stages": total_stages,
                "completed_tasks": completed_count,
                "progress_percent": round(
                    stage / total_stages * 100
                ),
                "image": (
                    f"/static/city/green_valley/"
                    f"stage_{stage:02d}.png"
                )
            }

        study_stats = _get_profile_study_stats(stats)

        return jsonify({
            "success": True,
            "user_id": profile["id"],
            "username": profile["username"],
            "avatar_id": profile["avatar_id"],
            "left_emblem": profile["left_emblem"],
            "right_emblem": profile["right_emblem"],
            "points": stats["points"] if stats else 0,
            "completed_sessions": stats["completed_sessions"] if stats else 0,
            "city": city_preview,
            **study_stats
        })

    finally:
        conn.close()

@user_bp.route("/api/user/profile", methods=["POST"])
def update_profile():
    user_id = session.get("user_id")
    if not user_id:
        return jsonify({"success": False, "auth_required": True, "message": "Please sign in first."}), 401

    data = request.get_json(silent=True) or {}
    username = str(data.get("username", "")).strip()
    avatar_id = str(data.get("avatar_id", "")).strip()
    left_emblem = str(data.get("left_emblem", "")).strip()
    right_emblem = str(data.get("right_emblem", "")).strip()

    if not USERNAME_RE.fullmatch(username):
        return jsonify({"success": False, "message": "Username must be 3–16 characters and use only English letters, numbers or underscores."}), 400
    if avatar_id not in AVATAR_IDS:
        return jsonify({"success": False, "message": "Please choose a valid avatar."}), 400
    if (
         (left_emblem and left_emblem not in EMBLEM_FILES)
          or (right_emblem and right_emblem not in EMBLEM_FILES)
    ):
        return jsonify({"error": "Invalid emblem"}), 400

    conn = get_db()
    try:
        conflict = conn.execute(
            "SELECT id FROM users WHERE lower(username) = lower(?) AND id <> ?",
            (username, user_id),
        ).fetchone()
        if conflict:
            return jsonify({"success": False, "message": "This username is already taken. Try another one."}), 409

        conn.execute(
            """
            UPDATE users
            SET username = ?, avatar_id = ?, left_emblem = ?, right_emblem = ?
            WHERE id = ?
            """,
            (username, avatar_id, left_emblem, right_emblem, user_id),
        )
        conn.commit()
        return jsonify({"success": True, "username": username, "avatar_id": avatar_id, "message": "Profile saved!"})
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()
