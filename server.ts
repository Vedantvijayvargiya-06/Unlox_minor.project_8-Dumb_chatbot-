import "dotenv/config";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import type { Request, Response } from "express";
import {
  askQuestion,
  classifyError,
  clearSession,
  streamQuestion,
  StudyBuddyError,
} from "./server/assistant.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === "production";

function parseSessionId(raw: unknown): string | undefined {
  return typeof raw === "string" && raw.trim()
    ? raw.trim().slice(0, 128)
    : undefined;
}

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

      const result = await askQuestion({
        question: body.question,
        history: body.history,
        sessionId: parseSessionId(body.sessionId),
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

  app.post("/api/chat/stream", async (req: Request, res: Response) => {
    const body = (req.body ?? {}) as {
      question?: unknown;
      history?: unknown;
      sessionId?: unknown;
      mode?: unknown;
      subject?: unknown;
    };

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
  });

  app.post("/api/chat/clear", (req: Request, res: Response) => {
    const body = (req.body ?? {}) as { sessionId?: unknown };
    clearSession(parseSessionId(body.sessionId));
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
