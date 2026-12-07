
# routes/achievements.py

from flask import Blueprint, jsonify
from database.db import get_db
from models.auth_helpers import get_current_user_id
from models.achievement_model import get_user_achievements

achievements_bp = Blueprint("achievements", __name__)


def _auth_error():
    return jsonify({
        "success": False,
        "auth_required": True,
        "message": "Please sign in to view achievements."
    }), 401


@achievements_bp.route("/api/achievements", methods=["GET"])
def list_achievements():

    user_id = get_current_user_id()

    if user_id is None:
        return _auth_error()

    conn = get_db()

    try:
        user_data = conn.execute("""
            SELECT id
            FROM user_data
            WHERE user_id = ?
            LIMIT 1
        """, (user_id,)).fetchone()

        if user_data is None:
            return jsonify({
                "success": True,
                "achievements": [],
                "earned_count": 0,
                "total_count": 8
            })

        user_data_id = user_data["id"]

        achievements = get_user_achievements(
            conn,
            user_data_id
        )

        earned_count = sum(
            1 for item in achievements if item["earned"]
        )

        return jsonify({
            "success": True,
            "achievements": achievements,
            "earned_count": earned_count,
            "total_count": len(achievements)
        })

    except Exception:
        conn.rollback()
        raise

    finally:
        conn.close()
