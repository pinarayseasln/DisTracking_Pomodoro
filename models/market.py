from database.db import get_db
from models.dev_mode import DEV_MODE
from models.achievement_model import award_achievement

MARKET_ITEMS = {
    "wood": {
        "name": "Wood", "group": "Raw materials", "icon": "🪵",
        "description": "Shelter rebuilding material.", "cost": 15,
    },
    "brick": {
        "name": "Brick", "group": "Raw materials", "icon": "🧱",
        "description": "Shelter rebuilding material.", "cost": 20,
    },
    "weed": {
        "name": "Weed", "group": "Raw materials", "icon": "🌿",
        "description": "Required to clear Green Valley.", "cost": 5,
    },
    "debris": {
        "name": "Debris", "group": "Raw materials", "icon": "🪨",
        "description": "Required to clear the damaged area.", "cost": 8,
    },
    "weed_tool": {
        "name": "Weed Tool", "group": "Construction tools", "icon": "🪓",
        "description": "A permanent tool for clearing weeds.", "cost": 50,
        "unique": True,
    },
    "shovel": {
        "name": "Shovel", "group": "Construction tools", "icon": "🪏",
        "description": "A permanent tool for clearing debris.", "cost": 60,
        "unique": True,
    },
    "scythe": {
       "name": "Scythe",
       "group": "Construction tools",
       "icon": "🌾",
       "description": "A tool for clearing weeds.",
       "cost": 60,
       "unique": True,
    },
    "scissors": {
        "name": "Scissors",
        "group": "Construction tools",
        "icon": "✂️",
        "description": "A tool for cutting overgrown plants.",
        "cost": 45,
        "unique": True,
    },

    "stone": {
        "name": "Stone", "group": "Raw materials", "icon": "🪨",
        "description": "A building material for future projects.", "cost": 20,
    },
    "nails": {
        "name": "Nails", "group": "Raw materials", "icon": "🔩",
        "description": "Fasteners for future construction projects.", "cost": 10,
    },
    "hammer": {
        "name": "Hammer", "group": "Construction tools", "icon": "🔨",
        "description": "A construction tool for future projects.", "cost": 35,
    },
    "saw": {
        "name": "Saw", "group": "Construction tools", "icon": "🪚",
        "description": "A tool for preparing construction materials.", "cost": 45,
    },
    "repair_kit": {
        "name": "Repair Kit", "group": "Rebuild supplies", "icon": "🧰",
        "description": "Supplies for restoring damaged areas.", "cost": 60,
    },
    "fountain": {
        "name": "Fountain", "group": "Decorations", "icon": "⛲",
        "description": "A decoration for your rebuilt city.", "cost": 100,
    },
    "tree": {
        "name": "Tree", "group": "Decorations", "icon": "🌳",
        "description": "A decoration for your rebuilt city.", "cost": 45,
    },
    "flower_bed": {
        "name": "Flower Bed", "group": "Decorations", "icon": "🌷",
        "description": "A decoration for your rebuilt city.", "cost": 35,
    },
}

THEME_PRICE = 30

THEME_IDS = {
    "woods",
    "neon",
    "sakura-coast",
    "burgundy",
    "howls-castle",
    "infinite-valley",
    "iron-man",
    "jinx-ekko",
    "joker",
    "lake-alps",
    "lavender-villa",
    "mcqueen",
    "metro-tunnel",
    "northern-lights",
    "on-the-lake",
    "optimus",
    "porsche",
    "purple-dream",
    "roman-ruins",
    "seaside-vista",
    "ghost",
    "spiderman",
    "sunset-alps",
    "place-born",
    "thomas-shelby",
    "tulip-twilight",
    "golden-hour",
    "faithful-love",
    "death-flower",
    "dawn-sailboat",
    "cozy-room",
    "clear-terrain",
    "camping-in-the-forest",
    "billiard-lounge",
    "japan-streets",
    "ying-yang",
}


def get_user_themes(user_data_id):
    if user_data_id is None:
        return []

    conn = get_db()
    try:
        conn.execute(
            """
            INSERT OR IGNORE INTO user_themes (user_data_id, theme_id)
            VALUES (?, 'neon')            """,
            (user_data_id,),
        )
        conn.commit()

        rows = conn.execute(
            "SELECT theme_id FROM user_themes WHERE user_data_id = ?",
            (user_data_id,),
        ).fetchall()

        return [row["theme_id"] for row in rows]
    finally:
        conn.close()


