import { clearSession } from "../../server/assistant.js";
import { parseSessionId, readJsonBody, sendJson } from "../_lib.js";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    sendJson(res, 405, { error: "Method not allowed" });
    return;
  }

  try {
    const body = await readJsonBody(req);
    clearSession(parseSessionId(body.sessionId));
    sendJson(res, 200, { ok: true });
  } catch {
    sendJson(res, 200, { ok: true });
  }
}
