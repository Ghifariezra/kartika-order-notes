"""OpenRouter failure classification, logging and fallback warnings.

The OpenAI client is replaced by a fake that raises the exception under test, so these
tests never touch the network.
"""

from __future__ import annotations

import logging

import httpx
import openai
import pytest
from fastapi import HTTPException

from app import main

FAKE_API_KEY = "sk-or-v1-TEST-SECRET-0123456789abcdef"
FAKE_INTERNAL_KEY = "internal-TEST-SECRET-key"
TEST_MODEL = "test-vendor/test-model:free"
# Distinctive dummy chat so leaks into the logs are easy to detect.
CHAT = "Pesan 50 porsi nasi kotak besok siang di Gedung Serbaguna Melati, menu ayam bakar madu."
CHAT_FRAGMENTS = ["Gedung Serbaguna Melati", "ayam bakar madu", "nasi kotak besok siang"]
URL = "https://openrouter.ai/api/v1/chat/completions"


def _status_error(cls: type[openai.APIStatusError], status_code: int, body: dict, headers: dict | None = None):
    response = httpx.Response(status_code, request=httpx.Request("POST", URL), headers=headers or {}, json=body)
    return cls(f"Error code: {status_code} - {body}", response=response, body=body)


def _rate_limit_error() -> openai.RateLimitError:
    return _status_error(
        openai.RateLimitError,
        429,
        {
            "message": "Rate limit exceeded: free-models-per-day",
            "code": 429,
            "metadata": {"provider_name": "TestProvider", "raw": "upstream: too many requests"},
        },
        headers={
            "retry-after": "60",
            "x-ratelimit-limit": "50",
            "x-ratelimit-remaining": "0",
            "x-ratelimit-reset": "1798761600000",
        },
    )


def _payment_required_error() -> openai.APIStatusError:
    return _status_error(
        openai.APIStatusError, 402, {"message": "Insufficient credits", "code": 402}
    )


def _auth_error() -> openai.AuthenticationError:
    return _status_error(openai.AuthenticationError, 401, {"message": "No auth credentials found", "code": 401})


class _FakeCompletions:
    def __init__(self, exc: BaseException) -> None:
        self._exc = exc

    def create(self, **_kwargs):
        raise self._exc


class _FakeChat:
    def __init__(self, exc: BaseException) -> None:
        self.completions = _FakeCompletions(exc)


class _FakeOpenAI:
    exc: BaseException

    def __init__(self, **_kwargs) -> None:
        self.chat = _FakeChat(type(self).exc)


@pytest.fixture
def raise_from_openrouter(monkeypatch):
    monkeypatch.setattr(main, "OPENROUTER_API_KEY", FAKE_API_KEY)
    monkeypatch.setattr(main, "INTERNAL_KEY", FAKE_INTERNAL_KEY)
    monkeypatch.setattr(main, "OPENROUTER_MODEL", TEST_MODEL)

    def _install(exc: BaseException) -> None:
        fake = type("FakeOpenAI", (_FakeOpenAI,), {"exc": exc})
        monkeypatch.setattr(main, "OpenAI", fake)

    return _install


def _prep():
    return main.preprocess_chat(CHAT, reference_date="2026-12-18")


def _warning_records(caplog) -> list[logging.LogRecord]:
    return [r for r in caplog.records if r.levelno == logging.WARNING and r.name == main.logger.name]


def _assert_no_secrets_or_chat(caplog) -> None:
    prep = _prep()
    for record in caplog.records:
        text = record.getMessage()
        assert FAKE_API_KEY not in text
        assert FAKE_INTERNAL_KEY not in text
        assert CHAT not in text
        assert prep.sanitized_text not in text
        assert prep.normalized_text not in text
        for fragment in CHAT_FRAGMENTS:
            assert fragment not in text


def test_rate_limit_error_is_quota_and_logged_once(raise_from_openrouter, caplog) -> None:
    raise_from_openrouter(_rate_limit_error())
    caplog.set_level(logging.INFO)

    with pytest.raises(main.AiQuotaExceededError):
        main.parse_with_openrouter(_prep())

    records = _warning_records(caplog)
    assert len(records) == 1
    msg = records[0].getMessage()
    assert "429" in msg
    assert TEST_MODEL in msg
    assert "RateLimitError" in msg
    assert "free-models-per-day" in msg
    assert "TestProvider" in msg
    assert "retry-after" in msg and "60" in msg
    assert "x-ratelimit-remaining" in msg
    _assert_no_secrets_or_chat(caplog)


def test_generic_status_429_is_quota(raise_from_openrouter, caplog) -> None:
    raise_from_openrouter(_status_error(openai.APIStatusError, 429, {"message": "Provider returned 429"}))
    with pytest.raises(main.AiQuotaExceededError):
        main.parse_with_openrouter(_prep())


@pytest.mark.parametrize(
    "message",
    [
        "failed to generate completion",
        "content flagged by moderate filter",
        "use a separate request",
    ],
)
def test_error_text_containing_rate_substring_is_not_quota(raise_from_openrouter, caplog, message: str) -> None:
    raise_from_openrouter(RuntimeError(message))
    caplog.set_level(logging.INFO)

    with pytest.raises(main.AiServiceUnavailableError) as exc_info:
        main.parse_with_openrouter(_prep())

    assert not isinstance(exc_info.value, main.AiQuotaExceededError)
    assert not isinstance(exc_info.value, main.AiCreditsExhaustedError)
    records = _warning_records(caplog)
    assert len(records) == 1
    assert "RuntimeError" in records[0].getMessage()
    _assert_no_secrets_or_chat(caplog)