def buy_theme(theme_id, user_data_id):
    if user_data_id is None:
        return {"success": False, "message": "Please sign in."}, 401

    if theme_id not in THEME_IDS or theme_id == "neon":
        return {"success": False, "message": "Invalid theme."}, 400

    conn = get_db()
    try:
        conn.execute("BEGIN IMMEDIATE")

        existing = conn.execute(
            """
            SELECT 1 FROM user_themes
            WHERE user_data_id = ? AND theme_id = ?
            """,
            (user_data_id, theme_id),
        ).fetchone()

        if existing:
            conn.rollback()
            return {"success": False, "message": "You already own this theme."}, 400

        user = conn.execute(
            "SELECT points FROM user_data WHERE id = ?",
            (user_data_id,),
        ).fetchone()

        if user is None:
            conn.rollback()
            return {"success": False, "message": "User not found."}, 404

        if not DEV_MODE and user["points"] < THEME_PRICE:
            conn.rollback()
            return {"success": False, "message": "Not enough points."}, 400

        if not DEV_MODE:
            conn.execute(
                "UPDATE user_data SET points = points - ? WHERE id = ?",
                (THEME_PRICE, user_data_id),
            )

        conn.execute(
            """
            INSERT INTO user_themes (user_data_id, theme_id)
            VALUES (?, ?)
            """,
            (user_data_id, theme_id),
        )

        points = conn.execute(
            "SELECT points FROM user_data WHERE id = ?",
            (user_data_id,),
        ).fetchone()["points"]
        
        new_achievements = []

        if award_achievement(conn, user_data_id, "royal_crown"):
           new_achievements.append("royal_crown")

        conn.commit()

        return {
            "success": True,
            "message": "Theme purchased successfully!",
            "theme_id": theme_id,
            "points": points,
            "new_achievements": new_achievements,
        }, 200

    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def get_market_inventory(user_data_id=None):
    if user_data_id is None:
        return [
            {
                "item_id": item_id,
                **item,
                "unique": item.get("unique", False),
                "unlocked": item["group"] != "Decorations",
                "quantity": 0,
            }
            for item_id, item in MARKET_ITEMS.items()
        ]

    conn = get_db()
    try:
        progress = conn.execute(
            """SELECT stage FROM city_rebuild_progress
               WHERE user_data_id = ? AND city_id = 'green-valley'""",
            (user_data_id,),
        ).fetchone()
        decorations_unlocked = bool(progress and progress["stage"] >= 11)
        quantities = {
            row["item_id"]: row["quantity"]
            for row in conn.execute(
                "SELECT item_id, quantity FROM user_inventory WHERE user_data_id = ?",
                (user_data_id,),
            ).fetchall()
        }
        return [
            {
                "item_id": item_id,
                **item,
                "unique": item.get("unique", False),
                "unlocked": item["group"] != "Decorations" or decorations_unlocked,
                "quantity": quantities.get(item_id, 0),
            }
            for item_id, item in MARKET_ITEMS.items()
        ]
    finally:
        conn.close()


def buy_market_item(item_id, user_data_id):
    if user_data_id is None:
        return {"success": False, "auth_required": True, "message": "Please sign in to use this feature."}, 401
    item = MARKET_ITEMS.get(item_id)
    if item is None:
        return {"success": False, "message": "Invalid Market item."}, 404

    conn = get_db()
    try:
        conn.execute("BEGIN IMMEDIATE")
        user = conn.execute(
            "SELECT points FROM user_data WHERE id = ?", (user_data_id,)
        ).fetchone()
        if user is None:
            conn.rollback()
            return {"success": False, "message": "User not found."}, 404

        if item["group"] == "Decorations":
            progress = conn.execute(
                """SELECT stage FROM city_rebuild_progress
                   WHERE user_data_id = ? AND city_id = 'green-valley'""",
                (user_data_id,),
            ).fetchone()
            if progress is None or progress["stage"] < 11:
                conn.rollback()
                return {
                    "success": False,
                    "message":  "Complete all Green Valley restoration stages to unlock decorations.",
                }, 400

        existing = conn.execute(
            "SELECT quantity FROM user_inventory WHERE user_data_id = ? AND item_id = ?",
            (user_data_id, item_id),
        ).fetchone()
        if item.get("unique") and existing and existing["quantity"] > 0:
            conn.rollback()
            return {"success": False, "message": "You already own this tool."}, 400
        if not DEV_MODE and user["points"] < item["cost"]:
            conn.rollback()
            return {"success": False, "message": "You don't have enough points."}, 400

        if not DEV_MODE:
            conn.execute(
            "UPDATE user_data SET points = points - ? WHERE id = ?",
            (item["cost"], user_data_id),
         )
        conn.execute(
            """INSERT INTO user_inventory (user_data_id, item_id, quantity)
               VALUES (?, ?, 1)
               ON CONFLICT(user_data_id, item_id) DO UPDATE SET quantity = quantity + 1""",
            (user_data_id, item_id),
        )
        quantity = conn.execute(
            "SELECT quantity FROM user_inventory WHERE user_data_id = ? AND item_id = ?",
            (user_data_id, item_id),
        ).fetchone()["quantity"]
        points = conn.execute(
            "SELECT points FROM user_data WHERE id = ?", (user_data_id,)
        ).fetchone()["points"]
        
        new_achievements = []

        new_achievements = []

        if award_achievement(conn, user_data_id, "royal_crown"):
             new_achievements.append("royal_crown")
        
        conn.commit()
        return {
            "success": True,
            "message": f"{item['name']} added to your inventory.",
            "item_id": item_id,
            "quantity": quantity,
            "points": points,
            "new_achievements": new_achievements,
        }, 200
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()
