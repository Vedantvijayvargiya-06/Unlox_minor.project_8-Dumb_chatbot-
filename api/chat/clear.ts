import type { ServerResponse } from "node:http";
import { clearSession } from "../../server/assistant.ts";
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
  clearSession(parseSessionId(body.sessionId));
  sendJson(res, 200, { ok: true });
}
