"""Retry helpers for safe, read-only Supabase operations."""

import time
from collections.abc import Callable
from typing import TypeVar

import httpx

T = TypeVar("T")

# Retry only failures that are commonly temporary.
RETRYABLE_HTTP_STATUS_CODES = {408, 425, 429, 500, 502, 503, 504}
RETRYABLE_TRANSPORT_ERRORS = (httpx.TransportError,)


def _is_retryable_error(error: Exception) -> bool:
    """Return True only for known transient HTTP/transport failures."""
    if isinstance(error, RETRYABLE_TRANSPORT_ERRORS):
        return True

    response = getattr(error, "response", None)
    status_code = getattr(response, "status_code", None)
    if status_code is None:
        status_code = getattr(error, "status_code", None)

    return status_code in RETRYABLE_HTTP_STATUS_CODES


def retry_supabase_read(
    operation: Callable[[], T],
    max_attempts: int = 3,
    base_delay: float = 0.25,
) -> T:
    """Retry an idempotent Supabase read after transient failures.

    Delays grow exponentially (0.25s, 0.5s by default). Non-transient
    exceptions are re-raised immediately. The operation must be read-only
    or otherwise safe to repeat.
    """
    if max_attempts < 1:
        raise ValueError("max_attempts must be at least 1")
    if base_delay < 0:
        raise ValueError("base_delay cannot be negative")

    for attempt in range(max_attempts):
        try:
            return operation()
        except Exception as error:
            is_last_attempt = attempt == max_attempts - 1
            if is_last_attempt or not _is_retryable_error(error):
                raise

            time.sleep(base_delay * (2 ** attempt))

    # The loop always returns or raises; this is only for type checkers.
    raise RuntimeError("Retry operation ended unexpectedly")
