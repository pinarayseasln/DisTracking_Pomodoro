
from flask import Blueprint, jsonify, request, render_template

from models.quest_model import (
    create_quest as create_quest_model,
    get_quests as get_quests_model,
    delete_quest as delete_quest_model,
    set_quest_completed as set_quest_completed_model
)
from models.task_model import complete_task as complete_task_model
from models.auth_helpers import get_current_user_data_id, auth_required_response

from task_library import CATEGORIES, get_catalog, get_task
from task_strategies import (
    TaskRecommendationContext,
    TaskRecommendationStrategyFactory,
)


tasks_bp = Blueprint("tasks", __name__)


@tasks_bp.route('/api/quests', methods=['POST'])
def create_quest():
    user_data_id = get_current_user_data_id()
    if user_data_id is None:
        return auth_required_response()

    payload = request.get_json(silent=True) or {}

    task_text = payload.get("task_text", "").strip()

    try:
        required_pomodoros = int(payload.get("required_pomodoros"))
        focus_duration = int(payload.get("focus_duration"))
    except (TypeError, ValueError):
        return jsonify({
            "success": False,
            "error": "Invalid Pomodoro settings."
        }), 400

    if not task_text:
        return jsonify({
            "success": False,
            "error": "Task name is required."
        }), 400

    if not 1 <= required_pomodoros <= 10:
        return jsonify({
            "success": False,
            "error": "Pomodoros must be between 1 and 10."
        }), 400

    if not 1 <= focus_duration <= 180:
        return jsonify({
            "success": False,
            "error": "Focus duration must be between 1 and 180 minutes."
        }), 400

    quest_id = create_quest_model(
        task_text,
        "general",
        required_pomodoros,
        user_data_id,
        focus_duration
    )

    return jsonify({
        "success": True,
        "quest_id": quest_id
    })

# Daily Quest listesini getir
@tasks_bp.route('/api/quests', methods=['GET'])
def get_quests():
    user_data_id = get_current_user_data_id()
    if user_data_id is None:
        return jsonify({"success": True, "quests": []})
    quests = get_quests_model(user_data_id)

    return jsonify({
        "success": True,
        "quests": quests
    })


# Daily Quest sil
@tasks_bp.route('/api/quests/<int:quest_id>', methods=['DELETE'])
def delete_quest(quest_id):
    user_data_id = get_current_user_data_id()
    if user_data_id is None:
        return auth_required_response()
    deleted = delete_quest_model(quest_id, user_data_id)

    if not deleted:
        return jsonify({
            "success": False,
            "error": "Quest not found."
        }), 404

    return jsonify({
        "success": True
    })
    
# Quest tamamlanma durumunu güncelle
@tasks_bp.route('/api/quests/<int:quest_id>/complete', methods=['POST'])
def update_quest_completion(quest_id):
    user_data_id = get_current_user_data_id()

    if user_data_id is None:
        return auth_required_response()

    payload = request.get_json(silent=True) or {}
    is_completed = payload.get("is_completed")

    if not isinstance(is_completed, bool):
        return jsonify({
            "success": False,
            "error": "Invalid completion status."
        }), 400

    updated = set_quest_completed_model(
        quest_id,
        user_data_id,
        is_completed
    )

    if not updated:
        return jsonify({
            "success": False,
            "error": "Quest not found."
        }), 404

    return jsonify({
        "success": True,
        "is_completed": is_completed
    })


# Görevler sayfası
@tasks_bp.route('/tasks')
def tasks_page():
    return render_template("tasks.html", categories=get_catalog())


# Görev kataloğunu getir
@tasks_bp.route('/api/tasks')
def task_catalog():
    return jsonify({
        "categories": get_catalog(),
        "task_count": sum(
            len(category["tasks"])
            for category in get_catalog()
        )
    })


# Görev öner
@tasks_bp.route('/api/tasks/recommend', methods=['POST'])
def recommend_task():
    payload = request.get_json(silent=True) or {}

    need = payload.get("need")
    strategy = TaskRecommendationStrategyFactory.create(need)

    if strategy is None:
        return jsonify({
            "success": False,
            "error": "Choose a valid focus state."
        }), 400

    context = TaskRecommendationContext(strategy)

    try:
        max_duration = max(
            1,
            min(5, int(payload.get("max_duration", 3)))
        )
    except (TypeError, ValueError):
        return jsonify({
            "success": False,
            "error": "Choose a valid break duration."
        }), 400

    exclude_ids = payload.get("exclude_ids", [])

    if not isinstance(exclude_ids, list):
        exclude_ids = []

    task = context.recommend(
        max_duration=max_duration,
        exclude_ids=exclude_ids
    )

    if task is None:
        return jsonify({
            "success": False,
            "error": "No task in this category fits that time. Choose a longer break."
        }), 422

    category_name = next(
        category["name"]
        for category in CATEGORIES
        if category["id"] == task["category"]
    )

    return jsonify({
        "success": True,
        "task": task,
        "category_name": category_name
    })


# Görevi tamamla
@tasks_bp.route('/api/tasks/complete', methods=['POST'])
def complete_task():
    user_data_id = get_current_user_data_id()
    if user_data_id is None:
        return auth_required_response()
    payload = request.get_json(silent=True) or {}

    task = get_task(payload.get("task_id"))

    if task is None:
        return jsonify({
            "success": False,
            "error": "Task not found."
        }), 404

    result, status_code = complete_task_model(task, user_data_id)

    return jsonify(result), status_code
