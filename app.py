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
    get_api_key,
    stream_question,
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

FOLLOW_UP_ACTIONS = [
    (
        "Simplify",
        "eli5",
        "Explain your previous answer even more simply with an everyday analogy.",
    ),
    (
        "Give example",
        "study",
        "Give me a concrete worked example based on your previous answer.",
    ),
    (
        "Quiz me",
        "quiz",
        "Create a quick 5-question MCQ quiz on the topic we just covered.",
    ),
    (
        "Short notes",
        "notes",
        "Turn your previous answer into concise exam revision notes.",
    ),
]

WELCOME_SUBTITLE = (
    "Answers stream in live as you ask. Switch between step-by-step explanations, "
    "revision notes, MCQs, beginner analogies, code walkthroughs, and interview prep anytime."
)


def init_state() -> None:
    """Initialize Streamlit session state keys safely."""
    defaults = {
        "messages": [],  # list[{"role", "content", "mode", "subject", "error"}]
        "pending_question": None,
        "pending_mode": None,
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
    """Return high-contrast, fully audited CSS for BOTH Dark and Light modes.

    Explicitly styles all native Streamlit widgets (sidebar, selectboxes,
    popovers, radio labels, chat input, expanders, code blocks, tables,
    scrollbars, and buttons) so zero split-brain contrast issues occur when
    toggling between dark and light themes.
    """
    if theme == "light":
        canvas = "#f8fafc"
        panel = "#ffffff"
        surface = "#ffffff"
        user_surface = "#f1f5f9"
        border = "#e2e8f0"
        border_strong = "#cbd5e1"
        text = "#0f172a"
        muted = "#475569"
        placeholder = "#64748b"
        accent = "#4f46e5"
        accent_hover = "#4338ca"
        hero_bg = "linear-gradient(135deg, #eef2ff 0%, #f0f9ff 60%, #ffffff 100%)"
        code_bg = "#f1f5f9"
        code_text = "#0f172a"
        inline_code_bg = "#e2e8f0"
        inline_code_text = "#312e81"
        link_color = "#4338ca"
        btn_bg = "#f8fafc"
        btn_hover_bg = "#eef2ff"
        btn_hover_text = "#312e81"
        input_bg = "#f8fafc"
        scroll_track = "#f1f5f9"
        scroll_thumb = "#cbd5e1"
        color_scheme = "light"
    else:
        canvas = "#090e1a"
        panel = "#111827"
        surface = "#111827"
        user_surface = "#172033"
        border = "#1f2937"
        border_strong = "#334155"
        text = "#f1f5f9"
        muted = "#cbd5e1"
        placeholder = "#94a3b8"
        accent = "#6366f1"
        accent_hover = "#4f46e5"
        hero_bg = "linear-gradient(135deg, #17203a 0%, #111c33 60%, #111827 100%)"
        code_bg = "#0b1221"
        code_text = "#e2e8f0"
        inline_code_bg = "#1e293b"
        inline_code_text = "#c7d2fe"
        link_color = "#93c5fd"
        btn_bg = "#172033"
        btn_hover_bg = "#1e293b"
        btn_hover_text = "#ffffff"
        input_bg = "#090e1a"
        scroll_track = "#090e1a"
        scroll_thumb = "#263349"
        color_scheme = "dark"

    raw_html = f"""
<style>
@import url('https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500;9..144,600;9..144,700&family=IBM+Plex+Mono:wght@400;500&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap');
:root {{
  color-scheme: {color_scheme};
}}
html, body, .stApp, [data-testid="stAppViewContainer"] {{
  font-family: "Plus Jakarta Sans", system-ui, -apple-system, sans-serif !important;
  background-color: {canvas} !important;
  background-image:
    radial-gradient(ellipse 70% 42% at 15% -6%, {"rgba(79,70,229,0.08)" if theme == "light" else "rgba(99,102,241,0.14)"}, transparent 65%),
    radial-gradient(ellipse 58% 36% at 88% -2%, {"rgba(14,165,233,0.07)" if theme == "light" else "rgba(56,189,248,0.09)"}, transparent 62%) !important;
  color: {text} !important;
}}

      /* Top header & bottom bar */
      [data-testid="stHeader"] {{
        background-color: {panel} !important;
        border-bottom: 1px solid {border};
      }}
      [data-testid="stHeader"] button,
      [data-testid="stHeader"] svg {{
        color: {text} !important;
      }}
      [data-testid="stBottom"] {{
        background-color: {panel} !important;
        border-top: 1px solid {border};
      }}
      [data-testid="stBottom"] > div,
      [data-testid="stBottomBlockContainer"] {{
        background-color: transparent !important;
      }}
      /* Alerts (warnings & errors) contrast */
      [data-testid="stAlert"] p,
      [data-testid="stAlert"] span {{
        color: {text} !important;
      }}

      /* Sidebar surfaces & text */
      [data-testid="stSidebar"],
      [data-testid="stSidebarContent"] {{
        background-color: {panel} !important;
        border-right: 1px solid {border};
        color: {text} !important;
      }}
      [data-testid="stSidebar"] h1 {{
        font-family: "Fraunces", Georgia, serif !important;
        letter-spacing: -0.02em;
      }}
      [data-testid="stSidebar"] h1,
      [data-testid="stSidebar"] h2,
      [data-testid="stSidebar"] h3,
      [data-testid="stSidebar"] p,
      [data-testid="stSidebar"] label,
      [data-testid="stSidebar"] span,
      [data-testid="stSidebar"] div[data-testid="stMarkdownContainer"] {{
        color: {text} !important;
      }}
      [data-testid="stSidebar"] [data-testid="stCaptionContainer"],
      [data-testid="stSidebar"] [data-testid="stCaptionContainer"] p {{
        color: {muted} !important;
      }}

      /* Selectboxes, popovers & radio buttons */
      [data-testid="stSelectbox"] > div > div,
      [data-baseweb="select"] > div {{
        background-color: {btn_bg} !important;
        color: {text} !important;
        border: 1px solid {border_strong} !important;
        border-radius: 11px !important;
      }}
      [data-baseweb="select"] span,
      [data-baseweb="select"] svg {{
        color: {text} !important;
        fill: {text} !important;
      }}
      [data-baseweb="popover"],
      [data-baseweb="popover"] ul,
      [role="listbox"] {{
        background-color: {panel} !important;
        border: 1px solid {border_strong} !important;
        color: {text} !important;
      }}
      [role="option"] {{
        background-color: {panel} !important;
        color: {text} !important;
      }}
      [role="option"]:hover,
      [role="option"][aria-selected="true"] {{
        background-color: {btn_hover_bg} !important;
        color: {btn_hover_text} !important;
      }}
      [data-testid="stRadio"] label p {{
        color: {text} !important;
      }}

      /* Main layout container */
      .block-container {{
        max-width: 900px;
        padding-top: 2rem;
        padding-bottom: 5.5rem;
      }}

      /* Editorial hero & metadata */
      .ssb-hero {{
        background: {hero_bg};
        border: 1px solid {border};
        border-radius: 24px;
        padding: 2.35rem 2.5rem;
        margin-bottom: 1.5rem;
        box-shadow: {"0 20px 48px -28px rgba(15,23,42,0.18)" if theme == "light" else "0 24px 60px -28px rgba(2,6,23,0.72)"};
      }}
      .ssb-hero-kicker {{
        font-size: 0.78rem;
        font-weight: 600;
        color: {accent};
        margin-bottom: 0.7rem;
      }}
      .ssb-hero h1 {{
        font-family: "Fraunces", Georgia, serif;
        margin: 0;
        font-size: 2.3rem;
        font-weight: 600;
        letter-spacing: -0.02em;
        color: {text};
        line-height: 1.16;
        text-wrap: balance;
      }}
      .ssb-hero p {{
        margin: 0.85rem 0 0;
        font-size: 1rem;
        line-height: 1.68;
        max-width: 56ch;
        color: {muted};
      }}
      .ssb-hero-meta {{
        margin-top: 1.25rem;
        font-size: 0.78rem;
        color: {muted};
      }}
      .ssb-meta {{
        font-size: 0.8rem;
        color: {muted};
        margin-bottom: 0.9rem;
        font-weight: 500;
      }}
      .ssb-meta strong {{
        color: {text};
      }}

      /* Chat bubbles & Markdown */
      [data-testid="stChatMessage"] {{
        background-color: {surface} !important;
        border: 1px solid {border} !important;
        border-radius: 18px;
        padding: 1.1rem 1.25rem;
        margin-bottom: 0.95rem;
        color: {text} !important;
        box-shadow: {"0 1px 2px rgba(15,23,42,0.04), 0 8px 24px -18px rgba(15,23,42,0.1)" if theme == "light" else "0 1px 2px rgba(0,0,0,0.28), 0 12px 30px -20px rgba(0,0,0,0.5)"};
      }}
      [data-testid="stChatMessage"]:has([data-testid="stChatMessageAvatarUser"]) {{
        background-color: {user_surface} !important;
        border-color: {border_strong} !important;
      }}
      [data-testid="stChatMessage"] p,
      [data-testid="stChatMessage"] li,
      [data-testid="stChatMessage"] span,
      [data-testid="stChatMessage"] td,
      [data-testid="stChatMessage"] blockquote {{
        color: {muted} !important;
        line-height: 1.68;
      }}
      [data-testid="stChatMessage"] h1,
      [data-testid="stChatMessage"] h2,
      [data-testid="stChatMessage"] h3,
      [data-testid="stChatMessage"] h4,
      [data-testid="stChatMessage"] strong,
      [data-testid="stChatMessage"] th {{
        color: {text} !important;
      }}
      [data-testid="stChatMessage"] a {{
        color: {link_color} !important;
      }}
      [data-testid="stChatMessage"] table {{
        border-collapse: collapse;
      }}
      [data-testid="stChatMessage"] th,
      [data-testid="stChatMessage"] td {{
        border: 1px solid {border_strong} !important;
        padding: 0.45rem 0.65rem !important;
      }}
      [data-testid="stChatMessage"] th {{
        background-color: {btn_bg} !important;
      }}
      [data-testid="stChatMessage"] :not(pre) > code {{
        background-color: {inline_code_bg} !important;
        color: {inline_code_text} !important;
        border-radius: 5px;
        padding: 0.12rem 0.36rem;
        font-size: 0.88em;
      }}
      [data-testid="stChatMessage"] pre,
      [data-testid="stChatMessage"] [data-testid="stCodeBlock"] {{
        background-color: {code_bg} !important;
        border: 1px solid {border_strong} !important;
        border-radius: 10px !important;
      }}
      [data-testid="stChatMessage"] pre code {{
        color: {code_text} !important;
        background: transparent !important;
      }}

      /* Expanders */
      [data-testid="stExpander"] {{
        border: 1px solid {border} !important;
        border-radius: 10px !important;
        background-color: {btn_bg} !important;
        margin-top: 0.6rem;
      }}
      [data-testid="stExpander"] summary,
      [data-testid="stExpander"] summary span,
      [data-testid="stExpander"] summary svg {{
        color: {text} !important;
      }}

      /* Chat input bar */
      [data-testid="stChatInput"] {{
        background-color: {input_bg} !important;
        border: 1px solid {border_strong} !important;
        border-radius: 14px !important;
      }}
      [data-testid="stChatInput"]:focus-within {{
        border-color: {accent} !important;
      }}
      [data-testid="stChatInput"] textarea {{
        color: {text} !important;
        background-color: transparent !important;
        caret-color: {accent} !important;
      }}
      [data-testid="stChatInput"] textarea::placeholder {{
        color: {placeholder} !important;
        opacity: 1 !important;
      }}
      [data-testid="stChatInput"] button {{
        background-color: {accent} !important;
        color: #ffffff !important;
        border-radius: 10px !important;
      }}
      [data-testid="stChatInput"] button:hover {{
        background-color: {accent_hover} !important;
      }}

      /* Buttons (secondary & primary) */
      .stButton > button {{
        background-color: {btn_bg} !important;
        color: {text} !important;
        border: 1px solid {border_strong} !important;
        border-radius: 10px !important;
        font-weight: 500 !important;
        transition: border-color 150ms ease, background-color 150ms ease, transform 120ms ease !important;
      }}
      .stButton > button p,
      .stButton > button span {{
        color: {text} !important;
      }}
      .stButton > button:hover {{
        background-color: {btn_hover_bg} !important;
        border-color: {accent} !important;
        color: {btn_hover_text} !important;
      }}
      .stButton > button:hover p,
      .stButton > button:hover span {{
        color: {btn_hover_text} !important;
      }}
      .stButton > button:active {{
        transform: scale(0.985);
      }}
      .stButton > button:disabled {{
        opacity: 0.45 !important;
      }}
      .stButton > button[kind="primary"] {{
        background-color: {accent} !important;
        border-color: {accent} !important;
        color: #ffffff !important;
      }}
      .stButton > button[kind="primary"] p,
      .stButton > button[kind="primary"] span {{
        color: #ffffff !important;
      }}
      .stButton > button[kind="primary"]:hover {{
        background-color: {accent_hover} !important;
      }}

      [data-testid="stSidebar"] .stButton button {{
        width: 100%;
        text-align: left;
      }}

      /* Dividers, captions, scrollbars */
      hr {{
        border-color: {border} !important;
      }}
      .ssb-footer {{
        text-align: center;
        color: {muted};
        font-size: 0.8rem;
        margin-top: 2rem;
        padding-top: 0.9rem;
        border-top: 1px solid {border};
      }}
      * {{
        scrollbar-width: thin;
        scrollbar-color: {scroll_thumb} {scroll_track};
      }}

      @media (max-width: 640px) {{
        .block-container {{
          padding-top: 1rem;
          padding-left: 0.85rem;
          padding-right: 0.85rem;
        }}
        .ssb-hero {{
          padding: 1.25rem;
        }}
        .ssb-hero h1 {{
          font-size: 1.5rem;
        }}
      }}
</style>
"""
    return "\n".join(line.strip() for line in raw_html.splitlines() if line.strip())


def queue_sample(question: str, mode: str | None = None) -> None:
    st.session_state.pending_question = question
    if mode and mode in STUDY_MODES:
        st.session_state.mode = mode
        st.session_state.mode_select = mode


def request_clear_chat() -> None:
    st.session_state.confirm_clear = True


def cancel_clear_chat() -> None:
    st.session_state.confirm_clear = False


def clear_chat() -> None:
    st.session_state.messages = []
    st.session_state.pending_question = None
    st.session_state.pending_mode = None
    st.session_state.confirm_clear = False
    st.session_state.is_generating = False


def main() -> None:
    init_state()
    if "mode_select" not in st.session_state:
        st.session_state.mode_select = st.session_state.mode
    if "subject_select" not in st.session_state:
        st.session_state.subject_select = st.session_state.subject

    st.html(get_theme_css(st.session_state.theme))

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
        if st.session_state.mode_select not in mode_keys:
            st.session_state.mode_select = "chat"
        selected_mode = st.selectbox(
            "Study mode",
            options=mode_keys,
            key="mode_select",
            format_func=lambda key: STUDY_MODES[key]["label"],
            help="Changes how Smart Study Buddy structures its answer.",
        )
        st.session_state.mode = selected_mode
        st.caption(STUDY_MODES[selected_mode]["description"])

        subject_choices = ["All subjects", *SUBJECT_OPTIONS]
        if st.session_state.subject_select not in subject_choices:
            st.session_state.subject_select = "All subjects"
        selected_subject = st.selectbox(
            "Subject focus",
            options=subject_choices,
            key="subject_select",
        )
        st.session_state.subject = selected_subject
        active_subject = (
            None if selected_subject == "All subjects" else selected_subject
        )

        st.divider()
        st.subheader("Sample questions")
        samples = (
            SUBJECT_STARTERS[active_subject] if active_subject else DEFAULT_SAMPLES
        )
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

    # Main content header context
    mode_meta = STUDY_MODES[st.session_state.mode]
    st.html(
        f'<div class="ssb-meta"><strong>{mode_meta["label"]}</strong> &middot; {st.session_state.subject}</div>'
    )

    # Check API key availability safely (never display the key itself)
    try:
        get_api_key()
    except StudyBuddyError as err:
        st.warning(err.message)

    # Empty state welcome hero
    if not st.session_state.messages:
        st.html(
            f'<div class="ssb-hero">'
            f'<div class="ssb-hero-kicker">Personal Study Companion</div>'
            f'<h1>What would you like to master today?</h1>'
            f'<p>{WELCOME_SUBTITLE}</p>'
            f'<div class="ssb-hero-meta">7 study modes &middot; 10 academic subjects &middot; Live streaming</div>'
            f'</div>'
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
                    key=f"hero_sample_{active_subject or 'all'}_{i}",
                    on_click=queue_sample,
                    args=(q,),
                    use_container_width=True,
                )

    # Render chat history
    total_messages = len(st.session_state.messages)
    for idx, msg in enumerate(st.session_state.messages):
        avatar = "🧑‍🎓" if msg["role"] == "user" else "🎓"
        with st.chat_message(msg["role"], avatar=avatar):
            if msg.get("error"):
                st.error(msg["content"])
                if msg.get("retry_question"):
                    st.button(
                        "Retry question",
                        key=f"retry_{idx}",
                        on_click=queue_sample,
                        args=(msg["retry_question"], msg.get("mode")),
                    )
            else:
                st.markdown(msg["content"])
                if msg["role"] == "assistant":
                    with st.expander("Copy-friendly answer", expanded=False):
                        st.code(msg["content"], language="markdown")
                    if idx == total_messages - 1:
                        cols = st.columns(len(FOLLOW_UP_ACTIONS))
                        for col, (label, f_mode, f_prompt) in zip(
                            cols, FOLLOW_UP_ACTIONS
                        ):
                            with col:
                                st.button(
                                    label,
                                    key=f"followup_{idx}_{f_mode}",
                                    on_click=queue_sample,
                                    args=(f_prompt, f_mode),
                                    use_container_width=True,
                                )

    typed = st.chat_input(
        mode_meta["placeholder"],
        max_chars=MAX_QUESTION_LENGTH,
    )
    queued_question = st.session_state.pending_question
    queued_mode = st.session_state.pending_mode
    question = queued_question or typed
    st.session_state.pending_question = None
    st.session_state.pending_mode = None

    if queued_mode and queued_mode in STUDY_MODES:
        st.session_state.mode = queued_mode
        mode_meta = STUDY_MODES[queued_mode]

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
                try:
                    streamed_answer = st.write_stream(
                        stream_question(
                            question,
                            history=history,
                            mode=st.session_state.mode,
                            subject=active_subject,
                        )
                    )
                    final_text = str(streamed_answer or "").strip()
                    if not final_text:
                        raise StudyBuddyError(
                            "The model returned an empty answer. Please rephrase your question and try again.",
                            kind="unknown",
                        )
                    st.session_state.messages.append(
                        {
                            "role": "assistant",
                            "content": final_text,
                            "mode": st.session_state.mode,
                            "subject": active_subject,
                        }
                    )
                    st.session_state.is_generating = False
                    st.rerun()
                except StudyBuddyError as err:
                    st.error(err.message)
                    st.session_state.messages.append(
                        {
                            "role": "assistant",
                            "content": err.message,
                            "mode": st.session_state.mode,
                            "subject": active_subject,
                            "error": True,
                            "retry_question": question,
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
                            "retry_question": question,
                        }
                    )
                finally:
                    st.session_state.is_generating = False

    st.html(
        '<div class="ssb-footer">Smart Study Buddy &middot; Python, LangChain &amp; Google Gemini</div>'
    )


if __name__ == "__main__":
    main()
