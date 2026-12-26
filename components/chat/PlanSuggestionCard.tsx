import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Calendar, Check, Edit2, Save, Plus, Trash2, Clock, CheckCircle2, ChevronDown, ChevronUp, AlertCircle } from 'lucide-react';
import { CoachMarkIcon, SmartWandIcon } from '../ui/CoachIcons';
import { supabase } from '../../lib/supabase';
import { format, addDays } from 'date-fns';

interface Milestone {
  title: string;
  duration: string;
  due_date?: string;
}

interface Task {
  title: string;
  description: string;
  priority: 'high' | 'medium' | 'low';
  due_date: string;
  saved?: boolean;
  saving?: boolean;
}

interface PlanSuggestionCardProps {
  plan: {
    title: string;
    description: string;
    timeframe?: string;
    category?: string;
    milestones?: Milestone[];
    tasks?: Task[];
  };
  messageIdx: number;
  language: 'ar' | 'en';
  onNotification: (message: string, type: 'success' | 'error' | 'info') => void;
}

export const PlanSuggestionCard: React.FC<PlanSuggestionCardProps> = ({
  plan,
  messageIdx,
  language,
  onNotification,
}) => {
  const isAr = language === 'ar';
  const todayStr = format(new Date(), 'yyyy-MM-dd');

  // Initialize editable state
  const [title, setTitle] = useState(plan.title || '');
  const [description, setDescription] = useState(plan.description || '');
  const [timeframe, setTimeframe] = useState(plan.timeframe || 'quarterly');
  const [category, setCategory] = useState(plan.category || 'career');
  
  const [milestones, setMilestones] = useState<Milestone[]>(
    (plan.milestones || []).map((m, idx) => ({
      title: m.title || '',
      duration: m.duration || '',
      due_date: m.due_date || format(addDays(new Date(), (idx + 1) * 14), 'yyyy-MM-dd'),
    }))
  );

  const [tasks, setTasks] = useState<Task[]>(
    (plan.tasks || []).map((t, idx) => ({
      title: t.title || '',
      description: t.description || '',
      priority: t.priority || 'medium',
      due_date: t.due_date || format(addDays(new Date(), idx * 3 + 1), 'yyyy-MM-dd'),
      saved: false,
      saving: false,
    }))
  );

  const [isPlanSaved, setIsPlanSaved] = useState(false);
  const [isSavingPlan, setIsSavingPlan] = useState(false);
  const [isSavingAllTasks, setIsSavingAllTasks] = useState(false);
  const [expanded, setExpanded] = useState(true);

  // Helper to add a new milestone dynamically
  const handleAddMilestone = () => {
    setMilestones(prev => [
      ...prev,
      {
        title: isAr ? 'المرحلة الجديدة' : 'New Phase',
        duration: isAr ? 'أسبوعان' : '2 weeks',
        due_date: format(addDays(new Date(), (prev.length + 1) * 14), 'yyyy-MM-dd'),
      }
    ]);
  };

  // Helper to delete a milestone
  const handleDeleteMilestone = (index: number) => {
    setMilestones(prev => prev.filter((_, idx) => idx !== index));
  };

  // Helper to update milestone field
  const handleUpdateMilestone = (index: number, field: keyof Milestone, value: string) => {
    setMilestones(prev =>
      prev.map((m, idx) => (idx === index ? { ...m, [field]: value } : m))
    );
  };

  // Helper to add a new task dynamically
  const handleAddTask = () => {
    setTasks(prev => [
      ...prev,
      {
        title: isAr ? 'خطوة عمل جديدة' : 'New Action Step',
        description: '',
        priority: 'medium',
        due_date: format(addDays(new Date(), prev.length * 3 + 1), 'yyyy-MM-dd'),
        saved: false,
        saving: false,
      }
    ]);
  };

  // Helper to delete a task
  const handleDeleteTask = (index: number) => {
    setTasks(prev => prev.filter((_, idx) => idx !== index));
  };

  // Helper to update task field
  const handleUpdateTask = (index: number, field: keyof Task, value: any) => {
    setTasks(prev =>
      prev.map((t, idx) => (idx === index ? { ...t, [field]: value } : t))
    );
  };

  // Save a SINGLE task/step individually
  const handleSaveSingleTask = async (taskIndex: number) => {
    const task = tasks[taskIndex];
    if (!task.title) {
      onNotification(isAr ? 'برجاء كتابة عنوان لخطوة العمل' : 'Please provide a title for the task', 'error');
      return;
    }

    // Set saving state
    setTasks(prev => prev.map((t, idx) => idx === taskIndex ? { ...t, saving: true } : t));

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('User not found');

      const payload = {
        user_id: user.id,
        title: task.title,
        description: task.description ? `${task.description}\n\n[خطوة عمل فردية مضافة من خطة: ${title}]` : `[خطوة عمل فردية مضافة من خطة: ${title}]`,
        priority: task.priority,
        status: 'todo',
        due_date: task.due_date || todayStr,
        created_at: new Date().toISOString()
      };

      const { error } = await supabase.from('tasks').insert(payload);
      if (error) throw error;

      onNotification(
        isAr 
          ? `تم حفظ خطوة "${task.title}" بنجاح في جدول مهامك! 🚀` 
          : `Step "${task.title}" saved successfully to your tasks! 🚀`,
        'success'
      );

      setTasks(prev => prev.map((t, idx) => idx === taskIndex ? { ...t, saved: true, saving: false } : t));
    } catch (err) {
      console.error('Error saving single task:', err);
      onNotification(isAr ? 'فشل حفظ المهمة.' : 'Failed to save task.', 'error');
      setTasks(prev => prev.map((t, idx) => idx === taskIndex ? { ...t, saving: false } : t));
    }
  };

  // Save ALL remaining unsaved tasks to the database
  const handleSaveAllTasks = async () => {
    const unsavedTasks = tasks.filter(t => !t.saved);
    if (unsavedTasks.length === 0) {
      onNotification(isAr ? 'تم حفظ جميع الخطوات كمهام بالفعل!' : 'All steps are already saved!', 'info');
      return;
    }

    setIsSavingAllTasks(true);

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('User not found');

      const payloads = unsavedTasks.map(t => ({
        user_id: user.id,
        title: t.title,
        description: t.description ? `${t.description}\n\n[خطوة مضافة من خطة: ${title}]` : `[خطوة مضافة من خطة: ${title}]`,
        priority: t.priority,
        status: 'todo',
        due_date: t.due_date || todayStr,
        created_at: new Date().toISOString()
      }));

      const { error } = await supabase.from('tasks').insert(payloads);
      if (error) throw error;

      onNotification(
        isAr 
          ? `تم بنجاح إضافة ${payloads.length} خطوات عمل إلى جدول مهامك اليومية والأسبوعية! 🎯` 
          : `Successfully added ${payloads.length} action steps to your task list! 🎯`,
        'success'
      );

      setTasks(prev => prev.map(t => ({ ...t, saved: true })));
    } catch (err) {
      console.error('Error saving all tasks:', err);
      onNotification(isAr ? 'فشل حفظ المهام.' : 'Failed to save tasks.', 'error');
    } finally {
      setIsSavingAllTasks(false);
    }
  };

  // Save the entire plan (Goal + Milestones + Tasks linked)
  const handleSaveFullPlan = async () => {
    if (!title) {
      onNotification(isAr ? 'برجاء كتابة عنوان الخطة الاستراتيجية' : 'Please provide a plan title', 'error');
      return;
    }

    setIsSavingPlan(true);

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('User not found');

      // 1. Insert into Goals
      const goalPayload = {
        user_id: user.id,
        title: title,
        description: description,
        category: category,
        timeframe: timeframe,
        target_date: milestones.length > 0 ? milestones[milestones.length - 1].due_date : format(addDays(new Date(), 90), 'yyyy-MM-dd'),
        status: 'active',
        progress: 0,
        ai_generated: true,
        created_at: new Date().toISOString(),
        metadata: JSON.stringify({
          generated_via_chat: true,
          current_phase: milestones[0]?.title || 'Phase 1'
        })
      };

      const { data: newGoal, error: goalErr } = await supabase
        .from('goals')
        .insert(goalPayload)
        .select()
        .single();

      if (goalErr) throw goalErr;
      if (!newGoal) throw new Error('Failed to create Goal record');

      // 2. Insert Milestones linked to this Goal ID
      if (milestones.length > 0) {
        const milestonesPayload = milestones.map((m, idx) => ({
          goal_id: newGoal.id,
          title: m.title,
          order_index: idx,
          is_done: false,
          due_date: m.due_date || null,
          discription: m.duration || '' // mapped to the user table discription (with 'i')
        }));

        const { error: milestoneErr } = await supabase.from('milestones').insert(milestonesPayload);
        if (milestoneErr) throw milestoneErr;
      }

      // 3. Insert Tasks linked to this Goal ID
      const unsavedTasks = tasks.filter(t => !t.saved);
      if (unsavedTasks.length > 0) {
        const tasksPayload = unsavedTasks.map(t => ({
          user_id: user.id,
          title: t.title,
          description: t.description ? `${t.description}\n\n[خطوة مضافة من خطة: ${title}]` : `[خطوة مضافة من خطة: ${title}]`,
          priority: t.priority,
          status: 'todo',
          goal_id: newGoal.id,
          due_date: t.due_date || todayStr,
          created_at: new Date().toISOString()
        }));

        const { error: tasksErr } = await supabase.from('tasks').insert(tasksPayload);
        if (tasksErr) throw tasksErr;
      }

      onNotification(
        isAr 
          ? 'تهانينا يا بطل! 🎯 تم حفظ الخطة بالكامل ومراحلها والمهام المترابطة بها في شاشة الخطط!' 
          : 'Congratulations! 🎯 Full plan, phases, and linked action tasks saved to your plans page!',
        'success'
      );

      setIsPlanSaved(true);
      setTasks(prev => prev.map(t => ({ ...t, saved: true })));
    } catch (err) {
      console.error('Error saving full plan:', err);
      onNotification(isAr ? 'حدث خطأ أثناء حفظ الخطة بالكامل.' : 'Failed to save full plan.', 'error');
    } finally {
      setIsSavingPlan(false);
    }
  };

  return (
    <motion.div
      initial={{ scale: 0.95, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      className="bg-gradient-to-br from-accent/5 to-indigo-500/5 border border-accent/20 rounded-[2rem] p-6 shadow-2xl flex flex-col gap-5 relative overflow-hidden text-right"
      style={{ direction: isAr ? 'rtl' : 'ltr' }}
    >
      {/* Decorative sparkles */}
      <div className="absolute top-0 right-0 p-8 opacity-[0.03] select-none pointer-events-none">
        <CoachMarkIcon size={120} className="text-accent" />
      </div>

      {/* Header section with toggle */}
      <div className="flex items-center justify-between border-b border-border/10 pb-4">
        <div className="space-y-1">
          <span className="text-[9px] font-black text-accent uppercase tracking-[0.2em] bg-accent/10 px-3 py-1 rounded-full block w-fit">
            🏆 {isAr ? 'تخصيص وتعديل الخطة الاستراتيجية' : 'Customize Strategic Plan'}
          </span>
          <h4 className="font-extrabold text-sm md:text-base text-text-primary mt-2">
            {isAr ? 'مسودة الخطة المقترحة بالذكاء الاصطناعي' : 'Drafting Proposed AI Plan'}
          </h4>
        </div>
        <button 
          onClick={() => setExpanded(!expanded)}
          className="p-2 bg-bg-secondary/40 border border-border/10 rounded-xl text-text-secondary hover:text-accent transition-all cursor-pointer"
        >
          {expanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
        </button>
      </div>

      {expanded && (
        <div className="space-y-6">
          {/* Section A: Title and Description Editing */}
          <div className="space-y-4 p-4 bg-bg-secondary/20 border border-border/10 rounded-2xl">
            <div className="space-y-1">
              <label className="text-[10px] font-black text-text-secondary uppercase tracking-wider block">
                {isAr ? 'عنوان الخطة' : 'Plan Title'}
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={isAr ? 'أدخل عنوان الخطة...' : 'Enter plan title...'}
                className="w-full bg-bg-primary/50 border border-border/20 rounded-xl px-4 py-2.5 text-xs font-bold text-text-primary focus:border-accent focus:outline-none transition-all"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[10px] font-black text-text-secondary uppercase tracking-wider block">
                {isAr ? 'وصف الخطة الاستراتيجية والهدف النهائي' : 'Plan Description & End Goal'}
              </label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={isAr ? 'أدخل تفاصيل الخطة...' : 'Enter plan details...'}
                rows={2}
                className="w-full bg-bg-primary/50 border border-border/20 rounded-xl px-4 py-2.5 text-xs font-medium text-text-secondary focus:border-accent focus:outline-none transition-all resize-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[10px] font-black text-text-secondary uppercase tracking-wider block">
                  {isAr ? 'الفترة الزمنية' : 'Timeframe'}
                </label>
                <select
                  value={timeframe}
                  onChange={(e) => setTimeframe(e.target.value)}
                  className="w-full bg-bg-primary/50 border border-border/20 rounded-xl px-3 py-2 text-xs font-bold text-text-primary focus:border-accent focus:outline-none transition-all"
                >
                  <option value="monthly">{isAr ? 'شهري (Monthly)' : 'Monthly'}</option>
                  <option value="quarterly">{isAr ? 'ربع سنوي (Quarterly)' : 'Quarterly'}</option>
                  <option value="yearly">{isAr ? 'سنوي (Yearly)' : 'Yearly'}</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-black text-text-secondary uppercase tracking-wider block">
                  {isAr ? 'التصنيف' : 'Category'}
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full bg-bg-primary/50 border border-border/20 rounded-xl px-3 py-2 text-xs font-bold text-text-primary focus:border-accent focus:outline-none transition-all"
                >
                  <option value="career">{isAr ? 'المهنة والعمل' : 'Career'}</option>
                  <option value="learning">{isAr ? 'التعليم والتطوير' : 'Learning'}</option>
                  <option value="health">{isAr ? 'الصحة والرياضة' : 'Health & Fitness'}</option>
                  <option value="finance">{isAr ? 'المال والاستثمار' : 'Finance'}</option>
                  <option value="personal">{isAr ? 'شخصي وعام' : 'Personal'}</option>
                </select>
              </div>
            </div>
          </div>

          {/* Section B: Milestones / Phases Editor */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h5 className="text-[10px] font-black text-text-secondary uppercase tracking-widest flex items-center gap-1">
                🗓️ {isAr ? 'مراحل ومحطات الخطة الزمنية (Milestones)' : 'Strategic Milestones (Phases)'}
              </h5>
              <button
                type="button"
                onClick={handleAddMilestone}
                className="text-[9px] font-black uppercase text-accent hover:underline flex items-center gap-1 cursor-pointer"
              >
                <Plus size={10} />
                {isAr ? 'إضافة مرحلة' : 'Add Phase'}
              </button>
            </div>

            <div className="space-y-2 max-h-[180px] overflow-y-auto pr-1">
              {milestones.map((m, mIdx) => (
                <div 
                  key={mIdx} 
                  className="p-3 bg-bg-secondary/40 border border-border/10 rounded-xl flex items-center gap-2"
                >
                  <span className="text-[10px] font-black text-accent bg-accent/10 w-5 h-5 rounded-full flex items-center justify-center">
                    {mIdx + 1}
                  </span>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-2 flex-1">
                    <input
                      type="text"
                      value={m.title}
                      onChange={(e) => handleUpdateMilestone(mIdx, 'title', e.target.value)}
                      placeholder={isAr ? 'اسم المرحلة...' : 'Phase title...'}
                      className="md:col-span-2 bg-bg-primary/50 border border-border/10 rounded-lg px-2.5 py-1 text-xs font-bold text-text-primary focus:border-accent focus:outline-none"
                    />
                    <input
                      type="text"
                      value={m.duration}
                      onChange={(e) => handleUpdateMilestone(mIdx, 'duration', e.target.value)}
                      placeholder={isAr ? 'المدة (مثال: الأسبوع 1-2)...' : 'Duration (e.g., Week 1-2)...'}
                      className="bg-bg-primary/50 border border-border/10 rounded-lg px-2.5 py-1 text-[11px] font-medium text-text-secondary focus:border-accent focus:outline-none"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteMilestone(mIdx)}
                    className="text-text-secondary hover:text-red-400 p-1 rounded transition-all cursor-pointer"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              ))}
              {milestones.length === 0 && (
                <p className="text-[10px] text-text-secondary italic text-center py-2">
                  {isAr ? 'لا توجد مراحل محددة حالياً.' : 'No phases specified yet.'}
                </p>
              )}
            </div>
          </div>

          {/* Section C: Granular Action Tasks Editor with specific dates and individual button */}
          <div className="space-y-3 pt-2 border-t border-border/10">
            <div className="flex items-center justify-between">
              <h5 className="text-[10px] font-black text-text-secondary uppercase tracking-widest flex items-center gap-1">
                🎯 {isAr ? 'خطوات العمل الفردية والتواريخ المحددة لها' : 'Granular Steps & Scheduled Dates'}
              </h5>
              <button
                type="button"
                onClick={handleAddTask}
                className="text-[9px] font-black uppercase text-accent hover:underline flex items-center gap-1 cursor-pointer"
              >
                <Plus size={10} />
                {isAr ? 'إضافة خطوة' : 'Add Step'}
              </button>
            </div>

            <div className="space-y-3 max-h-[300px] overflow-y-auto pr-1">
              {tasks.map((t, tIdx) => (
                <div 
                  key={tIdx} 
                  className={`p-4 rounded-2xl border transition-all ${
                    t.saved 
                      ? 'bg-emerald-500/5 border-emerald-500/20' 
                      : 'bg-bg-secondary/40 border-border/10'
                  }`}
                >
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-start">
                    {/* Left Column (inputs) */}
                    <div className="md:col-span-9 space-y-2">
                      <input
                        type="text"
                        value={t.title}
                        onChange={(e) => handleUpdateTask(tIdx, 'title', e.target.value)}
                        placeholder={isAr ? 'عنوان خطوة العمل...' : 'Step title...'}
                        className="w-full bg-bg-primary/50 border border-border/15 rounded-lg px-3 py-1.5 text-xs font-bold text-text-primary focus:border-accent focus:outline-none"
                        disabled={t.saved}
                      />
                      <input
                        type="text"
                        value={t.description}
                        onChange={(e) => handleUpdateTask(tIdx, 'description', e.target.value)}
                        placeholder={isAr ? 'وصف مختصر أو مصدر للتعلم...' : 'Short description or resource link...'}
                        className="w-full bg-bg-primary/50 border border-border/10 rounded-lg px-3 py-1.5 text-[11px] font-medium text-text-secondary focus:border-accent focus:outline-none"
                        disabled={t.saved}
                      />
                      
                      {/* Flex wrapper for Date and Priority */}
                      <div className="flex flex-wrap items-center gap-3">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[10px] text-text-secondary font-bold">
                            📅 {isAr ? 'تاريخ التنفيذ:' : 'Target Date:'}
                          </span>
                          <input
                            type="date"
                            value={t.due_date}
                            onChange={(e) => handleUpdateTask(tIdx, 'due_date', e.target.value)}
                            className="bg-bg-primary/50 border border-border/10 rounded-lg px-2.5 py-1 text-[11px] font-bold text-accent focus:border-accent focus:outline-none"
                            disabled={t.saved}
                          />
                        </div>

                        <div className="flex items-center gap-1.5">
                          <span className="text-[10px] text-text-secondary font-bold">
                            ⚡ {isAr ? 'الأولوية:' : 'Priority:'}
                          </span>
                          <select
                            value={t.priority}
                            onChange={(e) => handleUpdateTask(tIdx, 'priority', e.target.value)}
                            className="bg-bg-primary/50 border border-border/10 rounded-lg px-2 py-0.5 text-[11px] font-bold text-text-primary focus:border-accent focus:outline-none"
                            disabled={t.saved}
                          >
                            <option value="high">{isAr ? 'عالية' : 'High'}</option>
                            <option value="medium">{isAr ? 'متوسطة' : 'Medium'}</option>
                            <option value="low">{isAr ? 'منخفضة' : 'Low'}</option>
                          </select>
                        </div>
                      </div>
                    </div>

                    {/* Right Column (individual controls) */}
                    <div className="md:col-span-3 flex md:flex-col items-stretch justify-end gap-2 md:h-full md:justify-center">
                      <button
                        type="button"
                        disabled={t.saved || t.saving}
                        onClick={() => handleSaveSingleTask(tIdx)}
                        className={`py-2 px-3 rounded-xl text-[10px] font-black uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all w-full cursor-pointer ${
                          t.saved 
                            ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' 
                            : 'bg-accent/10 text-accent border border-accent/20 hover:bg-accent hover:text-white'
                        }`}
                      >
                        {t.saved ? (
                          <>
                            <CheckCircle2 size={12} />
                            <span>{isAr ? 'تم الحفظ ✓' : 'Saved ✓'}</span>
                          </>
                        ) : t.saving ? (
                          <>
                            <Clock className="w-3 h-3 animate-spin" />
                            <span>{isAr ? 'جاري...' : 'Saving...'}</span>
                          </>
                        ) : (
                          <>
                            <Check size={12} />
                            <span>{isAr ? 'إضافة كتاسك' : 'Save Task'}</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDeleteTask(tIdx)}
                        className="text-text-secondary hover:text-red-400 p-2 bg-bg-secondary border border-border/10 rounded-xl flex items-center justify-center cursor-pointer md:w-full"
                        title={isAr ? 'حذف هذه الخطوة' : 'Delete this step'}
                      >
                        <Trash2 size={13} className="md:hidden" />
                        <span className="hidden md:inline text-[9px] font-black uppercase">{isAr ? 'حذف' : 'Delete'}</span>
                      </button>
                    </div>
                  </div>
                </div>
              ))}
              {tasks.length === 0 && (
                <p className="text-[10px] text-text-secondary italic text-center py-4">
                  {isAr ? 'لا توجد خطوات عمل مضافة.' : 'No action steps added.'}
                </p>
              )}
            </div>
          </div>

          {/* Action button bar for bulk actions */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-4 border-t border-border/15">
            <button
              disabled={isSavingAllTasks || tasks.every(t => t.saved)}
              onClick={handleSaveAllTasks}
              className={`py-3.5 rounded-xl text-[10px] font-black uppercase tracking-widest flex items-center justify-center gap-2 transition-all cursor-pointer ${
                tasks.every(t => t.saved)
                  ? 'bg-bg-secondary/40 text-text-secondary border border-border/10 cursor-not-allowed opacity-50'
                  : 'bg-bg-secondary hover:bg-bg-secondary/80 text-text-primary border border-border/20 hover:scale-[1.01] active:scale-95'
              }`}
            >
              {isSavingAllTasks ? (
                <>
                  <Clock className="w-4 h-4 animate-spin" />
                  <span>{isAr ? 'جاري حفظ الخطوات...' : 'Saving Steps...'}</span>
                </>
              ) : (
                <>
                  <Plus className="w-4 h-4" />
                  <span>{isAr ? 'إضافة جميع الخطوات كمهام' : 'Add All Steps as Tasks'}</span>
                </>
              )}
            </button>

            <button
              disabled={isPlanSaved || isSavingPlan}
              onClick={handleSaveFullPlan}
              className={`py-3.5 rounded-xl text-[10px] font-black uppercase tracking-widest flex items-center justify-center gap-2 transition-all cursor-pointer ${
                isPlanSaved 
                  ? 'bg-emerald-500 text-white cursor-default' 
                  : 'bg-accent text-white hover:scale-[1.01] active:scale-95 shadow-lg shadow-accent/20'
              }`}
            >
              {isPlanSaved ? (
                <>
                  <CheckCircle2 className="w-4 h-4 stroke-[3]" />
                  <span>{isAr ? 'تم حفظ الخطة بالكامل بنجاح!' : 'Plan Saved Successfully!'}</span>
                </>
              ) : isSavingPlan ? (
                <>
                  <Clock className="w-4 h-4 animate-spin" />
                  <span>{isAr ? 'جاري تهيئة الخطة ومراحلها...' : 'Saving Full Plan...'}</span>
                </>
              ) : (
                <>
                  <SmartWandIcon size={16} />
                  <span>{isAr ? 'حفظ وتفعيل الخطة بالكامل' : 'Save Full Active Plan'}</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}
    </motion.div>
  );
};
