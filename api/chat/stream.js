import {
  classifyError,
  streamQuestion,
  StudyBuddyError,
} from "../../server/assistant.js";
import { parseSessionId, readJsonBody, sendJson } from "../_lib.js";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    sendJson(res, 405, { error: "Method not allowed" });
    return;
  }

  res.statusCode = 200;
  res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no");
  res.flushHeaders?.();
  if (!res.writableEnded) {
    res.write(": connected\n\n");
  }

  const sendEvent = (payload) => {
    if (!res.writableEnded) {
      res.write(`data: ${JSON.stringify(payload)}\n\n`);
    }
  };

  try {
    const body = await readJsonBody(req);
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
