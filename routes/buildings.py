from flask import Blueprint, jsonify, request
from models.user import get_current_user_data_id
from models.building import buy_building as buy_building_model, get_market_items
from models.market import (
    buy_market_item as buy_market_item_model,
    get_market_inventory,
    buy_theme as buy_theme_model,
    get_user_themes,
)

buildings_bp = Blueprint("buildings", __name__)


def _login_required_response():
    return jsonify({
        "success": False,
        "auth_required": True,
        "message": "Please sign in to use this feature.",
    }), 401


@buildings_bp.route("/api/market/buildings", methods=["GET"])
def market_buildings():
    user_data_id = get_current_user_data_id()
    return jsonify({"success": True, "items": get_market_items(user_data_id)})


@buildings_bp.route("/api/market/catalog", methods=["GET"])
def market_catalog():
    user_data_id = get_current_user_data_id()
    return jsonify({
        "themes": get_user_themes(user_data_id),
        "success": True,
        "buildings": get_market_items(user_data_id),
        "items": get_market_inventory(user_data_id),
    })


@buildings_bp.route("/api/market/items/buy", methods=["POST"])
def buy_market_item():
    user_data_id = get_current_user_data_id()
    if user_data_id is None:
        return _login_required_response()
    payload = request.get_json(silent=True) or {}
    result, status_code = buy_market_item_model(payload.get("item_id"), user_data_id)
    return jsonify(result), status_code

@buildings_bp.route("/api/market/themes/buy", methods=["POST"])
def buy_market_theme():
    user_data_id = get_current_user_data_id()

    if user_data_id is None:
        return _login_required_response()

    payload = request.get_json(silent=True) or {}

    result, status_code = buy_theme_model(
        payload.get("theme_id"),
        user_data_id
    )

    return jsonify(result), status_code

@buildings_bp.route("/api/building/buy", methods=["POST"])
def buy_building():
    user_data_id = get_current_user_data_id()
    if user_data_id is None:
        return _login_required_response()
    payload = request.get_json(silent=True) or {}
    result, status_code = buy_building_model(payload.get("building_type"), user_data_id)
    return jsonify(result), status_code
