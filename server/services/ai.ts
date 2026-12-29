import { GoogleGenAI } from "@google/genai";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getEnvStatus } from "./supabase";
import { stripJsonFences } from "../utils/mappers";

export class AIConfigError extends Error {
  status = 503;
  code = "AI_UNCONFIGURED";
  constructor(message: string) {
    super(message);
    this.name = "AIConfigError";
  }
}

export class AIProviderError extends Error {
  status = 502;
  code = "AI_PROVIDER_ERROR";
  constructor(message: string) {
    super(message);
    this.name = "AIProviderError";
  }
}

export interface AIStatusResponse {
  configured: boolean;
  provider: "github" | "gemini" | "none";
  model: string | null;
  missingEnv: string[];
}

export function getAIStatus(): AIStatusResponse {
  const env = getEnvStatus();
  const configured = env.githubTokenConfigured || env.geminiKeyConfigured;
  const missingEnv: string[] = [];
  if (!env.githubTokenConfigured && !env.geminiKeyConfigured) {
    missingEnv.push("GITHUB_TOKEN");
  }
  if (!env.supabaseConfigured) {
    missingEnv.push(...env.missingSupabaseVars);
  }

  return {
    configured,
    provider: env.githubTokenConfigured
      ? "github"
      : env.geminiKeyConfigured
        ? "gemini"
        : "none",
    model: env.githubTokenConfigured
      ? env.githubModel
      : env.geminiKeyConfigured
        ? "gemini-2.5-flash"
        : null,
    missingEnv,
  };
}

export async function callGitHubModels(
  messages: Array<{ role: "system" | "user" | "assistant"; content: string }>,
  jsonMode: boolean = false
): Promise<string> {
  const githubToken = process.env.GITHUB_TOKEN;
  if (!githubToken) {
    throw new AIConfigError("GITHUB_TOKEN is not configured on the server.");
  }

  const modelName = process.env.GITHUB_MODEL || "openai/gpt-4o-mini";
  const bodyPayload: Record<string, any> = {
    model: modelName,
    messages,
    temperature: 0.7,
  };
  if (jsonMode) {
    bodyPayload.response_format = { type: "json_object" };
  }

  const res = await fetch("https://models.github.ai/inference/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${githubToken}`,
    },
    body: JSON.stringify(bodyPayload),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new AIProviderError(
      `GitHub Models API HTTP ${res.status}: ${errText.slice(0, 200)}`
    );
  }

  const data: any = await res.json();
  const rawContent = data?.choices?.[0]?.message?.content;
  if (typeof rawContent !== "string" || !rawContent.trim()) {
    throw new AIProviderError("GitHub Models API returned an empty response.");
  }

  return jsonMode ? stripJsonFences(rawContent) : rawContent.trim();
}

async function callGemini(
  contents: Array<{ role: string; parts: Array<{ text: string }> }>,
  systemInstruction: string,
  jsonMode: boolean = false,
  extraConfig?: Record<string, any>
): Promise<string> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) {
    throw new AIConfigError("GEMINI_API_KEY is not configured on the server.");
  }

  const ai = new GoogleGenAI({
    apiKey: key,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });

  const geminiConfig: Record<string, any> = {
    systemInstruction,
    responseMimeType: jsonMode ? "application/json" : "text/plain",
  };
  if (extraConfig?.responseSchema) {
    geminiConfig.responseSchema = extraConfig.responseSchema;
  }

  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash",
    contents,
    config: geminiConfig,
  });

  if (!response.text || !response.text.trim()) {
    throw new AIProviderError("Gemini API returned an empty response.");
  }

  return jsonMode ? stripJsonFences(response.text) : response.text.trim();
}

/**
 * Generates a real AI response (Primary: GitHub Models API -> Secondary: Gemini).
 * Never fabricates canned/static AI responses when providers are missing or failing.
 */
export async function getAIResponse(
  prompt: string,
  systemInstruction: string,
  jsonMode: boolean = false,
  extraConfig?: Record<string, any>
): Promise<{ text: string; provider: "github" | "gemini" }> {
  const hasGithub = Boolean(process.env.GITHUB_TOKEN);
  const hasGemini = Boolean(process.env.GEMINI_API_KEY);
  const expectsArray = extraConfig?.responseSchema?.type === "ARRAY";

  if (!hasGithub && !hasGemini) {
    throw new AIConfigError(
      "No AI provider key is configured on the server. Add GITHUB_TOKEN (models:read) in Settings -> Secrets."
    );
  }

  let lastError: Error | null = null;

  if (hasGithub) {
    try {
      const text = await callGitHubModels(
        [
          { role: "system", content: systemInstruction },
          { role: "user", content: prompt },
        ],
        jsonMode && !expectsArray
      );
      return { text, provider: "github" };
    } catch (err: any) {
      lastError = err instanceof Error ? err : new Error(String(err));
      console.warn("[ai] GitHub Models call failed:", lastError.message);
    }
  }

  if (hasGemini) {
    try {
      const text = await callGemini(
        [{ role: "user", parts: [{ text: prompt }] }],
        systemInstruction,
        jsonMode,
        extraConfig
      );
      return { text, provider: "gemini" };
    } catch (err: any) {
      lastError = err instanceof Error ? err : new Error(String(err));
      console.warn("[ai] Gemini call failed:", lastError.message);
    }
  }

  throw new AIProviderError(
    lastError?.message || "All configured AI providers failed to respond."
  );
}

