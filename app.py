"""Smart Study Buddy - AI Study Assistant (Streamlit UI, Render-ready).

Run locally:
    streamlit run app.py

Run on Render:
    streamlit run app.py --server.port $PORT --server.address 0.0.0.0 --server.headless true
"""

from __future__ import annotations

import streamlit as st

from chatbot.assistant import (
    MAX_QUESTION_LENGTH,
    STUDY_MODES,
    SUBJECT_OPTIONS,
    SUBJECT_STARTERS,
    StudyBuddyError,
    ask_question,
    get_api_key,
)

st.set_page_config(
    page_title="Smart Study Buddy",
    page_icon="🎓",
    layout="wide",
    initial_sidebar_state="expanded",
)

DEFAULT_SAMPLES = [
    "What is Python and why is it used?",
    "Explain Object-Oriented Programming with an example.",
    "What is Machine Learning?",
    "Explain the difference between AI and ML.",
    "What is a database and why do we need it?",
]

WELCOME_SUBTITLE = (
    "Ask any academic question, switch to step-by-step explanations, turn topics into "
    "revision notes, generate practice quizzes, or break down code line by line."
)


def init_state() -> None:
    """Initialize Streamlit session state keys safely."""
    defaults = {
        "messages": [],  # list[{"role", "content", "mode", "subject", "error"}]
        "pending_question": None,
        "mode": "chat",
        "subject": "All subjects",
        "theme": "dark",
        "confirm_clear": False,
        "is_generating": False,
    }
    for key, value in defaults.items():
        if key not in st.session_state:
            st.session_state[key] = value


def get_theme_css(theme: str) -> str:
    """Return clean responsive CSS for dark or light mode."""
    if theme == "light":
        bg = "#f8fafc"
        panel = "#ffffff"
        surface = "#ffffff"
        border = "#e2e8f0"
        text = "#0f172a"
        muted = "#475569"
        hero_bg = "linear-gradient(135deg, #eef2ff 0%, #f0f9ff 60%, #ffffff 100%)"
        code_bg = "#f1f5f9"
    else:
        bg = "#0b1120"
        panel = "#0f172a"
        surface = "#111a2e"
        border = "#1e293b"
        text = "#f1f5f9"
        muted = "#94a3b8"
        hero_bg = "linear-gradient(135deg, #172038 0%, #111c33 60%, #0f172a 100%)"
        code_bg = "#0a0f1c"

    return f"""
    <style>
      .stApp {{
        background-color: {bg};
        color: {text};
      }}
      [data-testid="stSidebar"] {{
        background-color: {panel};
        border-right: 1px solid {border};
      }}
      .block-container {{
        max-width: 900px;
        padding-top: 2rem;
        padding-bottom: 5rem;
      }}
      .ssb-hero {{
        background: {hero_bg};
        border: 1px solid {border};
        border-radius: 18px;
        padding: 1.75rem 2rem;
        margin-bottom: 1.25rem;
      }}
      .ssb-hero h1 {{
        margin: 0;
        font-size: 2rem;
        font-weight: 700;
        letter-spacing: -0.02em;
        color: {text};
      }}
      .ssb-hero p {{
        margin: 0.55rem 0 0;
        font-size: 1rem;
        line-height: 1.6;
        color: {muted};
      }}
      .ssb-meta {{
        font-size: 0.78rem;
        color: {muted};
        margin-bottom: 0.75rem;
      }}
      [data-testid="stChatMessage"] {{
        background-color: {surface};
        border: 1px solid {border};
        border-radius: 14px;
        padding: 0.9rem 1.1rem;
        margin-bottom: 0.75rem;
      }}
      [data-testid="stChatMessage"] pre {{
        background-color: {code_bg};
        border: 1px solid {border};
        border-radius: 10px;
      }}
      [data-testid="stSidebar"] .stButton button {{
        width: 100%;
        text-align: left;
        border-radius: 10px;
        border: 1px solid {border};
        transition: border-color 150ms ease, background-color 150ms ease;
      }}
      [data-testid="stSidebar"] .stButton button:hover {{
        border-color: #6366f1;
      }}
      .ssb-footer {{
        text-align: center;
        color: {muted};
        font-size: 0.82rem;
        margin-top: 2rem;
        padding-top: 0.9rem;
        border-top: 1px solid {border};
      }}
      @media (max-width: 640px) {{
        .block-container {{
          padding-top: 1rem;
          padding-left: 0.85rem;
          padding-right: 0.85rem;
        }}
        .ssb-hero {{
          padding: 1.25rem 1.25rem;
        }}
        .ssb-hero h1 {{
          font-size: 1.55rem;
        }}
      }}
    </style>
    """


def queue_sample(question: str) -> None:
    st.session_state.pending_question = question


def request_clear_chat() -> None:
    st.session_state.confirm_clear = True


def cancel_clear_chat() -> None:
    st.session_state.confirm_clear = False


def clear_chat() -> None:
    st.session_state.messages = []
    st.session_state.pending_question = None
    st.session_state.confirm_clear = False
    st.session_state.is_generating = False


