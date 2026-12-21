import type { ServerResponse } from "node:http";
import {
  classifyError,
  streamQuestion,
  StudyBuddyError,
} from "../../server/assistant.ts";
import type { VercelRequestLike } from "../_lib.ts";
import { parseSessionId, readJsonBody, sendJson } from "../_lib.ts";

export default async function handler(
  req: VercelRequestLike,
  res: ServerResponse
): Promise<void> {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    sendJson(res, 405, { error: "Method not allowed" });
    return;
  }

  const body = await readJsonBody(req);

  res.statusCode = 200;
  res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no");
  res.flushHeaders?.();

  const sendEvent = (payload: Record<string, unknown>) => {
    if (!res.writableEnded) {
      res.write(`data: ${JSON.stringify(payload)}\n\n`);
    }
  };

  try {
    const result = await streamQuestion(
      {
        question: body.question,
        history: body.history,
        sessionId: parseSessionId(body.sessionId),
        mode: body.mode,
        subject: body.subject,
      },
      (delta) => sendEvent({ type: "delta", text: delta })
    );
    sendEvent({ type: "done", ...result });
  } catch (err) {
    const friendly =
      err instanceof StudyBuddyError ? err : classifyError(err);
    sendEvent({
      type: "error",
      error: friendly.message,
      kind: friendly.kind,
    });
  } finally {
    if (!res.writableEnded) {
      res.end();
    }
  }
}
