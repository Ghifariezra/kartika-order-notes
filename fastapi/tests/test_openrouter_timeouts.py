"""Time budget of the OpenRouter call.

Express aborts the FastAPI request after 85 seconds, so the OpenRouter call including retries must
finish earlier; otherwise the TensorFlow Hybrid fallback can never reach the user.

The real OpenAI SDK runs on top of an httpx mock transport, so its own retry behaviour is
covered too. No network access.
"""

from __future__ import annotations

import json
import time
from collections.abc import Callable

import httpx
import openai
import pytest

from app import main

EXPRESS_TIMEOUT_S = 85
CHAT = "Pesan 50 porsi nasi kotak besok siang di Gedung Serbaguna, menu ayam bakar."


def _completion() -> httpx.Response:
    content = json.dumps(
        {
            "delivery_address": "Gedung Serbaguna",
            "services": [
                {"service_date": "2026-12-19", "meal_period": "siang", "portion_count": 50, "menu_items": []}
            ],
            "uncertain_fields": [],
            "warnings": [],
        }
    )
    return httpx.Response(
        200,
        json={
            "id": "test",
            "object": "chat.completion",
            "created": 0,
            "model": "test",
            "choices": [
                {"index": 0, "finish_reason": "stop", "message": {"role": "assistant", "content": content}}
            ],
        },
    )


@pytest.fixture
def openrouter(monkeypatch):
    """Install a request handler as OpenRouter and return the list of requests it received."""
    monkeypatch.setattr(main, "OPENROUTER_API_KEY", "test-key")

    def _install(handler: Callable[[int], httpx.Response]) -> list[httpx.Request]:
        requests: list[httpx.Request] = []

        def _handle(request: httpx.Request) -> httpx.Response:
            requests.append(request)
            return handler(len(requests))

        def _client(**kwargs):
            return openai.OpenAI(**kwargs, http_client=httpx.Client(transport=httpx.MockTransport(_handle)))

        monkeypatch.setattr(main, "OpenAI", _client)
        return requests

    return _install


def _parse() -> main.ParseOrderChatResponse:
    return main.parse_with_openrouter(main.preprocess_chat(CHAT, reference_date="2026-12-18"))


def _refuse() -> httpx.Response:
    raise httpx.ConnectError("connection refused")


def test_deadline_is_shorter_than_the_express_timeout() -> None:
    assert main.OPENROUTER_DEADLINE_S < EXPRESS_TIMEOUT_S


def test_slow_model_is_cut_off_at_the_total_deadline(openrouter, monkeypatch) -> None:
    """httpx timeouts restart with every received byte, so only a total deadline is reliable."""
    monkeypatch.setattr(main, "OPENROUTER_DEADLINE_S", 0.2, raising=False)

    def _slow(_attempt: int) -> httpx.Response:
        time.sleep(1.5)
        return _completion()

    requests = openrouter(_slow)
    started = time.monotonic()

    with pytest.raises(main.AiServiceUnavailableError):
        _parse()

    assert time.monotonic() - started < 1.0
    assert len(requests) <= 1  # never retried; 0 if the deadline passed before the request was sent


def test_connection_error_is_retried_once(openrouter) -> None:
    requests = openrouter(lambda attempt: _refuse() if attempt == 1 else _completion())

    result = _parse()

    assert result.outcome == "parsed"
    assert len(requests) == 2


def test_server_error_is_retried_once(openrouter) -> None:
    requests = openrouter(lambda _attempt: httpx.Response(502, json={"error": {"message": "bad gateway"}}))

    with pytest.raises(main.AiServiceUnavailableError):
        _parse()

    assert len(requests) == 2


def test_rate_limit_is_not_retried(openrouter) -> None:
    """The SDK would sleep for Retry-After (up to 60 s) and outlive the Express request."""
    requests = openrouter(
        lambda _attempt: httpx.Response(429, headers={"retry-after": "1"}, json={"error": {"message": "limit"}})
    )

    with pytest.raises(main.AiQuotaExceededError):
        _parse()

    assert len(requests) == 1


def test_reasoning_is_disabled(openrouter) -> None:
    """Reasoning made the free model take 33-58 s instead of 4-14 s for the same chat."""
    requests = openrouter(lambda _attempt: _completion())

    _parse()

    assert json.loads(requests[0].content)["reasoning"] == {"enabled": False}
