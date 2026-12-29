import { Router } from "express";
import type { Project } from "../../types/projects";
import { getAuthContext, requireAuth, type AuthenticatedRequest } from "../middleware/auth";
import { AIConfigError, AIProviderError, getAIResponse } from "../services/ai";
import {
  dbToProject,
  dbToSession,
  generateUUID,
  isValidUUID,
  parseGithubUrl,
  projectToDb,
  sessionToDb,
} from "../utils/mappers";

export const projectsRouter = Router();

const SAFE_GH_SEGMENT = /^[A-Za-z0-9_.-]+$/;

// GET /api/projects — List authenticated user's projects
projectsRouter.get("/projects", requireAuth, async (req: AuthenticatedRequest, res) => {
  const { userId, db } = getAuthContext(req);
  try {
    const { data: dbProj, error } = await db
      .from("projects")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false });

    if (error) throw error;

    const projectIds = (dbProj || []).map((p: any) => p.id);
    const sessionsByProject = new Map<string, any[]>();
    if (projectIds.length > 0) {
      const { data: allSessions, error: sErr } = await db
        .from("sessions")
        .select("*")
        .in("project_id", projectIds)
        .order("date", { ascending: false });
      if (sErr) throw sErr;
      for (const s of allSessions || []) {
        const list = sessionsByProject.get(s.project_id) || [];
        list.push(s);
        sessionsByProject.set(s.project_id, list);
      }
    }

    const mapped = (dbProj || []).map((p: any) =>
      dbToProject(p, sessionsByProject.get(p.id) || [])
    );
    return res.json(mapped);
  } catch (err: any) {
    console.error("[projects] GET /api/projects error:", err?.message || err);
    return res.status(500).json({ error: "Failed to load projects.", code: "DB_ERROR" });
  }
});

// GET /api/projects/stats — Aggregated stats for authenticated user
projectsRouter.get("/projects/stats", requireAuth, async (req: AuthenticatedRequest, res) => {
  const { userId, db } = getAuthContext(req);
  try {
    const { data: dbProj, error } = await db
      .from("projects")
      .select("*")
      .eq("user_id", userId);

    if (error) throw error;

    const projectIds = (dbProj || []).map((p: any) => p.id);
    const sessionsByProject = new Map<string, any[]>();
    if (projectIds.length > 0) {
      const { data: allSessions } = await db
        .from("sessions")
        .select("*")
        .in("project_id", projectIds);
      for (const s of allSessions || []) {
        const list = sessionsByProject.get(s.project_id) || [];
        list.push(s);
        sessionsByProject.set(s.project_id, list);
      }
    }

    const projects: Project[] = (dbProj || []).map((p: any) =>
      dbToProject(p, sessionsByProject.get(p.id) || [])
    );

    const totalProjects = projects.length;
    const activeProjects = projects.filter(
      (p) => p.status === "in-progress" || p.status === "planning"
    ).length;
    const completedProjects = projects.filter((p) => p.status === "completed").length;
    const onHoldProjects = projects.filter((p) => p.status === "on-hold").length;
    const totalHoursLogged = Number(
      projects.reduce((acc, p) => acc + (p.totalHoursSpent || 0), 0).toFixed(1)
    );
    const averageProgress =
      totalProjects > 0
        ? Math.round(projects.reduce((acc, p) => acc + (p.progress || 0), 0) / totalProjects)
        : 0;
    const completionRate =
      totalProjects > 0 ? Math.round((completedProjects / totalProjects) * 100) : 0;

    return res.json({
      totalProjects,
      activeProjects,
      completedProjects,
      onHoldProjects,
      totalHoursLogged,
      averageProgress,
      completionRate,
    });
  } catch (err: any) {
    console.error("[projects] GET /api/projects/stats error:", err?.message || err);
    return res.status(500).json({ error: "Failed to load project statistics.", code: "DB_ERROR" });
  }
});

// GET /api/projects/:id — Single project details
projectsRouter.get("/projects/:id", requireAuth, async (req: AuthenticatedRequest, res) => {
  const { userId, db } = getAuthContext(req);
  const id = String(req.params.id || "");
  if (!isValidUUID(id)) {
    return res.status(400).json({ error: "Invalid project ID.", code: "BAD_REQUEST" });
  }

  try {
    const { data: dbProj, error } = await db
      .from("projects")
      .select("*")
      .eq("id", id)
      .eq("user_id", userId)
      .maybeSingle();

    if (error) throw error;
    if (!dbProj) {
      return res.status(404).json({ error: "Project not found or access denied." });
    }

    const { data: dbSess, error: sErr } = await db
      .from("sessions")
      .select("*")
      .eq("project_id", id)
      .order("date", { ascending: false });

    if (sErr) throw sErr;

    return res.json(dbToProject(dbProj, dbSess || []));
  } catch (err: any) {
    console.error(`[projects] GET /api/projects/${id} error:`, err?.message || err);
    return res.status(500).json({ error: "Failed to load project.", code: "DB_ERROR" });
  }
});

