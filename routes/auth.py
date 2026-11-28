
import os
import secrets

from flask import Blueprint, abort, redirect, session, url_for
from werkzeug.security import generate_password_hash

from database.db import get_db
from extensions import oauth

auth_bp = Blueprint("auth", __name__, url_prefix="/auth")


@auth_bp.route("/google")
def google_login():
    redirect_uri = url_for(
        "auth.google_callback",
        _external=True
    )
    return oauth.google.authorize_redirect(redirect_uri)


@auth_bp.route("/google/callback")
def google_callback():
    token = oauth.google.authorize_access_token()
    userinfo = token.get("userinfo") or oauth.google.userinfo()

    google_sub = userinfo.get("sub")
    email = (userinfo.get("email") or "").strip().lower()
    email_verified = userinfo.get("email_verified")

    if not google_sub or not email or email_verified is not True:
        abort(403)

    legacy_email = os.getenv(
        "LEGACY_OWNER_EMAIL", ""
    ).strip().lower()

    conn = get_db()

    try:
        existing = conn.execute(
            "SELECT id FROM users WHERE google_sub = ?",
            (google_sub,)
        ).fetchone()

        if existing:
            user_id = existing["id"]
            conn.execute(
                "UPDATE users SET email = ?, display_name = ?, avatar_url = ? WHERE id = ?",
                (email, userinfo.get("name"), userinfo.get("picture"), user_id)
            )

        else:
            # A verified email may already belong to a legacy local account.
            email_match = conn.execute(
                "SELECT id, google_sub FROM users WHERE lower(email) = ?",
                (email,)
            ).fetchone()
            if email_match and not email_match["google_sub"]:
                user_id = email_match["id"]
                conn.execute(
                    "UPDATE users SET google_sub = ?, display_name = ?, avatar_url = ? WHERE id = ?",
                    (google_sub, userinfo.get("name"), userinfo.get("picture"), user_id)
                )
            elif email_match:
                # Never silently merge two already-linked Google identities.
                abort(403)
            else:
                username = f"google_{google_sub}"
                password_hash = generate_password_hash(
                    secrets.token_urlsafe(32)
                )

                conn.execute("""
                    INSERT INTO users (
                        username,
                        password_hash,
                        google_sub,
                        email,
                        display_name,
                        avatar_url
                    )
                    VALUES (?, ?, ?, ?, ?, ?)
                """, (
                    username,
                    password_hash,
                    google_sub,
                    email,
                    userinfo.get("name"),
                    userinfo.get("picture")
                ))

                user_id = conn.execute(
                    "SELECT last_insert_rowid()"
                ).fetchone()[0]

        # Kullanıcının mevcut kişisel verisini kontrol et.
        user_data = conn.execute(
            "SELECT id FROM user_data WHERE user_id = ?",
            (user_id,)
        ).fetchone()

        if not user_data:
            legacy_data = conn.execute("""
                SELECT id, user_id
                FROM user_data
                WHERE id = 1
            """).fetchone()

            # Yalnızca belirlenen Google hesabı eski verileri devralabilir.
            if (
                email == legacy_email
                and legacy_email
                and legacy_data
                and legacy_data["user_id"] is None
            ):
                conn.execute(
                    "UPDATE user_data SET user_id = ? WHERE id = 1",
                    (user_id,)
                )
            else:
                conn.execute("""
                    INSERT INTO user_data (
                        points,
                        completed_sessions,
                        user_id
                    )
                    VALUES (0, 0, ?)
                """, (user_id,))

        conn.commit()

    except Exception:
        conn.rollback()
        raise

    finally:
        conn.close()

    session.clear()
    session.permanent = True
    session["user_id"] = user_id

    return redirect("/")


@auth_bp.route("/logout")
def logout():
    session.clear()
    return redirect("/")
