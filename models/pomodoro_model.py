
import time
import uuid
import secrets

from flask import session as flask_session

from database.db import get_db
from datetime import datetime, timezone, timedelta

from models.achievement_model import (
    award_achievement,
    ACHIEVEMENT_REWARD_POINTS,
)

HEARTBEAT_LEASE_SECONDS = 15


def _get_owner_data_id(conn):
    """Return the current user's data ID or a temporary guest ID."""
    user_id = flask_session.get("user_id")

    if user_id:
        user_data = conn.execute(
            "SELECT id FROM user_data WHERE user_id = ?",
            (user_id,)
        ).fetchone()

        if user_data:
            return user_data["id"]

        return None

    guest_id = flask_session.get("guest_timer_id")

    if guest_id is None:
        guest_id = -(secrets.randbelow(2**62) + 1)
        flask_session["guest_timer_id"] = guest_id

    return guest_id


def _session_payload(timer_session):
    if timer_session is None:
        return None

    data = dict(timer_session)
    data["elapsed_seconds"] = min(
        data["duration_seconds"],
        max(0, int(data["elapsed_seconds"]))
    )
    data["remaining_seconds"] = max(
        0,
        data["duration_seconds"] - data["elapsed_seconds"]
    )
    return data


def _checkpoint(conn, timer_session, now):
    if timer_session["status"] != "running":
        return timer_session, False

    last_heartbeat = timer_session["heartbeat_at"] or now
    delta = max(0, now - last_heartbeat)
    credited_delta = delta if delta <= HEARTBEAT_LEASE_SECONDS else 0

    elapsed = min(
        timer_session["duration_seconds"],
        timer_session["elapsed_seconds"] + credited_delta
    )

    stale = delta > HEARTBEAT_LEASE_SECONDS
    status = "paused" if stale else "running"
    heartbeat_at = None if stale else now

    conn.execute(
        """
        UPDATE pomodoro_sessions
        SET elapsed_seconds = ?, heartbeat_at = ?, status = ?
        WHERE id = ? AND status = 'running'
        """,
        (elapsed, heartbeat_at, status, timer_session["id"])
    )

    updated = conn.execute(
        "SELECT * FROM pomodoro_sessions WHERE id = ?",
        (timer_session["id"],)
    ).fetchone()

    return updated, stale


def _get_active(conn, owner_id):
    return conn.execute(
        """
        SELECT * FROM pomodoro_sessions
        WHERE user_data_id = ?
          AND status IN ('running', 'paused')
        ORDER BY created_at DESC
        LIMIT 1
        """,
        (owner_id,)
    ).fetchone()


def _get_owned_session(conn, session_id, owner_id):
    if not session_id:
        return None

    return conn.execute(
        """
        SELECT * FROM pomodoro_sessions
        WHERE id = ? AND user_data_id = ?
        """,
        (str(session_id), owner_id)
    ).fetchone()


def get_current_session():
    conn = get_db()

    try:
        owner_id = _get_owner_data_id(conn)

        if owner_id is None:
            return {"success": False, "error": "User data not found."}, 401

        conn.execute("BEGIN IMMEDIATE")
        timer_session = _get_active(conn, owner_id)

        if timer_session is not None and timer_session["status"] == "running":
            conn.execute(
                """
                UPDATE pomodoro_sessions
                SET status = 'paused', heartbeat_at = NULL
                WHERE id = ?
                """,
                (timer_session["id"],)
            )
            timer_session = _get_owned_session(
                conn, timer_session["id"], owner_id
            )

        conn.commit()

        return {
            "success": True,
            "session": _session_payload(timer_session)
        }, 200

    finally:
        conn.close()


