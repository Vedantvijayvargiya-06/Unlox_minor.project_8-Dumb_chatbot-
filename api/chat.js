import {
  askQuestion,
  classifyError,
  StudyBuddyError,
} from "../server/assistant.js";
import { parseSessionId, readJsonBody, sendJson } from "./_lib.js";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    sendJson(res, 405, { error: "Method not allowed" });
    return;
  }

  try {
    const body = await readJsonBody(req);
    const result = await askQuestion({
      question: body.question,
      history: body.history,
      sessionId: parseSessionId(body.sessionId),
      mode: body.mode,
      subject: body.subject,
    });
    sendJson(res, 200, {
      answer: result.answer,
      mode: result.mode,
      subject: result.subject,
    });
  } catch (err) {
    const friendly =
      err instanceof StudyBuddyError ? err : classifyError(err);
    sendJson(res, friendly.statusCode, {
      error: friendly.message,
      kind: friendly.kind,
    });
  }
}
