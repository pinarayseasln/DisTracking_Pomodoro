
from flask import Blueprint, render_template
from models.user import get_user_data, get_user_buildings

home_bp = Blueprint("home", __name__)


@home_bp.route("/")
def ana_sayfa():
    user = get_user_data()
    buildings = get_user_buildings()

    # Guest mode: Kullanıcı giriş yapmamışsa
    if user is None:
        points = 0
        completed_sessions = 0
    else:
        points = user["points"]
        completed_sessions = user["completed_sessions"]

    return render_template(
        "index.html",
        points=points,
        completed_sessions=completed_sessions,
        buildings=buildings
    )