def start_session(mode, duration_seconds, quest_id=None):
    if mode not in ("focus", "short", "long"):
        return {"success": False, "error": "Invalid timer mode."}, 400

    try:
        duration_seconds = int(duration_seconds)
    except (TypeError, ValueError):
        return {"success": False, "error": "Invalid timer duration."}, 400

    if not 60 <= duration_seconds <= 10800:
        return {
            "success": False,
            "error": "Timer duration must be between 1 and 180 minutes."
        }, 400

    # Daily quests are temporarily disabled until they are user-scoped.
    quest_id = None

    conn = get_db()

    try:
        owner_id = _get_owner_data_id(conn)

        if owner_id is None:
            return {"success": False, "error": "User data not found."}, 401

        conn.execute("BEGIN IMMEDIATE")

        active = _get_active(conn, owner_id)

        if active is not None:
            active, _ = _checkpoint(conn, active, time.time())
            conn.commit()

            return {
                "success": False,
                "error": "An active timer session already exists.",
                "session": _session_payload(active)
            }, 409

        now = time.time()
        timer_id = str(uuid.uuid4())

        conn.execute(
            """
            INSERT INTO pomodoro_sessions
            (
                id, user_data_id, mode, status,
                duration_seconds, elapsed_seconds,
                heartbeat_at, quest_id, created_at
            )
            VALUES (?, ?, ?, 'running', ?, 0, ?, NULL, ?)
            """,
            (timer_id, owner_id, mode, duration_seconds, now, now)
        )

        timer_session = conn.execute(
            "SELECT * FROM pomodoro_sessions WHERE id = ?",
            (timer_id,)
        ).fetchone()

        conn.commit()

        return {
            "success": True,
            "session": _session_payload(timer_session)
        }, 201

    except Exception:
        conn.rollback()
        raise

    finally:
        conn.close()


def heartbeat_session(session_id):
    conn = get_db()

    try:
        owner_id = _get_owner_data_id(conn)

        if owner_id is None:
            return {"success": False, "error": "User data not found."}, 401

        conn.execute("BEGIN IMMEDIATE")

        timer_session = _get_owned_session(conn, session_id, owner_id)

        if timer_session is None:
            conn.rollback()
            return {"success": False, "error": "Session not found."}, 404

        timer_session, stale = _checkpoint(
            conn, timer_session, time.time()
        )

        conn.commit()

        if stale:
            return {
                "success": False,
                "error": "Session paused after its heartbeat expired.",
                "session": _session_payload(timer_session)
            }, 409

        return {
            "success": True,
            "session": _session_payload(timer_session)
        }, 200

    except Exception:
        conn.rollback()
        raise

    finally:
        conn.close()


def pause_session(session_id):
    conn = get_db()

    try:
        owner_id = _get_owner_data_id(conn)

        if owner_id is None:
            return {"success": False, "error": "User data not found."}, 401

        conn.execute("BEGIN IMMEDIATE")

        timer_session = _get_owned_session(conn, session_id, owner_id)

        if timer_session is None:
            conn.rollback()
            return {"success": False, "error": "Session not found."}, 404

        timer_session, _ = _checkpoint(
            conn, timer_session, time.time()
        )

        if timer_session["status"] == "running":
            conn.execute(
                """
                UPDATE pomodoro_sessions
                SET status = 'paused', heartbeat_at = NULL
                WHERE id = ?
                """,
                (session_id,)
            )

            timer_session = _get_owned_session(
                conn, session_id, owner_id
            )

        conn.commit()

        return {
            "success": True,
            "session": _session_payload(timer_session)
        }, 200

    except Exception:
        conn.rollback()
        raise

    finally:
        conn.close()


def resume_session(session_id):
    conn = get_db()

    try:
        owner_id = _get_owner_data_id(conn)

        if owner_id is None:
            return {"success": False, "error": "User data not found."}, 401

        conn.execute("BEGIN IMMEDIATE")

        timer_session = _get_owned_session(conn, session_id, owner_id)

        if timer_session is None:
            conn.rollback()
            return {"success": False, "error": "Session not found."}, 404

        if timer_session["status"] != "paused":
            conn.rollback()
            return {
                "success": False,
                "error": "Only a paused session can resume."
            }, 409

        now = time.time()

        conn.execute(
            """
            UPDATE pomodoro_sessions
            SET status = 'running', heartbeat_at = ?
            WHERE id = ?
            """,
            (now, session_id)
        )

        timer_session = _get_owned_session(
            conn, session_id, owner_id
        )

        conn.commit()

        return {
            "success": True,
            "session": _session_payload(timer_session)
        }, 200

    except Exception:
        conn.rollback()
        raise

    finally:
        conn.close()


