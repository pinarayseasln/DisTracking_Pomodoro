from flask import jsonify, session
from database.db import get_db


def get_current_user_id():
    value = session.get("user_id")
    try:
        return int(value) if value is not None else None
    except (TypeError, ValueError):
        return None


def get_current_user_data_id():
    user_id = get_current_user_id()
    if user_id is None:
        return None
    conn = get_db()
    try:
        row = conn.execute("SELECT id FROM user_data WHERE user_id = ?", (user_id,)).fetchone()
        data_id = row["id"] if row else None
        print(f"[DEBUG] Current user_data_id: {data_id}")
        return data_id
        
    finally:
        conn.close()


def auth_required_response():
    return jsonify({"success": False, "auth_required": True, "error": "Authentication required."}), 401
