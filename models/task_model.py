from database.db import get_db
from models.achievement_model import award_achievement

def complete_task(task, user_data_id):
    if user_data_id is None:
        return {
            "success": False,
            "auth_required": True,
            "earned_xp": 0,
            "error": "Authentication required."
        }, 401

    conn = get_db()

    try:
        conn.execute("BEGIN IMMEDIATE")

        completion = conn.execute("""
            INSERT OR IGNORE INTO task_completions
                (user_data_id, task_id, category, xp)
            VALUES (?, ?, ?, ?)
        """, (
            user_data_id,
            task["id"],
            task["category"],
            task["xp"]
        ))

        if completion.rowcount == 0:
            conn.rollback()
            return {
                "success": False,
                "earned_xp": 0,
                "error": "Task has already been completed."
            }, 409

        conn.execute(
            "UPDATE user_data SET points = points + ? WHERE id = ?",
            (task["xp"], user_data_id)
        )
        new_achievements = []

        if award_achievement(conn, user_data_id, "timekeeper"):
            new_achievements.append("timekeeper")

        new_achievements = []

        if award_achievement(conn, user_data_id, "timekeeper"):
            new_achievements.append("timekeeper")

        user = conn.execute(
            "SELECT points FROM user_data WHERE id = ?",
            (user_data_id,)
        ).fetchone()

        conn.commit()

        return {
            "success": True,
            "earned_xp": task["xp"],
            "points": user["points"],
            "new_achievements": new_achievements
        }, 200

    except Exception:
        conn.rollback()
        raise

    finally:
        conn.close()