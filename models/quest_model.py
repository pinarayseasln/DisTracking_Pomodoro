from database.db import get_db

def create_quest(task_text, category, required_pomodoros, user_data_id, focus_duration=25):
    if user_data_id is None:
        return None

    conn = get_db()

    try:
        cur = conn.execute(
            """
            INSERT INTO daily_quests (
                user_data_id,
                task_text,
                category,
                required_pomodoros,
                focus_duration
            )
            VALUES (?, ?, ?, ?, ?)
            """,
            (
                user_data_id,
                task_text,
                category,
                required_pomodoros,
                focus_duration
            )
        )

        conn.commit()
        return cur.lastrowid

    finally:
        conn.close()

def get_quests(user_data_id):
    if user_data_id is None:
        return []
    conn = get_db()
    try:
        return [dict(row) for row in conn.execute("SELECT * FROM daily_quests WHERE user_data_id = ? ORDER BY id DESC", (user_data_id,)).fetchall()]
    finally:
        conn.close()


def delete_quest(quest_id, user_data_id):
    if user_data_id is None:
        return False
    conn = get_db()
    try:
        cur = conn.execute("DELETE FROM daily_quests WHERE id = ? AND user_data_id = ?", (quest_id, user_data_id))
        conn.commit()
        return cur.rowcount > 0
    finally:
        conn.close()
        
def set_quest_completed(quest_id, user_data_id, is_completed):
    if user_data_id is None:
        return False

    conn = get_db()

    try:
        cur = conn.execute(
            """
            UPDATE daily_quests
            SET is_completed = ?
            WHERE id = ? AND user_data_id = ?
            """,
            (1 if is_completed else 0, quest_id, user_data_id)
        )

        conn.commit()
        return cur.rowcount > 0

    finally:
        conn.close()
