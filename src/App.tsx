import { useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent, KeyboardEvent } from "react";
import {
  AlertCircle,
  ArrowUp,
  ArrowUpRight,
  BookOpen,
  Briefcase,
  Check,
  Code2,
  Copy,
  FileText,
  GraduationCap,
  HelpCircle,
  Lightbulb,
  Menu,
  MessageSquare,
  Moon,
  PanelLeftClose,
  RotateCcw,
  Square,
  Sun,
  Trash2,
  User,
  X,
} from "lucide-react";
import heroStudyImg from "./assets/images/hero_study_editorial_1797818566261.jpg";
import { MarkdownContent } from "./components/MarkdownContent.tsx";
import {
  DEFAULT_SAMPLE_QUESTIONS,
  MAX_QUESTION_LENGTH,
  STUDY_MODES,
  SUBJECTS,
  SUBJECT_STARTERS,
} from "./data/studyConfig.ts";
import type { StudyModeId, SubjectName } from "./data/studyConfig.ts";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: string;
  mode: StudyModeId;
  subject: SubjectName | null;
  error?: boolean;
  streaming?: boolean;
  retryQuestion?: string;
}

const STORAGE_MESSAGES_KEY = "ssb_session_messages_v2";
const STORAGE_SESSION_KEY = "ssb_session_id_v2";
const STORAGE_THEME_KEY = "ssb_theme_v2";

const FOLLOW_UP_ACTIONS: Array<{
  label: string;
  mode: StudyModeId;
  prompt: string;
}> = [
  {
    label: "Simplify",
    mode: "eli5",
    prompt:
      "Explain your previous answer even more simply with an everyday analogy.",
  },
  {
    label: "Give example",
    mode: "study",
    prompt: "Give me a concrete worked example based on your previous answer.",
  },
  {
    label: "Quiz me",
    mode: "quiz",
    prompt: "Create a quick 5-question MCQ quiz on the topic we just covered.",
  },
  {
    label: "Short notes",
    mode: "notes",
    prompt: "Turn your previous answer into concise exam revision notes.",
  },
];