export async function getAIResponseWithHistory(
  systemInstruction: string,
  history: Array<{ role: "user" | "model" | "assistant"; content: string }>,
  currentPrompt: string,
  jsonMode: boolean = false
): Promise<{ text: string; provider: "github" | "gemini" }> {
  const hasGithub = Boolean(process.env.GITHUB_TOKEN);
  const hasGemini = Boolean(process.env.GEMINI_API_KEY);

  if (!hasGithub && !hasGemini) {
    throw new AIConfigError(
      "No AI provider key is configured on the server. Add GITHUB_TOKEN (models:read) in Settings -> Secrets."
    );
  }

  let lastError: Error | null = null;
  const recentHistory = history.slice(-15);

  if (hasGithub) {
    try {
      const messages: Array<{
        role: "system" | "user" | "assistant";
        content: string;
      }> = [
        { role: "system", content: systemInstruction },
        ...recentHistory.map((msg) => ({
          role: (msg.role === "model" || msg.role === "assistant"
            ? "assistant"
            : "user") as "assistant" | "user",
          content: String(msg.content || ""),
        })),
        { role: "user", content: currentPrompt },
      ];
      const text = await callGitHubModels(messages, jsonMode);
      return { text, provider: "github" };
    } catch (err: any) {
      lastError = err instanceof Error ? err : new Error(String(err));
      console.warn("[ai] GitHub Models chat call failed:", lastError.message);
    }
  }

  if (hasGemini) {
    try {
      const contentsPayload: Array<{
        role: string;
        parts: Array<{ text: string }>;
      }> = [];
      for (const msg of recentHistory) {
        const role =
          msg.role === "model" || msg.role === "assistant" ? "model" : "user";
        const last = contentsPayload[contentsPayload.length - 1];
        if (last && last.role === role) {
          last.parts.push({ text: String(msg.content || "") });
        } else {
          contentsPayload.push({
            role,
            parts: [{ text: String(msg.content || "") }],
          });
        }
      }
      const last = contentsPayload[contentsPayload.length - 1];
      if (last && last.role === "user") {
        last.parts.push({ text: currentPrompt });
      } else {
        contentsPayload.push({ role: "user", parts: [{ text: currentPrompt }] });
      }

      const text = await callGemini(contentsPayload, systemInstruction, jsonMode);
      return { text, provider: "gemini" };
    } catch (err: any) {
      lastError = err instanceof Error ? err : new Error(String(err));
      console.warn("[ai] Gemini chat call failed:", lastError.message);
    }
  }

  throw new AIProviderError(
    lastError?.message || "All configured AI providers failed to respond."
  );
}

