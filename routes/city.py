from flask import Blueprint, jsonify, request
from models.user import get_current_user_data_id
from models.city import (
    complete_city_stage as complete_city_stage_model,
    get_city_state,
    place_city_decoration as place_city_decoration_model,
)

city_bp = Blueprint("city", __name__)


def _login_required_response():
    return jsonify({
        "success": False,
        "auth_required": True,
        "message": "Please sign in to save your city progress.",
    }), 401


@city_bp.route("/api/cities/<city_id>/rebuild", methods=["GET"])
def city_rebuild_state(city_id):
    state = get_city_state(city_id, get_current_user_data_id())
    if state is None:
        return jsonify({"success": False, "message": "This city is not available yet."}), 404
    return jsonify({"success": True, **state})


@city_bp.route("/api/cities/<city_id>/rebuild/complete", methods=["POST"])
def complete_city_stage(city_id):
    user_data_id = get_current_user_data_id()
    if user_data_id is None:
        return _login_required_response()
    result, status = complete_city_stage_model(city_id, user_data_id)
    return jsonify(result), status


@city_bp.route("/api/cities/<city_id>/decorations/place", methods=["POST"])
def place_city_decoration(city_id):
    user_data_id = get_current_user_data_id()
    if user_data_id is None:
        return _login_required_response()
    payload = request.get_json(silent=True) or {}
    result, status = place_city_decoration_model(
        city_id, payload.get("slot_id"), payload.get("decoration_id"), user_data_id
    )
    return jsonify(result), status
