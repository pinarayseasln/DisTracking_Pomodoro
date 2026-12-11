
import importlib
import os

from dotenv import load_dotenv
from database.db import init_db
from extensions import oauth
from flask_wtf.csrf import CSRFProtect
from logging_config import configure_logging

load_dotenv()
configure_logging()

try:
    Flask = importlib.import_module("flask").Flask
except ModuleNotFoundError as exc:
    raise RuntimeError(
        "Flask is not installed. Install it with: pip install flask"
    ) from exc

from routes.home import home_bp
from routes.pomodoro import pomodoro_bp
from routes.user import user_bp
from routes.buildings import buildings_bp
from routes.tasks import tasks_bp
from routes.challenge import challenge_bp
from routes.city import city_bp
from routes.music import music_bp
from routes.auth import auth_bp
from routes.friends import friends_bp
from routes.achievements import achievements_bp


app = Flask(__name__)
csrf = CSRFProtect()

# Flask session security
app.config["SECRET_KEY"] = os.getenv("FLASK_SECRET_KEY")

if not app.config["SECRET_KEY"]:
    raise RuntimeError("FLASK_SECRET_KEY is missing from .env")

app.config.update(
    SESSION_COOKIE_HTTPONLY=True,
    SESSION_COOKIE_SAMESITE="Lax",
    SESSION_COOKIE_SECURE=os.getenv("SESSION_COOKIE_SECURE", "0").lower() in {"1", "true", "yes"},
    PERMANENT_SESSION_LIFETIME=60 * 60 * 24 * 30,
    WTF_CSRF_ENABLED=True,
    WTF_CSRF_CHECK_DEFAULT=True,
)

# Protect every state-changing request (POST/PUT/PATCH/DELETE) with a CSRF token.
csrf.init_app(app)

oauth.init_app(app)

oauth.register(
    name="google",
    client_id=os.getenv("GOOGLE_CLIENT_ID"),
    client_secret=os.getenv("GOOGLE_CLIENT_SECRET"),
    server_metadata_url=(
        "https://accounts.google.com/.well-known/openid-configuration"
    ),
    client_kwargs={"scope": "openid email profile"},
)

# Existing application routes
app.register_blueprint(home_bp)
app.register_blueprint(pomodoro_bp)
app.register_blueprint(user_bp)
app.register_blueprint(buildings_bp)
app.register_blueprint(tasks_bp)
app.register_blueprint(challenge_bp)
app.register_blueprint(city_bp)
app.register_blueprint(music_bp)
app.register_blueprint(auth_bp)
app.register_blueprint(friends_bp)
app.register_blueprint(achievements_bp)

# Database initialization
init_db()

if __name__ == "__main__":
    app.run(debug=True)