def cancel_session(session_id):
    conn = get_db()

    try:
        owner_id = _get_owner_data_id(conn)

        if owner_id is None:
            return {"success": False, "error": "User data not found."}, 401

        conn.execute("BEGIN IMMEDIATE")

        timer_session = _get_owned_session(conn, session_id, owner_id)

        if timer_session is None:
            conn.rollback()
            return {"success": False, "error": "Session not found."}, 404

        if timer_session["status"] in ("completed", "cancelled"):
            conn.rollback()
            return {
                "success": False,
                "error": "Session is already closed."
            }, 409

        conn.execute(
            """
            UPDATE pomodoro_sessions
            SET status = 'cancelled', heartbeat_at = NULL
            WHERE id = ?
            """,
            (session_id,)
        )

        conn.commit()

        return {"success": True}, 200

    except Exception:
        conn.rollback()
        raise

    finally:
        conn.close()


def complete_pomodoro(session_id, defer_reward=False):
    """Close a full timer session. Focus Chain points can be deferred.

    When defer_reward is True, the completed Focus session remains unclaimed
    until reward_focus_chain() pays the combined focus time.
    """
    conn = get_db()

    try:
        owner_id = _get_owner_data_id(conn)
        if owner_id is None:
            return {"success": False, "error": "User data not found."}, 401

        is_guest = owner_id < 0
        conn.execute("BEGIN IMMEDIATE")

        timer_session = _get_owned_session(conn, session_id, owner_id)
        if timer_session is None:
            conn.rollback()
            return {"success": False, "error": "Session not found."}, 404

        if timer_session["status"] != "running" or timer_session["rewarded"]:
            conn.rollback()
            return {
                "success": False,
                "error": "Session is not eligible for completion."
            }, 409

        timer_session, stale = _checkpoint(conn, timer_session, time.time())
        if stale:
            conn.commit()
            return {
                "success": False,
                "error": "Session paused after its heartbeat expired.",
                "session": _session_payload(timer_session)
            }, 409

        if timer_session["elapsed_seconds"] < timer_session["duration_seconds"]:
            conn.commit()
            return {
                "success": False,
                "error": "Focus session has not reached its required duration.",
                "session": _session_payload(timer_session)
            }, 409

        is_focus = timer_session["mode"] == "focus"
        should_defer = bool(defer_reward and is_focus)
        earned_points = 0
        new_achievements = []
        completed_at = time.time()

        if is_focus and not is_guest:
            if not should_defer:
                earned_points = int(timer_session["duration_seconds"] // 60) * 2
                conn.execute("""
                    UPDATE user_data
                    SET points = points + ?,
                        completed_sessions = completed_sessions + 1
                    WHERE id = ?
                """, (earned_points, owner_id))

            # Achievements still unlock when a full Focus Pomodoro completes.
            if award_achievement(conn, owner_id, "phoenix"):
                new_achievements.append("phoenix")
                if not should_defer:
                    earned_points += ACHIEVEMENT_REWARD_POINTS

            turkey_time = datetime.fromtimestamp(
                completed_at, timezone(timedelta(hours=3))
            )
            if 0 <= turkey_time.hour < 5:
                if award_achievement(conn, owner_id, "obsidian_moon"):
                    new_achievements.append("obsidian_moon")
                    if not should_defer:
                        earned_points += ACHIEVEMENT_REWARD_POINTS

        # Deferred Focus rows stay unclaimed (rewarded=0) for chain settlement.
        conn.execute("""
            UPDATE pomodoro_sessions
            SET status = 'completed',
                rewarded = ?,
                completed_at = ?,
                heartbeat_at = NULL
            WHERE id = ? AND user_data_id = ?
              AND status = 'running' AND rewarded = 0
        """, (
            0 if should_defer else (1 if is_focus and not is_guest else 0),
            completed_at,
            session_id,
            owner_id
        ))

        conn.commit()

        if is_guest:
            return {
                "success": True,
                "guest": True,
                "earned_points": 0,
                "points_pending": should_defer,
                "new_achievements": []
            }, 200

        user = conn.execute("""
            SELECT points, completed_sessions
            FROM user_data
            WHERE id = ?
        """, (owner_id,)).fetchone()

        return {
            "success": True,
            "guest": False,
            "points": user["points"],
            "completed_sessions": user["completed_sessions"],
            "earned_points": earned_points,
            "points_pending": should_defer,
            "new_achievements": new_achievements
        }, 200

    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def reward_focus_chain(session_ids):
    """Pay one combined reward for owned, not-yet-claimed Focus sessions."""
    if not isinstance(session_ids, list):
        return {"success": False, "error": "Session IDs must be a list."}, 400
    if len(session_ids) > 24:
        return {"success": False, "error": "Too many sessions to claim."}, 400

    unique_ids = []
    for value in session_ids:
        if not isinstance(value, str) or not value.strip() or len(value) > 64:
            return {"success": False, "error": "Invalid focus session ID."}, 400
        if value not in unique_ids:
            unique_ids.append(value)

    conn = get_db()
    try:
        owner_id = _get_owner_data_id(conn)
        if owner_id is None:
            return {"success": False, "error": "User data not found."}, 401

        is_guest = owner_id < 0
        conn.execute("BEGIN IMMEDIATE")

        rows = []
        if unique_ids:
            placeholders = ",".join("?" for _ in unique_ids)
            rows = conn.execute(
                f"""SELECT * FROM pomodoro_sessions
                    WHERE user_data_id = ? AND id IN ({placeholders})""",
                (owner_id, *unique_ids)
            ).fetchall()

        if len(rows) != len(unique_ids):
            conn.rollback()
            return {
                "success": False,
                "error": "One or more focus sessions could not be found."
            }, 404

        unclaimed = []
        for row in rows:
            if row["mode"] != "focus":
                conn.rollback()
                return {"success": False, "error": "Only focus sessions can be claimed."}, 400
            if row["rewarded"]:
                continue
            if row["status"] not in ("completed", "paused", "cancelled"):
                conn.rollback()
                return {
                    "success": False,
                    "error": "Pause or complete the active focus session before claiming."
                }, 409
            unclaimed.append(row)

        focus_seconds = sum(
            max(0.0, min(float(row["elapsed_seconds"]), float(row["duration_seconds"])))
            for row in unclaimed
        )
        focus_seconds = int(focus_seconds)
        # Preserve the current project reward rate: 2 points for each full
        # minute of total Focus time. Break sessions are never submitted here.
        earned_points = (focus_seconds // 60) * 2
        completed_focus_sessions = sum(
            1 for row in unclaimed
            if row["status"] == "completed"
            and float(row["elapsed_seconds"]) >= float(row["duration_seconds"])
        )

        if not is_guest and unclaimed:
            conn.execute("""
                UPDATE user_data
                SET points = points + ?,
                    completed_sessions = completed_sessions + ?
                WHERE id = ?
            """, (earned_points, completed_focus_sessions, owner_id))

        # Mark the claim in the same transaction as the balance update.
        # A paused partial session is closed so it no longer blocks a new timer.
        for row in unclaimed:
            conn.execute("""
                UPDATE pomodoro_sessions
                SET rewarded = 1,
                    status = CASE WHEN status = 'paused' THEN 'cancelled' ELSE status END,
                    heartbeat_at = NULL
                WHERE id = ? AND user_data_id = ? AND rewarded = 0
            """, (row["id"], owner_id))

        conn.commit()

        if is_guest:
            return {
                "success": True,
                "guest": True,
                "earned_points": 0,
                "focus_seconds": focus_seconds,
                "completed_focus_sessions": completed_focus_sessions,
                "points": None,
                "completed_sessions": None
            }, 200

        user = conn.execute("""
            SELECT points, completed_sessions
            FROM user_data
            WHERE id = ?
        """, (owner_id,)).fetchone()
        return {
            "success": True,
            "guest": False,
            "earned_points": earned_points,
            "focus_seconds": focus_seconds,
            "completed_focus_sessions": completed_focus_sessions,
            "points": user["points"],
            "completed_sessions": user["completed_sessions"]
        }, 200

    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()
