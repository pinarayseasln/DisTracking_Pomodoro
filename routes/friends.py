from flask import Blueprint, jsonify, request, session
from database.db import get_db
from models.auth_helpers import get_current_user_id
from models.achievement_model import award_achievement

friends_bp = Blueprint("friends", __name__)


def _auth_error():
    return jsonify({"success": False, "auth_required": True, "message": "Please sign in to use Friends."}), 401


@friends_bp.route("/api/friends", methods=["GET"])
def list_friends():
    user_id = get_current_user_id()
    if user_id is None:
        return _auth_error()
    conn = get_db()
    try:
        friends = conn.execute("""
            SELECT f.id AS friendship_id, u.id AS user_id, u.username, u.avatar_id,
                   COALESCE(ud.points, 0) AS points, COALESCE(ud.completed_sessions, 0) AS completed_sessions
            FROM friendships f
            JOIN users u ON u.id = CASE WHEN f.sender_id = ? THEN f.receiver_id ELSE f.sender_id END
            LEFT JOIN user_data ud ON ud.user_id = u.id
            WHERE (f.sender_id = ? OR f.receiver_id = ?) AND f.status = 'accepted'
            ORDER BY lower(u.username)
        """, (user_id, user_id, user_id)).fetchall()
        incoming = conn.execute("""
            SELECT f.id AS request_id, u.username, u.avatar_id,
                   COALESCE(ud.points, 0) AS points, COALESCE(ud.completed_sessions, 0) AS completed_sessions
            FROM friendships f JOIN users u ON u.id = f.sender_id
            LEFT JOIN user_data ud ON ud.user_id = u.id
            WHERE f.receiver_id = ? AND f.status = 'pending' ORDER BY f.created_at DESC
        """, (user_id,)).fetchall()
        outgoing = conn.execute("""
            SELECT f.id AS request_id, u.username, u.avatar_id,
                   COALESCE(ud.points, 0) AS points, COALESCE(ud.completed_sessions, 0) AS completed_sessions
            FROM friendships f JOIN users u ON u.id = f.receiver_id
            LEFT JOIN user_data ud ON ud.user_id = u.id
            WHERE f.sender_id = ? AND f.status = 'pending' ORDER BY f.created_at DESC
        """, (user_id,)).fetchall()
        return jsonify({"success": True, "friends": [dict(x) for x in friends], "incoming": [dict(x) for x in incoming], "outgoing": [dict(x) for x in outgoing]})
    finally:
        conn.close()


@friends_bp.route("/api/friends/search", methods=["GET"])
def search_friends():
    user_id = get_current_user_id()
    if user_id is None:
        return _auth_error()
    query = str(request.args.get("q", "")).strip().lstrip("@").lower()
    if len(query) < 2:
        return jsonify({"success": True, "results": []})
    conn = get_db()
    try:
        rows = conn.execute("""
            SELECT u.id, u.username, u.avatar_id,
                   COALESCE(ud.points, 0) AS points,
                   COALESCE(ud.completed_sessions, 0) AS completed_sessions,
                   CASE WHEN f.status = 'accepted' THEN 'friend'
                        WHEN f.status = 'pending' AND f.sender_id = ? THEN 'sent'
                        WHEN f.status = 'pending' AND f.receiver_id = ? THEN 'incoming'
                        ELSE 'none' END AS relationship
            FROM users u
            LEFT JOIN user_data ud ON ud.user_id = u.id
            LEFT JOIN friendships f ON
                (f.sender_id = ? AND f.receiver_id = u.id) OR
                (f.sender_id = u.id AND f.receiver_id = ?)
            WHERE u.id <> ? AND lower(u.username) LIKE ?
            ORDER BY CASE WHEN lower(u.username) = ? THEN 0 ELSE 1 END, lower(u.username)
            LIMIT 12
        """, (user_id, user_id, user_id, user_id, user_id, query + "%", query)).fetchall()
        return jsonify({"success": True, "results": [dict(row) for row in rows]})
    finally:
        conn.close()


