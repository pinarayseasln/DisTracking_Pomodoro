"""User-facing model functions.

The model resolves the current session identity and delegates persistence to
UserRepository. Keeping these functions preserves the existing route API.
"""

from flask import session

from models.auth_helpers import get_current_user_data_id
from repositories.user_repository import UserRepository


_user_repository = UserRepository()


def get_user_data():
    user_data_id = get_current_user_data_id()
    if user_data_id is None:
        return None
    return _user_repository.get_user_data_by_id(user_data_id)


def get_user_profile():
    user_id = session.get("user_id")
    if not user_id:
        return None
    return _user_repository.get_profile_by_user_id(user_id)


def get_user_buildings():
    user_data_id = get_current_user_data_id()
    if user_data_id is None:
        return []
    return _user_repository.get_buildings_by_user_data_id(user_data_id)


def get_user_points():
    user = get_user_data()
    return user["points"] if user else 0