// GET /api/projects/:id/analytics — Project analytics
projectsRouter.get("/projects/:id/analytics", requireAuth, async (req: AuthenticatedRequest, res) => {
  const { userId, db } = getAuthContext(req);
  const id = String(req.params.id || "");
  if (!isValidUUID(id)) {
    return res.status(400).json({ error: "Invalid project ID.", code: "BAD_REQUEST" });
  }

  try {
    const { data: dbProj, error: pErr } = await db
      .from("projects")
      .select("id")
      .eq("id", id)
      .eq("user_id", userId)
      .maybeSingle();

    if (pErr) throw pErr;
    if (!dbProj) {
      return res.status(404).json({ error: "Project not found or access denied." });
    }

    const [{ data: dbSess, error: sErr }, { data: fetchedTasks, error: tErr }] =
      await Promise.all([
        db.from("sessions").select("*").eq("project_id", id).order("date", { ascending: true }),
        db.from("tasks").select("id, title, status, spent_min").eq("project_id", id).eq("user_id", userId),
      ]);

    if (sErr) throw sErr;
    if (tErr) throw tErr;

    const sessions = (dbSess || []).map(dbToSession);
    const dbTasks = fetchedTasks || [];

    const moods = sessions.reduce((acc: Record<string, number>, s) => {
      if (s.mood) acc[s.mood] = (acc[s.mood] || 0) + 1;
      return acc;
    }, {});

    const totalMinutes = sessions.reduce((acc, s) => acc + (Number(s.duration) || 0), 0);
    const totalTasksCount = dbTasks.length;
    const completedTasksCount = dbTasks.filter((t: any) => t.status === "done").length;
    const pendingTasksCount = dbTasks.filter(
      (t: any) => t.status !== "done" && t.status !== "cancelled"
    ).length;
    const tasksTotalMinutes = dbTasks.reduce(
      (sum: number, t: any) => sum + (Number(t.spent_min) || 0),
      0
    );

    return res.json({
      totalMinutes,
      avgSessionDuration: sessions.length > 0 ? Math.round(totalMinutes / sessions.length) : 0,
      moodDistribution: moods,
      recentVelocity: sessions.slice(-5).map((s) => ({
        date: s.date,
        duration: s.duration,
        tasksCount: s.tasksCompleted?.length || 0,
      })),
      totalTasksCount,
      completedTasksCount,
      pendingTasksCount,
      tasksTotalMinutes,
      tasksList: dbTasks.map((t: any) => ({
        id: t.id,
        title: t.title,
        status: t.status,
        spent_min: Number(t.spent_min) || 0,
      })),
    });
  } catch (err: any) {
    console.error(`[projects] GET /api/projects/${id}/analytics error:`, err?.message || err);
    return res.status(500).json({ error: "Failed to load project analytics.", code: "DB_ERROR" });
  }
});