@friends_bp.route("/api/friends/request", methods=["POST"])
def send_friend_request():
    user_id = get_current_user_id()
    if user_id is None:
        return _auth_error()
    payload = request.get_json(silent=True) or {}
    username = str(payload.get("username", "")).strip().lstrip("@").lower()
    email = str(payload.get("email", "")).strip().lower()
    if not username and (not email or "@" not in email):
        return jsonify({"success": False, "message": "Enter a valid username."}), 400
    conn = get_db()
    try:
        if username:
            target = conn.execute("SELECT id FROM users WHERE lower(username) = ?", (username,)).fetchone()
        else:
            target = conn.execute("SELECT id FROM users WHERE lower(email) = ?", (email,)).fetchone()
        if target is None:
            return jsonify({"success": False, "message": "No user found with that username."}), 404
        target_id = target["id"]
        if target_id == user_id:
            return jsonify({"success": False, "message": "You cannot add yourself."}), 400
        pair = conn.execute("""
            SELECT id, sender_id, receiver_id, status FROM friendships
            WHERE (sender_id = ? AND receiver_id = ?) OR (sender_id = ? AND receiver_id = ?)
        """, (user_id, target_id, target_id, user_id)).fetchone()
        if pair:
            if pair["status"] == "accepted":
                return jsonify({"success": False, "message": "You are already friends."}), 409
            if pair["status"] == "pending":
                return jsonify({"success": False, "message": "A friend request already exists."}), 409
            conn.execute("DELETE FROM friendships WHERE id = ?", (pair["id"],))
        conn.execute("INSERT INTO friendships (sender_id, receiver_id, status) VALUES (?, ?, 'pending')", (user_id, target_id))
        conn.commit()
        return jsonify({"success": True, "message": "Friend request sent."}), 201
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


@friends_bp.route("/api/friends/requests/<int:request_id>", methods=["POST"])
def respond_friend_request(request_id):
    user_id = get_current_user_id()
    if user_id is None:
        return _auth_error()
    payload = request.get_json(silent=True) or {}
    action = payload.get("action")
    if action not in {"accept", "reject"}:
        return jsonify({"success": False, "message": "Choose accept or reject."}), 400
    conn = get_db()
    try:
        row = conn.execute("SELECT id FROM friendships WHERE id = ? AND receiver_id = ? AND status = 'pending'", (request_id, user_id)).fetchone()
        if row is None:
            return jsonify({"success": False, "message": "Friend request not found."}), 404
        
        new_achievements = []
        
        new_achievements = []

        if action == "accept":
            conn.execute(
               "UPDATE friendships SET status = 'accepted' WHERE id = ?",
              (request_id,)
            )

            user_data = conn.execute(
               "SELECT id FROM user_data WHERE user_id = ? LIMIT 1",
               (user_id,)
            ).fetchone()

            if user_data:
               user_data_id = user_data["id"]

               friend_count = conn.execute("""
                  SELECT COUNT(*) AS total
                  FROM friendships
                  WHERE status = 'accepted'
                  AND (sender_id = ? OR receiver_id = ?)
                  """, (user_id, user_id)).fetchone()["total"]

               if friend_count == 1:
                    if award_achievement(conn, user_data_id, "pathfinder"):
                      new_achievements.append("pathfinder")

        else:
             conn.execute(
                 "DELETE FROM friendships WHERE id = ?",
                 (request_id,)
             )

        conn.commit()

     
        return jsonify({
             "success": True,
             "new_achievements": new_achievements
        })
        
        
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


@friends_bp.route("/api/friends/<int:friendship_id>", methods=["DELETE"])
def remove_friend(friendship_id):
    user_id = get_current_user_id()
    if user_id is None:
        return _auth_error()
    conn = get_db()
    try:
        result = conn.execute("DELETE FROM friendships WHERE id = ? AND status = 'accepted' AND (sender_id = ? OR receiver_id = ?)", (friendship_id, user_id, user_id))
        conn.commit()
        if not result.rowcount:
            return jsonify({"success": False, "message": "Friend not found."}), 404
        return jsonify({"success": True})
    finally:
        conn.close()
