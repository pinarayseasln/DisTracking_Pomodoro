
# models/achievement_model.py

ACHIEVEMENTS = [
    {
        "id": "royal_crown",
        "name": "Royal Crown",
        "description": "Make your first purchase in the Market.",
        "category": "market",
        "image": "01_Royal_Crown.png",
        "sort_order": 1,
    },
    {
        "id": "tree_of_life",
        "name": "Tree of Life",
        "description": "Complete your first city restoration task.",
        "category": "city",
        "image": "03_Tree_of_Life.png",
        "sort_order": 2,
    },
    {
        "id": "phoenix",
        "name": "Phoenix",
        "description": "Complete your first focus Pomodoro.",
        "category": "pomodoro",
        "image": "04_Phoenix.png",
        "sort_order": 3,
    },
    {
        "id": "pathfinder",
        "name": "Pathfinder",
        "description": "Accept your first friend request.",
        "category": "friends",
        "image": "05_Pathfinder_Compass.png",
        "sort_order": 4,
    },
    {
        "id": "timekeeper",
        "name": "Timekeeper",
        "description": "Complete your first To-Do task.",
        "category": "todo",
        "image": "06_Timekeeper_Hourglass.png",
        "sort_order": 5,
    },
    {
        "id": "arcane_crystal",
        "name": "Arcane Crystal",
        "description": "Play your first music track.",
        "category": "music",
        "image": "07_Arcane_Crystal.png",
        "sort_order": 6,
    },
    {
        "id": "laureate",
        "name": "Laureate",
        "description": "Activate your first owned theme.",
        "category": "themes",
        "image": "08_Laureate_Wreath.png",
        "sort_order": 7,
    },
    {
        "id": "obsidian_moon",
        "name": "Obsidian Moon",
        "description": "Complete a focus Pomodoro between 00:00 and 05:00.",
        "category": "special",
        "image": "09_Obsidian_Moon.png",
        "sort_order": 8,
    },
]

ACHIEVEMENT_REWARD_POINTS = 250

def create_achievement_tables(conn):
    """Create the user achievement ownership table."""

    conn.execute("""
        CREATE TABLE IF NOT EXISTS user_achievements (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_data_id INTEGER NOT NULL,
            achievement_id TEXT NOT NULL,
            earned_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,

            UNIQUE(user_data_id, achievement_id),

            FOREIGN KEY(user_data_id)
                REFERENCES user_data(id)
                ON DELETE CASCADE
        )
    """)

    conn.commit()


def award_achievement(conn, user_data_id, achievement_id):
    """
    Award an achievement and its points.
    Points are granted only once for each achievement.
    """

    if not user_data_id or user_data_id <= 0:
        return False

    valid_ids = {item["id"] for item in ACHIEVEMENTS}

    if achievement_id not in valid_ids:
        return False

    cursor = conn.execute("""
        INSERT OR IGNORE INTO user_achievements
            (user_data_id, achievement_id)
        VALUES (?, ?)
    """, (user_data_id, achievement_id))

    is_new = cursor.rowcount > 0

    if is_new:
        conn.execute("""
            UPDATE user_data
            SET points = points + ?
            WHERE id = ?
        """, (ACHIEVEMENT_REWARD_POINTS, user_data_id))

    return is_new

def get_user_achievements(conn, user_data_id):
    """
    Return all achievements with their earned status.
    Locked achievements are included too.
    """

    earned_rows = conn.execute("""
        SELECT achievement_id, earned_at
        FROM user_achievements
        WHERE user_data_id = ?
    """, (user_data_id,)).fetchall()

    earned_map = {
        row["achievement_id"]: row["earned_at"]
        for row in earned_rows
    }

    result = []

    for achievement in ACHIEVEMENTS:
        item = achievement.copy()
        earned_at = earned_map.get(item["id"])

        item["earned"] = earned_at is not None
        item["earned_at"] = earned_at

        result.append(item)

    return result


def get_earned_achievement_ids(conn, user_data_id):
    """Return only the IDs of achievements earned by a user."""

    rows = conn.execute("""
        SELECT achievement_id
        FROM user_achievements
        WHERE user_data_id = ?
    """, (user_data_id,)).fetchall()

    return {row["achievement_id"] for row in rows}
