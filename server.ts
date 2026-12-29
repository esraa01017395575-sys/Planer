import "dotenv/config";
import express from "express";
import path from "path";
import { chatRouter } from "./server/routes/chat";
import { projectsRouter } from "./server/routes/projects";
import { plansRouter } from "./server/routes/plans";
import { insightsRouter } from "./server/routes/insights";
import { getEnvStatus } from "./server/services/supabase";

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: "2mb" }));

  // Safe health endpoint (returns booleans/status only, never secret values)
  app.get("/api/health", (_req, res) => {
    const env = getEnvStatus();
    res.json({
      ok: true,
      supabaseConfigured: env.supabaseConfigured,
      aiConfigured: env.githubTokenConfigured || env.geminiKeyConfigured,
    });
  });

  // Modular API routes
  app.use("/api", chatRouter);
  app.use("/api", projectsRouter);
  app.use("/api", plansRouter);
  app.use("/api", insightsRouter);

  // Vite middleware for development / static bundle for production
  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*all", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`AI Coach Pro server running on http://localhost:${PORT}`);
  });
}

startServer();