def test_payment_required_has_its_own_path(raise_from_openrouter, caplog) -> None:
    raise_from_openrouter(_payment_required_error())
    caplog.set_level(logging.INFO)

    with pytest.raises(main.AiCreditsExhaustedError):
        main.parse_with_openrouter(_prep())

    records = _warning_records(caplog)
    assert len(records) == 1
    assert "402" in records[0].getMessage()
    _assert_no_secrets_or_chat(caplog)


def test_auth_error_is_service_unavailable(raise_from_openrouter, caplog) -> None:
    raise_from_openrouter(_auth_error())
    caplog.set_level(logging.INFO)

    with pytest.raises(main.AiServiceUnavailableError) as exc_info:
        main.parse_with_openrouter(_prep())

    assert type(exc_info.value) is main.AiServiceUnavailableError
    assert "401" in _warning_records(caplog)[0].getMessage()
    _assert_no_secrets_or_chat(caplog)


def test_connection_error_is_service_unavailable(raise_from_openrouter, caplog) -> None:
    raise_from_openrouter(openai.APIConnectionError(request=httpx.Request("POST", URL)))
    caplog.set_level(logging.INFO)

    with pytest.raises(main.AiServiceUnavailableError) as exc_info:
        main.parse_with_openrouter(_prep())

    assert type(exc_info.value) is main.AiServiceUnavailableError
    assert len(_warning_records(caplog)) == 1
    _assert_no_secrets_or_chat(caplog)


def test_http_200_with_error_body_is_classified_and_logged(monkeypatch, caplog) -> None:
    from openai.types.chat import ChatCompletion

    completion = ChatCompletion.model_validate(
        {
            "id": "gen-test",
            "object": "chat.completion",
            "created": 0,
            "model": TEST_MODEL,
            "choices": [],
            "error": {"message": "Provider returned error", "code": 429, "metadata": {"provider_name": "TestProvider"}},
        }
    )

    class _OkCompletions:
        def create(self, **_kwargs):
            return completion

    class _OkOpenAI:
        def __init__(self, **_kwargs) -> None:
            self.chat = type("Chat", (), {"completions": _OkCompletions()})()

    monkeypatch.setattr(main, "OPENROUTER_API_KEY", FAKE_API_KEY)
    monkeypatch.setattr(main, "OPENROUTER_MODEL", TEST_MODEL)
    monkeypatch.setattr(main, "OpenAI", _OkOpenAI)
    caplog.set_level(logging.INFO)

    with pytest.raises(main.AiQuotaExceededError):
        main.parse_with_openrouter(_prep())

    msg = _warning_records(caplog)[0].getMessage()
    assert "Provider returned error" in msg and "TestProvider" in msg and TEST_MODEL in msg
    _assert_no_secrets_or_chat(caplog)


# --- _run_pipeline: user-facing warnings / HTTP errors -----------------------------------


@pytest.mark.parametrize(
    ("exc_factory", "expected_warning"),
    [
        (_rate_limit_error, "Batas pemakaian OpenRouter tercapai; memakai model TensorFlow Hybrid."),
        (_payment_required_error, "Kredit OpenRouter tidak mencukupi; memakai model TensorFlow Hybrid."),
        (lambda: RuntimeError("failed to generate"), "Layanan OpenRouter tidak tersedia; memakai model TensorFlow Hybrid."),
    ],
)
def test_fallback_warnings_are_accurate(
    raise_from_openrouter, monkeypatch, caplog, exc_factory, expected_warning: str
) -> None:
    raise_from_openrouter(exc_factory())
    monkeypatch.setattr(main, "ALLOW_RULE_FALLBACK", True)
    caplog.set_level(logging.INFO)

    res = main._run_pipeline(CHAT, "2026-12-18", None, None)

    assert res.outcome == "parsed"
    assert expected_warning in res.warnings
    assert not any("Kuota OpenRouter penuh" in w for w in res.warnings)
    assert len(_warning_records(caplog)) == 1
    _assert_no_secrets_or_chat(caplog)


@pytest.mark.parametrize(
    ("exc_factory", "status_code", "code"),
    [
        (_rate_limit_error, 429, "AI_QUOTA_EXCEEDED"),
        (_payment_required_error, 503, "AI_SERVICE_UNAVAILABLE"),
        (lambda: RuntimeError("failed to generate"), 503, "AI_SERVICE_UNAVAILABLE"),
    ],
)
def test_without_fallback_http_errors_match_express_contract(
    raise_from_openrouter, monkeypatch, exc_factory, status_code: int, code: str
) -> None:
    raise_from_openrouter(exc_factory())
    monkeypatch.setattr(main, "ALLOW_RULE_FALLBACK", False)

    with pytest.raises(HTTPException) as exc_info:
        main._run_pipeline(CHAT, "2026-12-18", None, None)

    assert exc_info.value.status_code == status_code
    assert exc_info.value.detail["code"] == code
    assert FAKE_API_KEY not in exc_info.value.detail["message"]


def test_missing_api_key_is_logged_without_secrets(monkeypatch, caplog) -> None:
    monkeypatch.setattr(main, "OPENROUTER_API_KEY", "")
    monkeypatch.setattr(main, "ALLOW_RULE_FALLBACK", True)
    caplog.set_level(logging.INFO)

    res = main._run_pipeline(CHAT, "2026-12-18", None, None)

    assert "Layanan OpenRouter tidak tersedia; memakai model TensorFlow Hybrid." in res.warnings
    assert len(_warning_records(caplog)) == 1
    _assert_no_secrets_or_chat(caplog)
