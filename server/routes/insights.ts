import { Router } from "express";
import { getAuthContext, requireAuth, type AuthenticatedRequest } from "../middleware/auth";
import {
  AIConfigError,
  AIProviderError,
  getAIResponse,
  getAIResponseWithHistory,
} from "../services/ai";

export const insightsRouter = Router();

// GET /api/insights — Strictly backed by Supabase (zero local JSON file storage)
insightsRouter.get("/insights", requireAuth, async (req: AuthenticatedRequest, res) => {
  const { userId, db } = getAuthContext(req);
  try {
    const { data, error } = await db
      .from("insights")
      .select("*")
      .eq("user_id", userId)
      .order("period_start", { ascending: false });

    if (error) throw error;
    return res.json(data || []);
  } catch (err: any) {
    console.error("[insights] GET /api/insights error:", err?.message || err);
    return res.status(500).json({ error: "Failed to load insights.", code: "DB_ERROR" });
  }
});

// POST /api/insights/generate
insightsRouter.post("/insights/generate", requireAuth, async (req: AuthenticatedRequest, res) => {
  const { userId, db } = getAuthContext(req);
  const { period, period_start } = req.body || {};

  if (!period || !period_start) {
    return res.status(400).json({ error: "period and period_start are required." });
  }

  const startDate = new Date(period_start);
  if (Number.isNaN(startDate.getTime())) {
    return res.status(400).json({ error: "Invalid period_start date." });
  }

  const endDate = new Date(startDate);
  if (period === "weekly") {
    endDate.setDate(startDate.getDate() + 6);
  } else if (period === "monthly") {
    endDate.setMonth(startDate.getMonth() + 1);
    endDate.setDate(endDate.getDate() - 1);
  } else {
    return res.status(400).json({ error: "period must be 'weekly' or 'monthly'." });
  }

  const startDateStr = startDate.toISOString().split("T")[0];
  const endDateStr = endDate.toISOString().split("T")[0];

  try {
    const [{ data: tasksData, error: tErr }, { data: habitsData, error: hErr }, { data: logsData, error: lErr }] =
      await Promise.all([
        db
          .from("tasks")
          .select("status, daily_schedule, scheduled_time")
          .eq("user_id", userId)
          .gte("daily_schedule", startDateStr)
          .lte("daily_schedule", endDateStr),
        db.from("habits").select("is_active, target_per_week").eq("user_id", userId),
        db
          .from("habit_logs")
          .select("completed_at, date")
          .eq("user_id", userId)
          .gte("completed_at", `${startDateStr}T00:00:00Z`)
          .lte("completed_at", `${endDateStr}T23:59:59Z`),
      ]);

    if (tErr) throw tErr;
    if (hErr) throw hErr;
    if (lErr) throw lErr;

    const tasks = tasksData || [];
    const habits = habitsData || [];
    const habitLogs = logsData || [];

    const totalTasks = tasks.length;
    const completedTasks = tasks.filter(
      (t: any) => t.status === "done" || t.status === "completed"
    ).length;
    const completion_rate = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

    const activeHabits = habits.filter((h: any) => h.is_active !== false);
    const weeklyTarget = activeHabits.reduce((sum: number, h: any) => sum + (h.target_per_week || 5), 0) || 5;
    const expectedLogs = period === "weekly" ? weeklyTarget : weeklyTarget * 4;
    const habit_score =
      expectedLogs > 0 ? Math.min(100, Math.round((habitLogs.length / expectedLogs) * 100)) : 0;

    const dayNames = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
    const dayScores: Record<string, { completed: number; total: number }> = {};
    dayNames.forEach((d) => {
      dayScores[d] = { completed: 0, total: 0 };
    });

    tasks.forEach((t: any) => {
      if (t.daily_schedule) {
        const d = new Date(t.daily_schedule);
        const dayName = dayNames[d.getDay()];
        if (dayName) {
          dayScores[dayName].total++;
          if (t.status === "done" || t.status === "completed") {
            dayScores[dayName].completed++;
          }
        }
      }
    });

    habitLogs.forEach((log: any) => {
      const logDate = log.completed_at || log.date;
      if (logDate) {
        const d = new Date(logDate);
        const dayName = dayNames[d.getDay()];
        if (dayName) {
          dayScores[dayName].completed++;
          dayScores[dayName].total++;
        }
      }
    });

    let bestDay = "Monday";
    let weakDay = "Friday";
    let maxDayCompleted = -1;
    let minDayCompleted = Infinity;
    let hasData = false;

    dayNames.forEach((d) => {
      if (dayScores[d].total > 0) hasData = true;
      if (dayScores[d].completed > maxDayCompleted) {
        maxDayCompleted = dayScores[d].completed;
        bestDay = d;
      }
      if (dayScores[d].total > 0 && dayScores[d].completed < minDayCompleted) {
        minDayCompleted = dayScores[d].completed;
        weakDay = d;
      }
    });
    if (!hasData) {
      bestDay = "Monday";
      weakDay = "Friday";
    }

    const timeBuckets = { morning: 0, afternoon: 0, evening: 0, night: 0 };
    tasks.forEach((t: any) => {
      if ((t.status === "done" || t.status === "completed") && t.scheduled_time) {
        const hour = parseInt(String(t.scheduled_time).split(":")[0], 10);
        if (!Number.isNaN(hour)) {
          if (hour >= 5 && hour < 12) timeBuckets.morning++;
          else if (hour >= 12 && hour < 17) timeBuckets.afternoon++;
          else if (hour >= 17 && hour < 22) timeBuckets.evening++;
          else timeBuckets.night++;
        }
      }
    });

    let energyPeak: keyof typeof timeBuckets = "morning";
    let maxBucket = -1;
    (Object.keys(timeBuckets) as Array<keyof typeof timeBuckets>).forEach((k) => {
      if (timeBuckets[k] > maxBucket) {
        maxBucket = timeBuckets[k];
        energyPeak = k;
      }
    });

    const prompt = `Give a concise productivity summary review for this ${period} period starting on ${period_start}.
- Task Completion Rate: ${completion_rate}% (${completedTasks}/${totalTasks})
- Habit Completion Score: ${habit_score}% (${habitLogs.length} completions)
- Best day: ${bestDay}
- Weak day: ${weakDay}
- Peak energy time: ${energyPeak}
Reply in warm, motivational Egyptian Arabic in 4-5 concise plain-text sentences without markdown symbols.`;

    const aiResult = await getAIResponse(
      prompt,
      "You are an elite performance-focused AI coach speaking in friendly Egyptian Arabic.",
      false
    );

    const payload = {
      user_id: userId,
      period,
      period_start,
      completion_rate,
      habit_score,
      best_day: bestDay,
      weak_day: weakDay,
      energy_peak: energyPeak,
      ai_feedback: aiResult.text,
      generated_at: new Date().toISOString(),
    };

    const { data, error } = await db
      .from("insights")
      .upsert(payload, { onConflict: "user_id,period,period_start" })
      .select()
      .single();

    if (error) throw error;
    return res.json(data);
  } catch (err: any) {
    if (err instanceof AIConfigError || err instanceof AIProviderError) {
      return res.status(err.status).json({ error: err.message, code: err.code });
    }
    console.error("[insights] POST /api/insights/generate error:", err?.message || err);
    return res.status(500).json({ error: "Failed to generate insights.", code: "INSIGHTS_ERROR" });
  }
});

