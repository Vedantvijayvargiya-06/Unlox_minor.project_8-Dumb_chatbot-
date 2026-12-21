import "dotenv/config";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import type { Request, Response } from "express";
import {
  askQuestion,
  classifyError,
  clearSession,
  StudyBuddyError,
} from "./server/assistant.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === "production";

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json({ limit: "1mb" }));

  app.get("/api/health", (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.post("/api/chat", async (req: Request, res: Response) => {
    try {
      const body = (req.body ?? {}) as {
        question?: unknown;
        history?: unknown;
        sessionId?: unknown;
        mode?: unknown;
        subject?: unknown;
      };
      const sessionId =
        typeof body.sessionId === "string" && body.sessionId.trim()
          ? body.sessionId.trim().slice(0, 128)
          : undefined;

      const result = await askQuestion({
        question: body.question,
        history: body.history,
        sessionId,
        mode: body.mode,
        subject: body.subject,
      });

      res.json(result);
    } catch (err) {
      const friendly =
        err instanceof StudyBuddyError ? err : classifyError(err);
      res.status(friendly.statusCode).json({
        error: friendly.message,
        kind: friendly.kind,
      });
    }
  });

  app.post("/api/chat/clear", (req: Request, res: Response) => {
    const body = (req.body ?? {}) as { sessionId?: unknown };
    const sessionId =
      typeof body.sessionId === "string" && body.sessionId.trim()
        ? body.sessionId.trim().slice(0, 128)
        : undefined;
    clearSession(sessionId);
    res.json({ ok: true });
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(__dirname, "dist");
    app.use(express.static(distDir));
    app.use((req: Request, res: Response, next) => {
      if (req.method === "GET" && !req.path.startsWith("/api/")) {
        res.sendFile(path.join(distDir, "index.html"));
        return;
      }
      next();
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Smart Study Buddy server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
