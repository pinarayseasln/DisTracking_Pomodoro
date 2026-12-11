"""Repository for user-related database reads.

This class keeps SQL queries and connection lifecycle out of the model layer.
The methods return sqlite3.Row objects, preserving the existing callers' API.
"""

from database.db import get_db


class UserRepository:
    """Encapsulate persistence operations for user data and profiles."""

    def get_user_data_by_id(self, user_data_id):
        conn = get_db()
        try:
            return conn.execute(
                "SELECT * FROM user_data WHERE id = ?",
                (user_data_id,),
            ).fetchone()
        finally:
            conn.close()

    def get_profile_by_user_id(self, user_id):
        conn = get_db()
        try:
            return conn.execute(
                """
                SELECT id, username, email, avatar_id, left_emblem, right_emblem
                FROM users
                WHERE id = ?
                """,
                (user_id,),
            ).fetchone()
        finally:
            conn.close()

    def get_buildings_by_user_data_id(self, user_data_id):
        conn = get_db()
        try:
            return conn.execute(
                """
                SELECT *
                FROM buildings
                WHERE user_data_id = ?
                ORDER BY id
                """,
                (user_data_id,),
            ).fetchall()
        finally:
            conn.close()
