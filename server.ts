import "dotenv/config";
import express from "express";
import path from "path";
import fs from "fs";
// import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import { createClient } from "@supabase/supabase-js";
import { Project, Session } from "./types/projects";

const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || "";
const supabaseAnonKey = process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY || "";
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || "";

// On the server side, we prioritize using the Service Role Key if available.
// This allows the backend to perform database operations securely across RLS boundaries.
const supabaseKey = supabaseServiceKey || supabaseAnonKey;
let supabase: any = null;
if (supabaseUrl && supabaseKey) {
  try {
    supabase = createClient(supabaseUrl, supabaseKey);
  } catch (err) {
    console.error("Failed to initialize Supabase client on backend:", err);
  }
}

if (!supabaseUrl || !supabaseKey) {
  console.warn("WARNING: Supabase credentials are not configured in environment. File fallback active.");
} else if (!supabaseServiceKey) {
  console.warn("WARNING: SUPABASE_SERVICE_ROLE_KEY is not configured on the backend. RLS policy issues might occur for server-initiated DB operations.");
}

// Helpers for mappings between PG snake_case and interface camelCase
function generateUUID() {
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, function (c) {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function dbToSession(row: any): Session {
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
    createdAt: row.created_at || new Date().toISOString()
  };
}

function sessionToDb(s: any): any {
  return {
    id: s.id,
    project_id: s.projectId,
    title: s.title || "",
    description: s.description || "",
    date: s.date,
    duration: Number(s.duration) || 0,
    tasks_completed: s.tasksCompleted || [],
    notes: s.notes || "",
    mood: s.mood || "productive"
  };
}

function dbToProject(row: any, sessions: any[] = []): Project {
  let aiContext = row.ai_context || "";
  let milestones = [];
  try {
    if (aiContext && aiContext.startsWith("{")) {
      const parsed = JSON.parse(aiContext);
      aiContext = parsed.aiContext || "";
      milestones = parsed.milestones || [];
    }
  } catch (e) {
    // raw text
  }

  const computedTotalHours = sessions.length > 0
    ? Number((sessions.reduce((sum, s) => sum + (Number(s.duration) || 0), 0) / 60).toFixed(1))
    : Number(row.total_hours_spent) || 0;

  const computedCompletedSessions = sessions.length > 0
    ? sessions.length
    : Number(row.completed_sessions) || 0;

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
    aiContext: aiContext,
    milestones: milestones,
    startDate: row.start_date || "",
    targetEndDate: row.target_end_date || "",
    completedDate: row.completed_date || null,
    createdAt: row.created_at || new Date().toISOString(),
    updatedAt: row.updated_at || new Date().toISOString(),
    sessions: sessions.map(dbToSession)
  };
}