// POST /api/projects — Create project
projectsRouter.post("/projects", requireAuth, async (req: AuthenticatedRequest, res) => {
  const { userId, db } = getAuthContext(req);
  const body = req.body || {};

  if (!body.title || typeof body.title !== "string" || !body.title.trim()) {
    return res.status(400).json({ error: "Project title is required.", code: "BAD_REQUEST" });
  }

  const newProject: Project = {
    id: generateUUID(),
    userId,
    title: body.title.trim(),
    description: body.description || "",
    thumbnail: body.thumbnail || "",
    images: Array.isArray(body.images) ? body.images : [],
    technologies: Array.isArray(body.technologies) ? body.technologies : [],
    links: body.links && typeof body.links === "object" ? body.links : {},
    status: body.status || "planning",
    priority: body.priority || "medium",
    estimatedHours: Number(body.estimatedHours) || 0,
    totalHoursSpent: 0,
    plannedSessions: Number(body.plannedSessions || body.plannedSesions) || 0,
    completedSessions: 0,
    sessions: [],
    progress: Math.min(100, Math.max(0, Number(body.progress) || 0)),
    currentPhase: body.currentPhase || "Design",
    lastMilestone: body.lastMilestone || "",
    nextMilestone: body.nextMilestone || "",
    aiContext: body.aiContext || "Project initialized in planning phase.",
    milestones: Array.isArray(body.milestones) ? body.milestones : [],
    startDate: body.startDate || new Date().toISOString().split("T")[0],
    targetEndDate: body.targetEndDate || "",
    completedDate: body.completedDate || null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  try {
    const { error } = await db.from("projects").insert(projectToDb(newProject));
    if (error) throw error;
    return res.status(201).json(newProject);
  } catch (err: any) {
    console.error("[projects] POST /api/projects error:", err?.message || err);
    return res.status(500).json({ error: "Failed to create project.", code: "DB_ERROR" });
  }
});

// PUT /api/projects/:id — Update project
projectsRouter.put("/projects/:id", requireAuth, async (req: AuthenticatedRequest, res) => {
  const { userId, db } = getAuthContext(req);
  const id = String(req.params.id || "");
  if (!isValidUUID(id)) {
    return res.status(400).json({ error: "Invalid project ID.", code: "BAD_REQUEST" });
  }

  try {
    const { data: dbProj, error: fErr } = await db
      .from("projects")
      .select("*")
      .eq("id", id)
      .eq("user_id", userId)
      .maybeSingle();

    if (fErr) throw fErr;
    if (!dbProj) {
      return res.status(404).json({ error: "Project not found or access denied." });
    }

    const currentProject = dbToProject(dbProj, []);
    const body = req.body || {};
    const updatedProject = {
      ...currentProject,
      ...body,
      id,
      userId,
      updatedAt: new Date().toISOString(),
    };

    const dbPayload = projectToDb(updatedProject);
    const { error } = await db
      .from("projects")
      .update(dbPayload)
      .eq("id", id)
      .eq("user_id", userId);

    if (error) throw error;

    const { data: dbSess } = await db
      .from("sessions")
      .select("*")
      .eq("project_id", id)
      .order("date", { ascending: false });

    return res.json(dbToProject(dbPayload, dbSess || []));
  } catch (err: any) {
    console.error(`[projects] PUT /api/projects/${id} error:`, err?.message || err);
    return res.status(500).json({ error: "Failed to update project.", code: "DB_ERROR" });
  }
});

// DELETE /api/projects/:id — Delete project
projectsRouter.delete("/projects/:id", requireAuth, async (req: AuthenticatedRequest, res) => {
  const { userId, db } = getAuthContext(req);
  const id = String(req.params.id || "");
  if (!isValidUUID(id)) {
    return res.status(400).json({ error: "Invalid project ID.", code: "BAD_REQUEST" });
  }

  try {
    const { data: dbProj, error: fErr } = await db
      .from("projects")
      .select("id")
      .eq("id", id)
      .eq("user_id", userId)
      .maybeSingle();

    if (fErr) throw fErr;
    if (!dbProj) {
      return res.status(404).json({ error: "Project not found or access denied." });
    }

    const { error } = await db
      .from("projects")
      .delete()
      .eq("id", id)
      .eq("user_id", userId);

    if (error) throw error;
    return res.json({ success: true, message: "Project deleted successfully" });
  } catch (err: any) {
    console.error(`[projects] DELETE /api/projects/${id} error:`, err?.message || err);
    return res.status(500).json({ error: "Failed to delete project.", code: "DB_ERROR" });
  }
});

// GET /api/projects/:id/github — Fetch GitHub repo telemetry safely
projectsRouter.get("/projects/:id/github", requireAuth, async (req: AuthenticatedRequest, res) => {
  const { userId, db } = getAuthContext(req);
  const id = String(req.params.id || "");
  if (!isValidUUID(id)) {
    return res.status(400).json({ error: "Invalid project ID.", code: "BAD_REQUEST" });
  }

  try {
    const { data: dbProj, error: pErr } = await db
      .from("projects")
      .select("*")
      .eq("id", id)
      .eq("user_id", userId)
      .maybeSingle();

    if (pErr) throw pErr;
    if (!dbProj) {
      return res.status(404).json({ error: "Project not found." });
    }

    const project = dbToProject(dbProj, []);
    const githubUrl = project.links?.github;
    if (!githubUrl) {
      return res.json({ configured: false, error: "No GitHub URL configured for this project." });
    }

    const repoInfo = parseGithubUrl(githubUrl);
    if (
      !repoInfo ||
      !SAFE_GH_SEGMENT.test(repoInfo.owner) ||
      !SAFE_GH_SEGMENT.test(repoInfo.repo)
    ) {
      return res.status(400).json({
        configured: false,
        error: "Invalid GitHub URL format. Expected 'https://github.com/owner/repo'.",
      });
    }

    const owner = encodeURIComponent(repoInfo.owner);
    const repo = encodeURIComponent(repoInfo.repo);
    const token = process.env.GITHUB_TOKEN;
    const headers: Record<string, string> = { "User-Agent": "AI-Coach-Pro-App" };
    if (token) headers.Authorization = `token ${token}`;

    const repoRes = await fetch(`https://api.github.com/repos/${owner}/${repo}`, { headers });
    if (!repoRes.ok) {
      if (repoRes.status === 404) {
        return res.status(404).json({
          configured: true,
          error: "Repository not found or requires a GITHUB_TOKEN with repo access.",
        });
      }
      return res.status(502).json({
        configured: true,
        error: `GitHub API returned status ${repoRes.status}.`,
      });
    }
    const repoData: any = await repoRes.json();

    const [commitsRes, pullsRes, langRes] = await Promise.all([
      fetch(`https://api.github.com/repos/${owner}/${repo}/commits?per_page=5`, { headers }),
      fetch(`https://api.github.com/repos/${owner}/${repo}/pulls?per_page=5&state=all`, { headers }),
      fetch(`https://api.github.com/repos/${owner}/${repo}/languages`, { headers }),
    ]);

    const commitsData = commitsRes.ok ? await commitsRes.json() : [];
    const pullsData = pullsRes.ok ? await pullsRes.json() : [];
    const languages = langRes.ok ? await langRes.json() : {};

    return res.json({
      configured: true,
      repo: {
        name: repoData.name,
        fullName: repoData.full_name,
        description: repoData.description,
        stars: repoData.stargazers_count,
        forks: repoData.forks_count,
        openIssues: repoData.open_issues_count,
        defaultBranch: repoData.default_branch,
        updatedAt: repoData.updated_at,
        htmlUrl: repoData.html_url,
      },
      commits: Array.isArray(commitsData)
        ? commitsData.map((c: any) => ({
            sha: c.sha,
            message: c.commit?.message,
            author: c.commit?.author?.name || c.author?.login,
            date: c.commit?.author?.date,
            url: c.html_url,
          }))
        : [],
      pulls: Array.isArray(pullsData)
        ? pullsData.map((p: any) => ({
            id: p.id,
            number: p.number,
            title: p.title,
            state: p.state,
            user: p.user?.login,
            createdAt: p.created_at,
            url: p.html_url,
          }))
        : [],
      languages,
    });
  } catch (err: any) {
    console.error(`[projects] GET /api/projects/${id}/github error:`, err?.message || err);
    return res.status(500).json({ configured: true, error: "Failed to fetch GitHub statistics." });
  }
});

// GET /api/projects/:id/sessions — List sessions
projectsRouter.get("/projects/:id/sessions", requireAuth, async (req: AuthenticatedRequest, res) => {
  const { userId, db } = getAuthContext(req);
  const id = String(req.params.id || "");
  if (!isValidUUID(id)) {
    return res.status(400).json({ error: "Invalid project ID.", code: "BAD_REQUEST" });
  }

  try {
    const { data: dbProj, error: pErr } = await db
      .from("projects")
      .select("id")
      .eq("id", id)
      .eq("user_id", userId)
      .maybeSingle();

    if (pErr) throw pErr;
    if (!dbProj) {
      return res.status(404).json({ error: "Project not found or access denied." });
    }

    const { data: dbSess, error: sErr } = await db
      .from("sessions")
      .select("*")
      .eq("project_id", id)
      .order("date", { ascending: false });

    if (sErr) throw sErr;
    return res.json((dbSess || []).map(dbToSession));
  } catch (err: any) {
    console.error(`[projects] GET /api/projects/${id}/sessions error:`, err?.message || err);
    return res.status(500).json({ error: "Failed to load sessions.", code: "DB_ERROR" });
  }
});

// POST /api/projects/:id/sessions — Log session
projectsRouter.post("/projects/:id/sessions", requireAuth, async (req: AuthenticatedRequest, res) => {
  const { userId, db } = getAuthContext(req);
  const id = String(req.params.id || "");
  if (!isValidUUID(id)) {
    return res.status(400).json({ error: "Invalid project ID.", code: "BAD_REQUEST" });
  }

  const body = req.body || {};
  const durationMin = Math.max(0, Number(body.duration) || 0);
  const hoursSpent = durationMin / 60;

  const newSession = {
    id: generateUUID(),
    projectId: id,
    title: body.title || `Working Session on ${new Date().toLocaleDateString()}`,
    description: body.description || "",
    date: body.date || new Date().toISOString().split("T")[0],
    duration: durationMin,
    tasksCompleted: Array.isArray(body.tasksCompleted) ? body.tasksCompleted : [],
    notes: body.notes || "",
    mood: body.mood || "productive",
    createdAt: new Date().toISOString(),
  };

  try {
    const { data: dbProj, error: pErr } = await db
      .from("projects")
      .select("*")
      .eq("id", id)
      .eq("user_id", userId)
      .maybeSingle();

    if (pErr) throw pErr;
    if (!dbProj) {
      return res.status(404).json({ error: "Project not found or access denied." });
    }

    const project = dbToProject(dbProj, []);
    project.totalHoursSpent = Number((project.totalHoursSpent + hoursSpent).toFixed(1));
    project.completedSessions = (project.completedSessions || 0) + 1;

    if (body.progress !== undefined) {
      project.progress = Math.min(100, Math.max(0, Number(body.progress)));
    } else {
      project.progress = Math.min(100, project.progress + 5);
    }

    if (project.progress === 100) {
      project.status = "completed";
      project.completedDate = new Date().toISOString().split("T")[0];
    } else if (project.status === "planning") {
      project.status = "in-progress";
    }
    project.updatedAt = new Date().toISOString();

    const { error: sInsertErr } = await db.from("sessions").insert(sessionToDb(newSession));
    if (sInsertErr) throw sInsertErr;

    const { error: pUpdateErr } = await db
      .from("projects")
      .update(projectToDb(project))
      .eq("id", id)
      .eq("user_id", userId);
    if (pUpdateErr) throw pUpdateErr;

    const { data: allSess } = await db
      .from("sessions")
      .select("*")
      .eq("project_id", id)
      .order("date", { ascending: false });

    return res.status(201).json({
      session: newSession,
      project: dbToProject(projectToDb(project), allSess || []),
    });
  } catch (err: any) {
    console.error(`[projects] POST /api/projects/${id}/sessions error:`, err?.message || err);
    return res.status(500).json({ error: "Failed to log project session.", code: "DB_ERROR" });
  }
});

// PUT /api/projects/:id/sessions/:sid — Update session
projectsRouter.put(
  "/projects/:id/sessions/:sid",
  requireAuth,
  async (req: AuthenticatedRequest, res) => {
    const { userId, db } = getAuthContext(req);
    const id = String(req.params.id || "");
    const sid = String(req.params.sid || "");
    if (!isValidUUID(id) || !isValidUUID(sid)) {
      return res.status(400).json({ error: "Invalid project or session ID.", code: "BAD_REQUEST" });
    }

    const body = req.body || {};

    try {
      const { data: dbProj, error: pErr } = await db
        .from("projects")
        .select("*")
        .eq("id", id)
        .eq("user_id", userId)
        .maybeSingle();

      if (pErr) throw pErr;
      if (!dbProj) {
        return res.status(404).json({ error: "Project not found or access denied." });
      }

      const { data: dbSess, error: sErr } = await db
        .from("sessions")
        .select("*")
        .eq("id", sid)
        .eq("project_id", id)
        .maybeSingle();

      if (sErr) throw sErr;
      if (!dbSess) {
        return res.status(404).json({ error: "Session not found." });
      }

      const oldSession = dbToSession(dbSess);
      const durationDiffHours = ((Number(body.duration) || 0) - (oldSession.duration || 0)) / 60;

      const project = dbToProject(dbProj, []);
      project.totalHoursSpent = Math.max(
        0,
        Number((project.totalHoursSpent + durationDiffHours).toFixed(1))
      );
      project.updatedAt = new Date().toISOString();

      const updatedSession = {
        ...oldSession,
        ...body,
        id: sid,
        projectId: id,
      };

      const { error: sUpdateErr } = await db
        .from("sessions")
        .update(sessionToDb(updatedSession))
        .eq("id", sid)
        .eq("project_id", id);
      if (sUpdateErr) throw sUpdateErr;

      const { error: pUpdateErr } = await db
        .from("projects")
        .update(projectToDb(project))
        .eq("id", id)
        .eq("user_id", userId);
      if (pUpdateErr) throw pUpdateErr;

      return res.json(updatedSession);
    } catch (err: any) {
      console.error(
        `[projects] PUT /api/projects/${id}/sessions/${sid} error:`,
        err?.message || err
      );
      return res.status(500).json({ error: "Failed to update session.", code: "DB_ERROR" });
    }
  }
);

// POST /api/ai/estimate-project — Authenticated AI project estimation (no fabricated fallback)
projectsRouter.post("/ai/estimate-project", requireAuth, async (req, res) => {
  const { title, description } = req.body || {};
  if (!title || typeof title !== "string" || !title.trim()) {
    return res.status(400).json({ error: "Project title is required." });
  }

  try {
    const prompt = `User adds new project: "${title}"\nDescription: "${description || "None"}"\n
Help me:
1. Suggest dividing the project into milestones with titles, estimatedHours, and tasks
2. Estimate the total Required Hours
3. Suggest a suitable number of sessions
4. Specify the appropriate technologies if none has been specified
5. Suggest an initial task breakdown and development phases.
Return valid JSON only.`;

    const systemInstruction = `You are a Senior Project Manager Assistant.
Response Schema (JSON):
{
  "milestones": [{ "title": "string", "estimatedHours": 12, "tasks": ["string"] }],
  "totalEstimatedHours": 32,
  "suggestedSessions": 16,
  "technologies": ["string"],
  "phases": ["string"]
}`;

    const result = await getAIResponse(prompt, systemInstruction, true);
    return res.json(JSON.parse(result.text));
  } catch (err: any) {
    if (err instanceof AIConfigError || err instanceof AIProviderError) {
      return res.status(err.status).json({ error: err.message, code: err.code });
    }
    console.error("[projects] AI estimation error:", err?.message || err);
    return res.status(502).json({ error: "Failed to generate valid AI estimation.", code: "AI_PARSE_ERROR" });
  }
});

// POST /api/ai/analyze-project — Authenticated AI project health analysis
projectsRouter.post("/ai/analyze-project", requireAuth, async (req, res) => {
  const { projectTitle, progress, lastSession, blockers } = req.body || {};
  try {
    const prompt = `Project: "${projectTitle || "Untitled"}"
Progress: ${progress || 0}%
Last session: "${lastSession || "None logged yet"}"
Current issues/blockers: "${blockers || "None stated"}"
Check if on track, recommend next session focus, and estimate remaining hours.`;

    const systemInstruction = `You are a career-focused project advisor.
Response Schema (JSON):
{
  "onTrack": true,
  "recommendation": "Main message string",
  "nextSessionSuggestions": ["suggestion 1", "suggestion 2"],
  "estimateRemainingHours": 10,
  "warnings": ["warning 1"]
}`;

    const result = await getAIResponse(prompt, systemInstruction, true);
    return res.json(JSON.parse(result.text));
  } catch (err: any) {
    if (err instanceof AIConfigError || err instanceof AIProviderError) {
      return res.status(err.status).json({ error: err.message, code: err.code });
    }
    console.error("[projects] AI analysis error:", err?.message || err);
    return res.status(502).json({ error: "Failed to parse AI project analysis.", code: "AI_PARSE_ERROR" });
  }
});

// POST /api/ai/daily-plan — Authenticated AI daily prioritization
projectsRouter.post("/ai/daily-plan", requireAuth, async (req, res) => {
  const { activeProjects, availableHours } = req.body || {};
  try {
    const prompt = `I have ${Array.isArray(activeProjects) ? activeProjects.length : 0} active projects:
${JSON.stringify(activeProjects || [])}
Context: I have ${availableHours || 4} hours available today.
Prioritize, allocate hours, and highlight urgent items.`;

    const systemInstruction = `You are an AI planner.
Response Schema (JSON):
{
  "prioritizedProjects": [{ "projectId": "string", "suggestedHours": 2, "reason": "string" }],
  "urgentTasks": ["string"],
  "recommendations": ["string"]
}`;

    const result = await getAIResponse(prompt, systemInstruction, true);
    return res.json(JSON.parse(result.text));
  } catch (err: any) {
    if (err instanceof AIConfigError || err instanceof AIProviderError) {
      return res.status(err.status).json({ error: err.message, code: err.code });
    }
    console.error("[projects] AI daily plan error:", err?.message || err);
    return res.status(502).json({ error: "Failed to parse AI daily plan.", code: "AI_PARSE_ERROR" });
  }
});