// POST /api/insights/chat
insightsRouter.post("/insights/chat", requireAuth, async (req, res) => {
  const { history, newMessage, insight } = req.body || {};

  if (!newMessage || !insight) {
    return res.status(400).json({ error: "newMessage and insight are required." });
  }

  const systemInstruction = `You are an elite AI Life Strategist speaking in warm Egyptian Arabic.
Analyze productivity for a ${insight.period} period starting on ${insight.period_start}:
- Task Completion Rate: ${insight.completion_rate}%
- Habit Completion Score: ${insight.habit_score}%
- Best day: ${insight.best_day}
- Weakest day: ${insight.weak_day}
- Peak Energy Time: ${insight.energy_peak}
Keep answers concise, actionable, and grounded in these metrics.`;

  try {
    const result = await getAIResponseWithHistory(
      systemInstruction,
      Array.isArray(history) ? history : [],
      String(newMessage),
      false
    );
    return res.json({ reply: result.text, source: result.provider });
  } catch (err: any) {
    if (err instanceof AIConfigError || err instanceof AIProviderError) {
      return res.status(err.status).json({ error: err.message, code: err.code });
    }
    console.error("[insights] POST /api/insights/chat error:", err?.message || err);
    return res.status(500).json({ error: "Failed to communicate with AI Coach.", code: "INSIGHTS_CHAT_ERROR" });
  }
});