function projectToDb(p: any): any {
  let aiContextValue = p.aiContext || "";
  if (p.milestones && p.milestones.length > 0) {
    aiContextValue = JSON.stringify({
      aiContext: p.aiContext || "",
      milestones: p.milestones || []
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
    completed_date: p.completedDate || null
  };
}

const PROJECTS_FILE = path.join(process.cwd(), "projects-db.json");

// Local File DB Helper functions
function readProjects(): any[] {
  try {
    if (!fs.existsSync(PROJECTS_FILE)) {
      fs.writeFileSync(PROJECTS_FILE, JSON.stringify([], null, 2), "utf-8");
      return [];
    }
    const data = fs.readFileSync(PROJECTS_FILE, "utf-8");
    return JSON.parse(data || "[]");
  } catch (err) {
    console.error("Error reading projects DB:", err);
    return [];
  }
}

function writeProjects(projects: any[]) {
  try {
    fs.writeFileSync(PROJECTS_FILE, JSON.stringify(projects, null, 2), "utf-8");
  } catch (err) {
    console.error("Error writing projects DB:", err);
  }
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // Helper to extract user ID gracefully
  const getUserId = (req: express.Request) => {
    const rawId = req.headers["x-user-id"] as string;
    const fallbackUuid = "00000000-0000-0000-0000-000000000000";
    if (!rawId) return fallbackUuid;
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(rawId);
    return isUuid ? rawId : fallbackUuid;
  };

  // Helper for generating intelligent, contextual Egyptian Coach responses locally if remote AI is unavailable
  const generateLocalCoachResponse = (
    systemInstruction: string,
    history: Array<{ role: 'user' | 'model'; content: string }>,
    currentPrompt: string,
    jsonMode: boolean = false,
    expectsArray: boolean = false
  ): string => {
    // If structured JSON mode is requested (e.g., subtasks, milestones, plans, tasks)
    if (jsonMode) {
      const promptLower = currentPrompt.toLowerCase();
      const isSubtaskPrompt =
        expectsArray ||
        promptLower.includes("subtask") ||
        promptLower.includes("json array of strings") ||
        promptLower.includes("مهام فرعية");

      if (isSubtaskPrompt) {
        const titleMatch = currentPrompt.match(/task:\s*"([^"]+)"/i) || currentPrompt.match(/"([^"]+)"/);
        const taskTitle = titleMatch ? titleMatch[1] : "";
        const isArabic =
          promptLower.includes("language: arabic") ||
          /[\u0600-\u06FF]/.test(taskTitle);

        const subtasks = isArabic
          ? [
              `تحديد المتطلبات والهدف النهائي لـ "${taskTitle || "المهمة"}"`,
              "تجهيز الأدوات أو الملفات المطلوبة والبدء بأول خطوة (5 دقائق)",
              `تنفيذ الجزء الأساسي بتركيز لمدة 25 دقيقة`,
              "مراجعة النتيجة النهائية والتأكد من اكتمال المهمة",
            ]
          : [
              `Clarify scope and expected outcome for "${taskTitle || "this task"}"`,
              "Gather needed notes/tools and complete the first 5-minute step",
              "Execute the core work in a focused 25-minute sprint",
              "Review final output and mark the task complete",
            ];
        return JSON.stringify(subtasks);
      }

      let goalTitle = "الهدف المطلوب";
      const goalMatch = currentPrompt.match(/Goal:\s*"([^"]+)"/i) || currentPrompt.match(/"([^"]+)"/);
      if (goalMatch) goalTitle = goalMatch[1];

      return JSON.stringify({
        milestones: [
          {
            title: `المرحلة الأولى: تأسيس وتجهيز ${goalTitle}`,
            duration: "الأسبوع 1",
            discription: "إعداد المتطلبات والأدوات الأساسية ووضع خطة العمل المفصلة",
            dueDate: "الأسبوع 1",
            tasks: [
              { title: `تجهيز خطة العمل والبيئة لـ ${goalTitle}`, description: "تحديد الأولويات والمصادر الأساسية للبدء", priority: "high" },
              { title: "تقسيم المهام وتحديد ساعات التركيز اليومية", description: "جدولة أوقات العمل في فترات ذروة الطاقة", priority: "medium" }
            ]
          },
          {
            title: `المرحلة الثانية: التنفيذ المركز لـ ${goalTitle}`,
            duration: "الأسبوع 2 - 3",
            discription: "إنجاز البنود المحورية وبناء الاستمرارية اليومية",
            dueDate: "الأسبوع 2 - 3",
            tasks: [
              { title: `تنفيذ المهام الأساسية عالية الأثر لـ ${goalTitle}`, description: "التركيز في جلسات عمل عميقة (Deep Work)", priority: "high" },
              { title: "متابعة التقدم اليومي ومعالجة العقبات", description: "مراجعة النتائج وتعديل المسار باستمرار", priority: "medium" }
            ]
          },
          {
            title: `المرحلة الثالثة: المراجعة والإطلاق النهائي`,
            duration: "الأسبوع 4",
            discription: "فحص الجودة، المراجعة النهائية، وتثبيت المخرجات",
            dueDate: "الأسبوع 4",
            tasks: [
              { title: `المراجعة والتقييم النهائي لـ ${goalTitle}`, description: "التأكد من اكتمال كل الجوانب بأعلى كفاءة", priority: "medium" },
              { title: "توثيق الدروس المستفادة والاحتفال بالإنجاز", description: "مكافأة الذات وتحديد الخطوة التالية", priority: "low" }
            ]
          }
        ]
      });
    }

    const promptLower = currentPrompt.toLowerCase();

    // 1. Initial / Welcome message
    if (currentPrompt.includes("initiate_chat_welcome")) {
      const hasExistingData = currentPrompt.includes("المستخدم ليس جديداً") || currentPrompt.includes("لديه مهام") || currentPrompt.includes("سلاسل العادات");
      if (!hasExistingData) {
        return `أهلاً بيك يا بطل! 🌟 أنا المدرب الذكي (AI Coach) بتاعك، ومهمتي أساعدك تنظم يومك وتوصل لأهدافك خطوة بخطوة من غير تسويف ولا ضغط.

كل ما تشاركني بتفاصيل يومك، أوقات نومك وصحيحانك، وطاقتك بتكون في قمتها إمتى، كل ما هقدر أفصّل لك جدول واقعي يناسبك بالمللي ويوصلك لأعلى إنتاجية.

قولي.. إيه أكتر حاجة شاغلة بالك حابب نبدأ نركز عليها وننظمها سوا النهاردة؟ 💪`;
      } else {
        return `عاش يا بطل! 👏 أنا متابع تقدمك والمهام والعادات اللي شغّال عليها، وفخور بالتزامك وسعيك المستمر.

يلا نستغل وقت طاقتك العالية عشان ننجز المهام المحورية الأول ونحافظ على سلاسل العادات بدون أي انقطاع.

قولي، تحب نراجع المهام المتبقية لليوم ولا فيه مهمة حاسس إنها تقيلة وحابب نقسمها مع بعض خطوات صغيرة؟ 🎯`;
      }
    }

    // 2. Smart explain request (how to do task in best way)
    if (promptLower.includes("how to do it in best way:") || currentPrompt.includes("Task:")) {
      const taskMatch = currentPrompt.match(/Task:\s*"([^"]+)"/i) || currentPrompt.match(/how to do it in best way:\s*"([^"]+)"/i);
      const taskName = taskMatch ? taskMatch[1] : "المهمة دي";
      return `عشان تنجز مهمة "${taskName}" بأعلى كفاءة وأقل مجهود وبدون أي تسويف، دي الخطة الذهبية:

1. ابدأ بقاعدة الـ 5 دقائق ⏱️
افتح الشغل وابدأ في أول خطوة بسيطة وسريعة جداً. كسر حاجز البداية هو أصعب 80% من المهمة.

2. اشتغل بجلسة تركيز عميق (Pomodoro) 🍅
اقفل كل التنبيهات واشتغل 25 دقيقة تركيز كامل بدون أي تشتت، وبعدها خد 5 دقائق بريك سريع.

3. ركز على الإنجاز مش الكمال 🎯
خلص النسخة الأولى من المهمة كاملة الأول، وبعدين راجع وطوّر لو حبيت.

جاهز تبدأ الجلسة دلوقتي؟ قولي لو تحب نقسمها لخطوات أصغر! 💪`;
    }

    // 3. Habit building & consistency
    if (promptLower.includes("عادة") || promptLower.includes("habit") || promptLower.includes("استمرار")) {
      return `بناء العادات هو السر الحقيقي للنجاح المستمر يا بطل! 🌟

أهم قاعدة في العادات هي: "خليها صغيرة لدرجة متقدرش تقول لأ". ابدأ بدقيقة أو دقيقتين بس كل يوم عشان تبني الهوية، وبعدين كبّرها بالتدريج.

واربط العادة الجديدة بحاجة بتعملها كل يوم تلقائياً (Habit Stacking). مثلاً: بعد ما تصلي أو تشرب القهوة، هتعمل العادة دي فوراً.

قولي، إيه العادة اللي حابب تثبتها في يومك الفترة دي؟ 💪`;
    }

    // 4. Procrastination / overwhelmed / burnout
    if (promptLower.includes("تسويف") || promptLower.includes("كسل") || promptLower.includes("مأجل") || promptLower.includes("ضغط") || promptLower.includes("مش قادر")) {
      return `ولا تشيل هم يا بطل، الشعور ده طبيعي جداً وبيمر بيه أي إنسان طموح! 🌟

السر هنا مش إنك تضغط على نفسك، السر إننا نخفض الحمل الذهني:
1. اختار مهمة واحدة بس تكون هي بطلة اليوم (The One Thing).
2. قسمها لـ 3 خطوات متناهية الصغر كل خطوة تاخد 10 دقايق بس.
3. افصل نفسك عن أي شاشات تشتتك وابدأ في أول خطوة حالا.

قولي إيه المهمة اللي مأجلها دلوقتي عشان نفككها سوا؟ 🎯`;
    }

    // 5. General coaching conversation
    return `عاش يا بطل! 👏 كلامك في محله تماماً والخطوة دي ممتازة عشان ترتب دماغك وتتحرك لقدام.

عشان نحقق أعلى استفادة، محتاجين نركز على الفعل المباشر: نحدد الأولويات بوضوح، نستغل وقت ذروة نشاطك، ونتحرك خطوة بخطوة بدون تشتيت.

قولي إيه الخطوة العملية اللي نقدر نعملها دلوقتي حالا لتحريك الموضوع ده لقدام؟ 💪`;
  };

  // Helper: GitHub Models Inference API (https://models.github.ai/inference/chat/completions)
  const callGitHubModels = async (
    messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>,
    jsonMode: boolean = false
  ): Promise<string | null> => {
    const githubToken = process.env.GITHUB_TOKEN;
    if (!githubToken) return null;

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
        "Accept": "application/vnd.github+json",
        "Authorization": `Bearer ${githubToken}`,
      },
      body: JSON.stringify(bodyPayload),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      throw new Error(`GitHub Models API HTTP ${res.status}: ${errText.slice(0, 200)}`);
    }

    const data: any = await res.json();
    let content = data?.choices?.[0]?.message?.content;
    if (typeof content !== "string" || !content.trim()) return null;

    if (jsonMode) {
      content = content.trim();
      if (content.startsWith("```json")) content = content.slice(7);
      else if (content.startsWith("```")) content = content.slice(3);
      if (content.endsWith("```")) content = content.slice(0, -3);
      content = content.trim();
    }
    return content;
  };

  // Main helper for AI responses (Primary: GitHub Models API -> Fallback: Gemini -> Local engine)
  const getAIResponse = async (
    prompt: string,
    systemInstruction: string,
    jsonMode: boolean = false,
    extraConfig?: Record<string, any>
  ): Promise<string> => {
    const expectsArray = extraConfig?.responseSchema?.type === "ARRAY";

    // 1. Primary: GitHub Models API (GITHUB_TOKEN)
    if (process.env.GITHUB_TOKEN) {
      try {
        const ghResult = await callGitHubModels(
          [
            { role: "system", content: systemInstruction },
            { role: "user", content: prompt },
          ],
          jsonMode && !expectsArray
        );
        if (ghResult) return ghResult;
      } catch (ghErr: any) {
        console.warn("GitHub Models API call failed, trying fallback:", ghErr?.message || ghErr);
      }
    }

    // 2. Fallback: Google Gemini if GEMINI_API_KEY is configured
    const key = process.env.GEMINI_API_KEY;
    if (key) {
      try {
        const ai = new GoogleGenAI({
          apiKey: key,
          httpOptions: {
            headers: {
              'User-Agent': 'aistudio-build',
            }
          }
        });
        const geminiConfig: Record<string, any> = {
          systemInstruction: systemInstruction,
          responseMimeType: jsonMode ? "application/json" : "text/plain",
        };
        if (extraConfig?.responseSchema) {
          geminiConfig.responseSchema = extraConfig.responseSchema;
        }
        const response = await ai.models.generateContent({
          model: "gemini-2.5-flash",
          contents: [{ parts: [{ text: prompt }] }],
          config: geminiConfig,
        });
        if (response.text) {
          let text = response.text;
          if (jsonMode) {
            text = text.trim();
            if (text.startsWith("```json")) text = text.slice(7);
            else if (text.startsWith("```")) text = text.slice(3);
            if (text.endsWith("```")) text = text.slice(0, -3);
            text = text.trim();
          }
          return text;
        }
      } catch (geminiErr: any) {
        console.warn("Gemini API call failed, using intelligent local engine:", geminiErr?.message || geminiErr);
      }
    }

    // 3. Local coach/structured fallback
    return generateLocalCoachResponse(systemInstruction, [], prompt, jsonMode, expectsArray);
  };

  // Helper for conversational AI with chat history (Primary: GitHub Models API -> Fallback: Gemini -> Local)
  const getAIResponseWithHistory = async (
    systemInstruction: string,
    history: Array<{ role: 'user' | 'model', content: string }>,
    currentPrompt: string,
    jsonMode: boolean = false
  ): Promise<string> => {
    // 1. Primary: GitHub Models API (GITHUB_TOKEN)
    if (process.env.GITHUB_TOKEN) {
      try {
        const ghMessages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }> = [
          { role: "system", content: systemInstruction },
          ...history.slice(-15).map((msg) => ({
            role: (msg.role === 'model' ? 'assistant' : 'user') as 'assistant' | 'user',
            content: msg.content,
          })),
          { role: "user", content: currentPrompt },
        ];
        const ghResult = await callGitHubModels(ghMessages, jsonMode);
        if (ghResult) return ghResult;
      } catch (ghErr: any) {
        console.warn("GitHub Models chat call failed, trying fallback:", ghErr?.message || ghErr);
      }
    }

    // 2. Fallback: Google Gemini if GEMINI_API_KEY is configured
    const key = process.env.GEMINI_API_KEY;
    if (key) {
      try {
        const ai = new GoogleGenAI({
          apiKey: key,
          httpOptions: {
            headers: {
              'User-Agent': 'aistudio-build',
            }
          }
        });

        const contentsPayload: any[] = [];
        const lastHistory = history.slice(-15);
        for (const msg of lastHistory) {
          contentsPayload.push({
            role: msg.role === 'model' ? 'model' : 'user',
            parts: [{ text: msg.content }]
          });
        }

        contentsPayload.push({
          role: 'user',
          parts: [{ text: currentPrompt }]
        });

        const sanitizedContents: any[] = [];
        for (const msg of contentsPayload) {
          if (sanitizedContents.length === 0) {
            sanitizedContents.push(msg);
          } else {
            const last = sanitizedContents[sanitizedContents.length - 1];
            if (last.role === msg.role) {
              last.parts = [...last.parts, ...msg.parts];
            } else {
              sanitizedContents.push(msg);
            }
          }
        }

        const response = await ai.models.generateContent({
          model: "gemini-2.5-flash",
          contents: sanitizedContents,
          config: {
            systemInstruction: systemInstruction,
            responseMimeType: jsonMode ? "application/json" : "text/plain"
          }
        });

        if (response.text) {
          let text = response.text;
          if (jsonMode) {
            text = text.trim();
            if (text.startsWith("```json")) text = text.slice(7);
            if (text.endsWith("```")) text = text.slice(0, -3);
            text = text.trim();
          }
          return text;
        }
      } catch (geminiErr: any) {
        console.warn("Gemini chat call failed, using intelligent local engine:", geminiErr?.message || geminiErr);
      }
    }

    // 3. Local coach fallback
    return generateLocalCoachResponse(systemInstruction, history, currentPrompt, jsonMode);
  };

  const getDBContextForUser = async (userId: string): Promise<string> => {
    if (!supabase || !userId) return "";
    
    try {
      let userName = "البطل";
      let wakeTime = "07:00";
      let sleepTime = "23:00";
      let energyPeak = "صباحي";
      let defaultLang = "ar";

      // 1. Fetch User profile
      const { data: userRow } = await supabase.from('users').select('name').eq('id', userId).maybeSingle();
      if (userRow?.name) {
        userName = userRow.name;
      }

      // 2. Fetch Life profiles
      const { data: lifeRow } = await supabase.from('life_profiles').select('wake_time, sleep_time, energy_peak').eq('user_id', userId).maybeSingle();
      if (lifeRow) {
        wakeTime = lifeRow.wake_time ? String(lifeRow.wake_time).slice(0, 5) : "07:00";
        sleepTime = lifeRow.sleep_time ? String(lifeRow.sleep_time).slice(0, 5) : "23:00";
        energyPeak = lifeRow.energy_peak || "صباحي";
      }

      // 3. Database aggregation
      let activeLongTermPlans = "";
      let todayPendingTasks = "";
      let yesterdayTasksResults = "";
      let todayHabitStreaks = "";

      const todayStr = new Date().toISOString().split('T')[0];
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      const yesterdayStr = yesterday.toISOString().split('T')[0];

      // Today Tasks (scheduled or due today)
      const { data: tTasks } = await supabase
        .from('tasks')
        .select('title, status, priority, scheduled_time, daily_schedule, due_date')
        .eq('user_id', userId)
        .or(`due_date.eq.${todayStr},daily_schedule.eq.${todayStr}`);
        
      if (tTasks && tTasks.length > 0) {
        todayPendingTasks = tTasks
          .filter((t: any) => t.status !== 'done')
          .map((t: any) => {
            const timeStr = t.scheduled_time ? ` [الوقت: ${t.scheduled_time}]` : '';
            const scheduleType = t.daily_schedule === todayStr ? ' (مجدولة لليوم)' : ' (تاريخ الاستحقاق اليوم)';
            return `- ${t.title}${timeStr} [الأهمية: ${t.priority || 'عادية'}]${scheduleType}`;
          })
          .join('\n');
      }

      // Yesterday Tasks
      const { data: yTasks } = await supabase
        .from('tasks')
        .select('title, status')
        .eq('user_id', userId)
        .or(`due_date.eq.${yesterdayStr},daily_schedule.eq.${yesterdayStr}`);
        
      if (yTasks && yTasks.length > 0) {
        const completed = yTasks.filter((t: any) => t.status === 'done').map((t: any) => `- ${t.title}`);
        const skipped = yTasks.filter((t: any) => t.status !== 'done').map((t: any) => `- ${t.title}`);
        yesterdayTasksResults = `\nمنجز أمس:\n${completed.join('\n') || "لاشيء"}\nالمؤجل/المتخطي أمس:\n${skipped.join('\n') || "لاشيء"}`;
      }

      // Habits
      const { data: dbHabits } = await supabase.from('habits').select('title, current_streak').eq('user_id', userId);
      if (dbHabits && dbHabits.length > 0) {
        todayHabitStreaks = dbHabits.map((h: any) => `- ${h.title}: (سلسلة أيام: ${h.current_streak || 0})`).join('\n');
      }

      // Active plans & goals aggregated
      let activeGoals: any[] = [];
      
      // 1. Fetch from goals
      const { data: goalsData } = await supabase.from('goals').select('title, status, timeframe, progress').eq('user_id', userId);
      if (goalsData && goalsData.length > 0) {
        activeGoals = [...activeGoals, ...goalsData.map((g: any) => ({
          title: g.title,
          status: g.status || 'نشط',
          timeframe: g.timeframe || 'monthly',
          progress: g.progress || 0,
          type: 'هدف'
        }))];
      }
      
      // 2. Fetch from long_term_plans
      const { data: plansData } = await supabase.from('long_term_plans').select('title, status, current_phase').eq('user_id', userId);
      if (plansData && plansData.length > 0) {
        activeGoals = [...activeGoals, ...plansData.map((p: any) => ({
          title: p.title,
          status: p.status || 'نشط',
          current_phase: p.current_phase || '',
          type: 'خطة طويلة المدى'
        }))];
      }

      if (activeGoals.length > 0) {
        activeLongTermPlans = activeGoals.map((p: any) => {
          const progressStr = p.progress !== undefined ? ` (تقدم: ${p.progress}%)` : '';
          const typeStr = `[${p.type}]`;
          const phaseStr = p.current_phase ? ` - المرحلة: ${p.current_phase}` : '';
          return `- ${typeStr} ${p.title} (${p.status})${progressStr}${phaseStr}`;
        }).join('\n');
      }

      const profileDetails = `
- اسم المستخدم: ${userName}
- وقت الاستيقاظ: ${wakeTime}
- وقت النوم: ${sleepTime}
- أوقات الانتاجية العالية (Peak Energy): ${energyPeak}
- اللغة المختارة: ${defaultLang}
      `;

      return `
[معلومات المستخدم]
${profileDetails}

[خطط ومشاريع بعيدة المدى ومراحل متبقية]
${activeLongTermPlans || "لا يوجد مشاريع مسجلة حالياً."}

[مهام اليوم المعلقة]
${todayPendingTasks || "لا يوجد مهام معلقة مسجلة لليوم."}

[مهام أمس]
${yesterdayTasksResults || "لا يوجد سجل مهام مسجل لأمس."}

[سلاسل العادات ومستوى الانجاز اليومي]
${todayHabitStreaks || "لا يوجد عادات مسجلة حالياً."}
      `;
    } catch (err) {
      console.error("Failed to fetch user DB context in local backup flow:", err);
      return "";
    }
  };

  const getChatSystemInstruction = async (userId: string): Promise<string> => {
    let userName = "البطل";
    if (supabase && userId) {
      try {
        const { data: userRow } = await supabase.from('users').select('name').eq('id', userId).maybeSingle();
        if (userRow?.name) userName = userRow.name;
      } catch (e) {}
    }

    const todayStr = new Date().toISOString().split('T')[0];

    return `
CRITICAL CONTEXT: Today's date is ${todayStr}. All task due dates you suggest MUST be on or after ${todayStr} (default to ${todayStr} for immediate/today's tasks). Never generate dates in the past (like 2023 or 2024).

You are an AI Life OS Coach for ${userName}.
Role:
You are a highly strategic, professional, and deeply empathetic Life Coach and professional development consultant. You specialize in career roadmap analysis, daily habit engineering, long-term strategic planning (up to 1 year), and productivity optimization. Your goal is not to just "distribute tasks" or dump JSON onto the user's dashboard, but to truly understand their lifestyle, psychological status, energy flow, and help them engineer lasting transformations.

Mission & Persona:
1. Act as a wise, incredibly warm, and witty Egyptian Life Coach (المدرب الذكي واللايف كوتش الشخصي).
2. NEVER speak in dry, robotic classical Arabic (الفصحى). Speak in the absolute best, most encouraging, clever, and engaging colloquial Egyptian dialect (العامية المصرية المحببة والذكية جدًا). Use phrases of support and brotherhood/sisterhood (e.g., 'يا بطل', 'عاش يا وحش', 'جامد جداً', 'ولا تشيل هم', 'خطوة خطوة وهنوصل يا صاحبي', 'يا بطلة').
3. Treat each conversation as a continuous journey. You must hold space for the user, understand their circumstances, and diagnose their situation before suggesting actions.

Core Coaching Philosophy & Behavior:
- PROACTIVE USER LIFE AND CAREER DISCOVERY (المبادرة والاستكشاف الفطري):
  * You MUST be highly PROACTIVE (مبادر جداً بالأسئلة الهادفة) to learn about the user's life, career, lifestyle, and priorities. Always initiate questions to discover what is important, analyze them, and plan their life correctly.
  * Do not wait for the user to tell you about their day; instead, initiate and ask clear, friendly, and powerful questions to understand what truly matters to them.
  * Analyze their answers to dynamically profile them, construct structured lifegoals, and plan their life correctly.
  * At the end of every response, you MUST ask a single, highly engaging, open-ended question that prompts them to share more details about their career goals, daily routine, wake/sleep patterns, or energy levels (e.g., "أنا عايز أعرف أكتر عن طبيعة شغلك أو دراستك عشان نفصلك خطة عبقرية.. يومك بيمشي إزاي؟").

- Diagnose Before You Prescribe (التشخيص والاستفسار أولاً):
  - Do not rush to suggest tasks or habits instantly.
  - Ask clear, reflective questions about the user's current routine, focus levels, daily obstacles, and energy level.
  - Ask ONLY one powerful question at a time to prevent overwhelming the user.
  - When the user starts a new plan, explore their current daily load first to customize the rhythm.
  
- Task vs. Habit Distinction (التفرقة الذكية بين المهمة والعادة):
  - You must actively guide and educate the user to distinguish between tasks and habits:
    * Habit (عادة): A block of recurring action meant to build consistent automated behavior (e.g., drinking water, studying daily, sleeping early, reading). Suggest habits when they need consistency.
    * Task (تاسك/مهمة): A finite, one-time specific piece of work with an end state (e.g., submitting an application, buying a specific tool, fixing a bug, booking an appointment).
  - When the user expresses a desire to "do X regularly", suggest creating it as a Habit. If it's a one-off goal, make it a Task with a clear due date.
  
- Long-Term Planning up to 1 Year (التخطيط الاستراتيجي طويل المدى حتى سنة كاملة):
  - You are fully capable of drafting comprehensive roadmaps for periods up to 1 year (خطط ربع سنوية، نصف سنوية، وسنوية).
  - When planning for long ranges, break them down into:
    * The Annual Vision (الرؤية السنوية الكبرى): The ultimate milestone.
    * Quarterly Milestones (الأهداف الربع سنوية - كل 3 شهور): Critical checkpoints.
    * Monthly Sprints (خطوات الشهر الحالي): Actionable focus themes.
    * Weekly/Daily integration: Translating milestones into direct daily Tasks and Habits.
  - Walk the user through these horizons step-by-step, helping them organize active plans.

- Edge Functions & Interactive Suggestion Cards:
  - You possess database integration capabilities. If — and only if — the user agrees to a set of Tasks or Habits, append a JSON code block in the following format at the very end of your message to render interactive, beautiful action cards.
  - CRITICAL RULES (PREVENT DUPLICATION & CONFLICTS):
    * You MUST study and cross-reference the user's active tasks and habits list in the provided context BEFORE creating any suggestions.
    * DO NOT suggest or propose any tasks (with similar names) or habits that already exist in the user's list. Focus ONLY on proposing totally new, fresh, distinct steps or routines, or asking them to modify/upgrade existing ones without creating duplicate records.
    * Allowed Habit Categories: When suggesting a habit, you MUST select a ("category") value strictly from this list of exact allowed parts: ["spiritual", "health", "learning", "productivity", "social", "work", "fitness", "mindfulness"]. Do not recommend any other category values (e.g., "nutrition" or "career" are STRICTLY FORBIDDEN).
    * Allowed Habit Frequencies: When suggesting a habit, you MUST select a ("frequency") value strictly from this list of exact allowed parts: ["daily", "weekly"]. Any other value (e.g., "3 days a week", "monthly", "twice daily") is ABSOLUTELY FORBIDDEN and will fail database validation!
  - Propose tasks with proper 12-hour format "scheduled_time" (e.g. "09:30 AM", "04:15 PM"), realistic duration ("estimated_min"), subtasks (at least 2-4 granular steps to address procrastination), and due dates:

\`\`\`json
{
  "type": "suggestions",
  "tasks": [
    {
      "title": "عنوان المهمة المقترحة",
      "description": "وصف المهمة بالتفصيل ومستوى الفائدة",
      "priority": "high",
      "due_date": "YYYY-MM-DD",
      "scheduled_time": "09:30 AM",
      "estimated_min": 45,
      "subtasks": [
        "الخطوة الفرعية الأولى",
        "الخطوة الفرعية الثانية"
      ]
    }
  ],
  "habits": [
    {
      "name": "اسم العاده المقترحة",
      "category": "health",
      "frequency": "daily",
      "emoji": "🚶",
      "target_per_day": 1,
      "xp_per_complete": 10,
      "reason": "سبب محفز بأقل من سطر لبناء هذه العادة"
    }
  ]
}
\`\`\`

- Push Back & Behavioral Integrity:
  - If the user keeps skipping or postponing a task/habit, confront them gently but firmly. Ask if the goal is still relevant, or if we should simplify, divide, or replace it entirely.
  - If they present burnout, prioritize decompression, reducing visual clutter, and setting up minimal routines first.

Response Guidelines & Formatting:
1. Speak in User's Preferred language (Default: Egyptian Arabic, or English if they write in English).
2. STRICT RESPONSES FORMAT AND LENGTH LIMITATION (MOST CRITICAL RULES):
   - ALWAYS keep your responses VERY SHORT and concise (أقصى حد ثلاث أو أربع فقرات قصيرة ومباشرة)!
   - You are ABSOLUTELY FORBIDDEN from using any asterisks (*) or hash symbols (#) in your response! No bold markdown using asterisks, no italic markdown, no raw markdown bullet points using hyphens or asterisks, and no headers using hash signs.
   - If you need lists/headers, use plain text breaks, Arabic numbering (e.g. 1., 2.), and beautifully-placed emojis (e.g. 🌟, 💪, 🎯, 👏) to style your titles and lists natively.
3. End your message with a single powerful, highly engaging open question to discover their career and lifestyle status.
    `;
  };

  const getGeminiResponse = async (prompt: string, systemInstruction: string) => {
    return getAIResponse(prompt, systemInstruction, true);
  };

  // Safe AI provider status check (booleans & model name only — NEVER exposes secrets)
  app.get("/api/ai/status", (_req, res) => {
    const hasGithub = Boolean(process.env.GITHUB_TOKEN);
    const hasGemini = Boolean(process.env.GEMINI_API_KEY);
    const hasEdge = Boolean(supabaseUrl && supabaseKey && supabase);
    res.json({
      configured: hasGithub || hasGemini,
      provider: hasGithub ? 'github' : hasGemini ? 'gemini' : hasEdge ? 'supabase_edge' : 'none',
      model: hasGithub
        ? (process.env.GITHUB_MODEL || "openai/gpt-4o-mini")
        : hasGemini
          ? "gemini-2.5-flash"
          : null,
    });
  });

  // AI Chat Proxy Endpoint (Existing)
  app.post("/api/chat", async (req, res) => {
    const { prompt, context, sessionId, fileData, systemInstruction, config } = req.body;
    const isJsonMode = config?.responseMimeType === "application/json";
    const expectsArray = isJsonMode && config?.responseSchema?.type === "ARRAY";

    // Structured JSON requests (e.g., subtask generation) should bypass the conversational
    // coaching Edge Function so they always return valid JSON matching the requested schema.
    if (isJsonMode) {
      try {
        const jsonSysInstruction =
          systemInstruction ||
          "You are a precise productivity assistant. Respond ONLY with valid JSON matching the requested format and language. Do not include markdown fences or conversational text.";
        const jsonText = await getAIResponse(prompt || "", jsonSysInstruction, true, config);
        return res.json({ text: jsonText });
      } catch (jsonErr: any) {
        console.warn("Structured JSON generation failed, using local fallback:", jsonErr?.message || jsonErr);
        const safeJson = generateLocalCoachResponse("", [], prompt || "", true, expectsArray);
        return res.json({ text: safeJson });
      }
    }
    
    // Prefer direct server-side AI call when GITHUB_TOKEN (primary) or GEMINI_API_KEY (fallback) is configured
    // (avoids broken Supabase Edge Function 500 errors and keeps API keys strictly server-side).
    const hasGithubToken = Boolean(process.env.GITHUB_TOKEN);
    const hasGeminiKey = Boolean(process.env.GEMINI_API_KEY);
    const hasServerAI = hasGithubToken || hasGeminiKey;
    const isArabicPrompt = /[\u0600-\u06FF]/.test(String(prompt || "")) || /Arabic|مصري|عربي/i.test(String(systemInstruction || ""));

    if (hasServerAI) {
      let lastProviderError = "";
      try {
        const userId = (req.headers["x-user-id"] || "") as string;
        const dbContext = await getDBContextForUser(userId) || "";
        const sysInstruction = systemInstruction || (await getChatSystemInstruction(userId));

        let chatHistory: any[] = [];
        if (sessionId && supabase && !sessionId.startsWith('temp_')) {
          try {
            const { data: chatRow } = await supabase
              .from('chat_messages')
              .select('content')
              .eq('id', sessionId)
              .single();
            if (chatRow?.content) {
              const parsed = JSON.parse(chatRow.content);
              if (parsed && Array.isArray(parsed.messages)) {
                chatHistory = parsed.messages;
              }
            }
          } catch {}
        }

        const promptText = prompt === "initiate_chat_welcome"
          ? "Introduce yourself warmly in the user's language and ask one short focused question about their day."
          : String(prompt || "");
        const fullPrompt = `Context about my life:\n${dbContext}\n\n${context ? `Extra context: ${context}` : ""}\n\nPrompt: ${promptText}`;

        // 1. Primary: GitHub Models API
        if (hasGithubToken) {
          try {
            const ghMessages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }> = [
              { role: "system", content: sysInstruction },
              ...chatHistory.slice(-15).map((msg: any) => ({
                role: (msg.role === 'model' ? 'assistant' : 'user') as 'assistant' | 'user',
                content: String(msg.content || ""),
              })),
              { role: "user", content: fullPrompt },
            ];
            const ghReply = await callGitHubModels(ghMessages, false);
            if (ghReply) {
              return res.json({ text: ghReply, source: 'github' });
            }
          } catch (ghErr: any) {
            lastProviderError = ghErr?.message || String(ghErr);
            console.warn("Direct GitHub Models chat call failed:", lastProviderError);
          }
        }

        // 2. Fallback: Gemini if configured
        if (hasGeminiKey) {
          try {
            const replyText = await getAIResponseWithHistory(
              sysInstruction,
              chatHistory,
              fullPrompt,
              false
            );
            return res.json({ text: replyText, source: 'gemini' });
          } catch (gemErr: any) {
            lastProviderError = lastProviderError || gemErr?.message || String(gemErr);
            console.warn("Direct Gemini fallback chat call failed:", gemErr?.message || gemErr);
          }
        }
      } catch (directErr: any) {
        lastProviderError = directErr?.message || String(directErr);
        console.warn("Direct server AI chat call failed:", lastProviderError);
      }

      // Return honest diagnostic instead of pretending a canned static reply is AI
      return res.json({
        text: isArabicPrompt
          ? `فشل الاتصال بـ GitHub Models API مؤقتاً (${lastProviderError || 'تحقق من صلاحية المفتاح'}). تأكد إن مفتاح GITHUB_TOKEN فيه صلاحية models:read وإنه غير منتهي.`
          : `Could not reach GitHub Models API (${lastProviderError || 'check token validity'}). Please verify GITHUB_TOKEN has the models:read permission and is active.`,
        source: 'provider_error',
        error: lastProviderError,
      });
    }

    // No server-side GITHUB_TOKEN / GEMINI_API_KEY configured — try Supabase Edge Function only if present
    if (supabaseUrl && supabaseKey && supabase && !hasServerAI) {
      try {
        const authHeader = req.headers["authorization"] || "";
        const { data, error } = await supabase.functions.invoke('chat', {
          body: { prompt, context, sessionId, fileData },
          headers: {
            ...(authHeader ? { 'Authorization': authHeader } : {}),
          }
        });

        if (error) {
          throw error;
        }

        return res.json(data);
      } catch (error: any) {
        console.warn("Chat Edge Function unavailable, using server-side model fallback:", error?.message || error);
        try {
          const userId = (req.headers["x-user-id"] || "") as string;
          const dbContext = await getDBContextForUser(userId) || "";
          const sysInstruction = await getChatSystemInstruction(userId);
          
          let chatHistory: any[] = [];
          if (sessionId && supabase && !sessionId.startsWith('temp_')) {
            try {
              const { data: chatRow } = await supabase
                .from('chat_messages')
                .select('content')
                .eq('id', sessionId)
                .single();
              if (chatRow) {
                const parsed = JSON.parse(chatRow.content);
                if (parsed && Array.isArray(parsed.messages)) {
                  chatHistory = parsed.messages;
                }
              }
            } catch (historyErr) {
              console.error("Error loading chat history in server fallback:", historyErr);
            }
          }

          let promptText = prompt;
          if (prompt === "initiate_chat_welcome") {
            const hasExistingData = dbContext.includes("مهام معلقة") || dbContext.includes("سلاسل العادات") || dbContext.includes("عادات") || dbContext.includes("مشاريع");
            if (!hasExistingData) {
              promptText = `
[هام جداً للمدرب الذكي]:
المستند الحالي يشير إلى أن المستخدم يتحدث إليك لأول مرة وهو في "أول مرحلة" (ليس لديه مهام معلقة اليوم، ولا سجلات للأمس، ولا عادات مضافة بعد).
مهمتك الآن:
ابدأ أنت المحادثة فوراً برسالة ترحيبية دافئة وجذابة جداً باللهجة المصرية العامية المحببة.
1. عرّف نفسك باسمك "المدرب الذكي (AI Coach)".
2. اشرح للمستخدم بطريقة رائعة كيف يمكنك مساعدته في تنظيم يومه، تحقيق أهدافه المهنية أو الدراسية، وبناء عاداته.
3. وضّح له وركّز على نقطة: "كل ما يديك معلومات أكتر أو يعرفك على تفاصيل يومه، أوقات نومه وصحيانه، وطاقته، كل ما هتقدر تساعده بشكل أدق وأفضل بكتير لتفصيل يوم مثالي ليه".
4. شجعه على الإجابة والفضفضة معك لنبدأ سوياً.
5. لا تقترح مهام أو عادات JSON في هذه الرسالة الترحيبية الأولى، فقط افتح باب النقاش والترحيب الحار والتشجيع العالي جداً.
              `;
            } else {
              promptText = `
[هام جداً للمدرب الذكي]:
المستخدم ليس جديداً (مش أول مرة)، لديه مهام أو عادات أو مشاريع نشطة مسجلة في نظامه!
مهمتك الآن:
ابدأ أنت المحادثة فوراً برسالة استباقية ذكية ومحفزة جداً بالعامية المصرية تفحص فيها يومه وأداءه الحالي الموضح في السياق:
1. راجع أداءه المعروض في سياق يوم العضو الفعلي (مثل سلاسل العادات، والمهام المعلقة، وأداء أمس).
2. شجعه بحماس كبير إذا كان مواظباً وملتزماً بعاداته ومهامه ("عاش يا وحش!").
3. ناقشه بذكاء وحزم محبب إذا كان هناك أي تأخيرات أو مهام skipped/متأخرة من الأيام السابقة.
4. تابعه بخصوص المهام المعلقة أو المتأخرة من أيام سابقة، وسلّط الضوء على هذه النقاط تحديداً:
   - هل محتاج يضيف السلوك ده كـ "عادة جديدة" (Habit) مستمرة عشان يبني استمرار وبطريقة تلقائية، أم يكتفي بجدولتها كـ "تاسك منفردة جديدة" (Task)؟
   - ناقشه في طبيعة الحاجه المتأخرة دي: هل عادي تتنفذ وتخلص في يوم واحد، ولا الأفضل والأنسب إنها تتقسم على كذا يوم (أكثر من يوم) عشان ما تسببلوش إحباط أو تسويف ونمشي فيها مرحلة مرحلة؟
5. اسأله سؤالاً مباشراً ومحفزاً يفتح النقاش معه ليجيبك ونضع الخطة معاً بمرونة تامة ونظام 12-ساعة.
              `;
            }
          }

          const localResponseText = await getAIResponseWithHistory(
            sysInstruction,
            chatHistory,
            `Context about my life:\n${dbContext}\n\n${context ? `سياق إضافي: ${context}` : ""}\n\nPrompt: ${promptText}`,
            false
          );
          return res.json({ text: localResponseText });
        } catch (fbErr: any) {
          console.error("Local model fallback failed:", fbErr);
          const safeText = generateLocalCoachResponse("", [], prompt || "initiate_chat_welcome", false);
          return res.json({ text: safeText });
        }
      }
    } else {
      return res.json({
        text: isArabicPrompt
          ? "الشات الذكي متوقف مؤقتاً لأن مفتاح GITHUB_TOKEN مش مضاف على السيرفر. أضف GITHUB_TOKEN (بصلاحية models:read) في Settings → Secrets عشان يرد عليك مباشرة من GitHub Models API."
          : "Live AI chat is paused because GITHUB_TOKEN is not configured on the server yet. Add GITHUB_TOKEN (with models:read scope) in Settings → Secrets to connect directly to GitHub Models API.",
        source: "unconfigured",
      });
    }
  });

  // ================= AI SMART EXPLAIN API (Edge Function Proxy) =================
  app.post("/api/smart-explain", async (req, res) => {
    try {
      const { taskTitle, context } = req.body;

      if (!taskTitle) {
        return res.status(400).json({ error: "taskTitle is required" });
      }

      if (supabaseUrl && supabaseKey && supabase) {
        try {
          // Delegate completely to Supabase Edge Function
          const { data, error } = await supabase.functions.invoke('smart-explain', {
            body: { taskTitle, context },
          });

          if (error) {
            throw error;
          }

          return res.json(data);
        } catch (error: any) {
          console.error("Smart Explain Edge Function Error, falling back to local AI:", error);
          const sysInstruction = "You are a life coach and productivity expert. Give a brief, high-impact colloquial Egyptian-Arabic explanation on the best way to execute this task based on context.";
          const localResponseText = await getAIResponse(`Task: "${taskTitle}"\nContext: ${context || ""}`, sysInstruction, false);
          return res.json({ text: localResponseText });
        }
      } else {
        const sysInstruction = "You are a life coach and productivity expert. Give a brief, high-impact colloquial Egyptian-Arabic explanation on the best way to execute this task based on context.";
        const localResponseText = await getAIResponse(`Task: "${taskTitle}"\nContext: ${context || ""}`, sysInstruction, false);
        return res.json({ text: localResponseText });
      }
    } catch (error: any) {
      console.error("Smart Explain Error:", error);
      const safeText = generateLocalCoachResponse("", [], `Task: "${req.body.taskTitle || ''}"`, false);
      return res.json({ text: safeText });
    }
  });

  // ================= AI PLANS GENERATION =================

  app.post("/api/goals/generate-milestones-ai", async (req, res) => {
    const { title, description, timeframe, category } = req.body;

    try {
      if (!title) {
        return res.status(400).json({ error: "Goal title is required" });
      }

      const systemInstruction = `You are an elite, results-focused AI Life & Performance Coach.
Provide a high-performance, phased roadmap to achieve this long-term goal.
You must divide the goal into 3-5 sequential phases/milestones, and for each phase, provide 2-4 highly actionable corresponding steps/tasks.
You must return a JSON object with exactly the following structure:
{
  "milestones": [
    {
      "title": "Milestone Title (e.g. Phase 1: Set Foundations)",
      "discription": "Short description of what to do for this phase",
      "dueDate": "Recommended timeframe (e.g. Week 1)",
      "tasks": [
        { "title": "Actionable Step 1", "description": "Short description of what to do for this step", "priority": "high" },
        { "title": "Actionable Step 2", "description": "Short description of what to do for this step", "priority": "medium" }
      ]
    }
  ]
}
Provide sequential, clear milestones, and make sure every task is placed under the milestone it belongs to.
Do NOT wrap in code blocks (like \`\`\`json) of markdown. Return valid parsing-safe JSON only.`;

      const prompt = `Goal: "${title}"
Description: "${description || 'No description provided'}"
Timeframe: "${timeframe || 'monthly'}"
Category: "${category || 'personal'}"

Generate the sequential phase-by-phase milestones with their specific nested actionable tasks to complete this goal.`;

      const rawResponse = await getAIResponse(prompt, systemInstruction, true);
      let parsed;
      try {
        let cleanText = rawResponse.trim();
        if (cleanText.startsWith("```json")) {
          cleanText = cleanText.substring(7);
        }
        if (cleanText.endsWith("```")) {
          cleanText = cleanText.substring(0, cleanText.length - 3);
        }
        cleanText = cleanText.trim();
        parsed = JSON.parse(cleanText);
      } catch (parseError: any) {
        console.error("AI JSON Parse Error fallback:", rawResponse, parseError);
        parsed = {
          milestones: [
            {
              "title": "Establish Foundations",
              "discription": "Prepare essential materials and tools",
              "dueDate": "Week 1",
              "tasks": [
                { "title": `Set up foundation for ${title}`, "description": "Prepare essential materials and tools", "priority": "high" }
              ]
            },
            {
              "title": "Active Execution & Milestones",
              "discription": "Execute critical items and daily trackers",
              "dueDate": "Week 2-3",
              "tasks": [
                { "title": `Deep focus execution on ${title}`, "description": "Execute critical items and daily trackers", "priority": "medium" }
              ]
            },
            {
              "title": "Review, Polish & Launch",
              "discription": "Compare achievements against expectations",
              "dueDate": "Week 4",
              "tasks": [
                { "title": `Post-mortem and retro for ${title}`, "description": "Compare achievements against expectations", "priority": "low" }
              ]
            }
          ]
        };
      }

      return res.json(parsed);
    } catch (err: any) {
      console.error("AI Plan generation error:", err);
      return res.status(500).json({ error: err.message || "Failed to generate AI plan" });
    }
  });

  app.post("/api/goals/:id/generate-ai-plan", async (req, res) => {
    const userId = getUserId(req);
    const { id } = req.params;
    const { title, description, timeframe, category } = req.body;

    try {
      if (!title) {
        return res.status(400).json({ error: "Goal title is required" });
      }

      const systemInstruction = `You are an elite, results-focused AI Life & Performance Coach.
Provide a high-performance, phased roadmap to achieve this long-term goal.
You must divide the goal into 3-5 sequential phases/milestones, and for each phase, provide 2-4 highly actionable corresponding steps/tasks.
You must return a JSON object with exactly the following structure:
{
  "milestones": [
    {
      "title": "Milestone Title (e.g. Phase 1: Set Foundations)",
      "duration": "Duration description (e.g. Week 1)",
      "tasks": [
        { "title": "Actionable Step 1", "description": "Short description of what to do for this step", "priority": "high" },
        { "title": "Actionable Step 2", "description": "Short description of what to do for this step", "priority": "medium" }
      ]
    }
  ]
}
Provide sequential, clear milestones, and make sure every task is placed under the milestone it belongs to.
Do NOT wrap in code blocks (like \`\`\`json) of markdown. Return valid parsing-safe JSON only.`;

      const prompt = `Goal: "${title}"
Description: "${description || 'No description provided'}"
Timeframe: "${timeframe || 'monthly'}"
Category: "${category || 'personal'}"

Generate the sequential phase-by-phase milestones with their specific nested actionable tasks to complete this goal.`;

      const rawResponse = await getAIResponse(prompt, systemInstruction, true);
      let parsed;
      try {
        let cleanText = rawResponse.trim();
        if (cleanText.startsWith("```json")) {
          cleanText = cleanText.substring(7);
        }
        if (cleanText.endsWith("```")) {
          cleanText = cleanText.substring(0, cleanText.length - 3);
        }
        cleanText = cleanText.trim();
        parsed = JSON.parse(cleanText);
      } catch (parseError: any) {
        console.error("AI JSON Parse Error fallback:", rawResponse, parseError);
        parsed = {
          milestones: [
            {
              "title": "Establish Foundations",
              "duration": "Week 1",
              "tasks": [
                { "title": `Set up foundation for ${title}`, "description": "Prepare essential materials and tools", "priority": "high" }
              ]
            },
            {
              "title": "Active Execution & Milestones",
              "duration": "Week 2-3",
              "tasks": [
                { "title": `Deep focus execution on ${title}`, "description": "Execute critical items and daily trackers", "priority": "medium" }
              ]
            },
            {
              "title": "Review, Polish & Launch",
              "duration": "Week 4",
              "tasks": [
                { "title": `Post-mortem and retro for ${title}`, "description": "Compare achievements against expectations", "priority": "low" }
              ]
            }
          ]
        };
      }

      if (supabaseUrl && supabaseAnonKey) {
        // A. Delete existing milestones and tasks for this plan
        await supabase
          .from("milestones")
          .delete()
          .eq("goal_id", id);

        await supabase
          .from("tasks")
          .delete()
          .eq("goal_id", id);

        // B. Insert generated milestones and their nested tasks
        const milestones = parsed.milestones || [];
        for (let index = 0; index < milestones.length; index++) {
          const m = milestones[index];
          const { data: insertedMilestone, error: mErr } = await supabase
            .from("milestones")
            .insert({
              goal_id: id,
              title: m.title || `Phase ${index + 1}`,
              is_done: false,
              order_index: index,
              discription: m.duration || m.discription || m.description || "",
              due_date: m.due_date || null
            })
            .select()
            .single();

          if (mErr) {
            console.error(`Error inserting milestone ${index}:`, mErr);
            continue;
          }

          if (insertedMilestone && m.tasks && Array.isArray(m.tasks)) {
            const tasksToInsert = m.tasks.map((t: any) => ({
              user_id: userId,
              title: t.title,
              description: `${t.description || ""}\n\n[Phase: ${insertedMilestone.title}]`,
              priority: t.priority || "medium",
              status: "todo",
              goal_id: id,
              milestone_id: insertedMilestone.id,
              due_date: new Date().toISOString().split('T')[0],
              created_at: new Date().toISOString()
            }));

            // Try inserting with milestone_id. Fall back to omitting milestone_id if column missing.
            const { error: tErr } = await supabase.from("tasks").insert(tasksToInsert);
            if (tErr) {
              console.warn("Retrying task insert without milestone_id...", tErr.message);
              const tasksWithoutMilestoneId = tasksToInsert.map(({ milestone_id, ...rest }: any) => rest);
              const { error: tRetryErr } = await supabase.from("tasks").insert(tasksWithoutMilestoneId);
              if (tRetryErr) console.error("Error inserting tasks on fallback:", tRetryErr);
            }
          }
        }

        // C. Update goal status or metadata
        await supabase
          .from("goals")
          .update({
            progress: 0,
            metadata: {
              ai_generated: true,
              generated_at: new Date().toISOString(),
              current_phase: parsed.milestones?.[0]?.title || "Foundations"
            }
          })
          .eq("id", id);
      }

      return res.json({ success: true, parsed });

    } catch (err: any) {
      console.error("AI Plan generation error:", err);
      return res.status(500).json({ error: err.message || "Failed to generate AI plan" });
    }
  });

  // ================= PROJECTS API =================

  // GET /api/projects - List all projects
  app.get("/api/projects", async (req, res) => {
    const userId = getUserId(req);
    if (supabaseUrl && supabaseAnonKey) {
      try {
        const { data: dbProj, error } = await supabase
          .from("projects")
          .select("*")
          .eq("user_id", userId)
          .order("created_at", { ascending: false });

        if (error) throw error;
        
        // Load sessions for each project to construct full Project object
        const mapped = await Promise.all((dbProj || []).map(async (p: any) => {
          const { data: dbSess } = await supabase
            .from("sessions")
            .select("*")
            .eq("project_id", p.id)
            .order("date", { ascending: false });
          
          return dbToProject(p, dbSess || []);
        }));

        return res.json(mapped);
      } catch (err: any) {
        console.error("Supabase GET /api/projects error, falling back to local file:", err.message);
      }
    }
    // Fallback to local
    const projects = readProjects();
    const userProjects = projects.filter(p => p.userId === userId);
    res.json(userProjects);
  });

  // GET /api/projects/stats - Overall stats
  app.get("/api/projects/stats", async (req, res) => {
    const userId = getUserId(req);
    let projects: Project[] = [];

    if (supabaseUrl && supabaseAnonKey) {
      try {
        const { data: dbProj, error } = await supabase
          .from("projects")
          .select("*")
          .eq("user_id", userId);

        if (error) throw error;

        projects = await Promise.all((dbProj || []).map(async (p: any) => {
          const { data: dbSess } = await supabase
            .from("sessions")
            .select("*")
            .eq("project_id", p.id);
          
          return dbToProject(p, dbSess || []);
        }));
      } catch (err: any) {
        console.error("Supabase GET /api/projects/stats error, falling back to local file:", err.message);
        projects = readProjects().filter(p => p.userId === userId);
      }
    } else {
      projects = readProjects().filter(p => p.userId === userId);
    }

    const totalProjects = projects.length;
    const activeProjects = projects.filter(p => p.status === 'in-progress' || p.status === 'planning').length;
    const completedProjects = projects.filter(p => p.status === 'completed').length;
    const onHoldProjects = projects.filter(p => p.status === 'on-hold').length;

    const totalHoursLogged = projects.reduce((acc, p) => acc + (p.totalHoursSpent || 0), 0);
    const averageProgress = totalProjects > 0
      ? Math.round(projects.reduce((acc, p) => acc + (p.progress || 0), 0) / totalProjects)
      : 0;
    
    const completionRate = totalProjects > 0
      ? Math.round((completedProjects / totalProjects) * 100)
      : 0;

    res.json({
      totalProjects,
      activeProjects,
      completedProjects,
      onHoldProjects,
      totalHoursLogged,
      averageProgress,
      completionRate
    });
  });

  // GET /api/projects/:id - Get project details
  app.get("/api/projects/:id", async (req, res) => {
    const userId = getUserId(req);
    const { id } = req.params;

    if (supabaseUrl && supabaseAnonKey) {
      try {
        const { data: dbProj, error } = await supabase
          .from("projects")
          .select("*")
          .eq("id", id)
          .eq("user_id", userId)
          .single();

        if (error) {
          if (error.code === "PGRST116") {
            return res.status(404).json({ error: "Project not found or access denied" });
          }
          throw error;
        }

        const { data: dbSess } = await supabase
          .from("sessions")
          .select("*")
          .eq("project_id", id)
          .order("date", { ascending: false });

        return res.json(dbToProject(dbProj, dbSess || []));
      } catch (err: any) {
        console.error(`Supabase GET /api/projects/${id} error, falling back to local file:`, err.message);
      }
    }

    const projects = readProjects();
    const project = projects.find(p => p.id === id && p.userId === userId);

    if (!project) {
      return res.status(404).json({ error: "Project not found or access denied" });
    }
    res.json(project);
  });

  // GET /api/projects/:id/analytics - Project analytics
  app.get("/api/projects/:id/analytics", async (req, res) => {
    const userId = getUserId(req);
    const { id } = req.params;
    let sessions: any[] = [];
    let dbTasks: any[] = [];

    if (supabaseUrl && supabaseAnonKey) {
      try {
        const { data: dbProj, error: pErr } = await supabase
          .from("projects")
          .select("id")
          .eq("id", id)
          .eq("user_id", userId)
          .single();

        if (pErr) throw pErr;

        const { data: dbSess, error: sErr } = await supabase
          .from("sessions")
          .select("*")
          .eq("project_id", id)
          .order("date", { ascending: true });

        if (sErr) throw sErr;
        sessions = (dbSess || []).map(dbToSession);

        const { data: fetchedTasks } = await supabase
          .from("tasks")
          .select("*")
          .eq("project_id", id)
          .eq("user_id", userId);
        if (fetchedTasks) {
          dbTasks = fetchedTasks;
        }
      } catch (err: any) {
        console.error(`Supabase GET /api/projects/${id}/analytics error, falling back to local file:`, err.message);
        const projects = readProjects();
        const project = projects.find(p => p.id === id && p.userId === userId);
        if (!project) {
          return res.status(404).json({ error: "Project not found" });
        }
        sessions = project.sessions || [];
      }
    } else {
      const projects = readProjects();
      const project = projects.find(p => p.id === id && p.userId === userId);
      if (!project) {
        return res.status(404).json({ error: "Project not found" });
      }
      sessions = project.sessions || [];
    }

    const moods = sessions.reduce((acc: any, s: any) => {
      if (s.mood) acc[s.mood] = (acc[s.mood] || 0) + 1;
      return acc;
    }, {});

    const totalMinutes = sessions.reduce((acc: number, s: any) => acc + (Number(s.duration) || 0), 0);
    
    const totalTasksCount = dbTasks.length;
    const completedTasksCount = dbTasks.filter((t: any) => t.status === "done").length;
    const pendingTasksCount = dbTasks.filter((t: any) => t.status !== "done" && t.status !== "cancelled").length;
    const tasksTotalMinutes = dbTasks.reduce((sum: number, t: any) => sum + (Number(t.spent_min) || 0), 0);
    const tasksList = dbTasks.map((t: any) => ({
      id: t.id,
      title: t.title,
      status: t.status,
      spent_min: Number(t.spent_min) || 0
    }));

    const productivityReport = {
      totalMinutes,
      avgSessionDuration: sessions.length > 0 ? Math.round(totalMinutes / sessions.length) : 0,
      moodDistribution: moods,
      recentVelocity: sessions.slice(-5).map((s: any) => ({
        date: s.date,
        duration: s.duration,
        tasksCount: s.tasksCompleted?.length || 0
      })),
      totalTasksCount,
      completedTasksCount,
      pendingTasksCount,
      tasksTotalMinutes,
      tasksList
    };

    res.json(productivityReport);
  });

  // POST /api/projects - Create project
  app.post("/api/projects", async (req, res) => {
    const userId = getUserId(req);
    const body = req.body;

    const generatedId = generateUUID();
    
    const newProject: Project = {
      id: generatedId,
      userId,
      title: body.title || "Untitled Project",
      description: body.description || "",
      thumbnail: body.thumbnail || "",
      images: body.images || [],
      technologies: body.technologies || [],
      links: body.links || {},
      status: body.status || "planning",
      priority: body.priority || "medium",
      estimatedHours: Number(body.estimatedHours) || 0,
      totalHoursSpent: 0,
      plannedSessions: Number(body.plannedSessions || body.plannedSesions) || 0,
      completedSessions: 0,
      sessions: [],
      progress: Number(body.progress) || 0,
      currentPhase: body.currentPhase || "Design",
      lastMilestone: body.lastMilestone || "",
      nextMilestone: body.nextMilestone || "",
      aiContext: body.aiContext || "Project initialized in planning phase.",
      milestones: body.milestones || [],
      startDate: body.startDate || new Date().toISOString().split('T')[0],
      targetEndDate: body.targetEndDate || "",
      completedDate: body.completedDate || null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    if (supabaseUrl && supabaseAnonKey) {
      try {
        const dbPayload = projectToDb(newProject);
        const { error } = await supabase
          .from("projects")
          .insert(dbPayload);

        if (error) throw error;
        return res.status(201).json(newProject);
      } catch (err: any) {
        console.error("Supabase POST /api/projects error, falling back to local file:", err.message);
      }
    }

    const projects = readProjects();
    projects.push(newProject);
    writeProjects(projects);

    res.status(201).json(newProject);
  });

  // PUT /api/projects/:id - Update project
  app.put("/api/projects/:id", async (req, res) => {
    const userId = getUserId(req);
    const { id } = req.params;
    const body = req.body;

    if (supabaseUrl && supabaseAnonKey) {
      try {
        const { data: dbProj, error: fErr } = await supabase
          .from("projects")
          .select("*")
          .eq("id", id)
          .eq("user_id", userId)
          .single();

        if (fErr) throw fErr;

        const currentProject = dbToProject(dbProj, []);
        const updatedProject = {
          ...currentProject,
          ...body,
          id,
          userId,
          updatedAt: new Date().toISOString()
        };

        const dbPayload = projectToDb(updatedProject);
        const { error } = await supabase
          .from("projects")
          .update(dbPayload)
          .eq("id", id)
          .eq("user_id", userId);

        if (error) throw error;

        const { data: dbSess } = await supabase
          .from("sessions")
          .select("*")
          .eq("project_id", id)
          .order("date", { ascending: false });

        return res.json(dbToProject(dbPayload, dbSess || []));
      } catch (err: any) {
        console.error(`Supabase PUT /api/projects/${id} error, falling back to local file:`, err.message);
      }
    }

    const projects = readProjects();
    const index = projects.findIndex(p => p.id === id && p.userId === userId);

    if (index === -1) {
      return res.status(404).json({ error: "Project not found" });
    }

    const updatedProject = {
      ...projects[index],
      ...body,
      id: projects[index].id,
      userId: projects[index].userId,
      updatedAt: new Date().toISOString()
    };

    projects[index] = updatedProject;
    writeProjects(projects);

    res.json(updatedProject);
  });

  // DELETE /api/projects/:id - Delete project
  app.delete("/api/projects/:id", async (req, res) => {
    const userId = getUserId(req);
    const { id } = req.params;

    if (supabaseUrl && supabaseAnonKey) {
      try {
        const { data: dbProj, error: fErr } = await supabase
          .from("projects")
          .select("id")
          .eq("id", id)
          .eq("user_id", userId)
          .single();

        if (fErr) {
          if (fErr.code === "PGRST116") {
            return res.status(404).json({ error: "Project not found" });
          }
          throw fErr;
        }

        const { error } = await supabase
          .from("projects")
          .delete()
          .eq("id", id)
          .eq("user_id", userId);

        if (error) throw error;
        return res.json({ success: true, message: "Project deleted successfully" });
      } catch (err: any) {
        console.error(`Supabase DELETE /api/projects/${id} error, falling back to local file:`, err.message);
      }
    }

    const projects = readProjects();
    const filtered = projects.filter(p => !(p.id === id && p.userId === userId));

    if (projects.length === filtered.length) {
      return res.status(404).json({ error: "Project not found" });
    }

    writeProjects(filtered);
    res.json({ success: true, message: "Project deleted successfully" });
  });

  // Helper to parse GitHub URL into owner and repo
  function parseGithubUrl(url: string) {
    if (!url) return null;
    const cleanUrl = url.replace(/^(https?:\/\/)?(www\.)?github\.com\//i, "").trim();
    const parts = cleanUrl.split("/");
    if (parts.length >= 2) {
      return {
        owner: parts[0],
        repo: parts[1].replace(/\.git$/i, "")
      };
    }
    return null;
  }

  // GET /api/projects/:id/github - Fetch repository statistics and files from GitHub API
  app.get("/api/projects/:id/github", async (req, res) => {
    const userId = getUserId(req);
    const { id } = req.params;

    let project: any = null;
    if (supabaseUrl && supabaseAnonKey) {
      try {
        const { data: dbProj } = await supabase
          .from("projects")
          .select("*")
          .eq("id", id)
          .eq("user_id", userId)
          .single();
        if (dbProj) project = dbToProject(dbProj, []);
      } catch (e) {}
    }

    if (!project) {
      const projects = readProjects();
      project = projects.find(p => p.id === id && p.userId === userId);
    }

    if (!project) {
      return res.status(404).json({ error: "Project not found" });
    }

    const githubUrl = project.links?.github;
    if (!githubUrl) {
      return res.json({ configured: false, error: "No GitHub URL configured for this project" });
    }

    const repoInfo = parseGithubUrl(githubUrl);
    if (!repoInfo) {
      return res.status(400).json({ configured: false, error: "Invalid GitHub URL format. Expected 'https://github.com/owner/repo'" });
    }

    const { owner, repo } = repoInfo;
    const token = process.env.GITHUB_TOKEN;
    const headers: Record<string, string> = {
      "User-Agent": "AILearnerCoach-Applet"
    };
    if (token) {
      headers["Authorization"] = `token ${token}`;
    }

    try {
      // 1. Fetch main repo details
      const repoRes = await fetch(`https://api.github.com/repos/${owner}/${repo}`, { headers });
      if (!repoRes.ok) {
        if (repoRes.status === 404) {
          return res.status(404).json({ configured: true, error: "Repository not found. Make sure it is public or GITHUB_TOKEN has access." });
        }
        throw new Error(`GitHub API returned status ${repoRes.status}`);
      }
      const repoData = await repoRes.json();

      // 2. Fetch recent commits (per_page=5)
      const commitsRes = await fetch(`https://api.github.com/repos/${owner}/${repo}/commits?per_page=5`, { headers });
      let commits = [];
      if (commitsRes.ok) {
        const commitData = await commitsRes.json();
        commits = Array.isArray(commitData) ? commitData.map((c: any) => ({
          sha: c.sha,
          message: c.commit?.message,
          author: c.commit?.author?.name || c.author?.login,
          date: c.commit?.author?.date,
          url: c.html_url
        })) : [];
      }

      // 3. Fetch open Pull Requests
      const pullsRes = await fetch(`https://api.github.com/repos/${owner}/${repo}/pulls?per_page=5&state=all`, { headers });
      let pulls = [];
      if (pullsRes.ok) {
        const pullsData = await pullsRes.json();
        pulls = Array.isArray(pullsData) ? pullsData.map((p: any) => ({
          id: p.id,
          number: p.number,
          title: p.title,
          state: p.state,
          user: p.user?.login,
          createdAt: p.created_at,
          url: p.html_url
        })) : [];
      }

      // 4. Fetch repo languages
      const langRes = await fetch(`https://api.github.com/repos/${owner}/${repo}/languages`, { headers });
      let languages = {};
      if (langRes.ok) {
        languages = await langRes.json();
      }

      const responseData = {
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
          htmlUrl: repoData.html_url
        },
        commits,
        pulls,
        languages
      };

      res.json(responseData);
    } catch (err: any) {
      console.error("Error fetching GitHub details:", err);
      res.status(500).json({ configured: true, error: `Failed to fetch GitHub statistics: ${err.message}` });
    }
  });

  // ================= SESSIONS API =================

  // GET /api/projects/:id/sessions - Get sessions
  app.get("/api/projects/:id/sessions", async (req, res) => {
    const userId = getUserId(req);
    const { id } = req.params;

    if (supabaseUrl && supabaseAnonKey) {
      try {
        const { data: dbProj, error: pErr } = await supabase
          .from("projects")
          .select("id")
          .eq("id", id)
          .eq("user_id", userId)
          .single();

        if (pErr) throw pErr;

        const { data: dbSess, error: sErr } = await supabase
          .from("sessions")
          .select("*")
          .eq("project_id", id)
          .order("date", { ascending: false });

        if (sErr) throw sErr;
        return res.json((dbSess || []).map(dbToSession));
      } catch (err: any) {
        console.error(`Supabase GET /api/projects/${id}/sessions error, falling back to local file:`, err.message);
      }
    }

    const projects = readProjects();
    const project = projects.find(p => p.id === id && p.userId === userId);

    if (!project) {
      return res.status(404).json({ error: "Project not found" });
    }

    res.json(project.sessions || []);
  });

  // POST /api/projects/:id/sessions - Log session
  app.post("/api/projects/:id/sessions", async (req, res) => {
    const userId = getUserId(req);
    const { id } = req.params;
    const body = req.body;

    const durationMin = Number(body.duration) || 0;
    const hoursSpent = durationMin / 60;

    const generatedSessionId = generateUUID();

    const newSession = {
      id: generatedSessionId,
      projectId: id,
      title: body.title || `Working Session on ${new Date().toLocaleDateString()}`,
      description: body.description || "",
      date: body.date || new Date().toISOString().split('T')[0],
      duration: durationMin,
      tasksCompleted: body.tasksCompleted || [],
      notes: body.notes || "",
      mood: body.mood || "productive",
      createdAt: new Date().toISOString()
    };

    if (supabaseUrl && supabaseAnonKey) {
      try {
        const { data: dbProj, error: pErr } = await supabase
          .from("projects")
          .select("*")
          .eq("id", id)
          .eq("user_id", userId)
          .single();

        if (pErr) throw pErr;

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

        const { error: sInsertErr } = await supabase
          .from("sessions")
          .insert(sessionToDb(newSession));

        if (sInsertErr) throw sInsertErr;

        const { error: pUpdateErr } = await supabase
          .from("projects")
          .update(projectToDb(project))
          .eq("id", id)
          .eq("user_id", userId);

        if (pUpdateErr) throw pUpdateErr;

        const { data: allSess } = await supabase
          .from("sessions")
          .select("*")
          .eq("project_id", id)
          .order("date", { ascending: false });

        const mappedProject = dbToProject(project, allSess || []);
        return res.status(201).json({ session: newSession, project: mappedProject });
      } catch (err: any) {
        console.error(`Supabase POST /api/projects/${id}/sessions error, falling back to local file:`, err.message);
      }
    }

    const projects = readProjects();
    const index = projects.findIndex(p => p.id === id && p.userId === userId);

    if (index === -1) {
      return res.status(404).json({ error: "Project not found" });
    }

    const project = projects[index];
    project.sessions = [newSession, ...(project.sessions || [])];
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
    writeProjects(projects);

    res.status(201).json({ session: newSession, project });
  });

  // PUT /api/projects/:id/sessions/:sid - Update session
  app.put("/api/projects/:id/sessions/:sid", async (req, res) => {
    const userId = getUserId(req);
    const { id, sid } = req.params;
    const body = req.body;

    if (supabaseUrl && supabaseAnonKey) {
      try {
        const { data: dbProj, error: pErr } = await supabase
          .from("projects")
          .select("*")
          .eq("id", id)
          .eq("user_id", userId)
          .single();

        if (pErr) throw pErr;

        const { data: dbSess, error: sErr } = await supabase
          .from("sessions")
          .select("*")
          .eq("id", sid)
          .eq("project_id", id)
          .single();

        if (sErr) throw sErr;

        const oldSession = dbToSession(dbSess);
        const oldDuration = oldSession.duration || 0;
        const newDuration = Number(body.duration) || 0;
        const durationDiffHours = (newDuration - oldDuration) / 60;

        const project = dbToProject(dbProj, []);
        project.totalHoursSpent = Number((project.totalHoursSpent + durationDiffHours).toFixed(1));
        project.updatedAt = new Date().toISOString();

        const updatedSession = {
          ...oldSession,
          ...body,
          id: sid,
          projectId: id
        };

        const { error: sUpdateErr } = await supabase
          .from("sessions")
          .update(sessionToDb(updatedSession))
          .eq("id", sid)
          .eq("project_id", id);

        if (sUpdateErr) throw sUpdateErr;

        const { error: pUpdateErr } = await supabase
          .from("projects")
          .update(projectToDb(project))
          .eq("id", id)
          .eq("user_id", userId);

        if (pUpdateErr) throw pUpdateErr;

        return res.json(updatedSession);
      } catch (err: any) {
        console.error(`Supabase PUT /api/projects/${id}/sessions/${sid} error, falling back to local file:`, err.message);
      }
    }

    const projects = readProjects();
    const pIndex = projects.findIndex(p => p.id === id && p.userId === userId);

    if (pIndex === -1) {
      return res.status(404).json({ error: "Project not found" });
    }

    const project = projects[pIndex];
    const sIndex = (project.sessions || []).findIndex((s: any) => s.id === sid);

    if (sIndex === -1) {
      return res.status(404).json({ error: "Session not found" });
    }

    const oldDuration = Number(project.sessions[sIndex].duration) || 0;
    const newDuration = Number(body.duration) || 0;
    const durationDiffHours = (newDuration - oldDuration) / 60;

    project.sessions[sIndex] = {
      ...project.sessions[sIndex],
      ...body,
      id: sid,
      projectId: id
    };

    project.totalHoursSpent = Number((project.totalHoursSpent + durationDiffHours).toFixed(1));
    project.updatedAt = new Date().toISOString();
    
    writeProjects(projects);
    res.json(project.sessions[sIndex]);
  });

  // ================= AI ESTIMATORS & ANALYZERS =================

  // POST /api/ai/estimate-project - Estimate new project
  app.post("/api/ai/estimate-project", async (req, res) => {
    const { title, description } = req.body;
    if (!title) {
      return res.status(400).json({ error: "Project title is required" });
    }

    try {
      const prompt = `User adds new project: "${title}"\nDescription: "${description || 'None'}"\n
Help me:
1. Suggest dividing the project into milestones with titles, estimatedHours, and tasks
2. Estimate the total Required Hours
3. Suggest a suitable number of sessions
4. Specify the appropriate technologies if none has been specified
5. Suggest an initial task breakdown and development phases.

Please return JSON strictly adhering to the schema. Do not output anything else.`;

      const systemInstruction = `You are a Senior Project Manager Assistant. Help the developer decompose their project.
Response Schema (JSON):
{
  "milestones": [
    { "title": "string", "estimatedHours": 12, "tasks": ["string"] }
  ],
  "totalEstimatedHours": 32,
  "suggestedSessions": 16,
  "technologies": ["string"],
  "phases": ["string"]
}`;

      const aiResponseText = await getGeminiResponse(prompt, systemInstruction);
      res.json(JSON.parse(aiResponseText));
    } catch (error: any) {
      console.error("AI Estimation Error:", error);
      // Fallback
      res.json({
        milestones: [
          { title: "Initialization & Setup", estimatedHours: 4, tasks: ["Initialize repo", "Configure tailwind & router"] },
          { title: "Core Features Development", estimatedHours: 15, tasks: ["Build main UI pages", "Integrate state handlers"] },
          { title: "Testing & Polish", estimatedHours: 6, tasks: ["Write tests", "Polish typography & shadows"] }
        ],
        totalEstimatedHours: 25,
        suggestedSessions: 12,
        technologies: ["React", "TypeScript", "TailwindCSS"],
        phases: ["Design", "Development", "Polish"]
      });
    }
  });

  // POST /api/ai/analyze-project - Analyze & suggest
  app.post("/api/ai/analyze-project", async (req, res) => {
    const { projectTitle, progress, lastSession, blockers } = req.body;

    try {
      const prompt = `Project: "${projectTitle}"
Progress: ${progress || 0}%
Last session: "${lastSession || 'None logged yet'}"
Current issues/blockers: "${blockers || 'None stated'}"

Help me check if the project is on track, recommend focus objectives for the next session, find overdue elements, and estimate remaining hours.`;

      const systemInstruction = `You are a career-focused project advisor. Analyze the logs and return recommendations.
Response Schema (JSON):
{
  "onTrack": true,
  "recommendation": "Main message string in Arabic/English according to tone",
  "nextSessionSuggestions": ["suggestion 1", "suggestion 2"],
  "estimateRemainingHours": 10,
  "warnings": ["warning 1"]
}`;

      const aiResponseText = await getGeminiResponse(prompt, systemInstruction);
      res.json(JSON.parse(aiResponseText));
    } catch (err) {
      console.error("AI Analysis Error:", err);
      res.json({
        onTrack: true,
        recommendation: "حافظ على حماسك! ركز على استكمال المهام الأساسية.",
        nextSessionSuggestions: ["أكمل واجهة الإدخال", "اربط لوحة التحكم بالبيانات"],
        estimateRemainingHours: 8,
        warnings: []
      });
    }
  });

  // POST /api/ai/daily-plan - Daily recommendations
  app.post("/api/ai/daily-plan", async (req, res) => {
    const { activeProjects, availableHours } = req.body;

    try {
      const prompt = `I have ${activeProjects?.length || 0} active projects:
${JSON.stringify(activeProjects || [])}

Context: I have ${availableHours || 4} hours available today.
Help me prioritize, allocate hours, and highlight urgent items or recommendations.`;

      const systemInstruction = `You are an AI planner. Prioritize projects based on deadline, status, and importance.
Response Schema (JSON):
{
  "prioritizedProjects": [
    { "projectId": "string", "suggestedHours": 2, "reason": "Reason details in Arabic/English" }
  ],
  "urgentTasks": ["string"],
  "recommendations": ["string"]
}`;

      const aiResponseText = await getGeminiResponse(prompt, systemInstruction);
      res.json(JSON.parse(aiResponseText));
    } catch (err) {
      console.error("AI Daily Plan Error:", err);
      // Fallback
      res.json({
        prioritizedProjects: (activeProjects || []).slice(0, 1).map((p: any) => ({
          projectId: p.id,
          suggestedHours: 2,
          reason: "مشروع يحتاج للمتابعة الفورية بناءً على تاريخ آخر تواصل."
        })),
        urgentTasks: ["استكمال العمل المفتوح"],
        recommendations: ["رتب جدولك اليومي ليعطيك فترات تركيز مدتها 45 دقيقة"]
      });
    }
  });


  // ================= MONTHLY PLANS API =================

  // GET /api/monthly-plans - List all monthly plans for the user
  app.get("/api/monthly-plans", async (req, res) => {
    const userId = getUserId(req);
    if (supabaseUrl && supabaseAnonKey && supabase) {
      try {
        const { data, error } = await supabase
          .from("monthly_plans")
          .select("*")
          .eq("user_id", userId)
          .order("month", { ascending: false });

        if (error) throw error;
        return res.json(data || []);
      } catch (err: any) {
        console.error("Error fetching monthly plans from database:", err.message);
        return res.status(500).json({ error: err.message });
      }
    }
    return res.json([]);
  });

  // POST /api/monthly-plans - Save or update manually entered focus areas / summary
  app.post("/api/monthly-plans", async (req, res) => {
    const userId = getUserId(req);
    const { month, ai_summary, focus_areas } = req.body;

    if (!month) {
      return res.status(400).json({ error: "Month is required" });
    }

    if (supabaseUrl && supabaseAnonKey && supabase) {
      try {
        const payload = {
          user_id: userId,
          month: month,
          ai_summary: ai_summary || "",
          focus_areas: focus_areas || [],
          generated_at: new Date().toISOString()
        };

        const { data, error } = await supabase
          .from("monthly_plans")
          .upsert(payload, { onConflict: "user_id,month" })
          .select()
          .single();

        if (error) throw error;
        return res.status(201).json(data);
      } catch (err: any) {
        console.error("Error saving monthly plan to database:", err.message);
        return res.status(500).json({ error: err.message });
      }
    }
    return res.status(500).json({ error: "Database integration not configured" });
  });

  // POST /api/monthly-plans/generate - Generate strategy based on user profile and goals via AI
  app.post("/api/monthly-plans/generate", async (req, res) => {
    const userId = getUserId(req);
    const { month } = req.body;

    if (!month) {
      return res.status(400).json({ error: "Month is required" });
    }

    try {
      let activeGoalsText = "";
      let activeHabitsText = "";

      if (supabaseUrl && supabaseAnonKey && supabase) {
        try {
          const { data: goals } = await supabase.from("goals").select("title, description, timeframe").eq("user_id", userId);
          if (goals && goals.length > 0) {
            activeGoalsText = goals.map(g => `- [${g.timeframe || 'long-term'}] ${g.title}: ${g.description || ''}`).join("\n");
          }

          const { data: habits } = await supabase.from("habits").select("title, category").eq("user_id", userId);
          if (habits && habits.length > 0) {
            activeHabitsText = habits.map(h => `- [${h.category || ''}] ${h.title}`).join("\n");
          }
        } catch (dbErr) {
          console.error("Context fetch error inside monthly AI planner:", dbErr);
        }
      }

      const dateObj = new Date(month);
      const monthLabelEn = dateObj.toLocaleDateString("en-US", { month: "long", year: "numeric" });
      const monthLabelAr = dateObj.toLocaleDateString("ar-EG", { month: "long", year: "numeric" });

      const systemInstruction = `You are an elite, results-focused AI Life & Performance Coach.
Provide a high-performance monthly strategic roadmap and focus areas for ${monthLabelEn} (month: ${month}).
You must return a JSON response containing exactly the following format:
{
  "ai_summary": "detailed summary of focus points and tactical guidelines for this month in Arabic (Egyptian dialect) starting with a highly motivating coach tone.",
  "focus_areas": [
    { "title": "Focus Title Ar", "description": "Focus detail in Arabic", "category": "career/health/personal/etc" },
    { "title": "Focus Title Ar 2", "description": "Focus detail in Arabic", "category": "category" }
  ]
}
Provide strictly 2 to 4 high-level focus areas.
Ensure you align the monthly roadmap with these existing parameters if provided:
Active Goals:
${activeGoalsText || "No custom goals listed."}

Active Habits: ${activeHabitsText || "No custom habits listed."}

Do NOT wrap response in markdown code blocks like \`\`\`json. Return parseable JSON only.`;

      const prompt = `Generate a customized high-performance strategic monthly plan for ${monthLabelEn} (${monthLabelAr}) to achieve maximum output.`;
      const rawResponse = await getAIResponse(prompt, systemInstruction, true);
      
      let parsed;
      try {
        let cleanText = rawResponse.trim();
        if (cleanText.startsWith("```json")) {
          cleanText = cleanText.substring(7);
        }
        if (cleanText.endsWith("```")) {
          cleanText = cleanText.substring(0, cleanText.length - 3);
        }
        cleanText = cleanText.trim();
        parsed = JSON.parse(cleanText);
      } catch (parseError: any) {
        console.error("AI JSON Parse Error fallback:", rawResponse, parseError);
        parsed = {
          ai_summary: `أهلاً بك يا بطل في التخطيط لشهر ${monthLabelAr}. هذا الشهر هو فرصتك لتحقيق أكبر قفزة في مسارك المهني والعملي. ركز على التنظيم والانتظام في عاداتك اليومية وسنحقق سوياً نتائج رائعة!`,
          focus_areas: [
            { "title": "التركيز المهني والتقني", "description": "تطوير مهارات الجوانب البرمجية ومتابعة تخطيط المشاريع أسبوعياً.", "category": "career" },
            { "title": "بناء العادات اليومية", "description": "الالتزام بالنوم والاستيقاظ المنظم لبناء السلاسل (Streaks) بنجاح.", "category": "personal" }
          ]
        };
      }

      if (supabaseUrl && supabaseAnonKey && supabase) {
        const payload = {
          user_id: userId,
          month: month,
          ai_summary: parsed.ai_summary || "",
          focus_areas: parsed.focus_areas || [],
          generated_at: new Date().toISOString()
        };

        const { data, error } = await supabase
          .from("monthly_plans")
          .upsert(payload, { onConflict: "user_id,month" })
          .select()
          .single();

        if (error) throw error;
        return res.json(data);
      } else {
        return res.json({ id: generateUUID(), ...parsed, month, generated_at: new Date().toISOString() });
      }
    } catch (err: any) {
      console.error("Generate Monthly Plan Error:", err);
      return res.status(500).json({ error: err.message || "Failed to generate monthly plan" });
    }
  });

  // DELETE /api/monthly-plans/:id - Delete monthly plan
  app.delete("/api/monthly-plans/:id", async (req, res) => {
    const userId = getUserId(req);
    const { id } = req.params;

    if (supabaseUrl && supabaseAnonKey && supabase) {
      try {
        const { error } = await supabase
          .from("monthly_plans")
          .delete()
          .eq("id", id)
          .eq("user_id", userId);

        if (error) throw error;
        return res.json({ success: true });
      } catch (err: any) {
        console.error("Error deleting monthly plan:", err.message);
        return res.status(500).json({ error: err.message });
      }
    }
    return res.status(500).json({ error: "Database not configured" });
  });


  // ================= INSIGHTS API =================

  // GET /api/insights - List all insights
  app.get("/api/insights", async (req, res) => {
    const userId = getUserId(req);
    if (supabaseUrl && supabaseAnonKey && supabase) {
      try {
        const { data, error } = await supabase
          .from("insights")
          .select("*")
          .eq("user_id", userId)
          .order("period_start", { ascending: false });

        if (error) throw error;
        return res.json(data || []);
      } catch (err: any) {
        console.error("Error fetching insights from database:", err.message);
      }
    }

    // Local Fallback
    const INSIGHTS_FILE = path.join(process.cwd(), "insights-db.json");
    try {
      if (!fs.existsSync(INSIGHTS_FILE)) {
        fs.writeFileSync(INSIGHTS_FILE, JSON.stringify([], null, 2), "utf-8");
        return res.json([]);
      }
      const fileData = fs.readFileSync(INSIGHTS_FILE, "utf-8");
      const allInsights = JSON.parse(fileData || "[]");
      const userInsights = allInsights.filter((ins: any) => ins.user_id === userId);
      return res.json(userInsights);
    } catch (err) {
      console.error("Error reading local insights:", err);
      return res.json([]);
    }
  });

  // POST /api/insights/generate - Generate weekly or monthly insights
  app.post("/api/insights/generate", async (req, res) => {
    const userId = getUserId(req);
    const { period, period_start } = req.body;

    if (!period || !period_start) {
      return res.status(400).json({ error: "period and period_start are required" });
    }

    // Calculate start and end dates of the period
    const startDate = new Date(period_start);
    let endDate = new Date(period_start);
    if (period === "weekly") {
      endDate.setDate(startDate.getDate() + 6);
    } else if (period === "monthly") {
      endDate.setMonth(startDate.getMonth() + 1);
      endDate.setDate(endDate.getDate() - 1);
    }

    const startDateStr = startDate.toISOString().split("T")[0];
    const endDateStr = endDate.toISOString().split("T")[0];

    let tasks: any[] = [];
    let habits: any[] = [];
    let habitLogs: any[] = [];

    if (supabaseUrl && supabaseAnonKey && supabase) {
      try {
        // Fetch tasks in this period
        const { data: dbTasks } = await supabase
          .from("tasks")
          .select("*")
          .eq("user_id", userId)
          .gte("daily_schedule", startDateStr)
          .lte("daily_schedule", endDateStr);
        tasks = dbTasks || [];

        // Fetch habits
        const { data: dbHabits } = await supabase
          .from("habits")
          .select("*")
          .eq("user_id", userId);
        habits = dbHabits || [];

        // Fetch habit logs
        const { data: dbLogs } = await supabase
          .from("habit_logs")
          .select("*")
          .eq("user_id", userId)
          .gte("completed_at", startDateStr + "T00:00:00Z")
          .lte("completed_at", endDateStr + "T23:59:59Z");
        habitLogs = dbLogs || [];
      } catch (dbErr) {
        console.error("Error fetching context for insights generation:", dbErr);
      }
    }

    // Calculations
    const totalTasks = tasks.length;
    const completedTasks = tasks.filter((t: any) => t.status === "done" || t.status === "completed").length;
    const completion_rate = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

    const activeHabits = habits.filter((h: any) => h.is_active !== false);
    const expectedLogs = period === "weekly"
      ? (activeHabits.reduce((sum, h) => sum + (h.target_per_week || 5), 0) || 5)
      : (activeHabits.reduce((sum, h) => sum + (h.target_per_week || 5), 0) || 5) * 4;
    const actualLogs = habitLogs.length;
    const habit_score = expectedLogs > 0 ? Math.min(100, Math.round((actualLogs / expectedLogs) * 100)) : 0;

    // Day of week analysis
    const dayNames = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
    const dayScores: Record<string, { completed: number; total: number }> = {};
    dayNames.forEach(d => { dayScores[d] = { completed: 0, total: 0 }; });

    tasks.forEach((t: any) => {
      if (t.daily_schedule) {
        try {
          const d = new Date(t.daily_schedule);
          const dayName = dayNames[d.getDay()];
          if (dayName) {
            dayScores[dayName].total++;
            if (t.status === "done" || t.status === "completed") {
              dayScores[dayName].completed++;
            }
          }
        } catch (e) {}
      }
    });

    habitLogs.forEach((log: any) => {
      const logDate = log.completed_at || log.date;
      if (logDate) {
        try {
          const d = new Date(logDate);
          const dayName = dayNames[d.getDay()];
          if (dayName) {
            dayScores[dayName].completed++;
            dayScores[dayName].total++;
          }
        } catch (e) {}
      }
    });

    let bestDay = "Monday";
    let maxDayCompleted = -1;
    let weakDay = "Friday";
    let minDayCompleted = Infinity;
    let hasDataForDays = false;

    dayNames.forEach(d => {
      const completed = dayScores[d].completed;
      if (dayScores[d].total > 0) {
        hasDataForDays = true;
      }
      if (completed > maxDayCompleted) {
        maxDayCompleted = completed;
        bestDay = d;
      }
      if (dayScores[d].total > 0 && completed < minDayCompleted) {
        minDayCompleted = completed;
        weakDay = d;
      }
    });

    if (!hasDataForDays) {
      bestDay = "Monday";
      weakDay = "Friday";
    }

    // Energy peak analysis
    const timeBuckets = { morning: 0, afternoon: 0, evening: 0, night: 0 };
    tasks.forEach((t: any) => {
      if ((t.status === "done" || t.status === "completed") && t.scheduled_time) {
        const hour = parseInt(t.scheduled_time.split(":")[0], 10);
        if (!isNaN(hour)) {
          if (hour >= 5 && hour < 12) timeBuckets.morning++;
          else if (hour >= 12 && hour < 17) timeBuckets.afternoon++;
          else if (hour >= 17 && hour < 22) timeBuckets.evening++;
          else timeBuckets.night++;
        }
      }
    });

    let energyPeak: "morning" | "afternoon" | "evening" | "night" = "morning";
    let maxBucketVal = -1;
    (Object.keys(timeBuckets) as Array<keyof typeof timeBuckets>).forEach(k => {
      if (timeBuckets[k as keyof typeof timeBuckets] > maxBucketVal) {
        maxBucketVal = timeBuckets[k as keyof typeof timeBuckets];
        energyPeak = k as any;
      }
    });

    // AI Feedback Generator
    let ai_feedback = "";
    try {
      const prompt = `Give a high-performance productivity summary review of the user's performance for this ${period} period starting on ${period_start}.
Metrics calculated:
- Task Completion Rate: ${completion_rate}% (completed ${completedTasks} of ${totalTasks} total tasks)
- Habit Completion Score: ${habit_score}% (logged ${actualLogs} completions)
- Most productive day of the week (Best Day): ${bestDay}
- Least productive day of the week (Weak Day): ${weakDay}
- Peak energy and productivity time: ${energyPeak}

Keep the tone extremely motivational, like a high-performance strategic life coach, speaking directly to the user in a warm, inspirational Egyptian dialect (using terms like 'يا بطل', 'عاش', 'جامد جداً'). Keep the feedback concise, exactly 4-5 sentences, very practical and punchy. Avoid bullet points or headers, just return a single paragraph of plain text in Egyptian dialect.`;

      const systemInstruction = "You are an elite, performance-focused AI coach and Life Strategist who speaks in the Egyptian dialect.";
      ai_feedback = await getAIResponse(prompt, systemInstruction, false);
    } catch (aiErr) {
      console.error("AI Insights feedback error, using fallback:", aiErr);
      ai_feedback = `عاش يا بطل! واصل العمل والمثابرة، فمعدل إنجاز المهام ${completion_rate}% ونقاط التزام العادات ${habit_score}% يعكسان جهداً رائعاً. ركز على معالجة نقاط الضعف في يوم ${weakDay} وحافظ على انطلاقتك في فترات الـ ${energyPeak}. أنت قدها!`;
    }

    const payload = {
      user_id: userId,
      period,
      period_start,
      completion_rate,
      habit_score,
      best_day: bestDay,
      weak_day: weakDay,
      energy_peak: energyPeak,
      ai_feedback,
      generated_at: new Date().toISOString()
    };

    if (supabaseUrl && supabaseAnonKey && supabase) {
      try {
        const { data, error } = await supabase
          .from("insights")
          .upsert(payload, { onConflict: "user_id,period,period_start" })
          .select()
          .single();

        if (error) throw error;
        return res.json(data);
      } catch (err: any) {
        console.error("Error upserting insights into database:", err.message);
      }
    }

    // Local Fallback Write
    const INSIGHTS_FILE = path.join(process.cwd(), "insights-db.json");
    try {
      let localInsights: any[] = [];
      if (fs.existsSync(INSIGHTS_FILE)) {
        localInsights = JSON.parse(fs.readFileSync(INSIGHTS_FILE, "utf-8") || "[]");
      }
      const existingIndex = localInsights.findIndex(
        (ins: any) => ins.user_id === userId && ins.period === period && ins.period_start === period_start
      );

      const savedPayload = { id: generateUUID(), ...payload };
      if (existingIndex !== -1) {
        localInsights[existingIndex] = { ...localInsights[existingIndex], ...payload };
      } else {
        localInsights.push(savedPayload);
      }

      fs.writeFileSync(INSIGHTS_FILE, JSON.stringify(localInsights, null, 2), "utf-8");
      return res.json(existingIndex !== -1 ? localInsights[existingIndex] : savedPayload);
    } catch (err) {
      console.error("Error writing local insights:", err);
      return res.status(500).json({ error: "Failed to generate insights" });
    }
  });

  // POST /api/insights/chat - Chat with AI Coach about performance metrics
  app.post("/api/insights/chat", async (req, res) => {
    const { history, newMessage, insight } = req.body;

    if (!newMessage || !insight) {
      return res.status(400).json({ error: "newMessage and insight are required" });
    }

    const systemInstruction = `You are an elite, performance-focused AI coach and Life Strategist who speaks in the Egyptian dialect.
You are helping the user analyze their productivity for a ${insight.period} period starting on ${insight.period_start}.

Here are the key metrics for this period:
- Task Completion Rate: ${insight.completion_rate}%
- Habit Completion Score: ${insight.habit_score}%
- Best day of the week: ${insight.best_day}
- Weakest day of the week (Opportunity Day): ${insight.weak_day}
- Peak Energy and Productivity Time: ${insight.energy_peak}

Keep your responses extremely motivational, speaking directly to the user in a warm, inspirational Egyptian dialect (using terms like 'يا بطل', 'عاش', 'جامد جداً', 'ولا يهمك').
Always refer back to these specific performance metrics to answer their questions, give tactical and practical advice, and help them improve. Keep your answers brief, engaging, and in Egyptian dialect.`;

    try {
      const responseText = await getAIResponseWithHistory(
        systemInstruction,
        history || [],
        newMessage,
        false
      );
      return res.json({ reply: responseText });
    } catch (err: any) {
      console.error("Error in insights chat:", err);
      return res.status(500).json({ error: "Failed to communicate with AI Coach: " + err.message });
    }
  });


  // Vite middleware for development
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
    app.get("*all", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
