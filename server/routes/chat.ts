import { Router } from "express";
import { getAuthContext, requireAuth, type AuthenticatedRequest } from "../middleware/auth";
import {
  AIConfigError,
  AIProviderError,
  getAIResponse,
  getAIResponseWithHistory,
  getAIStatus,
  getChatSystemInstruction,
  getDBContextForUser,
} from "../services/ai";

export const chatRouter = Router();

// Public safe status endpoint (booleans & model name only — never exposes secret values).
chatRouter.get("/ai/status", (_req, res) => {
  res.json(getAIStatus());
});

// POST /api/chat — Authenticated real AI chat proxy (zero canned/static AI fallbacks)
chatRouter.post("/chat", requireAuth, async (req: AuthenticatedRequest, res) => {
  const { userId, db } = getAuthContext(req);
  const { prompt, context, sessionId, systemInstruction, config } = req.body || {};
  const isJsonMode = config?.responseMimeType === "application/json";

  if (!prompt || typeof prompt !== "string" || !prompt.trim()) {
    return res.status(400).json({ error: "prompt is required", code: "BAD_REQUEST" });
  }

  try {
    if (isJsonMode) {
      const jsonSysInstruction =
        systemInstruction ||
        "You are a precise productivity assistant. Respond ONLY with valid JSON matching the requested format and language. Do not include markdown fences or conversational text.";
      const result = await getAIResponse(prompt, jsonSysInstruction, true, config);
      return res.json({ text: result.text, source: result.provider });
    }

    const dbContext = await getDBContextForUser(db, userId);
    const sysInstruction = systemInstruction || (await getChatSystemInstruction(db, userId));

    let chatHistory: Array<{ role: "user" | "model"; content: string }> = [];
    if (sessionId && typeof sessionId === "string" && !sessionId.startsWith("temp_")) {
      const { data: chatRow } = await db
        .from("chat_messages")
        .select("content")
        .eq("id", sessionId)
        .eq("user_id", userId)
        .maybeSingle();

      if (chatRow?.content) {
        try {
          const parsed = JSON.parse(chatRow.content);
          if (parsed && Array.isArray(parsed.messages)) {
            chatHistory = parsed.messages;
          }
        } catch {
          // Non-JSON legacy message content; ignore history parsing.
        }
      }
    }

    const promptText =
      prompt === "initiate_chat_welcome"
        ? "Introduce yourself warmly in the user's language and ask one short focused question about their day."
        : prompt;

    const fullPrompt = `Context about my life:\n${dbContext}\n\n${
      context ? `Extra context: ${context}\n\n` : ""
    }Prompt: ${promptText}`;

    const result = await getAIResponseWithHistory(
      sysInstruction,
      chatHistory,
      fullPrompt,
      false
    );
    return res.json({ text: result.text, source: result.provider });
  } catch (err: any) {
    if (err instanceof AIConfigError) {
      return res.status(err.status).json({
        error: err.message,
        code: err.code,
        source: "unconfigured",
        missingEnv: getAIStatus().missingEnv,
      });
    }
    if (err instanceof AIProviderError) {
      return res.status(err.status).json({
        error: err.message,
        code: err.code,
        source: "provider_error",
      });
    }
    console.error("[chat] Unexpected error:", err?.message || err);
    return res.status(500).json({
      error: "Failed to process AI chat request.",
      code: "CHAT_ERROR",
    });
  }
});

// POST /api/smart-explain — Authenticated concise task coaching explanation
chatRouter.post("/smart-explain", requireAuth, async (req: AuthenticatedRequest, res) => {
  const { taskTitle, context } = req.body || {};

  if (!taskTitle || typeof taskTitle !== "string" || !taskTitle.trim()) {
    return res.status(400).json({ error: "taskTitle is required", code: "BAD_REQUEST" });
  }

  try {
    const sysInstruction =
      "You are a concise life coach and productivity expert. Match the language of the task title (colloquial Egyptian Arabic for Arabic titles, crisp English for English titles). Give a brief, high-impact execution plan.";
    const result = await getAIResponse(
      `Task: "${taskTitle.trim()}"\nContext: ${context || ""}`,
      sysInstruction,
      false
    );
    return res.json({ text: result.text, source: result.provider });
  } catch (err: any) {
    if (err instanceof AIConfigError || err instanceof AIProviderError) {
      return res.status(err.status).json({
        error: err.message,
        code: err.code,
        source: err instanceof AIConfigError ? "unconfigured" : "provider_error",
      });
    }
    console.error("[smart-explain] Unexpected error:", err?.message || err);
    return res.status(500).json({
      error: "Failed to generate task explanation.",
      code: "SMART_EXPLAIN_ERROR",
    });
  }
});
