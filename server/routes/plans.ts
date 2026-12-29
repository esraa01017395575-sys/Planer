import { Router } from "express";
import { getAuthContext, requireAuth, type AuthenticatedRequest } from "../middleware/auth";
import { AIConfigError, AIProviderError, getAIResponse } from "../services/ai";
import { isValidUUID } from "../utils/mappers";

export const plansRouter = Router();

// POST /api/goals/generate-milestones-ai
plansRouter.post("/goals/generate-milestones-ai", requireAuth, async (req, res) => {
  const { title, description, timeframe, category } = req.body || {};
  if (!title || typeof title !== "string" || !title.trim()) {
    return res.status(400).json({ error: "Goal title is required." });
  }

  try {
    const systemInstruction = `You are an elite, results-focused AI Life & Performance Coach.
Divide the goal into 3-5 sequential phases/milestones, each with 2-4 actionable tasks.
Return ONLY valid JSON:
{
  "milestones": [
    {
      "title": "Milestone Title",
      "description": "Short description",
      "dueDate": "Week 1",
      "tasks": [{ "title": "Actionable Step", "description": "Short description", "priority": "high" }]
    }
  ]
}`;

    const prompt = `Goal: "${title.trim()}"
Description: "${description || "No description provided"}"
Timeframe: "${timeframe || "monthly"}"
Category: "${category || "personal"}"`;

    const result = await getAIResponse(prompt, systemInstruction, true);
    const parsed = JSON.parse(result.text);
    return res.json(parsed);
  } catch (err: any) {
    if (err instanceof AIConfigError || err instanceof AIProviderError) {
      return res.status(err.status).json({ error: err.message, code: err.code });
    }
    console.error("[plans] generate-milestones-ai error:", err?.message || err);
    return res.status(502).json({ error: "Failed to generate valid AI milestones.", code: "AI_PARSE_ERROR" });
  }
});

// POST /api/goals/:id/generate-ai-plan — Verifies ownership before replacing milestones/tasks
plansRouter.post(
  "/goals/:id/generate-ai-plan",
  requireAuth,
  async (req: AuthenticatedRequest, res) => {
    const { userId, db } = getAuthContext(req);
    const id = String(req.params.id || "");
    const { title, description, timeframe, category } = req.body || {};

    if (!isValidUUID(id)) {
      return res.status(400).json({ error: "Invalid goal ID.", code: "BAD_REQUEST" });
    }
    if (!title || typeof title !== "string" || !title.trim()) {
      return res.status(400).json({ error: "Goal title is required." });
    }

    try {
      // Enforce resource ownership strictly against the verified JWT userId
      const { data: existingGoal, error: gErr } = await db
        .from("goals")
        .select("id")
        .eq("id", id)
        .eq("user_id", userId)
        .maybeSingle();

      if (gErr) throw gErr;
      if (!existingGoal) {
        return res.status(404).json({ error: "Goal not found or access denied." });
      }

      const systemInstruction = `You are an elite, results-focused AI Life & Performance Coach.
Divide the goal into 3-5 sequential phases/milestones, each with 2-4 actionable tasks.
Return ONLY valid JSON:
{
  "milestones": [
    {
      "title": "Milestone Title",
      "duration": "Week 1",
      "tasks": [{ "title": "Actionable Step", "description": "Short description", "priority": "high" }]
    }
  ]
}`;

      const prompt = `Goal: "${title.trim()}"
Description: "${description || "No description provided"}"
Timeframe: "${timeframe || "monthly"}"
Category: "${category || "personal"}"`;

      const result = await getAIResponse(prompt, systemInstruction, true);
      const parsed = JSON.parse(result.text);
      const milestones = Array.isArray(parsed?.milestones) ? parsed.milestones : [];

      await db.from("milestones").delete().eq("goal_id", id);
      await db.from("tasks").delete().eq("goal_id", id).eq("user_id", userId);

      for (let index = 0; index < milestones.length; index++) {
        const m = milestones[index];
        const { data: insertedMilestone, error: mErr } = await db
          .from("milestones")
          .insert({
            goal_id: id,
            title: m.title || `Phase ${index + 1}`,
            is_done: false,
            order_index: index,
            discription: m.duration || m.description || m.discription || "",
            due_date: m.due_date || null,
          })
          .select()
          .single();

        if (mErr || !insertedMilestone) {
          console.error(`[plans] Error inserting milestone ${index}:`, mErr);
          continue;
        }

        if (Array.isArray(m.tasks) && m.tasks.length > 0) {
          const todayStr = new Date().toISOString().split("T")[0];
          const tasksToInsert = m.tasks.map((t: any) => ({
            user_id: userId,
            title: t.title,
            description: `${t.description || ""}\n\n[Phase: ${insertedMilestone.title}]`,
            priority: t.priority || "medium",
            status: "todo",
            goal_id: id,
            milestone_id: insertedMilestone.id,
            due_date: todayStr,
            created_at: new Date().toISOString(),
          }));

          const { error: tErr } = await db.from("tasks").insert(tasksToInsert);
          if (tErr) {
            const withoutMilestone = tasksToInsert.map(({ milestone_id, ...rest }: any) => rest);
            await db.from("tasks").insert(withoutMilestone);
          }
        }
      }

      await db
        .from("goals")
        .update({
          progress: 0,
          metadata: {
            ai_generated: true,
            generated_at: new Date().toISOString(),
            current_phase: milestones[0]?.title || "Foundations",
          },
        })
        .eq("id", id)
        .eq("user_id", userId);

      return res.json({ success: true, parsed });
    } catch (err: any) {
      if (err instanceof AIConfigError || err instanceof AIProviderError) {
        return res.status(err.status).json({ error: err.message, code: err.code });
      }
      console.error("[plans] generate-ai-plan error:", err?.message || err);
      return res.status(500).json({ error: "Failed to generate AI plan.", code: "PLAN_ERROR" });
    }
  }
);

