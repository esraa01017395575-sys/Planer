import React, { useState, useEffect } from "react";
import { useAppContext } from "../context/AppContext";
import { motion, AnimatePresence } from "framer-motion";
import { AccentStarIcon, CoachMarkIcon } from "../components/ui/CoachIcons";
import {
  Target,
  CheckCircle2,
  Clock,
  ChevronRight,
  Plus,
  MessageSquare,
  Loader2,
  X,
  Trash2,
  Calendar,
  Edit2,
  Check,
  ListTodo,
  AlertCircle,
  RefreshCcw,
} from "lucide-react";
import { useLocation } from "wouter";
import { format } from "date-fns";
import { supabase } from "../lib/supabase";
import {
  useGetGoals,
  useCreateGoal,
  useUpdateGoal,
  useDeleteGoal,
  useCreateMilestone,
  useGetPlanMilestones,
  useCreateTask,
} from "../lib/hooks";
import { MoodGoalsView } from "../components/mood/MoodGoalsView";

const GOAL_CATEGORIES = [
  "career",
  "health",
  "personal",
  "finance",
  "education",
] as const;

export const Plans = ({
  onAskAI: propsOnAskAI,
}: {
  onAskAI?: (content: string) => void;
}) => {
  const { t, language, moodPreset, addNotification } = useAppContext();
  const isAr = language === "ar";
  const isMood = moodPreset !== "classic";
  const { data: goals, loading, refetch } = useGetGoals();
  const { mutate: deleteGoal } = useDeleteGoal();
  const [location, setLocation] = useLocation();

  const [monthlyPlans, setMonthlyPlans] = useState<any[]>([]);
  const [loadingMonthlyPlans, setLoadingMonthlyPlans] = useState(false);
  const [generatingMonthly, setGeneratingMonthly] = useState(false);

  const fetchMonthlyPlans = async () => {
    try {
      setLoadingMonthlyPlans(true);
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const res = await fetch("/api/monthly-plans", {
        headers: {
          "x-user-id": user.id
        }
      });
      if (res.ok) {
        const data = await res.json();
        setMonthlyPlans(data);
      }
    } catch (err) {
      console.error("Error fetching monthly plans:", err);
    } finally {
      setLoadingMonthlyPlans(false);
    }
  };

  const generateMonthlyPlan = async (monthStr: string) => {
    try {
      setGeneratingMonthly(true);
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("No authenticated user found");

      const res = await fetch("/api/monthly-plans/generate", {
        method: "POST",
        headers: { 
          "Content-Type": "application/json",
          "x-user-id": user.id
        },
        body: JSON.stringify({ month: monthStr })
      });
      if (res.ok) {
        const data = await res.json();
        addNotification(language === 'ar' ? "تم توليد الخطة الشهرية بالذكاء الاصطناعي بنجاح!" : "AI Monthly roadmap generated successfully!", "success");
        fetchMonthlyPlans();
      } else {
        addNotification(language === 'ar' ? "فشل توليد الخطة الاستراتيجية للشهر." : "Failed to generate monthly roadmap.", "error");
      }
    } catch (err) {
      console.error("Monthly plan generation error:", err);
      addNotification(language === 'ar' ? "حدث خطأ غير متوقع أثناء توليد الخطة." : "Unexpected error while generating roadmap.", "error");
    } finally {
      setGeneratingMonthly(false);
    }
  };

  useEffect(() => {
    fetchMonthlyPlans();
  }, []);

  const onAskAI =
    propsOnAskAI ||
    ((prompt: string) => {
      setLocation(`/chat?prompt=${encodeURIComponent(prompt)}`);
    });

  const [activeTab, setActiveTab] = useState<
    "monthly" | "quarterly" | "yearly" | "half_year"
  >("monthly");
  const [isAdding, setIsAdding] = useState(false);
  const [editingGoal, setEditingGoal] = useState<any>(null);
  const [expandedPlanId, setExpandedPlanId] = useState<string | null>(null);
  const [addTaskGoal, setAddTaskGoal] = useState<any>(null);
  const [deletingGoalId, setDeletingGoalId] = useState<string | null>(null);

  const toggleExpand = (id: string) => {
    setExpandedPlanId(expandedPlanId === id ? null : id);
  };

  const handleAddTaskForToday = (goal: any) => {
    onAskAI(`I want to add a task for today based on my plan: ${goal.title}`);
  };

  const handleDelete = (id: string) => {
    deleteGoal(
      { id },
      {
        onSuccess: () => {
          addNotification(t("note_deleted") || "Plan deleted successfully", "success");
          refetch();
          setDeletingGoalId(null);
        },
        onError: () => {
          addNotification(language === 'ar' ? "فشل حذف الخطة" : "Failed to delete plan", "error");
        }
      },
    );
  };

  if (loading) {
    return (
      <div className="min-h-[400px] flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-accent animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {isMood ? (
        <MoodGoalsView
          goals={goals || []}
          onAddGoal={() => setIsAdding(true)}
          onEditGoal={(goal) => setEditingGoal(goal)}
          onDeleteGoal={(goalId) => handleDelete(goalId)}
          onRefetch={refetch}
        />
      ) : (
        <>
      <header className="flex flex-col sm:flex-row items-center justify-between gap-4">
        <h1 className="text-3xl font-display font-bold text-text-primary tracking-tight">
          {t("long_term_plans")}
        </h1>
        <div className="flex items-center gap-4 w-full sm:w-auto justify-between">
          <div className="flex items-center gap-2 bg-bg-secondary p-1 rounded-xl border border-border">
            {[
              { id: "monthly", icon: "🗓️" },
              { id: "quarterly", icon: "📅" },
              { id: "half_year", icon: "🎯" },
              { id: "yearly", icon: "🏆" },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-2 ${activeTab === tab.id ? "bg-accent text-white shadow-lg shadow-accent/20" : "text-text-secondary hover:text-text-primary"}`}
              >
                <span className="text-sm">{tab.icon}</span>
                <span className="hidden sm:inline">{t(tab.id)}</span>
              </button>
            ))}
          </div>
          <button
            onClick={() => setIsAdding(true)}
            className="px-6 py-3 bg-accent text-white font-bold text-sm rounded-xl hover:scale-[1.02] active:scale-95 transition-all shadow-lg shadow-accent/20 flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            {t("new_plan")}
          </button>
        </div>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 gap-8 pb-12">
        {goals
          ?.filter((p) => p.timeframe === activeTab)
          .map((goal) => (
            <motion.div
              key={goal.id}
              layout
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className={`glass-card p-8 space-y-6 group hover:border-accent/30 transition-all relative overflow-hidden flex flex-col ${expandedPlanId === goal.id ? "row-span-2 ring-2 ring-accent/20" : ""}`}
            >
              {/* Existing Card Content */}
              <div className="absolute top-8 right-8 flex items-center gap-2 z-10">
                {deletingGoalId === goal.id ? (
                  <div className="flex items-center gap-1.5 bg-bg-primary p-1.5 rounded-xl border border-red-500/30 shadow-xl">
                    <span className="text-[10px] text-red-400 font-extrabold px-1">
                      {isAr ? "متأكد؟" : "Delete?"}
                    </span>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDelete(goal.id);
                      }}
                      className="p-1 text-red-500 hover:bg-red-500/10 rounded-lg transition-all cursor-pointer"
                      title={isAr ? "نعم، احذف" : "Yes, delete"}
                    >
                      <Check size={14} />
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setDeletingGoalId(null);
                      }}
                      className="p-1 text-text-secondary hover:bg-bg-secondary rounded-lg transition-all cursor-pointer"
                      title={isAr ? "إلغاء" : "Cancel"}
                    >
                      <X size={14} />
                    </button>
                  </div>
                ) : (
                  <>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setEditingGoal(goal);
                      }}
                      className="p-2 text-text-secondary hover:text-accent hover:border-accent/40 transition-all bg-bg-primary rounded-lg border border-border cursor-pointer"
                      title={isAr ? "تعديل الخطة" : "Edit Plan"}
                    >
                      <Edit2 size={16} />
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setDeletingGoalId(goal.id);
                      }}
                      className="p-2 text-text-secondary hover:text-red-500 hover:border-red-500/40 transition-all bg-bg-primary rounded-lg border border-border cursor-pointer"
                      title={isAr ? "حذف الخطة" : "Delete Plan"}
                    >
                      <Trash2 size={16} />
                    </button>
                  </>
                )}
              </div>

              <div className="flex items-start justify-between">
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-black uppercase tracking-widest text-accent bg-accent/10 px-3 py-1 rounded-lg">
                      {goal.category}
                    </span>
                    <span className="text-[10px] font-bold text-text-secondary opacity-60 flex items-center gap-1">
                      <Clock size={10} /> {goal.timeframe}
                    </span>
                  </div>
                  <h3 className="text-2xl font-display font-bold text-text-primary group-hover:text-accent transition-colors">
                    {goal.title}
                  </h3>
                  {goal.target_date && (
                    <p className="text-xs text-text-secondary flex items-center gap-1 opacity-60">
                      <Calendar size={12} /> Target:{" "}
                      {new Date(goal.target_date).toLocaleDateString()}
                    </p>
                  )}
                </div>
                <div className="p-4 bg-accent/10 rounded-2xl">
                  <Target className="w-8 h-8 text-accent" />
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="text-text-primary">
                    {goal.progress || 0}% complete
                  </span>
                  <span className="text-accent uppercase text-[9px] tracking-[0.2em]">
                    {goal.status}
                  </span>
                </div>
                <div className="h-3 bg-bg-secondary rounded-full overflow-hidden border border-border/50">
                  <motion.div
                    className="h-full bg-accent shadow-[0_0_15px_rgba(var(--accent-rgb),0.5)]"
                    initial={{ width: 0 }}
                    animate={{ width: `${goal.progress || 0}%` }}
                    transition={{ duration: 1, ease: "easeOut" }}
                  ></motion.div>
                </div>
                <p className="text-[10px] text-text-secondary font-medium">
                  Current phase:{" "}
                  <span className="text-text-primary uppercase tracking-wider">
                    {goal.metadata?.current_phase || "Foundations"}
                  </span>
                </p>
              </div>

              {goal.description && (
                <p className="text-sm text-text-secondary line-clamp-3 leading-relaxed border-l-2 border-accent/20 pl-4 py-1 italic">
                  {goal.description}
                </p>
              )}

              <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 pt-4 mt-auto">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleExpand(goal.id);
                  }}
                  className={`py-3 px-4 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center justify-center gap-2 ${expandedPlanId === goal.id ? "bg-accent text-white" : "bg-bg-secondary text-text-secondary hover:text-text-primary hover:bg-bg-secondary/80 border border-border"}`}
                >
                  <Calendar className="w-4 h-4" />
                  {expandedPlanId === goal.id
                    ? (isAr ? "إخفاء الخطة" : "Hide Plan")
                    : (isAr ? "عرض الخطة" : "Show Plan")}
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setAddTaskGoal(goal);
                  }}
                  className="py-3 px-4 bg-bg-secondary text-text-secondary border border-border rounded-xl text-[10px] font-black uppercase tracking-widest hover:text-accent hover:border-accent transition-all flex items-center justify-center gap-2"
                >
                  <Plus className="w-4 h-4" />
                  {isAr ? "إضافة مهمة" : "Add Task"}
                </button>
                <button
                  type="button"
                  onClick={async (e) => {
                    e.stopPropagation();
                    let stepsText = "";
                    try {
                      const { data: mData } = await supabase
                        .from("milestones")
                        .select("title")
                        .eq("goal_id", goal.id);
                      const { data: tData } = await supabase
                        .from("tasks")
                        .select("title, status")
                        .eq("goal_id", goal.id);
                      
                      if (mData && mData.length > 0) {
                        stepsText += isAr 
                          ? "\n\nالمراحل الحالية المحددة:\n" 
                          : "\n\nGenerated roadmap milestones:\n";
                        mData.forEach((m, idx) => {
                          stepsText += `- Phase ${idx + 1}: ${m.title}\n`;
                        });
                      }
                      if (tData && tData.length > 0) {
                        stepsText += isAr 
                          ? "\nالخطوات والمهام المترابطة بالخطة:\n" 
                          : "\nLinked action steps/tasks:\n";
                        tData.forEach((t) => {
                          stepsText += `- [${t.status === 'done' ? '✓' : ' '}] ${t.title}\n`;
                        });
                      }
                    } catch (err) {
                      console.error("Error fetching steps for discussion:", err);
                    }

                    const prompt = isAr
                      ? `أريد مناقشة هذه الخطة بالتفصيل:\n\nاسم الخطة: ${goal.title}\nالوصف: ${goal.description || 'لا يوجد وصف'}\nالتصنيف: ${goal.category}\nالفترة الزمنية: ${goal.timeframe}${stepsText}\n\nكيف يمكنني تحسين وتطبيق هذه الخطوات للحصول على نتائج ممتازة؟`
                      : `I want to discuss this performance plan:\n\nPlan: ${goal.title}\nDescription: ${goal.description || 'No description provided'}\nCategory: ${goal.category}\nTimeframe: ${goal.timeframe}${stepsText}\n\nHow can I enhance and execute these steps successfully?`;
                    setLocation(`/chat?prompt=${encodeURIComponent(prompt)}`);
                  }}
                  className="py-3 px-4 bg-bg-secondary text-text-secondary border border-border rounded-xl text-[10px] font-black uppercase tracking-widest hover:text-accent hover:border-accent transition-all flex items-center justify-center gap-2 col-span-2 lg:col-span-1"
                >
                  <MessageSquare className="w-4 h-4" />
                  {isAr ? "مناقشة الخطة" : "Discuss"}
                </button>
              </div>

              <AnimatePresence>
                {expandedPlanId === goal.id && (
                  <PlanDetails
                    goal={goal}
                    onAskAI={onAskAI}
                    onRefetchGoals={refetch}
                  />
                )}
              </AnimatePresence>
            </motion.div>
          ))}

        {goals?.filter((p) => p.timeframe === activeTab).length === 0 && (
          <div className="col-span-full py-20 flex flex-col items-center justify-center glass-card border-dashed">
            <div className="w-16 h-16 rounded-full bg-bg-secondary flex items-center justify-center mb-4 text-text-secondary opacity-20">
              <Target size={32} />
            </div>
            <p className="text-text-secondary font-bold">
              No {activeTab} goals yet
            </p>
            <button
              onClick={() => setIsAdding(true)}
              className="mt-4 text-accent text-sm font-bold hover:underline"
            >
              + Add your first {activeTab} goal
            </button>
          </div>
        )}
      </div>
        </>
      )}

      <AnimatePresence>
        {addTaskGoal && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm overflow-y-auto"
            onClick={() => setAddTaskGoal(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="bg-bg-primary border border-border rounded-[2rem] w-full max-w-lg p-8 relative shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                onClick={() => setAddTaskGoal(null)}
                className="absolute top-6 right-6 p-2 h-10 w-10 flex items-center justify-center bg-bg-secondary rounded-xl hover:scale-110 transition-all"
              >
                <X className="w-5 h-5 text-text-secondary" />
              </button>
              <h2 className="text-2xl font-bold mb-6">
                Add Task for: {addTaskGoal.title}
              </h2>
              <QuickTaskForm
                goal={addTaskGoal}
                onSuccess={() => setAddTaskGoal(null)}
              />
            </motion.div>
          </div>
        )}
        {(isAdding || editingGoal) && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm overflow-y-auto"
            onClick={() => {
              setIsAdding(false);
              setEditingGoal(null);
            }}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="bg-bg-primary border border-border rounded-[2.5rem] w-full max-w-2xl relative shadow-2xl overflow-y-auto max-h-[90vh] no-scrollbar"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="p-8">
                <button
                  onClick={() => {
                    setIsAdding(false);
                    setEditingGoal(null);
                  }}
                  className="absolute top-8 right-8 p-2 h-10 w-10 flex items-center justify-center bg-bg-secondary rounded-xl hover:scale-110 transition-all z-10"
                >
                  <X className="w-5 h-5 text-text-secondary" />
                </button>

                <h2 className="text-3xl font-display font-bold text-text-primary mb-8">
                  {editingGoal ? "Edit Plan" : "Add New Plan"}
                </h2>

                <AddPlanForm
                  editingGoal={editingGoal}
                  defaultTimeframe={activeTab}
                  onClose={() => {
                    setIsAdding(false);
                    setEditingGoal(null);
                    refetch();
                  }}
                />
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

const PlanDetails = ({
  goal,
  onAskAI,
  onRefetchGoals,
}: {
  goal: any;
  onAskAI: (c: string) => void;
  onRefetchGoals: () => void;
}) => {
  const { language, addNotification } = useAppContext();
  const isAr = language === "ar";

  const {
    data: milestones,
    loading: milestonesLoading,
    refetch: refetchMilestones,
  } = useGetPlanMilestones(goal.id);
  const [tasks, setTasks] = useState<any[]>([]);
  const [tasksLoading, setTasksLoading] = useState(true);
  const [isUpdating, setIsUpdating] = useState(false);

  const [schedulingTaskId, setSchedulingTaskId] = useState<string | null>(null);
  const [scheduleDate, setScheduleDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [scheduleSlot, setScheduleSlot] = useState<string>("morning");

  const handleConfirmSchedule = async (task: any) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        addNotification(isAr ? "يرجى تسجيل الدخول أولاً" : "Please login first", "error");
        return;
      }

      // 1. Update tasks table to mark daily_schedule with the date
      const { error: tErr } = await supabase
        .from("tasks")
        .update({
          daily_schedule: scheduleDate,
          updated_at: new Date().toISOString()
        })
        .eq("id", task.id);

      if (tErr) throw tErr;

      // 2. Check if a daily_schedule record already exists for this task on this date
      const { data: existing } = await supabase
        .from("daily_schedule")
        .select("id")
        .eq("task_id", task.id)
        .eq("date", scheduleDate);

      if (!existing || existing.length === 0) {
        const timeStr = scheduleSlot === 'morning' ? '09:00' : scheduleSlot === 'afternoon' ? '14:00' : '19:00';
        const { error: sErr } = await supabase
          .from("daily_schedule")
          .insert({
            user_id: user.id,
            task_id: task.id,
            date: scheduleDate,
            start_time: timeStr,
            slot: scheduleSlot,
            status: task.status || 'todo',
            order_index: 0
          });
        if (sErr) throw sErr;
      }

      addNotification(
        isAr 
          ? `تمت جدولة خطوة "${task.title}" لمهامك اليومية بتاريخ ${scheduleDate}! 📅` 
          : `Step "${task.title}" scheduled to your daily tasks for ${scheduleDate}! 📅`,
        "success"
      );
      setSchedulingTaskId(null);
      fetchTasks(); // refresh task list
    } catch (err) {
      console.error("Scheduling error:", err);
      addNotification(isAr ? "فشل جدولة الخطوة" : "Failed to schedule step", "error");
    }
  };

  const [editingMilestoneId, setEditingMilestoneId] = useState<string | null>(null);
  const [editMilestoneData, setEditMilestoneData] = useState({
    title: "",
    discription: "",
    due_date: ""
  });
  const [showAddForm, setShowAddForm] = useState(false);
  const [newMilestoneData, setNewMilestoneData] = useState({
    title: "",
    discription: "",
    due_date: ""
  });

  const handleToggleMilestone = async (milestone: any) => {
    const nextIsDone = !milestone.is_done;
    try {
      const { error } = await supabase
        .from("milestones")
        .update({ is_done: nextIsDone })
        .eq("id", milestone.id);
      if (error) throw error;
      
      addNotification(
        isAr 
          ? "تم تحديث حالة المرحلة الزمنية! 🎯" 
          : "Milestone status updated! 🎯", 
        "success"
      );
      refetchMilestones();
    } catch (err) {
      console.error(err);
      addNotification(isAr ? "فشل تحديث حالة المرحلة" : "Failed to update milestone status", "error");
    }
  };

  const handleStartEditMilestone = (milestone: any) => {
    setEditingMilestoneId(milestone.id);
    setEditMilestoneData({
      title: milestone.title || "",
      discription: milestone.discription || "",
      due_date: milestone.due_date || ""
    });
  };

  const handleSaveMilestoneEdit = async (milestoneId: string) => {
    if (!editMilestoneData.title.trim()) {
      addNotification(isAr ? "يرجى إدخال عنوان المرحلة" : "Title is required", "error");
      return;
    }
    try {
      const { error } = await supabase
        .from("milestones")
        .update({
          title: editMilestoneData.title,
          discription: editMilestoneData.discription,
          due_date: editMilestoneData.due_date || null
        })
        .eq("id", milestoneId);
      if (error) throw error;

      addNotification(
        isAr ? "تم تعديل المرحلة بنجاح! 🎯" : "Milestone updated successfully! 🎯",
        "success"
      );
      setEditingMilestoneId(null);
      refetchMilestones();
    } catch (err) {
      console.error(err);
      addNotification(isAr ? "فشل حفظ المرحلة" : "Failed to save milestone", "error");
    }
  };

  const handleDeleteMilestone = async (milestoneId: string) => {
    try {
      const { error } = await supabase
        .from("milestones")
        .delete()
        .eq("id", milestoneId);
      if (error) throw error;

      addNotification(
        isAr ? "تم حذف المرحلة بنجاح." : "Milestone deleted successfully.",
        "success"
      );
      refetchMilestones();
    } catch (err) {
      console.error(err);
      addNotification(isAr ? "فشل حذف المرحلة" : "Failed to delete milestone", "error");
    }
  };

  const handleAddMilestoneDirect = async () => {
    if (!newMilestoneData.title.trim()) {
      addNotification(isAr ? "يرجى كتابة عنوان المرحلة" : "Please enter milestone title", "error");
      return;
    }

    try {
      const orderIdx = milestones?.length || 0;
      const { error } = await supabase
        .from("milestones")
        .insert({
          goal_id: goal.id,
          title: newMilestoneData.title,
          discription: newMilestoneData.discription,
          due_date: newMilestoneData.due_date || null,
          is_done: false,
          order_index: orderIdx
        });
      if (error) throw error;

      addNotification(
        isAr ? "تمت إضافة المرحلة بنجاح! 🎯" : "Milestone added successfully! 🎯",
        "success"
      );
      setNewMilestoneData({ title: "", discription: "", due_date: "" });
      setShowAddForm(false);
      refetchMilestones();
    } catch (err) {
      console.error(err);
      addNotification(isAr ? "فشل إضافة المرحلة" : "Failed to add milestone", "error");
    }
  };

  const fetchTasks = async () => {
    try {
      setTasksLoading(true);
      const { data, error } = await supabase
        .from("tasks")
        .select("*")
        .eq("goal_id", goal.id)
        .order("created_at", { ascending: true });

      if (!error && data) {
        setTasks(data);
      }
    } catch (err) {
      console.error("Error fetching plan tasks:", err);
    } finally {
      setTasksLoading(false);
    }
  };

  useEffect(() => {
    fetchTasks();
  }, [goal.id]);

  const handleToggleTask = async (task: any) => {
    const isDone = task.status === "done";
    const nextStatus = isDone ? "todo" : "done";

    const updatedTasks = tasks.map((t) =>
      t.id === task.id ? { ...t, status: nextStatus } : t,
    );
    setTasks(updatedTasks);

    const completedCount = updatedTasks.filter(
      (t) => t.status === "done",
    ).length;
    const totalCount = updatedTasks.length;
    const nextProgress =
      totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

    try {
      const { error: tErr } = await supabase
        .from("tasks")
        .update({ status: nextStatus })
        .eq("id", task.id);
      if (tErr) throw tErr;

      const { error: gErr } = await supabase
        .from("goals")
        .update({ progress: nextProgress })
        .eq("id", goal.id);
      if (gErr) throw gErr;

      addNotification(
        isAr
          ? `تم تحديث الخطوة لـ "${task.title}". معدل تقدم الخطة: ${nextProgress}% 🚀`
          : `Step updated to "${task.title}". Plan progress is now ${nextProgress}% 🚀`,
        "success",
      );

      onRefetchGoals();
    } catch (err) {
      console.error(err);
      addNotification(
        isAr ? "فشل تحديث حالة المهمة" : "Failed to update task status",
        "error",
      );
    }
  };

  const handleDeleteTask = async (e: React.MouseEvent, taskId: string) => {
    e.stopPropagation(); // prevent triggering click to toggle status
    try {
      const { error } = await supabase
        .from("tasks")
        .delete()
        .eq("id", taskId);
      if (error) throw error;

      addNotification(
        isAr ? "تم حذف الخطوة بنجاح." : "Step deleted successfully.",
        "success"
      );
      
      const updatedTasks = tasks.filter((t) => t.id !== taskId);
      setTasks(updatedTasks);

      const completedCount = updatedTasks.filter((t) => t.status === "done").length;
      const totalCount = updatedTasks.length;
      const nextProgress = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

      const { error: gErr } = await supabase
        .from("goals")
        .update({ progress: nextProgress })
        .eq("id", goal.id);
      if (gErr) throw gErr;

      onRefetchGoals();
    } catch (err) {
      console.error(err);
      addNotification(isAr ? "فشل حذف الخطوة" : "Failed to delete step", "error");
    }
  };

  const handleUpdateViaAI = async () => {
    try {
      setIsUpdating(true);
      addNotification(
        isAr
          ? "جاري تفتيت الأهداف وتوليد خطوات إضافية مخصصة... 🤖"
          : "AI is generating strategic action steps for your goal... 🤖",
        "info",
      );

      const res = await fetch(`/api/goals/${goal.id}/generate-ai-plan`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-user-id": goal.user_id,
        },
        body: JSON.stringify({
          title: goal.title,
          description: goal.description,
          timeframe: goal.timeframe,
          category: goal.category,
        }),
      });

      if (res.ok) {
        addNotification(
          isAr
            ? "اكتمل التوليد بنجاح! تم تفصيل مراحل الخطة وإضافتها لقائمتك. 🎉"
            : "AI Generation Successful! High-impact steps and milestones are live. 🎉",
          "success",
        );
        refetchMilestones();
        fetchTasks();
        onRefetchGoals();
      } else {
        const errText = await res.text();
        console.error("Failed AI plan generation:", errText);
        addNotification(
          isAr
            ? "فشل توليد الخطة بالذكاء الاصطناعي"
            : "Failed to generate plan via AI",
          "error",
        );
      }
    } catch (err) {
      console.error("AI Generation error:", err);
    } finally {
      setIsUpdating(false);
    }
  };

  if (milestonesLoading)
    return (
      <div className="p-8 text-center">
        <Loader2 className="w-6 h-6 animate-spin mx-auto text-accent" />
      </div>
    );

  return (
    <motion.div
      initial={{ height: 0, opacity: 0 }}
      animate={{ height: "auto", opacity: 1 }}
      exit={{ height: 0, opacity: 0 }}
      className="overflow-hidden pt-8 space-y-8 border-t border-border mt-6 shrink-0 text-right"
      style={{ direction: isAr ? "rtl" : "ltr" }}
    >
      {/* 1. Loading States */}
      {isUpdating && (
        <div className="p-6 bg-accent/5 border border-accent/20 rounded-2xl flex flex-col items-center justify-center gap-3 animate-pulse">
          <CoachMarkIcon size={32} className="text-accent animate-spin" />
          <p className="text-xs font-bold text-accent">
            {isAr
              ? "جاري إعادة رسم الخطة والخطوات بالذكاء الاصطناعي..."
              : "AI is redesigning your performance roadmap..."}
          </p>
        </div>
      )}

      {/* 2. Milestones / Roadmap timeline */}
      {!isUpdating && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-black uppercase tracking-wider text-text-secondary flex items-center gap-2 mb-2">
              <Calendar className="w-4 h-4 text-accent" />
              {isAr ? "مراحل ومحطات الخطة الزمنية" : "Timeframe Roadmap Phases"}
            </h4>
            <button
              type="button"
              onClick={() => setShowAddForm(!showAddForm)}
              className="px-3 py-1 bg-accent/10 hover:bg-accent/20 text-accent text-[10px] font-black uppercase tracking-wider rounded-lg transition-all flex items-center gap-1 cursor-pointer"
            >
              <Plus size={12} />
              {isAr ? "إضافة مرحلة جديدة" : "Add Phase"}
            </button>
          </div>

          {/* Direct Add Form */}
          {showAddForm && (
            <div className="p-4 bg-bg-secondary/30 border border-accent/20 rounded-2xl space-y-3">
              <p className="text-[10px] font-black uppercase tracking-wider text-accent text-right">
                {isAr ? "إضافة مرحلة زمنية جديدة" : "Add New Roadmap Phase"}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  value={newMilestoneData.title}
                  onChange={(e) => setNewMilestoneData({ ...newMilestoneData, title: e.target.value })}
                  placeholder={isAr ? "عنوان المرحلة..." : "Phase Title..."}
                  className="w-full bg-bg-primary border border-border/10 rounded-xl px-3 py-2 text-xs font-bold text-text-primary focus:border-accent outline-none"
                />
                <input
                  type="date"
                  value={newMilestoneData.due_date}
                  onChange={(e) => setNewMilestoneData({ ...newMilestoneData, due_date: e.target.value })}
                  className="w-full bg-bg-primary border border-border/10 rounded-xl px-3 py-2 text-xs font-bold text-accent focus:border-accent outline-none cursor-pointer"
                />
              </div>
              <input
                type="text"
                value={newMilestoneData.discription}
                onChange={(e) => setNewMilestoneData({ ...newMilestoneData, discription: e.target.value })}
                placeholder={isAr ? "وصف المرحلة أو مدتها..." : "Phase description or duration..."}
                className="w-full bg-bg-primary border border-border/10 rounded-xl px-3 py-2 text-xs text-text-secondary focus:border-accent outline-none"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddForm(false)}
                  className="px-3 py-1.5 bg-bg-secondary text-text-secondary text-[10px] font-bold rounded-lg hover:bg-bg-secondary/80 transition-all cursor-pointer"
                >
                  {isAr ? "إلغاء" : "Cancel"}
                </button>
                <button
                  type="button"
                  onClick={handleAddMilestoneDirect}
                  className="px-4 py-1.5 bg-accent text-white text-[10px] font-black rounded-lg hover:opacity-90 transition-all cursor-pointer"
                >
                  {isAr ? "حفظ المرحلة" : "Save Phase"}
                </button>
              </div>
            </div>
          )}

          {milestonesLoading ? (
            <div className="p-4 text-center">
              <Loader2 className="w-5 h-5 animate-spin mx-auto text-accent" />
            </div>
          ) : milestones && milestones.length > 0 ? (
            <div className="space-y-4">
              {milestones.map((milestone, idx) => {
                const isEditing = editingMilestoneId === milestone.id;
                const isDone = milestone.is_done || false;
                
                // Get tasks belonging to this milestone/phase
                const milestoneTasks = (tasks || []).filter((task) => {
                  if (task.milestone_id === milestone.id) return true;
                  const phaseTag = `[Phase: ${milestone.title}]`;
                  if (task.description && task.description.includes(phaseTag)) return true;
                  if (task.description && task.description.includes(milestone.title)) return true;
                  return false;
                });

                return (
                  <div 
                    key={milestone.id} 
                    className={`p-5 rounded-2xl border transition-all ${isDone ? 'bg-bg-secondary/30 border-border/40 opacity-75' : 'bg-bg-secondary/20 border-border hover:border-accent/20'}`}
                  >
                    {isEditing ? (
                      <div className="space-y-3">
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <input
                            type="text"
                            value={editMilestoneData.title}
                            onChange={(e) => setEditMilestoneData({ ...editMilestoneData, title: e.target.value })}
                            className="sm:col-span-2 bg-bg-primary border border-border/10 rounded-lg px-2.5 py-1 text-xs font-bold text-text-primary"
                            placeholder="Title"
                          />
                          <input
                            type="date"
                            value={editMilestoneData.due_date}
                            onChange={(e) => setEditMilestoneData({ ...editMilestoneData, due_date: e.target.value })}
                            className="bg-bg-primary border border-border/10 rounded-lg px-2.5 py-1 text-xs font-bold text-accent"
                          />
                        </div>
                        <input
                          type="text"
                          value={editMilestoneData.discription}
                          onChange={(e) => setEditMilestoneData({ ...editMilestoneData, discription: e.target.value })}
                          className="w-full bg-bg-primary border border-border/10 rounded-lg px-2.5 py-1 text-xs text-text-secondary"
                          placeholder="Description / Duration"
                        />
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingMilestoneId(null)}
                            className="px-2.5 py-1 bg-bg-secondary text-text-secondary text-[10px] font-bold rounded-md cursor-pointer"
                          >
                            {isAr ? "إلغاء" : "Cancel"}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSaveMilestoneEdit(milestone.id)}
                            className="px-3 py-1 bg-accent text-white text-[10px] font-bold rounded-md cursor-pointer"
                          >
                            {isAr ? "حفظ" : "Save"}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-4">
                        {/* Milestone header */}
                        <div className="flex items-start justify-between gap-3 pb-3 border-b border-border/40">
                          <div className="flex items-start gap-3 min-w-0 flex-1">
                            <input
                              type="checkbox"
                              checked={isDone}
                              onChange={() => handleToggleMilestone(milestone)}
                              className="w-4.5 h-4.5 mt-0.5 rounded border-border text-accent focus:ring-accent cursor-pointer"
                            />
                            <div className="min-w-0 flex-1">
                              <p className={`text-sm font-extrabold ${isAr ? "text-right" : "text-left"} ${isDone ? "line-through text-text-secondary" : "text-text-primary"}`}>
                                {isAr ? `المرحلة ${idx + 1}:` : `Phase ${idx + 1}:`} {milestone.title}
                              </p>
                              {milestone.discription && (
                                <p className={`text-xs text-text-secondary mt-0.5 ${isAr ? "text-right" : "text-left"} ${isDone ? "line-through text-text-secondary/60" : ""}`}>
                                  {milestone.discription}
                                </p>
                              )}
                              {milestone.due_date && (
                                <p className={`text-[10px] text-accent font-bold mt-1 flex items-center gap-1 ${isAr ? "justify-start flex-row-reverse" : "justify-start"}`}>
                                  📅 {milestone.due_date}
                                </p>
                              )}
                            </div>
                          </div>
                          
                          {/* Milestone Actions */}
                          <div className="flex items-center gap-1 flex-shrink-0">
                            <button
                              type="button"
                              onClick={() => handleStartEditMilestone(milestone)}
                              className="p-1.5 text-text-secondary hover:text-accent hover:bg-accent/10 rounded-lg transition-all cursor-pointer"
                              title={isAr ? "تعديل المرحلة" : "Edit Phase"}
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteMilestone(milestone.id)}
                              className="p-1.5 text-text-secondary hover:text-red-500 hover:bg-red-500/10 rounded-lg transition-all cursor-pointer"
                              title={isAr ? "حذف المرحلة" : "Delete Phase"}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        {/* Milestone nested tasks */}
                        <div className="pl-4 pr-1 space-y-2 border-l border-dashed border-border/55">
                          <p className={`text-[10px] font-black uppercase tracking-wider text-text-secondary ${isAr ? "text-right" : "text-left"}`}>
                            {isAr ? "خطوات العمل التنفيذية للمرحلة:" : "Phase Action Steps:"}
                          </p>
                          
                          {milestoneTasks.length > 0 ? (
                            <div className="space-y-2">
                              {milestoneTasks.map((task) => {
                                const isCompleted = task.status === "done";
                                return (
                                  <div
                                    key={task.id}
                                    className={`p-3 rounded-xl border transition-all ${isCompleted ? "bg-bg-secondary/40 border-border/40 opacity-60" : "bg-bg-secondary/15 border-border hover:border-accent/15"}`}
                                  >
                                    <div className="flex items-start justify-between gap-2.5">
                                      <div 
                                        onClick={() => handleToggleTask(task)}
                                        className="flex items-start gap-2.5 min-w-0 flex-1 cursor-pointer"
                                      >
                                        <div
                                          className={`w-4.5 h-4.5 mt-0.5 rounded border flex items-center justify-center transition-all ${isCompleted ? "bg-emerald-500 border-emerald-500 text-white" : "border-border hover:border-accent"}`}
                                        >
                                          {isCompleted && (
                                            <Check className="w-3 h-3 stroke-[3]" />
                                          )}
                                        </div>
                                        <div className="min-w-0 flex-1">
                                          <p className={`text-xs font-bold ${isAr ? "text-right font-display" : "text-left"} ${isCompleted ? "line-through text-text-secondary" : "text-text-primary"}`}>
                                            {task.title}
                                          </p>
                                          {task.description && (
                                            <p className={`text-[10px] text-text-secondary mt-0.5 ${isAr ? "text-right font-sans" : "text-left"}`}>
                                              {task.description.split("\n\n")[0]}
                                            </p>
                                          )}
                                        </div>
                                      </div>

                                      <div className="flex items-center gap-1.5 flex-shrink-0">
                                        <span className={`text-[8px] font-black uppercase tracking-widest px-2 py-0.5 rounded-md ${task.priority === "high" ? "bg-red-500/10 text-red-400 border border-red-500/10" : task.priority === "medium" ? "bg-amber-500/10 text-amber-400 border border-amber-500/10" : "bg-blue-500/10 text-blue-400 border border-blue-500/10"}`}>
                                          {task.priority || "medium"}
                                        </span>

                                        {/* Add to Daily Tasks Action */}
                                        {task.daily_schedule ? (
                                          <span 
                                            className="px-2 py-0.5 bg-emerald-500/10 border border-emerald-500/10 text-emerald-400 text-[8px] font-black rounded-md flex items-center gap-1"
                                            title={isAr ? `مجدولة لـ ${task.daily_schedule}` : `Scheduled for ${task.daily_schedule}`}
                                          >
                                            📅 {task.daily_schedule}
                                          </span>
                                        ) : (
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setSchedulingTaskId(task.id);
                                              setScheduleDate(new Date().toISOString().split('T')[0]);
                                            }}
                                            className="p-1 bg-accent/10 text-accent hover:bg-accent/25 rounded-md transition-all cursor-pointer flex items-center gap-0.5"
                                            title={isAr ? "إضافة لمهام اليوم" : "Schedule to daily tasks"}
                                          >
                                            <Calendar className="w-3 h-3" />
                                            <span className="text-[8px] font-extrabold">{isAr ? "جدولة" : "Schedule"}</span>
                                          </button>
                                        )}

                                        <button
                                          type="button"
                                          onClick={(e) => handleDeleteTask(e, task.id)}
                                          className="p-1 text-text-secondary hover:text-red-500 hover:bg-red-500/10 rounded-md transition-all cursor-pointer"
                                          title={isAr ? "حذف الخطوة" : "Delete Step"}
                                        >
                                          <Trash2 className="w-3 h-3" />
                                        </button>
                                      </div>
                                    </div>

                                    {/* Inline scheduler form */}
                                    {schedulingTaskId === task.id && (
                                      <div className="mt-2.5 p-3 bg-bg-primary rounded-xl border border-accent/25 space-y-2 shadow-inner">
                                        <p className={`text-[9px] font-black text-accent uppercase tracking-wider ${isAr ? "text-right" : "text-left"}`}>
                                          {isAr ? "جدولة في المهام اليومية 📅" : "Schedule Daily Task 📅"}
                                        </p>
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                          <div className="flex flex-col gap-0.5">
                                            <label className={`text-[8px] text-text-secondary font-black ${isAr ? "text-right" : "text-left"}`}>
                                              {isAr ? "التاريخ المحدد:" : "Select Date:"}
                                            </label>
                                            <input
                                              type="date"
                                              value={scheduleDate}
                                              onChange={(e) => setScheduleDate(e.target.value)}
                                              className="bg-bg-secondary text-text-primary border border-border/40 rounded-lg px-2 py-1 text-[10px] font-bold"
                                            />
                                          </div>
                                          <div className="flex flex-col gap-0.5">
                                            <label className={`text-[8px] text-text-secondary font-black ${isAr ? "text-right" : "text-left"}`}>
                                              {isAr ? "الفترة الزمنية:" : "Time Slot:"}
                                            </label>
                                            <select
                                              value={scheduleSlot}
                                              onChange={(e) => setScheduleSlot(e.target.value)}
                                              className="bg-bg-secondary text-text-primary border border-border/40 rounded-lg px-2 py-1 text-[10px] font-bold"
                                            >
                                              <option value="morning">{isAr ? "صباحاً (09:00 ص)" : "Morning (09:00 AM)"}</option>
                                              <option value="afternoon">{isAr ? "ظهراً (02:00 م)" : "Afternoon (02:00 PM)"}</option>
                                              <option value="evening">{isAr ? "مساءً (07:00 م)" : "Evening (07:00 PM)"}</option>
                                            </select>
                                          </div>
                                        </div>
                                        <div className="flex justify-end gap-1.5 pt-1">
                                          <button
                                            type="button"
                                            onClick={() => setSchedulingTaskId(null)}
                                            className="px-2 py-1 bg-bg-secondary text-text-secondary text-[9px] font-bold rounded cursor-pointer"
                                          >
                                            {isAr ? "إلغاء" : "Cancel"}
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => handleConfirmSchedule(task)}
                                            className="px-2.5 py-1 bg-accent text-white text-[9px] font-black rounded cursor-pointer"
                                          >
                                            {isAr ? "تأكيد الجدولة" : "Confirm"}
                                          </button>
                                        </div>
                                      </div>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          ) : (
                            <p className={`text-[10px] text-text-secondary italic ${isAr ? "text-right" : "text-left"} py-2`}>
                              {isAr ? "لا توجد خطوات عمل لهذه المرحلة بعد." : "No action steps generated for this phase yet."}
                            </p>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}

              {/* Render unassigned tasks if any exist */}
              {(() => {
                const unassignedTasks = (tasks || []).filter((task) => {
                  return !milestones.some((m) => {
                    if (task.milestone_id === m.id) return true;
                    const phaseTag = `[Phase: ${m.title}]`;
                    if (task.description && task.description.includes(phaseTag)) return true;
                    if (task.description && task.description.includes(m.title)) return true;
                    return false;
                  });
                });

                if (unassignedTasks.length === 0) return null;

                return (
                  <div className="p-5 rounded-2xl border border-dashed border-border bg-bg-secondary/10 space-y-3">
                    <p className={`text-xs font-black uppercase text-text-secondary flex items-center gap-1.5 ${isAr ? "justify-start flex-row-reverse" : "justify-start"}`}>
                      <ListTodo className="w-4 h-4 text-accent" />
                      {isAr ? "خطوات ومهام عمل عامة" : "General Roadmap Steps"}
                    </p>
                    <div className="space-y-2">
                      {unassignedTasks.map((task) => {
                        const isCompleted = task.status === "done";
                        return (
                          <div
                            key={task.id}
                            className={`p-3 rounded-xl border transition-all ${isCompleted ? "bg-bg-secondary/40 border-border/40 opacity-60" : "bg-bg-secondary/15 border-border hover:border-accent/15"}`}
                          >
                            <div className="flex items-start justify-between gap-2.5">
                              <div 
                                onClick={() => handleToggleTask(task)}
                                className="flex items-start gap-2.5 min-w-0 flex-1 cursor-pointer"
                              >
                                <div
                                  className={`w-4.5 h-4.5 mt-0.5 rounded border flex items-center justify-center transition-all ${isCompleted ? "bg-emerald-500 border-emerald-500 text-white" : "border-border hover:border-accent"}`}
                                >
                                  {isCompleted && (
                                    <Check className="w-3 h-3 stroke-[3]" />
                                  )}
                                </div>
                                <div className="min-w-0 flex-1">
                                  <p className={`text-xs font-bold ${isAr ? "text-right font-display" : "text-left"} ${isCompleted ? "line-through text-text-secondary" : "text-text-primary"}`}>
                                    {task.title}
                                  </p>
                                  {task.description && (
                                    <p className={`text-[10px] text-text-secondary mt-0.5 ${isAr ? "text-right font-sans" : "text-left"}`}>
                                      {task.description.split("\n\n")[0]}
                                    </p>
                                  )}
                                </div>
                              </div>

                              <div className="flex items-center gap-1.5 flex-shrink-0">
                                <span className={`text-[8px] font-black uppercase tracking-widest px-2 py-0.5 rounded-md ${task.priority === "high" ? "bg-red-500/10 text-red-400 border border-red-500/10" : task.priority === "medium" ? "bg-amber-500/10 text-amber-400 border border-amber-500/10" : "bg-blue-500/10 text-blue-400 border border-blue-500/10"}`}>
                                  {task.priority || "medium"}
                                </span>

                                {/* Add to Daily Tasks Action */}
                                {task.daily_schedule ? (
                                  <span 
                                    className="px-2 py-0.5 bg-emerald-500/10 border border-emerald-500/10 text-emerald-400 text-[8px] font-black rounded-md flex items-center gap-1"
                                    title={isAr ? `مجدولة لـ ${task.daily_schedule}` : `Scheduled for ${task.daily_schedule}`}
                                  >
                                    📅 {task.daily_schedule}
                                  </span>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setSchedulingTaskId(task.id);
                                      setScheduleDate(new Date().toISOString().split('T')[0]);
                                    }}
                                    className="p-1 bg-accent/10 text-accent hover:bg-accent/25 rounded-md transition-all cursor-pointer flex items-center gap-0.5"
                                    title={isAr ? "إضافة لمهام اليوم" : "Schedule to daily tasks"}
                                  >
                                    <Calendar className="w-3 h-3" />
                                    <span className="text-[8px] font-extrabold">{isAr ? "جدولة" : "Schedule"}</span>
                                  </button>
                                )}

                                <button
                                  type="button"
                                  onClick={(e) => handleDeleteTask(e, task.id)}
                                  className="p-1 text-text-secondary hover:text-red-500 hover:bg-red-500/10 rounded-md transition-all cursor-pointer"
                                  title={isAr ? "حذف الخطوة" : "Delete Step"}
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              </div>
                            </div>

                            {/* Inline scheduler form */}
                            {schedulingTaskId === task.id && (
                              <div className="mt-2.5 p-3 bg-bg-primary rounded-xl border border-accent/25 space-y-2 shadow-inner">
                                <p className={`text-[9px] font-black text-accent uppercase tracking-wider ${isAr ? "text-right" : "text-left"}`}>
                                  {isAr ? "جدولة في المهام اليومية 📅" : "Schedule Daily Task 📅"}
                                </p>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                  <div className="flex flex-col gap-0.5">
                                    <label className={`text-[8px] text-text-secondary font-black ${isAr ? "text-right" : "text-left"}`}>
                                      {isAr ? "التاريخ المحدد:" : "Select Date:"}
                                    </label>
                                    <input
                                      type="date"
                                      value={scheduleDate}
                                      onChange={(e) => setScheduleDate(e.target.value)}
                                      className="bg-bg-secondary text-text-primary border border-border/40 rounded-lg px-2 py-1 text-[10px] font-bold"
                                    />
                                  </div>
                                  <div className="flex flex-col gap-0.5">
                                    <label className={`text-[8px] text-text-secondary font-black ${isAr ? "text-right" : "text-left"}`}>
                                      {isAr ? "الفترة الزمنية:" : "Time Slot:"}
                                    </label>
                                    <select
                                      value={scheduleSlot}
                                      onChange={(e) => setScheduleSlot(e.target.value)}
                                      className="bg-bg-secondary text-text-primary border border-border/40 rounded-lg px-2 py-1 text-[10px] font-bold"
                                    >
                                      <option value="morning">{isAr ? "صباحاً (09:00 ص)" : "Morning (09:00 AM)"}</option>
                                      <option value="afternoon">{isAr ? "ظهراً (02:00 م)" : "Afternoon (02:00 PM)"}</option>
                                      <option value="evening">{isAr ? "مساءً (07:00 م)" : "Evening (07:00 PM)"}</option>
                                    </select>
                                  </div>
                                </div>
                                <div className="flex justify-end gap-1.5 pt-1">
                                  <button
                                    type="button"
                                    onClick={() => setSchedulingTaskId(null)}
                                    className="px-2 py-1 bg-bg-secondary text-text-secondary text-[9px] font-bold rounded cursor-pointer"
                                  >
                                    {isAr ? "إلغاء" : "Cancel"}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleConfirmSchedule(task)}
                                    className="px-2.5 py-1 bg-accent text-white text-[9px] font-black rounded cursor-pointer"
                                  >
                                    {isAr ? "تأكيد الجدولة" : "Confirm"}
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}
            </div>
          ) : (
            <div className="p-6 bg-amber-500/5 border border-amber-500/10 rounded-2xl flex items-center gap-3 text-amber-400 text-xs font-bold justify-center">
              <AlertCircle className="w-5 h-5 flex-shrink-0" />
              <span>
                {isAr
                  ? "لا توجد خطوات عمل مولدة لهذه الخطة بعد. انقر على الزر بالأسفل لتوليدها ذكياً!"
                  : "No roadmap or detailed steps have been generated for this plan yet."}
              </span>
            </div>
          )}
        </div>
      )}

      {/* 4. Actions controls */}
      <div className="p-4 bg-bg-secondary border border-dashed border-border rounded-2xl flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className={`flex-1 ${isAr ? "text-right" : "text-left"}`}>
          <p className="text-[10px] text-text-secondary font-bold uppercase tracking-widest">
            {isAr
              ? "هل تريد تفتيت أهداف الخطة لمزيد من التفاصيل؟"
              : "Need more specific milestones & tasks?"}
          </p>
          <p className="text-[9px] text-text-secondary opacity-60 font-medium">
            {isAr
              ? "الذكاء الاصطناعي يقوم بصنع خطوات عمل تفصيلية وإضافتها لقائمتك تلقائياً."
              : "AI creates micro-steps and adds direct actionable tasks to your Board."}
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={handleUpdateViaAI}
            disabled={isUpdating}
            type="button"
            className="px-4 py-2.5 bg-accent hover:bg-accent/90 text-white text-[10px] font-black uppercase tracking-wider rounded-xl transition-all shadow-md flex items-center gap-2 disabled:opacity-50"
          >
            <AccentStarIcon size={14} />
            {isAr ? "تحديث الخطة بالذكاء الاصطناعي" : "Update plan via AI"}
          </button>
        </div>
      </div>
    </motion.div>
  );
};

const AddPlanForm = ({
  editingGoal,
  defaultTimeframe = "monthly",
  onClose,
}: {
  editingGoal?: any;
  defaultTimeframe?: "monthly" | "quarterly" | "half_year" | "yearly";
  onClose: () => void;
}) => {
  const { t, language, addNotification } = useAppContext();
  const createGoal = useCreateGoal();
  const updateGoal = useUpdateGoal();
  const isAr = language === "ar";

  const calculateTargetDate = (timeframe: string) => {
    const today = new Date();
    const daysToAdd =
      {
        monthly: 30,
        quarterly: 90,
        half_year: 180,
        yearly: 365,
      }[timeframe] || 30;
    today.setDate(today.getDate() + daysToAdd);
    return today;
  };

  const [formData, setFormData] = useState({
    title: editingGoal?.title || "",
    description: editingGoal?.description || "",
    type: (editingGoal?.timeframe || defaultTimeframe || "monthly") as
      | "monthly"
      | "quarterly"
      | "half_year"
      | "yearly",
    category: editingGoal?.category || "",
    targetDate: editingGoal?.target_date
      ? new Date(editingGoal.target_date)
      : calculateTargetDate(editingGoal?.timeframe || defaultTimeframe || "monthly"),
    milestones: [] as {
      id?: string;
      title: string;
      dueDate?: string;
      discription?: string;
      is_done?: boolean;
      tasks?: { title: string; description?: string; priority?: string }[];
    }[],
    useAI: false,
  });

  const [generatingMilestones, setGeneratingMilestones] = useState(false);

  useEffect(() => {
    if (editingGoal?.id) {
      const loadMilestones = async () => {
        const { data, error } = await supabase
          .from("milestones")
          .select("*")
          .eq("goal_id", editingGoal.id)
          .order("order_index", { ascending: true });
        if (!error && data) {
          const milestonesWithTasks = await Promise.all(
            data.map(async (m) => {
              const { data: tData } = await supabase
                .from("tasks")
                .select("*")
                .eq("milestone_id", m.id);
              return {
                id: m.id,
                title: m.title || "",
                dueDate: m.due_date || "",
                discription: m.discription || "",
                is_done: m.is_done || false,
                tasks: tData ? tData.map((t: any) => ({
                  title: t.title || "",
                  description: t.description || "",
                  priority: t.priority || "medium"
                })) : []
              };
            })
          );
          setFormData((prev) => ({
            ...prev,
            milestones: milestonesWithTasks,
          }));
        }
      };
      loadMilestones();
    }
  }, [editingGoal]);

  const handleTimeframeChange = (type: any) => {
    setFormData((prev) => ({
      ...prev,
      type,
      targetDate: calculateTargetDate(type),
    }));
  };

  const addMilestone = () => {
    setFormData((prev) => ({
      ...prev,
      milestones: [...prev.milestones, { title: "", dueDate: "", discription: "", is_done: false, tasks: [] }],
    }));
  };

  const removeMilestone = (index: number) => {
    setFormData((prev) => ({
      ...prev,
      milestones: prev.milestones.filter((_, i) => i !== index),
    }));
  };

  const updateMilestone = (index: number, field: string, value: any) => {
    setFormData((prev) => ({
      ...prev,
      milestones: prev.milestones.map((m, i) =>
        i === index ? { ...m, [field]: value } : m,
      ),
    }));
  };

  const addTaskToMilestone = (milestoneIndex: number) => {
    setFormData((prev) => ({
      ...prev,
      milestones: prev.milestones.map((m, i) =>
        i === milestoneIndex
          ? {
              ...m,
              tasks: [...(m.tasks || []), { title: "", description: "", priority: "medium" }]
            }
          : m
      ),
    }));
  };

  const removeTaskFromMilestone = (milestoneIndex: number, taskIndex: number) => {
    setFormData((prev) => ({
      ...prev,
      milestones: prev.milestones.map((m, i) =>
        i === milestoneIndex
          ? {
              ...m,
              tasks: (m.tasks || []).filter((_, tIdx) => tIdx !== taskIndex)
            }
          : m
      ),
    }));
  };

  const updateTaskInMilestone = (milestoneIndex: number, taskIndex: number, field: string, value: any) => {
    setFormData((prev) => ({
      ...prev,
      milestones: prev.milestones.map((m, i) =>
        i === milestoneIndex
          ? {
              ...m,
              tasks: (m.tasks || []).map((t, tIdx) =>
                tIdx === taskIndex ? { ...t, [field]: value } : t
              )
            }
          : m
      ),
    }));
  };

  const handleAIGenerateInForm = async () => {
    if (!formData.title || formData.title.trim().length < 3) {
      addNotification(
        isAr 
          ? "يرجى كتابة عنوان الخطة أولاً (3 أحرف على الأقل)" 
          : "Please write a plan title first (at least 3 characters)", 
        "error"
      );
      return;
    }

    try {
      setGeneratingMilestones(true);
      const res = await fetch("/api/goals/generate-milestones-ai", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          title: formData.title,
          description: formData.description,
          timeframe: formData.type,
          category: formData.category,
        }),
      });

      if (res.ok) {
        const result = await res.json();
        if (result && Array.isArray(result.milestones)) {
          const mappedMilestones = result.milestones.map((m: any) => ({
            title: m.title || "",
            dueDate: m.dueDate || "",
            discription: m.discription || "",
            is_done: false,
            tasks: Array.isArray(m.tasks) ? m.tasks.map((t: any) => ({
              title: t.title || "",
              description: t.description || "",
              priority: t.priority || "medium"
            })) : []
          }));

          setFormData((prev) => ({
            ...prev,
            milestones: mappedMilestones,
          }));

          addNotification(
            isAr 
              ? "تم توليد المراحل والمهام بنجاح! يمكنك مراجعتها وتعديلها الآن بالأسفل." 
              : "Roadmap draft generated! You can now customize and adjust the phases and tasks below.", 
            "success"
          );
        } else {
          throw new Error("Invalid format returned from AI");
        }
      } else {
        throw new Error("Failed to call generation API");
      }
    } catch (err) {
      console.error("AI Generation in form failed:", err);
      addNotification(
        isAr 
          ? "فشل توليد الخطة بالذكاء الاصطناعي. يرجى المحاولة مرة أخرى." 
          : "AI generation failed. Please try again.", 
        "error"
      );
    } finally {
      setGeneratingMilestones(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.title || formData.title.length < 3) {
      addNotification(
        "Please give your plan a title (min 3 characters)",
        "error",
      );
      return;
    }

    const payload = {
      title: formData.title,
      description: formData.description,
      category: formData.category,
      timeframe: formData.type,
      target_date: formData.targetDate.toISOString(),
      status: "active",
      progress: editingGoal?.progress || 0,
      metadata: {
        ai_generated: formData.milestones.some(m => m.tasks && m.tasks.length > 0),
        current_phase: "Foundations",
      },
    };

    if (editingGoal) {
      updateGoal.mutate(
        { id: editingGoal.id, data: payload },
        {
          onSuccess: async () => {
            try {
              const { data: { user } } = await supabase.auth.getUser();
              if (!user) throw new Error("No user logged in");

              // Delete old milestones
              await supabase
                .from("milestones")
                .delete()
                .eq("goal_id", editingGoal.id);

              // We also delete the old tasks linked to this goal.
              await supabase
                .from("tasks")
                .delete()
                .eq("goal_id", editingGoal.id);

              // Insert current milestones & tasks
              if (formData.milestones.length > 0) {
                for (let i = 0; i < formData.milestones.length; i++) {
                  const m = formData.milestones[i];
                  const { data: insertedMilestone, error: mErr } = await supabase
                    .from("milestones")
                    .insert({
                      goal_id: editingGoal.id,
                      title: m.title || `Phase ${i + 1}`,
                      is_done: m.is_done || false,
                      order_index: i,
                      discription: m.discription || "",
                      due_date: m.dueDate || null,
                    })
                    .select()
                    .single();

                  if (mErr) {
                    console.error("Error inserting milestone on edit:", mErr);
                    continue;
                  }

                  if (insertedMilestone && m.tasks && m.tasks.length > 0) {
                    const tasksPayload = m.tasks.filter(t => t.title).map((t) => ({
                      user_id: user.id,
                      title: t.title,
                      description: `${t.description || ""}\n\n[Phase: ${insertedMilestone.title}]`,
                      priority: t.priority || "medium",
                      status: "todo",
                      goal_id: editingGoal.id,
                      milestone_id: insertedMilestone.id,
                      due_date: m.dueDate || new Date().toISOString().split('T')[0],
                      created_at: new Date().toISOString()
                    }));

                    const { error: tErr } = await supabase.from("tasks").insert(tasksPayload);
                    if (tErr) {
                      const tasksWithoutMilestoneId = tasksPayload.map(({ milestone_id, ...rest }: any) => rest);
                      await supabase.from("tasks").insert(tasksWithoutMilestoneId);
                    }
                  }
                }
              }
            } catch (err) {
              console.error("Error during editing milestones:", err);
            }

            addNotification(
              language === "ar" ? "تم تحديث الخطة بنجاح! 🎯" : "Plan updated successfully! 🎯",
              "success",
            );
            onClose();
          },
        },
      );
    } else {
      createGoal.mutate(
        { data: payload },
        {
          onSuccess: async (newGoal: any) => {
            if (!newGoal?.id) return;
            try {
              if (formData.milestones.length > 0) {
                for (let i = 0; i < formData.milestones.length; i++) {
                  const m = formData.milestones[i];
                  const { data: insertedMilestone, error: mErr } = await supabase
                    .from("milestones")
                    .insert({
                      goal_id: newGoal.id,
                      title: m.title || `Phase ${i + 1}`,
                      is_done: m.is_done || false,
                      order_index: i,
                      discription: m.discription || "",
                      due_date: m.dueDate || null,
                    })
                    .select()
                    .single();

                  if (mErr) {
                    console.error("Error inserting milestone:", mErr);
                    continue;
                  }

                  if (insertedMilestone && m.tasks && m.tasks.length > 0) {
                    const tasksPayload = m.tasks.filter(t => t.title).map((t) => ({
                      user_id: newGoal.user_id,
                      title: t.title,
                      description: `${t.description || ""}\n\n[Phase: ${insertedMilestone.title}]`,
                      priority: t.priority || "medium",
                      status: "todo",
                      goal_id: newGoal.id,
                      milestone_id: insertedMilestone.id,
                      due_date: m.dueDate || new Date().toISOString().split('T')[0],
                      created_at: new Date().toISOString()
                    }));

                    const { error: tErr } = await supabase.from("tasks").insert(tasksPayload);
                    if (tErr) {
                      const tasksWithoutMilestoneId = tasksPayload.map(({ milestone_id, ...rest }: any) => rest);
                      await supabase.from("tasks").insert(tasksWithoutMilestoneId);
                    }
                  }
                }
              }
              addNotification(
                language === "ar"
                  ? "تم إنشاء الخطة والمراحل بنجاح! 🎯"
                  : "Plan and milestones created successfully! 🎯",
                "success",
              );
              onClose();
            } catch (err) {
              console.error("Error saving milestones & tasks:", err);
              addNotification(
                language === "ar" ? "تم إنشاء الخطة ولكن فشل حفظ المراحل" : "Plan created, but failed to save milestones",
                "error"
              );
              onClose();
            }
          },
        },
      );
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-8">
      {/* 1. Plan Title */}
      <div className="space-y-2">
        <label className="text-[10px] font-black uppercase tracking-[0.2em] text-text-secondary ml-1">
          What do you want to achieve? *
        </label>
        <input
          type="text"
          value={formData.title}
          onChange={(e) => setFormData({ ...formData, title: e.target.value })}
          placeholder="e.g., Learn Backend Development, Get Fit, Start a Side Business"
          className="w-full bg-bg-secondary/50 border border-border rounded-2xl py-4 px-6 text-text-primary outline-none focus:ring-4 focus:ring-accent/10 focus:border-accent transition-all font-bold text-lg"
          required
        />
      </div>

      {/* 2. Plan Type (Cards) */}
      <div className="space-y-3">
        <label className="text-[10px] font-black uppercase tracking-[0.2em] text-text-secondary ml-1">
          Timeframe *
        </label>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { id: "monthly", label: "Monthly", icon: "🗓️", desc: "1 month" },
            {
              id: "quarterly",
              label: "Quarterly",
              icon: "📅",
              desc: "3 months",
            },
            {
              id: "half_year",
              label: "Half-Year",
              icon: "🎯",
              desc: "6 months",
            },
            { id: "yearly", label: "Yearly", icon: "🏆", desc: "12 months" },
          ].map((type) => (
            <button
              key={type.id}
              type="button"
              onClick={() => handleTimeframeChange(type.id)}
              className={`p-4 rounded-2xl border transition-all flex flex-col items-center text-center gap-1 ${formData.type === type.id ? "bg-accent border-accent text-white shadow-lg shadow-accent/20 scale-105" : "bg-bg-secondary border-border text-text-secondary hover:border-accent/40"}`}
            >
              <span className="text-2xl">{type.icon}</span>
              <span className="text-[11px] font-black uppercase tracking-tight">
                {type.label}
              </span>
              <span className="text-[9px] opacity-60 font-bold">
                {type.desc}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* 3. Description */}
      <div className="space-y-2">
        <label className="text-[10px] font-black uppercase tracking-[0.2em] text-text-secondary ml-1">
          Why is this important to you?
        </label>
        <textarea
          value={formData.description}
          onChange={(e) =>
            setFormData({ ...formData, description: e.target.value })
          }
          placeholder="I want to switch careers into tech... / I want to improve my health..."
          rows={3}
          className="w-full bg-bg-secondary/50 border border-border rounded-2xl py-4 px-6 text-text-primary outline-none focus:ring-4 focus:ring-accent/10 focus:border-accent transition-all resize-none font-medium text-sm leading-relaxed"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
        {/* 5. Category */}
        <div className="space-y-2">
          <label className="text-[10px] font-black uppercase tracking-[0.2em] text-text-secondary ml-1">
            Category
          </label>
          <select
            value={formData.category}
            onChange={(e) =>
              setFormData({ ...formData, category: e.target.value })
            }
            className="w-full bg-bg-secondary/50 border border-border rounded-2xl py-4 px-6 text-text-primary outline-none focus:ring-4 focus:ring-accent/10 focus:border-accent transition-all font-bold appearance-none cursor-pointer"
          >
            <option value="">Select category</option>
            <option value="career">💼 Career</option>
            <option value="learning">📚 Learning</option>
            <option value="health">💪 Health & Fitness</option>
            <option value="spiritual">🤲 Spiritual</option>
            <option value="personal">🌱 Personal Development</option>
            <option value="finance">💰 Financial</option>
            <option value="creative">🎨 Creative</option>
            <option value="home">🏡 Home & Lifestyle</option>
          </select>
        </div>

        {/* 4. Target Date */}
        <div className="space-y-2">
          <label className="text-[10px] font-black uppercase tracking-[0.2em] text-text-secondary ml-1">
            Target completion date *
          </label>
          <input
            type="date"
            value={formData.targetDate.toISOString().split("T")[0]}
            onChange={(e) =>
              setFormData({ ...formData, targetDate: new Date(e.target.value) })
            }
            className="w-full bg-bg-secondary/50 border border-border rounded-2xl py-4 px-6 text-text-primary outline-none focus:ring-4 focus:ring-accent/10 focus:border-accent transition-all font-bold cursor-pointer"
            required
          />
        </div>
      </div>

      {/* AI Generate Panel inside the form */}
      <div className="p-6 bg-gradient-to-br from-accent/5 to-indigo-500/5 border border-accent/20 rounded-[2rem] space-y-4">
        <div className="flex items-start gap-3">
          <div className="p-3 bg-accent text-white rounded-2xl">
            <CoachMarkIcon size={20} className="animate-pulse" />
          </div>
          <div className="flex-1">
            <h4 className="text-sm font-bold text-text-primary">
              {language === 'ar' ? "توليد الخطة بالذكاء الاصطناعي" : "Generate Milestones & Tasks with AI"}
            </h4>
            <p className="text-xs text-text-secondary mt-1 leading-relaxed">
              {language === 'ar'
                ? "سأقوم بتوليد خطة مرحلية تفصيلية مع قائمة خطوات عمل مخصصة لهدفك هذا، ليمكنك تعديلها وتخصيصها بالكامل."
                : "I will instantly analyze your goal to draft a phased timeline and specific action tasks that you can fully customize."}
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled={generatingMilestones}
          onClick={handleAIGenerateInForm}
          className="w-full py-3.5 bg-accent hover:bg-accent/90 text-white font-bold text-sm rounded-xl flex items-center justify-center gap-2 transition-all active:scale-95 disabled:opacity-50 cursor-pointer shadow-lg shadow-accent/10"
        >
          {generatingMilestones ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>{language === 'ar' ? "جاري التفتيت الذكي..." : "Drafting roadmap..."}</span>
            </>
          ) : (
            <>
              <AccentStarIcon size={16} />
              <span>{language === 'ar' ? "توليد المراحل والمهام المقترحة" : "Generate Proposed Roadmap & Steps"}</span>
            </>
          )}
        </button>
      </div>

      {/* 6. Milestones & Tasks list */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <label className="text-[10px] font-black uppercase tracking-[0.2em] text-text-secondary ml-1">
            {language === 'ar' ? "مراحل الخطة والمحطات الزمنية" : "Break it into milestones"}
          </label>
          <button
            type="button"
            onClick={addMilestone}
            className="text-[10px] font-black uppercase tracking-widest text-accent hover:underline flex items-center gap-1 font-bold"
          >
            <Plus className="w-3 h-3" /> {language === 'ar' ? "إضافة مرحلة" : "Add milestone"}
          </button>
        </div>

        {formData.milestones.length === 0 ? (
          <div className="text-xs text-text-secondary italic text-center py-8 bg-bg-secondary/20 rounded-2xl border border-dashed border-border/60">
            {language === 'ar' 
              ? "لا توجد مراحل مضافة بعد. استخدم مولد الخطة بالذكاء الاصطناعي بالأعلى أو اضغط على 'إضافة مرحلة' للبدء يدوياً." 
              : "No milestones added yet. Use the AI generator above or click 'Add milestone' to start manually."}
          </div>
        ) : (
          <div className="space-y-4">
            {formData.milestones.map((m, idx) => (
              <div
                key={idx}
                className="bg-bg-secondary/30 p-5 rounded-2xl border border-border space-y-4 relative"
              >
                {/* Milestone Details */}
                <div className="space-y-3">
                  <div className="flex items-center gap-3">
                    <input
                      type="checkbox"
                      checked={m.is_done || false}
                      onChange={(e) =>
                        updateMilestone(idx, "is_done", e.target.checked)
                      }
                      className="w-4 h-4 rounded border-border text-accent focus:ring-accent cursor-pointer"
                    />
                    <input
                      type="text"
                      value={m.title}
                      onChange={(e) =>
                        updateMilestone(idx, "title", e.target.value)
                      }
                      placeholder={language === 'ar' ? `المرحلة ${idx + 1}` : `Milestone ${idx + 1}`}
                      className="flex-1 bg-transparent border-none text-sm font-bold placeholder:opacity-30 focus:ring-0 p-0 text-text-primary"
                    />
                    <input
                      type="text"
                      value={m.dueDate || ""}
                      onChange={(e) =>
                        updateMilestone(idx, "dueDate", e.target.value)
                      }
                      placeholder={language === 'ar' ? "تاريخ/مدة" : "Due/Duration"}
                      className="bg-transparent border-none text-[11px] font-bold text-accent placeholder:text-accent/40 focus:ring-0 cursor-pointer p-0 w-24 text-right"
                    />
                    <button
                      type="button"
                      onClick={() => removeMilestone(idx)}
                      className="p-1.5 text-text-secondary hover:text-red-500 transition-colors"
                      title={language === 'ar' ? "حذف المرحلة" : "Delete Milestone"}
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <div>
                    <input
                      type="text"
                      value={m.discription || ""}
                      onChange={(e) =>
                        updateMilestone(idx, "discription", e.target.value)
                      }
                      placeholder={language === 'ar' ? 'وصف أو مدة هذه المرحلة...' : 'Milestone description or duration...'}
                      className="w-full bg-bg-primary/30 border border-border/10 rounded-xl px-3 py-1.5 text-xs text-text-secondary focus:border-accent focus:outline-none focus:ring-0"
                    />
                  </div>
                </div>

                {/* Milestone Tasks list */}
                <div className="pl-6 border-l-2 border-accent/20 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[9px] font-black uppercase tracking-wider text-text-secondary">
                      {language === 'ar' ? "المهام والخطوات التنفيذية لهذه المرحلة" : "Action steps for this milestone"}
                    </span>
                    <button
                      type="button"
                      onClick={() => addTaskToMilestone(idx)}
                      className="text-[9px] font-black uppercase tracking-widest text-accent hover:text-accent/80 flex items-center gap-0.5 font-bold"
                    >
                      <Plus className="w-2.5 h-2.5" /> {language === 'ar' ? "إضافة خطوة" : "Add step"}
                    </button>
                  </div>

                  {(!m.tasks || m.tasks.length === 0) ? (
                    <p className="text-[10px] text-text-secondary italic opacity-60">
                      {language === 'ar' ? "لا توجد خطوات عمل مضافة لهذه المرحلة." : "No tasks added to this milestone yet."}
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {m.tasks.map((task, tIdx) => (
                        <div key={tIdx} className="flex items-center gap-2 bg-bg-primary/20 p-2 rounded-xl border border-border/30">
                          <input
                            type="text"
                            value={task.title}
                            onChange={(e) => updateTaskInMilestone(idx, tIdx, "title", e.target.value)}
                            placeholder={language === 'ar' ? `خطوة عمل ${tIdx + 1}` : `Action step ${tIdx + 1}`}
                            className="flex-1 bg-transparent border-none text-xs font-semibold focus:ring-0 p-0 text-text-primary placeholder:opacity-30"
                          />
                          <select
                            value={task.priority || "medium"}
                            onChange={(e) => updateTaskInMilestone(idx, tIdx, "priority", e.target.value)}
                            className="bg-bg-secondary/40 border border-border/20 rounded-lg text-[10px] font-bold text-text-secondary px-2 py-1 focus:ring-0 focus:outline-none cursor-pointer"
                          >
                            <option value="low">Low</option>
                            <option value="medium">Medium</option>
                            <option value="high">High</option>
                          </select>
                          <button
                            type="button"
                            onClick={() => removeTaskFromMilestone(idx, tIdx)}
                            className="p-1 text-text-secondary hover:text-red-500 transition-colors"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Footer Buttons */}
      <div className="flex gap-4 pt-4">
        <button
          type="button"
          onClick={onClose}
          className="flex-1 py-5 bg-bg-secondary text-text-primary border border-border rounded-3xl font-bold hover:bg-bg-secondary/80 transition-all"
        >
          {t("cancel")}
        </button>
        <button
          type="submit"
          disabled={createGoal.isPending || updateGoal.isPending}
          className="flex-3 py-5 bg-accent text-white rounded-3xl font-bold shadow-2xl shadow-accent/20 hover:scale-[1.02] active:scale-[0.98] transition-all flex items-center justify-center gap-2 disabled:opacity-50"
        >
          {createGoal.isPending || updateGoal.isPending ? (
            <Loader2 className="w-6 h-6 animate-spin" />
          ) : editingGoal ? (
            "Save Changes"
          ) : (
            "Create Plan →"
          )}
        </button>
      </div>
    </form>
  );
};

const QuickTaskForm = ({
  goal,
  onSuccess,
}: {
  goal: any;
  onSuccess: () => void;
}) => {
  const { mutate: createTask, isPending } = useCreateTask();
  const { addNotification } = useAppContext();

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);

    createTask(
      {
        data: {
          title: formData.get("title") as string,
          description: `Task related to plan: ${goal.title}\n\n${formData.get("description")}`,
          priority: formData.get("priority") as any,
          due_date: format(new Date(), "yyyy-MM-dd"),
          status: "todo",
          goal_id: goal.id,
        },
      },
      {
        onSuccess: () => {
          addNotification("Task added to your dashboard!", "success");
          onSuccess();
        },
      },
    );
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="space-y-2">
        <label className="text-xs font-bold text-text-secondary uppercase tracking-widest ml-1">
          Task Title
        </label>
        <input
          name="title"
          required
          autoFocus
          placeholder="What needs to be done?"
          className="w-full bg-bg-secondary border border-border rounded-xl py-4 px-6 text-text-primary outline-none focus:border-accent transition-all font-bold"
        />
      </div>

      <div className="space-y-2">
        <label className="text-xs font-bold text-text-secondary uppercase tracking-widest ml-1">
          Notes
        </label>
        <textarea
          name="description"
          placeholder="Any specific details..."
          className="w-full bg-bg-secondary border border-border rounded-xl py-4 px-6 text-text-primary outline-none focus:border-accent transition-all min-h-[100px] resize-none"
        />
      </div>

      <div className="space-y-2">
        <label className="text-xs font-bold text-text-secondary uppercase tracking-widest ml-1">
          Priority
        </label>
        <select
          name="priority"
          className="w-full bg-bg-secondary border border-border rounded-xl py-4 px-6 text-text-primary outline-none focus:border-accent appearance-none transition-all font-bold"
        >
          <option value="low">Low Priority</option>
          <option value="medium">Medium Priority</option>
          <option value="high">High Priority</option>
        </select>
      </div>

      <button
        type="submit"
        disabled={isPending}
        className="w-full py-5 bg-accent text-white rounded-2xl font-bold shadow-xl shadow-accent/20 hover:scale-[1.02] active:scale-[0.98] transition-all flex items-center justify-center gap-2 disabled:opacity-50"
      >
        {isPending ? (
          <Loader2 className="w-6 h-6 animate-spin" />
        ) : (
          "Add to Dashboard"
        )}
      </button>
    </form>
  );
};
