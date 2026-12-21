"""Offline unit tests for Smart Study Buddy chatbot logic (no API key or network required)."""

from __future__ import annotations

import pytest

from chatbot.assistant import (
    DEFAULT_MODELS,
    MAX_HISTORY_MESSAGES,
    MAX_QUESTION_LENGTH,
    STUDY_MODES,
    SUBJECT_OPTIONS,
    StudyBuddyError,
    _redact,
    _to_history,
    ask_question,
    build_system_prompt,
    classify_error,
    get_api_key,
    get_model_names,
    get_prompt,
    normalize_mode,
    normalize_subject,
)


class FakeChain:
    def __init__(self, reply: str = "Sample AI answer", error: Exception | None = None):
        self.reply = reply
        self.error = error
        self.calls: list[dict] = []

    def invoke(self, payload: dict) -> str:
        self.calls.append(payload)
        if self.error is not None:
            raise self.error
        return self.reply


def test_missing_api_key_raises_friendly_error(monkeypatch):
    monkeypatch.delenv("GOOGLE_API_KEY", raising=False)
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    with pytest.raises(StudyBuddyError) as exc:
        get_api_key()
    assert exc.value.kind == "missing_key"


@pytest.mark.parametrize(
    "placeholder",
    ["", "   ", "your_actual_gemini_api_key", "your_api_key_here", "your_google_api_key_here"],
)
def test_placeholder_api_key_rejected(monkeypatch, placeholder):
    monkeypatch.setenv("GOOGLE_API_KEY", placeholder)
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    with pytest.raises(StudyBuddyError) as exc:
        get_api_key()
    assert exc.value.kind == "missing_key"


def test_valid_api_key_strips_quotes_and_spaces(monkeypatch):
    monkeypatch.setenv("GOOGLE_API_KEY", '  "AIzaTestKeyValue123456"  ')
    assert get_api_key() == "AIzaTestKeyValue123456"


def test_custom_model_override_keeps_fallbacks(monkeypatch):
    monkeypatch.setenv("GEMINI_MODEL", "gemini-custom-test")
    models = get_model_names()
    assert models[0] == "gemini-custom-test"
    for fallback in DEFAULT_MODELS:
        assert fallback in models


def test_normalize_mode_and_subject():
    assert normalize_mode("quiz") == "quiz"
    assert normalize_mode("nonexistent") == "chat"
    assert normalize_mode(None) == "chat"
    assert normalize_subject("DBMS") == "DBMS"
    assert normalize_subject("Unknown") is None
    assert normalize_subject(None) is None


@pytest.mark.parametrize("mode", list(STUDY_MODES.keys()))
def test_build_system_prompt_includes_mode_and_subject(mode):
    prompt = build_system_prompt(mode=mode, subject="Python")
    assert "Subject focus: Python" in prompt
    assert STUDY_MODES[mode]["instruction"] in prompt


def test_get_prompt_accepts_question_and_history():
    prompt = get_prompt(mode="study", subject="DSA")
    formatted = prompt.format_messages(
        question="Explain binary search.",
        history=[("human", "Hi"), ("ai", "Hello!")],
    )
    assert len(formatted) == 4
    assert "binary search" in formatted[-1].content.lower()


@pytest.mark.parametrize("bad_input", ["", "   ", "\n\t"])
def test_empty_question_raises_error(bad_input):
    with pytest.raises(StudyBuddyError) as exc:
        ask_question(bad_input, chain=FakeChain())
    assert exc.value.kind == "empty"


def test_overly_long_question_raises_error():
    with pytest.raises(StudyBuddyError) as exc:
        ask_question("a" * (MAX_QUESTION_LENGTH + 1), chain=FakeChain())
    assert exc.value.kind == "empty"


def test_history_excludes_errors_and_caps_length():
    raw = [
        {"role": "user", "content": f"q{i}"}
        for i in range(MAX_HISTORY_MESSAGES + 5)
    ]
    raw.append({"role": "assistant", "content": "error text", "error": True})
    converted = _to_history(raw)
    assert len(converted) <= MAX_HISTORY_MESSAGES
    assert all("error text" not in content for _, content in converted)


def test_ask_question_passes_payload_and_returns_trimmed_answer():
    chain = FakeChain(reply="  Python is a versatile language.  ")
    result = ask_question(
        "What is Python?",
        history=[{"role": "user", "content": "Hello"}, {"role": "assistant", "content": "Hi!"}],
        chain=chain,
        mode="eli5",
        subject="Python",
    )
    assert result == "Python is a versatile language."
    assert len(chain.calls) == 1
    assert chain.calls[0]["question"] == "What is Python?"


def test_empty_model_answer_raises_friendly_error():
    with pytest.raises(StudyBuddyError) as exc:
        ask_question("What is ML?", chain=FakeChain(reply="   "))
    assert exc.value.kind == "unknown"


@pytest.mark.parametrize(
    ("exc", "expected_kind"),
    [
        (Exception("API_KEY_INVALID: key rejected"), "invalid_key"),
        (Exception("429 RESOURCE_EXHAUSTED quota exceeded"), "rate_limit"),
        (Exception("404 model is not found"), "model"),
        (ConnectionError("failed to establish connection"), "network"),
        (TimeoutError("timed out"), "network"),
        (Exception("503 service unavailable"), "server"),
        (RuntimeError("totally unexpected boom"), "unknown"),
    ],
)
def test_classify_error_maps_provider_failures(exc, expected_kind):
    mapped = classify_error(exc)
    assert isinstance(mapped, StudyBuddyError)
    assert mapped.kind == expected_kind


def test_redact_strips_secret_api_keys(monkeypatch):
    secret = "AIzaSuperSecretKeyValue999"
    monkeypatch.setenv("GOOGLE_API_KEY", secret)
    cleaned = _redact(f"Request failed with key={secret}")
    assert secret not in cleaned
    assert "***REDACTED***" in cleaned


def test_all_subjects_have_expected_coverage():
    expected = {"Python", "Java", "C", "C++", "DBMS", "DSA", "OS", "CN", "AI/ML", "Mathematics"}
    assert expected.issubset(set(SUBJECT_OPTIONS))