// GET /api/monthly-plans
plansRouter.get("/monthly-plans", requireAuth, async (req: AuthenticatedRequest, res) => {
  const { userId, db } = getAuthContext(req);
  try {
    const { data, error } = await db
      .from("monthly_plans")
      .select("*")
      .eq("user_id", userId)
      .order("month", { ascending: false });

    if (error) throw error;
    return res.json(data || []);
  } catch (err: any) {
    console.error("[plans] GET /api/monthly-plans error:", err?.message || err);
    return res.status(500).json({ error: "Failed to load monthly plans.", code: "DB_ERROR" });
  }
});

// POST /api/monthly-plans
plansRouter.post("/monthly-plans", requireAuth, async (req: AuthenticatedRequest, res) => {
  const { userId, db } = getAuthContext(req);
  const { month, ai_summary, focus_areas } = req.body || {};

  if (!month) {
    return res.status(400).json({ error: "Month is required." });
  }

  try {
    const { data, error } = await db
      .from("monthly_plans")
      .upsert(
        {
          user_id: userId,
          month,
          ai_summary: ai_summary || "",
          focus_areas: Array.isArray(focus_areas) ? focus_areas : [],
          generated_at: new Date().toISOString(),
        },
        { onConflict: "user_id,month" }
      )
      .select()
      .single();

    if (error) throw error;
    return res.status(201).json(data);
  } catch (err: any) {
    console.error("[plans] POST /api/monthly-plans error:", err?.message || err);
    return res.status(500).json({ error: "Failed to save monthly plan.", code: "DB_ERROR" });
  }
});

// POST /api/monthly-plans/generate
plansRouter.post("/monthly-plans/generate", requireAuth, async (req: AuthenticatedRequest, res) => {
  const { userId, db } = getAuthContext(req);
  const { month } = req.body || {};

  if (!month) {
    return res.status(400).json({ error: "Month is required." });
  }

  try {
    const [{ data: goals }, { data: habits }] = await Promise.all([
      db.from("goals").select("title, description, timeframe").eq("user_id", userId),
      db.from("habits").select("title, category").eq("user_id", userId),
    ]);

    const activeGoalsText = (goals || [])
      .map((g: any) => `- [${g.timeframe || "long-term"}] ${g.title}: ${g.description || ""}`)
      .join("\n");
    const activeHabitsText = (habits || [])
      .map((h: any) => `- [${h.category || ""}] ${h.title}`)
      .join("\n");

    const dateObj = new Date(month);
    const monthLabelEn = dateObj.toLocaleDateString("en-US", { month: "long", year: "numeric" });
    const monthLabelAr = dateObj.toLocaleDateString("ar-EG", { month: "long", year: "numeric" });

    const systemInstruction = `You are an elite, results-focused AI Life & Performance Coach.
Provide a high-performance monthly strategic roadmap for ${monthLabelEn} (month: ${month}).
Return ONLY valid JSON:
{
  "ai_summary": "Detailed summary in friendly Egyptian Arabic.",
  "focus_areas": [
    { "title": "Focus Title", "description": "Focus detail", "category": "career/health/personal" }
  ]
}
Provide strictly 2 to 4 focus areas.
Active Goals:
${activeGoalsText || "None"}
Active Habits:
${activeHabitsText || "None"}`;

    const result = await getAIResponse(
      `Generate a customized strategic monthly plan for ${monthLabelEn} (${monthLabelAr}).`,
      systemInstruction,
      true
    );
    const parsed = JSON.parse(result.text);

    const { data, error } = await db
      .from("monthly_plans")
      .upsert(
        {
          user_id: userId,
          month,
          ai_summary: parsed.ai_summary || "",
          focus_areas: Array.isArray(parsed.focus_areas) ? parsed.focus_areas : [],
          generated_at: new Date().toISOString(),
        },
        { onConflict: "user_id,month" }
      )
      .select()
      .single();

    if (error) throw error;
    return res.json(data);
  } catch (err: any) {
    if (err instanceof AIConfigError || err instanceof AIProviderError) {
      return res.status(err.status).json({ error: err.message, code: err.code });
    }
    console.error("[plans] POST /api/monthly-plans/generate error:", err?.message || err);
    return res.status(500).json({ error: "Failed to generate monthly plan.", code: "PLAN_ERROR" });
  }
});

// DELETE /api/monthly-plans/:id
plansRouter.delete("/monthly-plans/:id", requireAuth, async (req: AuthenticatedRequest, res) => {
  const { userId, db } = getAuthContext(req);
  const id = String(req.params.id || "");
  if (!isValidUUID(id)) {
    return res.status(400).json({ error: "Invalid plan ID.", code: "BAD_REQUEST" });
  }

  try {
    const { error } = await db
      .from("monthly_plans")
      .delete()
      .eq("id", id)
      .eq("user_id", userId);

    if (error) throw error;
    return res.json({ success: true });
  } catch (err: any) {
    console.error("[plans] DELETE /api/monthly-plans/:id error:", err?.message || err);
    return res.status(500).json({ error: "Failed to delete monthly plan.", code: "DB_ERROR" });
  }
});