function makeId(): string {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function formatTime(): string {
  return new Date().toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function loadSessionMessages(): ChatMessage[] {
  try {
    const raw = sessionStorage.getItem(STORAGE_MESSAGES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.map((m) => ({ ...m, streaming: false }))
      : [];
  } catch {
    return [];
  }
}

function loadSessionId(): string {
  try {
    const existing = sessionStorage.getItem(STORAGE_SESSION_KEY);
    if (existing) return existing;
    const created = makeId();
    sessionStorage.setItem(STORAGE_SESSION_KEY, created);
    return created;
  } catch {
    return makeId();
  }
}

function loadInitialTheme(): "dark" | "light" {
  try {
    const saved = localStorage.getItem(STORAGE_THEME_KEY);
    if (saved === "light" || saved === "dark") return saved;
  } catch {
    // Ignore storage access errors
  }
  return "dark";
}

function ModeIcon({ id, className }: { id: StudyModeId; className?: string }) {
  switch (id) {
    case "chat":
      return <MessageSquare className={className} />;
    case "study":
      return <BookOpen className={className} />;
    case "notes":
      return <FileText className={className} />;
    case "quiz":
      return <HelpCircle className={className} />;
    case "eli5":
      return <Lightbulb className={className} />;
    case "code":
      return <Code2 className={className} />;
    case "interview":
      return <Briefcase className={className} />;
  }
}

function getModeLabel(id: StudyModeId): string {
  return STUDY_MODES.find((m) => m.id === id)?.label ?? "General Chat";
}

export default function App() {
  const [theme, setTheme] = useState<"dark" | "light">(loadInitialTheme);
  const [messages, setMessages] = useState<ChatMessage[]>(loadSessionMessages);
  const [input, setInput] = useState("");
  const [mode, setMode] = useState<StudyModeId>("chat");
  const [subject, setSubject] = useState<SubjectName | null>(null);
  const [loading, setLoading] = useState(false);
  const [warning, setWarning] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(() =>
    typeof window !== "undefined" ? window.innerWidth >= 1024 : true
  );

  const sessionIdRef = useRef<string>(loadSessionId());
  const inFlightRef = useRef<boolean>(false);
  const abortControllerRef = useRef<AbortController | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);

  const activeMode = useMemo(
    () => STUDY_MODES.find((m) => m.id === mode) ?? STUDY_MODES[0],
    [mode]
  );

  const starterQuestions = useMemo(
    () =>
      subject ? SUBJECT_STARTERS[subject] : DEFAULT_SAMPLE_QUESTIONS.slice(0, 4),
    [subject]
  );

  const lastMessageId = messages[messages.length - 1]?.id;

  useEffect(() => {
    const root = document.documentElement;
    if (theme === "dark") {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
    try {
      localStorage.setItem(STORAGE_THEME_KEY, theme);
    } catch {
      // Ignore storage access errors
    }
  }, [theme]);

  useEffect(() => {
    try {
      const toStore = messages
        .filter((m) => !(m.streaming && !m.content))
        .map((m) => ({ ...m, streaming: false }));
      sessionStorage.setItem(STORAGE_MESSAGES_KEY, JSON.stringify(toStore));
    } catch {
      // Ignore storage access errors
    }
  }, [messages]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({
      behavior: loading ? "auto" : "smooth",
    });
  }, [messages.length, loading, messages[messages.length - 1]?.content]);

  useEffect(() => {
    if (!inputRef.current) return;
    inputRef.current.style.height = "auto";
    inputRef.current.style.height = `${Math.min(
      inputRef.current.scrollHeight,
      160
    )}px`;
  }, [input]);

  useEffect(() => {
    function onGlobalKeyDown(e: globalThis.KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        inputRef.current?.focus();
      }
    }
    window.addEventListener("keydown", onGlobalKeyDown);
    return () => window.removeEventListener("keydown", onGlobalKeyDown);
  }, []);

  function stopStreaming(): void {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
  }

  async function sendQuestion(
    rawQuestion: string,
    overrideMode?: StudyModeId,
    overrideSubject?: SubjectName | null
  ): Promise<void> {
    if (inFlightRef.current || loading) return;

    const question = rawQuestion.trim();
    if (!question) {
      setWarning("Please type a question before sending.");
      inputRef.current?.focus();
      return;
    }
    if (question.length > MAX_QUESTION_LENGTH) {
      setWarning(
        `Your question is too long (max ${MAX_QUESTION_LENGTH} characters). Please shorten it.`
      );
      return;
    }

    const requestMode = overrideMode ?? mode;
    const requestSubject =
      overrideSubject !== undefined ? overrideSubject : subject;

    if (overrideMode) {
      setMode(overrideMode);
    }

    setWarning(null);
    setConfirmClear(false);
    setInput("");
    inFlightRef.current = true;
    setLoading(true);

    const history = messages
      .filter((m) => !m.error && !m.streaming && m.content.trim().length > 0)
      .map((m) => ({ role: m.role, content: m.content }));

    const userMessage: ChatMessage = {
      id: makeId(),
      role: "user",
      content: question,
      timestamp: formatTime(),
      mode: requestMode,
      subject: requestSubject,
    };

    const assistantId = makeId();
    const placeholderMessage: ChatMessage = {
      id: assistantId,
      role: "assistant",
      content: "",
      timestamp: formatTime(),
      mode: requestMode,
      subject: requestSubject,
      streaming: true,
    };

    setMessages((prev) => [...prev, userMessage, placeholderMessage]);

    const controller = new AbortController();
    abortControllerRef.current = controller;
    let accumulated = "";

    try {
      const response = await fetch("/api/chat/stream", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          question,
          history,
          sessionId: sessionIdRef.current,
          mode: requestMode,
          subject: requestSubject,
        }),
      });

      if (!response.ok || !response.body) {
        const errData = (await response.json().catch(() => ({}))) as {
          error?: string;
        };
        throw new Error(
          errData.error ||
            "Something went wrong while generating the answer. Please try again."
        );
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let streamError: string | null = null;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const parts = buffer.split("\n\n");
        buffer = parts.pop() ?? "";

        for (const chunk of parts) {
          const line = chunk.trim();
          if (!line.startsWith("data:")) continue;
          const jsonText = line.slice(5).trim();
          if (!jsonText) continue;

          try {
            const event = JSON.parse(jsonText) as {
              type?: string;
              text?: string;
              answer?: string;
              error?: string;
            };
            if (event.type === "delta" && event.text) {
              accumulated += event.text;
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantId
                    ? { ...m, content: accumulated, streaming: true }
                    : m
                )
              );
            } else if (event.type === "done") {
              const finalText = (event.answer ?? accumulated).trim();
              accumulated = finalText;
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantId
                    ? { ...m, content: finalText, streaming: false }
                    : m
                )
              );
            } else if (event.type === "error") {
              streamError =
                event.error ||
                "Something went wrong while generating the answer. Please try again.";
            }
          } catch {
            // Skip malformed SSE chunks
          }
        }
      }

      if (streamError) {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId
              ? {
                  ...m,
                  content: streamError as string,
                  error: true,
                  streaming: false,
                  retryQuestion: question,
                }
              : m
          )
        );
      } else if (!accumulated.trim()) {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId
              ? {
                  ...m,
                  content:
                    "The model returned an empty answer. Please rephrase your question and try again.",
                  error: true,
                  streaming: false,
                  retryQuestion: question,
                }
              : m
          )
        );
      } else {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId
              ? { ...m, content: accumulated.trim(), streaming: false }
              : m
          )
        );
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        setMessages((prev) => {
          if (!accumulated.trim()) {
            return prev.filter((m) => m.id !== assistantId);
          }
          return prev.map((m) =>
            m.id === assistantId
              ? { ...m, content: accumulated.trim(), streaming: false }
              : m
          );
        });
      } else {
        const msg =
          err instanceof Error && err.message
            ? err.message
            : "Could not reach the Gemini service. Please check your internet connection and try again.";
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId
              ? {
                  ...m,
                  content: msg,
                  error: true,
                  streaming: false,
                  retryQuestion: question,
                }
              : m
          )
        );
      }
    } finally {
      abortControllerRef.current = null;
      inFlightRef.current = false;
      setLoading(false);
      inputRef.current?.focus();
    }
  }

  function handleRetry(msg: ChatMessage): void {
    if (!msg.retryQuestion || loading) return;
    void sendQuestion(msg.retryQuestion, msg.mode, msg.subject);
  }

  function handleClearChatConfirmed(): void {
    stopStreaming();
    const oldSessionId = sessionIdRef.current;
    const nextSessionId = makeId();
    sessionIdRef.current = nextSessionId;
    try {
      sessionStorage.setItem(STORAGE_SESSION_KEY, nextSessionId);
      sessionStorage.removeItem(STORAGE_MESSAGES_KEY);
    } catch {
      // Ignore storage access errors
    }
    setMessages([]);
    setWarning(null);
    setInput("");
    setConfirmClear(false);
    void fetch("/api/chat/clear", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sessionId: oldSessionId }),
    }).catch(() => {});
  }

  async function handleCopyAnswer(msg: ChatMessage): Promise<void> {
    try {
      await navigator.clipboard.writeText(msg.content);
      setCopiedId(msg.id);
      window.setTimeout(() => {
        setCopiedId((current) => (current === msg.id ? null : current));
      }, 1800);
    } catch {
      setCopiedId(null);
    }
  }

  function handleSubmit(e: FormEvent): void {
    e.preventDefault();
    void sendQuestion(input);
  }

  function handleKeyDown(e: KeyboardEvent<HTMLTextAreaElement>): void {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void sendQuestion(input);
    }
  }

  function handleSelectStarter(question: string): void {
    if (typeof window !== "undefined" && window.innerWidth < 1024) {
      setSidebarOpen(false);
    }
    void sendQuestion(question);
  }

  function toggleSubject(name: SubjectName): void {
    setSubject((prev) => (prev === name ? null : name));
  }

  return (
    <div className="canvas-atmosphere flex h-screen w-full overflow-hidden text-slate-900 dark:text-slate-100">
      {/* Mobile backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-20 bg-slate-950/55 backdrop-blur-[2px] lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-30 flex w-[292px] shrink-0 flex-col border-r border-slate-200/90 bg-white/95 backdrop-blur-md transition-transform duration-200 dark:border-slate-800/90 dark:bg-[#0e1525]/95 lg:static lg:translate-x-0 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full lg:hidden"
        }`}
        aria-label="Study controls sidebar"
      >
        <div className="flex h-15 shrink-0 items-center justify-between border-b border-slate-200/80 px-4 dark:border-slate-800/80">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-8.5 w-8.5 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
              <GraduationCap className="h-4.5 w-4.5" />
            </div>
            <span className="font-display truncate text-[1.02rem] font-semibold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0">
              Study Workspace
            </span>
          </div>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            aria-label="Collapse sidebar"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-950 focus-visible:outline-2 focus-visible:outline-indigo-500 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <PanelLeftClose className="h-4.5 w-4.5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-5">
          {/* Study Modes */}
          <section className="mb-7">
            <h2 className="mb-2.5 px-1 text-xs font-semibold text-slate-600 dark:text-slate-300">
              Study mode
            </h2>
            <div className="space-y-1">
              {STUDY_MODES.map((item) => {
                const active = item.id === mode;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setMode(item.id)}
                    className={`flex w-full cursor-pointer items-start gap-2.5 rounded-xl border px-3 py-2.5 text-left transition-all duration-150 focus-visible:outline-2 focus-visible:outline-indigo-500 active:scale-[0.99] ${
                      active
                        ? "border-indigo-200 bg-indigo-50/90 text-indigo-900 dark:border-indigo-400/35 dark:bg-indigo-500/15 dark:text-indigo-100"
                        : "border-transparent text-slate-700 hover:bg-slate-100/90 dark:text-slate-200 dark:hover:bg-slate-800/75"
                    }`}
                  >
                    <ModeIcon
                      id={item.id}
                      className={`mt-0.5 h-4 w-4 shrink-0 ${
                        active
                          ? "text-indigo-600 dark:text-indigo-300"
                          : "text-slate-500 dark:text-slate-400"
                      }`}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[0.86rem] font-semibold">
                        {item.label}
                      </span>
                      <span
                        className={`block truncate text-xs ${
                          active
                            ? "text-indigo-800/80 dark:text-indigo-200/80"
                            : "text-slate-500 dark:text-slate-400"
                        }`}
                      >
                        {item.description}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Subject Focus */}
          <section className="mb-7">
            <div className="mb-2.5 flex items-center justify-between px-1">
              <h2 className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Subject focus
              </h2>
              {subject && (
                <button
                  type="button"
                  onClick={() => setSubject(null)}
                  className="cursor-pointer text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-300 whitespace-nowrap shrink-0"
                >
                  Reset
                </button>
              )}
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {SUBJECTS.map((name) => {
                const active = subject === name;
                return (
                  <button
                    key={name}
                    type="button"
                    onClick={() => toggleSubject(name)}
                    className={`cursor-pointer truncate rounded-lg border px-2.5 py-2 text-left text-xs font-medium transition-all duration-150 focus-visible:outline-2 focus-visible:outline-indigo-500 active:scale-[0.98] ${
                      active
                        ? "border-indigo-600 bg-indigo-600 text-white shadow-sm dark:border-indigo-500 dark:bg-indigo-500 dark:text-white"
                        : "border-slate-200 bg-slate-50/90 text-slate-700 hover:border-slate-300 hover:bg-slate-100 dark:border-slate-700/90 dark:bg-slate-800/60 dark:text-slate-200 dark:hover:border-slate-600 dark:hover:bg-slate-800"
                    }`}
                  >
                    {name}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Quick prompts */}
          <section>
            <h2 className="mb-2 px-1 text-xs font-semibold text-slate-600 dark:text-slate-300">
              Suggested questions
            </h2>
            <div className="space-y-1">
              {starterQuestions.map((q) => (
                <button
                  key={q}
                  type="button"
                  disabled={loading}
                  onClick={() => handleSelectStarter(q)}
                  className="w-full cursor-pointer rounded-lg px-2.5 py-2 text-left text-xs leading-snug text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-950 disabled:cursor-not-allowed disabled:opacity-50 dark:text-slate-300 dark:hover:bg-slate-800/90 dark:hover:text-white"
                >
                  {q}
                </button>
              ))}
            </div>
          </section>
        </div>

        {/* Sidebar footer */}
        <div className="shrink-0 border-t border-slate-200/80 p-4 dark:border-slate-800/80">
          {confirmClear ? (
            <div className="space-y-2.5">
              <p className="text-xs font-medium text-slate-800 dark:text-slate-200">
                Clear all messages in this session?
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleClearChatConfirmed}
                  className="flex-1 cursor-pointer rounded-lg bg-red-600 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-red-700 active:scale-[0.98] whitespace-nowrap"
                >
                  Confirm clear
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="flex cursor-pointer items-center justify-center rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap"
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              disabled={messages.length === 0 || loading}
              onClick={() => setConfirmClear(true)}
              className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 transition-colors hover:border-red-300 hover:bg-red-50 hover:text-red-700 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200 dark:hover:border-red-500/40 dark:hover:bg-red-950/50 dark:hover:text-red-200 whitespace-nowrap"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Clear chat</span>
            </button>
          )}
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Clean top bar */}
        <header className="flex h-15 shrink-0 items-center justify-between gap-4 border-b border-slate-200/75 bg-white/80 px-5 backdrop-blur-md dark:border-slate-800/75 dark:bg-[#0c1322]/80">
          <div className="flex min-w-0 items-center gap-3">
            {!sidebarOpen && (
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                aria-label="Open sidebar"
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-950 focus-visible:outline-2 focus-visible:outline-indigo-500 dark:text-slate-200 dark:hover:bg-slate-800 dark:hover:text-white"
              >
                <Menu className="h-5 w-5" />
              </button>
            )}
            <span className="font-display truncate text-lg font-semibold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0">
              Smart Study Buddy
            </span>
          </div>

          <button
            type="button"
            onClick={() =>
              setTheme((prev) => (prev === "dark" ? "light" : "dark"))
            }
            aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
            className="flex h-9 cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition-all hover:border-slate-300 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-indigo-500 active:scale-[0.98] dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-100 dark:hover:border-slate-600 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            {theme === "dark" ? (
              <>
                <Sun className="h-4 w-4 text-amber-300" />
                <span className="hidden sm:inline">Light</span>
              </>
            ) : (
              <>
                <Moon className="h-4 w-4 text-indigo-600" />
                <span className="hidden sm:inline">Dark</span>
              </>
            )}
          </button>
        </header>

        {/* Main Scroll Area */}
        <main className="flex-1 overflow-y-auto px-4 py-7 sm:px-7">
          <div className="mx-auto w-full max-w-[920px]">
            {/* Unboxed metadata context line */}
            <div className="mb-5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-slate-900 dark:text-slate-100">
                  {activeMode.label}
                </span>
                <span aria-hidden="true">·</span>
                <span>{subject ?? "All subjects"}</span>
                {messages.length > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">
                      {messages.filter((m) => !m.error).length} messages
                    </span>
                  </>
                )}
              </div>
              {warning && (
                <button
                  type="button"
                  onClick={() => setWarning(null)}
                  className="flex cursor-pointer items-center gap-1 font-medium text-amber-800 hover:underline dark:text-amber-300"
                >
                  <span>Dismiss</span>
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {warning && (
              <div
                role="alert"
                className="mb-5 flex items-center gap-2.5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950 dark:border-amber-500/40 dark:bg-amber-950/50 dark:text-amber-100"
              >
                <AlertCircle className="h-4 w-4 shrink-0 text-amber-700 dark:text-amber-300" />
                <span>{warning}</span>
              </div>
            )}

            {/* Empty-state editorial welcome screen */}
            {messages.length === 0 ? (
              <section className="space-y-8">
                <div className="hero-card overflow-hidden rounded-3xl border border-slate-200/90 dark:border-slate-800/90">
                  <div className="grid grid-cols-1 items-stretch lg:grid-cols-12">
                    <div className="flex flex-col justify-center p-7 sm:p-10 lg:col-span-7">
                      <p className="mb-3 text-xs font-semibold text-indigo-700 dark:text-indigo-300">
                        Personal Study Companion
                      </p>
                      <h1 className="font-display max-w-xl text-3xl font-semibold leading-[1.16] tracking-tight text-slate-900 dark:text-white sm:text-[2.5rem] [text-wrap:balance]">
                        What would you like to master today?
                      </h1>
                      <p className="mt-4 max-w-lg text-[0.98rem] leading-relaxed text-slate-600 dark:text-slate-300">
                        Ask a question and watch clear, structured answers
                        stream in live. Move seamlessly from intuition to worked
                        examples, revision notes, code walkthroughs, and quizzes.
                      </p>
                      <div className="mt-6 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                        <span>7 study modes</span>
                        <span aria-hidden="true">·</span>
                        <span>10 academic subjects</span>
                        <span aria-hidden="true">·</span>
                        <span>Live streaming</span>
                      </div>
                    </div>

                    <div className="relative min-h-[200px] overflow-hidden bg-gradient-to-br from-slate-800 via-indigo-950 to-slate-900 lg:col-span-5 lg:min-h-full">
                      {!heroImgFailed ? (
                        <img
                          src={heroStudyImg}
                          alt="Minimalist frosted-glass geometric sculpture with open book pages"
                          referrerPolicy="no-referrer"
                          onError={() => setHeroImgFailed(true)}
                          className="h-full w-full object-cover transition-transform duration-500 hover:scale-[1.03]"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center p-8 text-indigo-200/80">
                          <GraduationCap className="h-16 w-16" />
                        </div>
                      )}
                      <div
                        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/35 via-transparent to-transparent lg:bg-gradient-to-r lg:from-[#121c30]/35 lg:via-transparent lg:to-transparent"
                        aria-hidden="true"
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <h2 className="mb-3.5 text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Start with a prompt
                  </h2>
                  <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                    {starterQuestions.map((question) => (
                      <button
                        key={question}
                        type="button"
                        disabled={loading}
                        onClick={() => handleSelectStarter(question)}
                        className="elevated-card group flex cursor-pointer items-start justify-between gap-3 rounded-2xl border border-slate-200/90 bg-white p-5 text-left transition-all duration-150 hover:-translate-y-0.5 hover:border-indigo-400 focus-visible:outline-2 focus-visible:outline-indigo-500 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-800 dark:bg-[#101726] dark:hover:border-indigo-500/70 dark:hover:bg-[#141e33]"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="text-[0.94rem] font-semibold leading-snug text-slate-900 group-hover:text-indigo-700 dark:text-slate-100 dark:group-hover:text-indigo-200">
                            {question}
                          </p>
                          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                            {activeMode.label}
                            {subject ? ` · ${subject}` : ""}
                          </p>
                        </div>
                        <ArrowUpRight className="mt-0.5 h-4 w-4 shrink-0 text-slate-400 transition-all duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-indigo-600 dark:text-slate-500 dark:group-hover:text-indigo-300" />
                      </button>
                    ))}
                  </div>
                </div>
              </section>
            ) : (
              /* Conversation feed */
              <div className="space-y-4">
                {messages.map((msg) => {
                  const isLatestAssistant =
                    msg.role === "assistant" &&
                    msg.id === lastMessageId &&
                    !msg.error &&
                    !msg.streaming;

                  return (
                    <article
                      key={msg.id}
                      className={`animate-msg-enter elevated-card rounded-2xl border p-5 sm:p-6 ${
                        msg.role === "user"
                          ? "border-slate-200 bg-slate-100/85 dark:border-slate-700/80 dark:bg-[#162033]"
                          : "border-slate-200/90 bg-white dark:border-slate-800 dark:bg-[#101726]"
                      }`}
                    >
                      <div className="flex items-start gap-4">
                        <div
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                            msg.role === "user"
                              ? "border border-slate-200 bg-white text-slate-700 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
                              : "bg-indigo-600 text-white shadow-sm"
                          }`}
                          aria-hidden="true"
                        >
                          {msg.role === "user" ? (
                            <User className="h-4 w-4" />
                          ) : (
                            <GraduationCap className="h-4.5 w-4.5" />
                          )}
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
                              <span className="font-semibold text-slate-900 dark:text-white">
                                {msg.role === "user"
                                  ? "You"
                                  : "Smart Study Buddy"}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span>{getModeLabel(msg.mode)}</span>
                              {msg.subject && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span>{msg.subject}</span>
                                </>
                              )}
                              <span aria-hidden="true">·</span>
                              <span className="tabular-nums">
                                {msg.timestamp}
                              </span>
                            </div>

                            {msg.role === "assistant" &&
                              !msg.error &&
                              !msg.streaming &&
                              msg.content && (
                                <button
                                  type="button"
                                  onClick={() => void handleCopyAnswer(msg)}
                                  className="flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-950 focus-visible:outline-2 focus-visible:outline-indigo-500 active:scale-[0.98] dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white whitespace-nowrap shrink-0"
                                >
                                  {copiedId === msg.id ? (
                                    <>
                                      <Check className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" />
                                      <span className="text-emerald-700 dark:text-emerald-400">
                                        Copied
                                      </span>
                                    </>
                                  ) : (
                                    <>
                                      <Copy className="h-3.5 w-3.5" />
                                      <span>Copy answer</span>
                                    </>
                                  )}
                                </button>
                              )}
                          </div>

                          {msg.error ? (
                            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900 dark:border-red-500/40 dark:bg-red-950/60 dark:text-red-100">
                              <div className="flex items-start gap-2.5">
                                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-700 dark:text-red-300" />
                                <div className="min-w-0 flex-1">
                                  <p>{msg.content}</p>
                                  {msg.retryQuestion && (
                                    <button
                                      type="button"
                                      disabled={loading}
                                      onClick={() => handleRetry(msg)}
                                      className="mt-2.5 inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-red-300 bg-white px-3 py-1.5 text-xs font-semibold text-red-800 transition-colors hover:bg-red-100 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 dark:border-red-500/40 dark:bg-red-950 dark:text-red-100 dark:hover:bg-red-900 whitespace-nowrap"
                                    >
                                      <RotateCcw className="h-3.5 w-3.5" />
                                      <span>Retry question</span>
                                    </button>
                                  )}
                                </div>
                              </div>
                            </div>
                          ) : msg.streaming && !msg.content ? (
                            <div className="flex items-center gap-2.5 py-1 text-sm text-slate-600 dark:text-slate-300">
                              <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-indigo-600 border-t-transparent dark:border-indigo-400" />
                              <span>Thinking…</span>
                            </div>
                          ) : (
                            <div>
                              <MarkdownContent content={msg.content} />
                              {msg.streaming && (
                                <span
                                  className="streaming-caret"
                                  aria-hidden="true"
                                />
                              )}
                            </div>
                          )}

                          {isLatestAssistant && (
                            <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-slate-200/80 pt-3.5 dark:border-slate-800">
                              <span className="mr-1 text-xs font-medium text-slate-500 dark:text-slate-400">
                                Follow up:
                              </span>
                              {FOLLOW_UP_ACTIONS.map((action) => (
                                <button
                                  key={action.label}
                                  type="button"
                                  disabled={loading}
                                  onClick={() =>
                                    void sendQuestion(
                                      action.prompt,
                                      action.mode,
                                      msg.subject
                                    )
                                  }
                                  className="cursor-pointer rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 transition-all hover:border-indigo-400 hover:bg-indigo-50 hover:text-indigo-800 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-200 dark:hover:border-indigo-400/60 dark:hover:bg-indigo-500/20 dark:hover:text-indigo-200 whitespace-nowrap"
                                >
                                  {action.label}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}

            <div ref={bottomRef} className="h-4" />
          </div>
        </main>

        {/* Bottom floating-feel composer dock */}
        <footer className="shrink-0 border-t border-slate-200/75 bg-white/85 px-4 pt-3 pb-3.5 backdrop-blur-md dark:border-slate-800/75 dark:bg-[#0c1322]/85 sm:px-7 sm:pb-4">
          <div className="mx-auto w-full max-w-[920px]">
            <div
              className="no-scrollbar mb-2.5 flex items-center gap-1 overflow-x-auto pb-0.5"
              role="tablist"
              aria-label="Quick study mode switch"
            >
              {STUDY_MODES.map((item) => {
                const active = item.id === mode;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setMode(item.id)}
                    className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-medium transition-all duration-150 whitespace-nowrap shrink-0 active:scale-[0.98] ${
                      active
                        ? "bg-indigo-600 text-white shadow-sm dark:bg-indigo-500 dark:text-white"
                        : "text-slate-600 hover:bg-slate-100 hover:text-slate-950 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
                    }`}
                  >
                    {item.shortLabel}
                  </button>
                );
              })}
            </div>

            <form
              onSubmit={handleSubmit}
              className="flex items-end gap-2.5 rounded-2xl border border-slate-300/90 bg-white px-4 py-2.5 shadow-sm transition-all focus-within:border-indigo-500 focus-within:ring-2 focus-within:ring-indigo-500/20 dark:border-slate-700 dark:bg-[#080d19] dark:focus-within:border-indigo-400 dark:focus-within:ring-indigo-400/20"
            >
              <textarea
                ref={inputRef}
                rows={1}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                disabled={loading}
                maxLength={MAX_QUESTION_LENGTH + 100}
                placeholder={activeMode.placeholder}
                aria-label="Study question"
                className="max-h-40 min-h-[28px] flex-1 resize-none bg-transparent py-1 text-[0.95rem] leading-relaxed text-slate-900 placeholder-slate-500 outline-none disabled:opacity-60 dark:text-slate-100 dark:placeholder-slate-400"
              />
              {loading ? (
                <button
                  type="button"
                  onClick={stopStreaming}
                  aria-label="Stop generating"
                  className="flex h-9.5 w-9.5 shrink-0 cursor-pointer items-center justify-center rounded-xl bg-red-600 text-white shadow-sm transition-all hover:bg-red-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-500 active:scale-[0.96]"
                >
                  <Square className="h-3.5 w-3.5 fill-current" />
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={!input.trim()}
                  aria-label="Send question"
                  className="flex h-9.5 w-9.5 shrink-0 cursor-pointer items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm transition-all hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 active:scale-[0.96] disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500 disabled:shadow-none dark:disabled:bg-slate-800 dark:disabled:text-slate-500"
                >
                  <ArrowUp className="h-4.5 w-4.5" />
                </button>
              )}
            </form>

            <div className="mt-2 flex items-center justify-between px-1 text-[11px] text-slate-600 dark:text-slate-400">
              <span>
                Enter to send · Shift+Enter newline · Ctrl+K focus · Powered by
                Google Gemini
              </span>
              {input.length > 3000 && (
                <span
                  className={`tabular-nums ${
                    input.length > MAX_QUESTION_LENGTH
                      ? "font-semibold text-red-700 dark:text-red-400"
                      : ""
                  }`}
                >
                  {input.length}/{MAX_QUESTION_LENGTH}
                </span>
              )}
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}
