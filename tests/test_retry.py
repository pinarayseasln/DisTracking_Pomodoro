import httpx
import pytest

from database.retry_handler import retry_supabase_read


def _http_error(status_code: int) -> httpx.HTTPStatusError:
    request = httpx.Request("GET", "https://example.test/resource")
    response = httpx.Response(status_code, request=request)
    return httpx.HTTPStatusError(
        f"HTTP {status_code}", request=request, response=response
    )


def test_retry_succeeds_after_transient_failure(monkeypatch):
    calls = []
    delays = []

    def operation():
        calls.append(1)
        if len(calls) == 1:
            raise httpx.ConnectError("temporary connection issue")
        return "ok"

    monkeypatch.setattr("database.retry_handler.time.sleep", delays.append)

    result = retry_supabase_read(operation)

    assert result == "ok"
    assert len(calls) == 2
    assert delays == [0.25]


def test_retry_stops_after_max_attempts(monkeypatch):
    calls = []
    delays = []

    def operation():
        calls.append(1)
        raise httpx.ConnectError("connection unavailable")

    monkeypatch.setattr("database.retry_handler.time.sleep", delays.append)

    with pytest.raises(httpx.ConnectError):
        retry_supabase_read(operation)

    assert len(calls) == 3
    assert delays == [0.25, 0.5]


def test_non_retryable_http_error_is_not_retried(monkeypatch):
    calls = []
    delays = []

    def operation():
        calls.append(1)
        raise _http_error(404)

    monkeypatch.setattr("database.retry_handler.time.sleep", delays.append)

    with pytest.raises(httpx.HTTPStatusError):
        retry_supabase_read(operation)

    assert len(calls) == 1
    assert delays == []


def test_successful_operation_runs_only_once(monkeypatch):
    calls = []
    delays = []

    def operation():
        calls.append(1)
        return {"data": []}

    monkeypatch.setattr("database.retry_handler.time.sleep", delays.append)

    result = retry_supabase_read(operation)

    assert result == {"data": []}
    assert len(calls) == 1
    assert delays == []