def main() -> None:
    init_state()
    st.markdown(get_theme_css(st.session_state.theme), unsafe_allow_html=True)

    # Sidebar controls
    with st.sidebar:
        st.title("Smart Study Buddy")
        st.caption("AI Study Assistant powered by LangChain & Gemini")

        theme_choice = st.radio(
            "Appearance",
            options=["dark", "light"],
            index=0 if st.session_state.theme == "dark" else 1,
            format_func=lambda val: "Dark theme" if val == "dark" else "Light theme",
            horizontal=True,
        )
        if theme_choice != st.session_state.theme:
            st.session_state.theme = theme_choice
            st.rerun()

        st.divider()

        mode_keys = list(STUDY_MODES.keys())
        selected_mode = st.selectbox(
            "Study mode",
            options=mode_keys,
            index=mode_keys.index(st.session_state.mode),
            format_func=lambda key: STUDY_MODES[key]["label"],
            help="Changes how Smart Study Buddy structures its answer.",
        )
        st.session_state.mode = selected_mode
        st.caption(STUDY_MODES[selected_mode]["description"])

        subject_choices = ["All subjects", *SUBJECT_OPTIONS]
        selected_subject = st.selectbox(
            "Subject focus",
            options=subject_choices,
            index=subject_choices.index(st.session_state.subject),
        )
        st.session_state.subject = selected_subject
        active_subject = None if selected_subject == "All subjects" else selected_subject

        st.divider()
        st.subheader("Sample questions")
        samples = SUBJECT_STARTERS[active_subject] if active_subject else DEFAULT_SAMPLES
        for idx, sample in enumerate(samples):
            st.button(
                sample,
                key=f"sample_{active_subject or 'all'}_{idx}",
                on_click=queue_sample,
                args=(sample,),
                use_container_width=True,
            )

        st.divider()
        if st.session_state.confirm_clear:
            st.warning("Clear all messages in this session?")
            col_yes, col_no = st.columns(2)
            with col_yes:
                st.button(
                    "Confirm clear",
                    type="primary",
                    on_click=clear_chat,
                    use_container_width=True,
                )
            with col_no:
                st.button(
                    "Cancel",
                    on_click=cancel_clear_chat,
                    use_container_width=True,
                )
        else:
            st.button(
                "Clear chat",
                on_click=request_clear_chat,
                disabled=len(st.session_state.messages) == 0,
                use_container_width=True,
            )

        st.caption("Built with Python · LangChain · Google Gemini")

    # Main content
    mode_meta = STUDY_MODES[st.session_state.mode]
    st.markdown(
        f'<div class="ssb-meta">{mode_meta["label"]} · {st.session_state.subject}</div>',
        unsafe_allow_html=True,
    )

    # Check API key availability safely (never display the key itself)
    try:
        get_api_key()
    except StudyBuddyError as err:
        st.warning(err.message)

    # Empty state welcome hero
    if not st.session_state.messages:
        st.markdown(
            f"""
            <div class="ssb-hero">
              <h1>What would you like to study today?</h1>
              <p>{WELCOME_SUBTITLE}</p>
            </div>
            """,
            unsafe_allow_html=True,
        )
        col1, col2 = st.columns(2)
        preview_samples = (
            SUBJECT_STARTERS[active_subject][:4]
            if active_subject
            else DEFAULT_SAMPLES[:4]
        )
        for i, q in enumerate(preview_samples):
            target = col1 if i % 2 == 0 else col2
            with target:
                st.button(
                    q,
                    key=f"hero_sample_{i}",
                    on_click=queue_sample,
                    args=(q,),
                    use_container_width=True,
                )

    # Render chat history
    for msg in st.session_state.messages:
        avatar = "🧑‍🎓" if msg["role"] == "user" else "🎓"
        with st.chat_message(msg["role"], avatar=avatar):
            if msg.get("error"):
                st.error(msg["content"])
            else:
                st.markdown(msg["content"])
                if msg["role"] == "assistant":
                    with st.expander("Copy-friendly answer", expanded=False):
                        st.code(msg["content"], language="markdown")

    typed = st.chat_input(
        mode_meta["placeholder"],
        max_chars=MAX_QUESTION_LENGTH,
    )
    question = st.session_state.pending_question or typed
    st.session_state.pending_question = None

    if question is not None and not st.session_state.is_generating:
        if not question.strip():
            st.warning("Please type a question before sending.")
        else:
            st.session_state.is_generating = True
            history = [m for m in st.session_state.messages if not m.get("error")]

            st.session_state.messages.append(
                {
                    "role": "user",
                    "content": question,
                    "mode": st.session_state.mode,
                    "subject": active_subject,
                }
            )
            with st.chat_message("user", avatar="🧑‍🎓"):
                st.markdown(question)

            with st.chat_message("assistant", avatar="🎓"):
                with st.spinner(
                    f"Preparing your {mode_meta['label'].lower()} response..."
                ):
                    try:
                        answer = ask_question(
                            question,
                            history=history,
                            mode=st.session_state.mode,
                            subject=active_subject,
                        )
                        st.markdown(answer)
                        with st.expander("Copy-friendly answer", expanded=False):
                            st.code(answer, language="markdown")
                        st.session_state.messages.append(
                            {
                                "role": "assistant",
                                "content": answer,
                                "mode": st.session_state.mode,
                                "subject": active_subject,
                            }
                        )
                    except StudyBuddyError as err:
                        st.error(err.message)
                        st.session_state.messages.append(
                            {
                                "role": "assistant",
                                "content": err.message,
                                "mode": st.session_state.mode,
                                "subject": active_subject,
                                "error": True,
                            }
                        )
                    except Exception:
                        msg = "Unexpected error. Please try again."
                        st.error(msg)
                        st.session_state.messages.append(
                            {
                                "role": "assistant",
                                "content": msg,
                                "mode": st.session_state.mode,
                                "subject": active_subject,
                                "error": True,
                            }
                        )
                    finally:
                        st.session_state.is_generating = False

    st.markdown(
        '<div class="ssb-footer">Smart Study Buddy · Python, LangChain &amp; Google Gemini</div>',
        unsafe_allow_html=True,
    )


if __name__ == "__main__":
    main()