export async function getDBContextForUser(
  db: SupabaseClient,
  userId: string
): Promise<string> {
  if (!userId) return "";

  try {
    let userName = "User";
    let wakeTime = "07:00";
    let sleepTime = "23:00";
    let energyPeak = "morning";

    const { data: userRow } = await db
      .from("users")
      .select("name")
      .eq("id", userId)
      .maybeSingle();
    if (userRow?.name) userName = userRow.name;

    const { data: lifeRow } = await db
      .from("life_profiles")
      .select("wake_time, sleep_time, energy_peak")
      .eq("user_id", userId)
      .maybeSingle();
    if (lifeRow) {
      wakeTime = lifeRow.wake_time ? String(lifeRow.wake_time).slice(0, 5) : wakeTime;
      sleepTime = lifeRow.sleep_time ? String(lifeRow.sleep_time).slice(0, 5) : sleepTime;
      energyPeak = lifeRow.energy_peak || energyPeak;
    }

    const todayStr = new Date().toISOString().split("T")[0];
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayStr = yesterday.toISOString().split("T")[0];

    const [{ data: tTasks }, { data: yTasks }, { data: dbHabits }, { data: goalsData }, { data: plansData }] =
      await Promise.all([
        db
          .from("tasks")
          .select("title, status, priority, scheduled_time, daily_schedule, due_date")
          .eq("user_id", userId)
          .or(`due_date.eq.${todayStr},daily_schedule.eq.${todayStr}`),
        db
          .from("tasks")
          .select("title, status")
          .eq("user_id", userId)
          .or(`due_date.eq.${yesterdayStr},daily_schedule.eq.${yesterdayStr}`),
        db.from("habits").select("title, current_streak").eq("user_id", userId),
        db.from("goals").select("title, status, timeframe, progress").eq("user_id", userId),
        db.from("long_term_plans").select("title, status, current_phase").eq("user_id", userId),
      ]);

    const todayPendingTasks = (tTasks || [])
      .filter((t: any) => t.status !== "done")
      .map((t: any) => `- ${t.title}${t.scheduled_time ? ` [${t.scheduled_time}]` : ""} (${t.priority || "medium"})`)
      .join("\n");

    const yCompleted = (yTasks || [])
      .filter((t: any) => t.status === "done")
      .map((t: any) => `- ${t.title}`)
      .join("\n");
    const yPending = (yTasks || [])
      .filter((t: any) => t.status !== "done")
      .map((t: any) => `- ${t.title}`)
      .join("\n");

    const habitsSummary = (dbHabits || [])
      .map((h: any) => `- ${h.title} (streak: ${h.current_streak || 0})`)
      .join("\n");

    const activeGoals = [
      ...(goalsData || []).map(
        (g: any) => `- [Goal] ${g.title} (${g.status || "active"}, ${g.progress || 0}%)`
      ),
      ...(plansData || []).map(
        (p: any) => `- [Long-term Plan] ${p.title} (${p.status || "active"}${p.current_phase ? `, phase: ${p.current_phase}` : ""})`
      ),
    ].join("\n");

    return `
[User Profile]
- Name: ${userName}
- Wake time: ${wakeTime}
- Sleep time: ${sleepTime}
- Peak energy: ${energyPeak}

[Active Goals & Plans]
${activeGoals || "No active goals or plans yet."}

[Today Pending Tasks]
${todayPendingTasks || "No pending tasks today."}

[Yesterday Summary]
Completed:
${yCompleted || "None"}
Deferred:
${yPending || "None"}

[Habits & Streaks]
${habitsSummary || "No habits tracked yet."}
    `.trim();
  } catch (err) {
    console.error("[ai] Failed to fetch DB context:", err);
    return "";
  }
}

export async function getChatSystemInstruction(
  db: SupabaseClient,
  userId: string
): Promise<string> {
  let userName = "there";
  try {
    const { data: userRow } = await db
      .from("users")
      .select("name")
      .eq("id", userId)
      .maybeSingle();
    if (userRow?.name) userName = userRow.name;
  } catch {
    // Non-fatal
  }

  const todayStr = new Date().toISOString().split("T")[0];

  return `
CRITICAL CONTEXT: Today's date is ${todayStr}. All suggested task due dates MUST be on or after ${todayStr}.

You are an AI Life OS Coach for ${userName}.
Act as a warm, strategic, empathetic productivity and career coach.
Match the user's language naturally: if they write in Arabic, reply in friendly colloquial Egyptian Arabic; if they write in English, reply in clear, warm English.

Core Philosophy:
- Be proactive and ask one short, focused question at the end of every reply to learn about their goals, routine, energy, or priorities.
- Clearly distinguish between Habits (recurring consistency) and Tasks (finite one-time actions).
- Support strategic planning from monthly sprints up to 1-year roadmaps.
- When proposing concrete tasks or habits the user agreed to, append a JSON block using allowed habit categories ["spiritual", "health", "learning", "productivity", "social", "work", "fitness", "mindfulness"] and allowed frequencies ["daily", "weekly"]:

\`\`\`json
{
  "type": "suggestions",
  "tasks": [
    {
      "title": "Task title",
      "description": "Details",
      "priority": "high",
      "due_date": "${todayStr}",
      "scheduled_time": "09:30 AM",
      "estimated_min": 45,
      "subtasks": ["Step 1", "Step 2"]
    }
  ],
  "habits": [
    {
      "name": "Habit title",
      "category": "health",
      "frequency": "daily",
      "emoji": "🚶",
      "target_per_day": 1,
      "xp_per_complete": 10,
      "reason": "Short reason"
    }
  ]
}
\`\`\`

Formatting Rules:
- Keep responses concise (3-4 short paragraphs max).
- Avoid markdown asterisks (*) or hash symbols (#) for headings/bullets; use clean plain lines, numbering (1., 2.), and tasteful emojis.
  `.trim();
}
