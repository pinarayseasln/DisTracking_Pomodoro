from html.parser import HTMLParser

from app import app


class _CsrfMetaParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.token = None

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == "meta" and attrs.get("name") == "csrf-token":
            self.token = attrs.get("content")


def test_state_changing_request_requires_csrf_token(client):
    previous = app.config.get("WTF_CSRF_ENABLED", True)
    app.config["WTF_CSRF_ENABLED"] = True
    try:
        response = client.post("/api/pomodoro/start", json={})
        assert response.status_code == 400
        assert b"CSRF" in response.data or b"csrf" in response.data.lower()
    finally:
        app.config["WTF_CSRF_ENABLED"] = previous


def test_homepage_exposes_csrf_token(client):
    response = client.get("/")
    assert response.status_code == 200
    parser = _CsrfMetaParser()
    parser.feed(response.get_data(as_text=True))
    assert parser.token
