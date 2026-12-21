import type { ServerResponse } from "node:http";
import type { VercelRequestLike } from "./_lib.ts";
import { sendJson } from "./_lib.ts";

export default function handler(
  _req: VercelRequestLike,
  res: ServerResponse
): void {
  sendJson(res, 200, { ok: true, runtime: "vercel" });
}
