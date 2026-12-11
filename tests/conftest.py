import os
import tempfile
from pathlib import Path

import pytest


PROJECT_ROOT = Path(__file__).resolve().parent.parent
PRODUCTION_DATABASE_PATH = (PROJECT_ROOT / "distracking.db").resolve()

# Fail fast instead of silently redirecting an explicitly unsafe test setting.
configured_database = os.environ.get("DISTRACKING_DATABASE_PATH")
if configured_database:
    configured_path = Path(configured_database).expanduser().resolve()
    if configured_path == PRODUCTION_DATABASE_PATH:
        raise RuntimeError(
            "Pytest is configured to use the production distracking.db. "
            "Choose a temporary path with DISTRACKING_DATABASE_PATH."
        )

os.environ["DISTRACKING_TESTING"] = "1"

# app.py initializes its schema when imported, so its import-time database
# must also be isolated before importing the app or database module.
_pytest_database_dir = tempfile.TemporaryDirectory(prefix="distracking-pytest-")
os.environ["DISTRACKING_DATABASE_PATH"] = str(
    Path(_pytest_database_dir.name) / "bootstrap.db"
)

import database.db as db
from app import app
import models.building as building_model
import models.market as market_model
from flask import session


TEST_USER_ID = 1
TEST_USER_DATA_ID = 1


@app.before_request
def _authenticate_test_requests():
    """Authenticate requests only while pytest is running."""
    if os.environ.get("DISTRACKING_TESTING") == "1":
        session.setdefault("user_id", TEST_USER_ID)


@pytest.fixture(autouse=True)
def authenticated_request_context():
    """Provide a session for model functions called outside a test-client request."""
    with app.test_request_context():
        session["user_id"] = TEST_USER_ID
        yield


@pytest.fixture
def client(tmp_path, monkeypatch):
    test_database = (tmp_path / "test.db").resolve()
    monkeypatch.setattr(db, "DATABASE_PATH", test_database)

    if db.DATABASE_PATH == PRODUCTION_DATABASE_PATH:
        raise RuntimeError("Test fixture resolved to the production database.")

    db.init_db()

    # Create a predictable test account and connect the legacy user_data row to it.
    conn = db.get_db()
    try:
        conn.execute(
            """
            INSERT OR IGNORE INTO users (id, username, password_hash)
            VALUES (?, ?, ?)
            """,
            (TEST_USER_ID, "pytest-user", "not-a-real-password"),
        )
        conn.execute(
            "UPDATE user_data SET user_id = ? WHERE id = ?",
            (TEST_USER_ID, TEST_USER_DATA_ID),
        )
        conn.commit()
    finally:
        conn.close()

    # Existing route tests focus on business logic; CSRF has dedicated tests.
    app.config.update(TESTING=True, WTF_CSRF_ENABLED=False)

    with app.test_client() as test_client:
        with test_client.session_transaction() as test_session:
            test_session["user_id"] = TEST_USER_ID

        monkeypatch.setattr(building_model, "DEV_MODE", False)
        monkeypatch.setattr(market_model, "DEV_MODE", False)

        yield test_client
