"""Offline Streamlit UI tests using AppTest (no API key or network required)."""

from __future__ import annotations

from unittest.mock import patch

import pytest

AppTest = pytest.importorskip("streamlit.testing.v1").AppTest


def _fake_stream(text: str):
    def _gen(*_args, **_kwargs):
        yield text

    return _gen


def test_app_renders_empty_state_without_api_key(monkeypatch):
    monkeypatch.delenv("GOOGLE_API_KEY", raising=False)
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    at = AppTest.from_file("app.py").run()
    assert not at.exception
    assert len(at.warning) >= 1


def test_app_handles_sample_question_submission(monkeypatch):
    monkeypatch.setenv("GOOGLE_API_KEY", "AIzaFakeTestKeyForOfflineUI")
    with patch(
        "app.stream_question",
        side_effect=_fake_stream("Mocked offline reply for UI test"),
    ):
        at = AppTest.from_file("app.py").run()
        assert not at.exception
        at.chat_input[0].set_value("What is Python?").run()
        assert not at.exception
        assert len(at.session_state["messages"]) == 2
        assert at.session_state["messages"][1]["role"] == "assistant"


def test_clear_chat_confirmation_flow(monkeypatch):
    monkeypatch.setenv("GOOGLE_API_KEY", "AIzaFakeTestKeyForOfflineUI")
    with patch("app.stream_question", side_effect=_fake_stream("Answer")):
        at = AppTest.from_file("app.py").run()
        at.chat_input[0].set_value("Explain DBMS").run()
        assert len(at.session_state["messages"]) == 2

        clear_btn = next(b for b in at.sidebar.button if b.label == "Clear chat")
        clear_btn.click().run()
        assert at.session_state["confirm_clear"] is True

        confirm_btn = next(
            b for b in at.sidebar.button if b.label == "Confirm clear"
        )
        confirm_btn.click().run()
        assert at.session_state["messages"] == []
        assert at.session_state["confirm_clear"] is False
