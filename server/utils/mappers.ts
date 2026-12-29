import crypto from "crypto";
import type { Project, Session } from "../../types/projects";

export function generateUUID(): string {
  return crypto.randomUUID();
}

export function isValidUUID(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}

export function stripJsonFences(raw: string): string {
  let clean = String(raw || "").trim();
  if (clean.startsWith("```json")) clean = clean.slice(7);
  else if (clean.startsWith("```")) clean = clean.slice(3);
  if (clean.endsWith("```")) clean = clean.slice(0, -3);
  return clean.trim();
}

export function dbToSession(row: any): Session {
  return {
    id: row.id,
    projectId: row.project_id,
    title: row.title || "",
    description: row.description || "",
    date: row.date,
    duration: Number(row.duration) || 0,
    tasksCompleted: row.tasks_completed || [],
    notes: row.notes || "",
    mood: row.mood,
    createdAt: row.created_at || new Date().toISOString(),
  };
}

export function sessionToDb(s: any): Record<string, any> {
  return {
    id: s.id,
    project_id: s.projectId,
    title: s.title || "",
    description: s.description || "",
    date: s.date,
    duration: Number(s.duration) || 0,
    tasks_completed: s.tasksCompleted || [],
    notes: s.notes || "",
    mood: s.mood || "productive",
  };
}

export function dbToProject(row: any, sessions: any[] = []): Project {
  let aiContext = row.ai_context || "";
  let milestones: any[] = [];
  try {
    if (typeof aiContext === "string" && aiContext.startsWith("{")) {
      const parsed = JSON.parse(aiContext);
      aiContext = parsed.aiContext || "";
      milestones = parsed.milestones || [];
    }
  } catch {
    // Keep raw text when ai_context is plain text.
  }

  const computedTotalHours =
    sessions.length > 0
      ? Number(
          (
            sessions.reduce((sum, s) => sum + (Number(s.duration) || 0), 0) / 60
          ).toFixed(1)
        )
      : Number(row.total_hours_spent) || 0;

  const computedCompletedSessions =
    sessions.length > 0 ? sessions.length : Number(row.completed_sessions) || 0;

  return {
    id: row.id,
    userId: row.user_id,
    title: row.title,
    description: row.description || "",
    thumbnail: row.thumbnail || "",
    images: row.images || [],
    technologies: row.technologies || [],
    links: row.links || {},
    status: row.status || "planning",
    priority: row.priority || "medium",
    estimatedHours: Number(row.estimated_hours) || 0,
    totalHoursSpent: computedTotalHours,
    plannedSessions: Number(row.planned_sessions) || 0,
    completedSessions: computedCompletedSessions,
    progress: Number(row.progress) || 0,
    currentPhase: row.current_phase || "",
    lastMilestone: row.last_milestone || "",
    nextMilestone: row.next_milestone || "",
    aiContext,
    milestones,
    startDate: row.start_date || "",
    targetEndDate: row.target_end_date || "",
    completedDate: row.completed_date || null,
    createdAt: row.created_at || new Date().toISOString(),
    updatedAt: row.updated_at || new Date().toISOString(),
    sessions: sessions.map(dbToSession),
  };
}

export function projectToDb(p: any): Record<string, any> {
  let aiContextValue = p.aiContext || "";
  if (Array.isArray(p.milestones) && p.milestones.length > 0) {
    aiContextValue = JSON.stringify({
      aiContext: p.aiContext || "",
      milestones: p.milestones,
    });
  }

  return {
    id: p.id,
    user_id: p.userId,
    title: p.title || "Untitled Project",
    description: p.description || "",
    thumbnail: p.thumbnail || "",
    images: p.images || [],
    technologies: p.technologies || [],
    links: p.links || {},
    status: p.status || "planning",
    priority: p.priority || "medium",
    estimated_hours: Number(p.estimatedHours) || 0,
    total_hours_spent: Number(p.totalHoursSpent) || 0,
    planned_sessions: Number(p.plannedSessions || p.plannedSesions) || 0,
    completed_sessions: Number(p.completedSessions) || 0,
    progress: Number(p.progress) || 0,
    current_phase: p.currentPhase || "",
    last_milestone: p.lastMilestone || "",
    next_milestone: p.nextMilestone || "",
    ai_context: aiContextValue,
    start_date: p.startDate || null,
    target_end_date: p.targetEndDate || null,
    completed_date: p.completedDate || null,
  };
}

export function parseGithubUrl(url: string): { owner: string; repo: string } | null {
  if (!url) return null;
  const cleanUrl = url.replace(/^(https?:\/\/)?(www\.)?github\.com\//i, "").trim();
  const parts = cleanUrl.split("/");
  if (parts.length >= 2 && parts[0] && parts[1]) {
    return {
      owner: parts[0],
      repo: parts[1].replace(/\.git$/i, ""),
    };
  }
  return null;
}
