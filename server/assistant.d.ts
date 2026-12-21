export const DEFAULT_MODELS: readonly ["gemini-helium", "gemini-3.5-flash-lite"];
export const MAX_HISTORY_MESSAGES: 10;
export const MAX_QUESTION_LENGTH: 4000;
export const REQUEST_TIMEOUT_MS: 25000;

export const STUDY_MODE_IDS: readonly [
  "chat",
  "study",
  "notes",
  "quiz",
  "eli5",
  "code",
  "interview",
];

export type StudyModeId = (typeof STUDY_MODE_IDS)[number];

export const SUBJECT_OPTIONS: readonly [
  "Python",
  "Java",
  "C",
  "C++",
  "DBMS",
  "DSA",
  "OS",
  "CN",
  "AI/ML",
  "Mathematics",
];

export type SubjectName = (typeof SUBJECT_OPTIONS)[number];

export const BASE_SYSTEM_PROMPT: string;

export type StudyBuddyErrorKind =
  | "missing_key"
  | "invalid_key"
  | "rate_limit"
  | "network"
  | "server"
  | "model"
  | "empty"
  | "empty_response"
  | "duplicate"
  | "unknown";

export class StudyBuddyError extends Error {
  public readonly kind: StudyBuddyErrorKind;
  public readonly statusCode: number;
  constructor(
    message: string,
    kind?: StudyBuddyErrorKind,
    statusCode?: number
  );
}

export interface ChatHistoryItem {
  role: "user" | "assistant";
  content: string;
}

export interface AskOptions {
  question: unknown;
  history?: unknown;
  sessionId?: string;
  mode?: unknown;
  subject?: unknown;
}

export interface AskResult {
  answer: string;
  mode: StudyModeId;
  subject: SubjectName | null;
}

export function normalizeMode(raw: unknown): StudyModeId;
export function normalizeSubject(raw: unknown): SubjectName | null;
export function buildSystemInstruction(
  mode: StudyModeId,
  subject: SubjectName | null
): string;
export function clearSession(sessionId?: string): void;
export function getApiKey(): string;
export function getModelNames(): string[];
export function classifyError(err: unknown): StudyBuddyError;
export function askQuestion(options: AskOptions): Promise<AskResult>;
export function streamQuestion(
  options: AskOptions,
  onChunk: (delta: string) => void
): Promise<AskResult>;
