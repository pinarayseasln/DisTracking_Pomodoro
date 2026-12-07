from flask import session
from database.db import get_db
from flask import session
from models.auth_helpers import get_current_user_data_id


def get_user_data():
    user_data_id = get_current_user_data_id()
    if user_data_id is None:
        return None
    conn = get_db()
    try:
        return conn.execute("SELECT * FROM user_data WHERE id = ?", (user_data_id,)).fetchone()
    finally:
        conn.close()


def get_user_profile():
    user_id = session.get("user_id")
    if not user_id:
        return None
    conn = get_db()
    try:
        return conn.execute("SELECT id, email, display_name, avatar_url FROM users WHERE id = ?", (user_id,)).fetchone()
    finally:
        conn.close()


def get_user_buildings():
    user_data_id = get_current_user_data_id()
    if user_data_id is None:
        return []
    conn = get_db()
    try:
        return conn.execute("SELECT * FROM buildings WHERE user_data_id = ? ORDER BY id", (user_data_id,)).fetchall()
    finally:
        conn.close()


def get_user_points():
    user = get_user_data()
    return user["points"] if user else 0


def get_user_profile():
    user_id = session.get("user_id")
    if not user_id:
        return None
    conn = get_db()
    try:
        return conn.execute(
            "SELECT id, username, email, avatar_id, left_emblem, right_emblem FROM users WHERE id = ?",
            (user_id,),
        ).fetchone()
    finally:
        conn.close()
