from models.dev_mode import DEV_MODE
from database.db import get_db

BUILDINGS = {
    "cabin": {"name": "Cabin", "cost": 50},
    "house": {"name": "House", "cost": 100},
    "watchtower": {"name": "Watchtower", "cost": 150},
}


def get_market_items(user_data_id=None):
    owned_types = set()
    if user_data_id is not None:
        conn = get_db()
        try:
            rows = conn.execute(
                "SELECT building_type FROM buildings WHERE user_data_id = ?",
                (user_data_id,),
            ).fetchall()
            owned_types = {row["building_type"] for row in rows}
        finally:
            conn.close()
    return [
        {
            "building_type": key,
            "name": item["name"],
            "cost": item["cost"],
            "owned": key in owned_types,
        }
        for key, item in BUILDINGS.items()
    ]


def buy_building(building_type, user_data_id):
    if user_data_id is None:
        return {"success": False, "auth_required": True, "message": "Please sign in to use this feature."}, 401
    item = BUILDINGS.get(building_type)
    if item is None:
        return {"success": False, "message": "Invalid building."}, 404

    conn = get_db()
    try:
        conn.execute("BEGIN IMMEDIATE")
        user = conn.execute(
            "SELECT points FROM user_data WHERE id = ?", (user_data_id,)
        ).fetchone()
        if user is None:
            conn.rollback()
            return {"success": False, "message": "User not found."}, 404

        existing = conn.execute(
            "SELECT id FROM buildings WHERE user_data_id = ? AND building_type = ?",
            (user_data_id, building_type),
        ).fetchone()
        if existing:
            conn.rollback()
            return {"success": False, "message": "You already own this building."}, 400
        if not DEV_MODE and user["points"] < item["cost"]:
            conn.rollback()
            return {"success": False, "message": "You don't have enough points."}, 400

        if not DEV_MODE:
            conn.execute(
                "UPDATE user_data SET points = points - ? WHERE id = ?",
                (item["cost"], user_data_id),
            )
        conn.execute(
            """INSERT INTO buildings (user_data_id, name, building_type, cost)
               VALUES (?, ?, ?, ?)""",
            (user_data_id, item["name"], building_type, item["cost"]),
        )
        points = conn.execute(
            "SELECT points FROM user_data WHERE id = ?", (user_data_id,)
        ).fetchone()["points"]
        conn.commit()
        return {
            "success": True,
            "message": f"{item['name']} added to your city!",
            "points": points,
            "building_type": building_type,
        }, 200
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()
