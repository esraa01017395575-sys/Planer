import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Plus, Minus, Check, MoreHorizontal, Trash2, Edit2 } from 'lucide-react';
import { format } from 'date-fns';
import { useAppContext } from '../../context/AppContext';
import { supabase } from '../../lib/supabase';

interface MoodGoalsViewProps {
  goals: any[];
  onAddGoal: () => void;
  onEditGoal: (goal: any) => void;
  onDeleteGoal: (goalId: string) => void;
  onRefetch: () => void;
}

const CARD_TONES = [
  { bg: '#eef0f8', ring: '#7b74a8', dot: '#6e669c' }, // lavender mist
  { bg: '#e8f1ea', ring: '#6b9474', dot: '#5a8262' }, // sage mist
  { bg: '#f5efe6', ring: '#a38052', dot: '#8f6b47' }, // warm linen
  { bg: '#e9eff5', ring: '#6384a1', dot: '#51728e' }, // sky mist
  { bg: '#f5ebe4', ring: '#b87d63', dot: '#a36b52' }, // terracotta mist
  { bg: '#f2ece1', ring: '#99825a', dot: '#826c47' }, // wheat
];

const DARK_CARD_TONES = [
  { bg: '#292736', ring: '#a49cd6', dot: '#a49cd6' },
  { bg: '#223026', ring: '#88bd92', dot: '#88bd92' },
  { bg: '#302820', ring: '#c89b6d', dot: '#c89b6d' },
  { bg: '#212d38', ring: '#82b2db', dot: '#82b2db' },
  { bg: '#342620', ring: '#de9a7e', dot: '#de9a7e' },
  { bg: '#2e291f', ring: '#cbb179', dot: '#cbb179' },
];

const ProgressRing: React.FC<{ value: number; color: string; isDark?: boolean }> = ({ value, color, isDark }) => {
  const r = 24;
  const c = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(100, value));
  const offset = c * (1 - clamped / 100);
  return (
    <div className="relative w-14 h-14 shrink-0">
      <svg viewBox="0 0 60 60" className="w-full h-full -rotate-90">
        <circle cx="30" cy="30" r={r} fill="none" stroke={isDark ? 'rgba(243,236,225,0.12)' : 'rgba(74,61,46,0.09)'} strokeWidth="5" />
        <motion.circle
          cx="30"
          cy="30"
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="5"
          strokeLinecap="round"
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: offset }}
          transition={{ duration: 0.7 }}
        />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-[11px] font-bold text-[#2d261e] dark:text-[#f3ece1] tabular-nums">
        {clamped}%
      </span>
    </div>
  );
};

export const MoodGoalsView: React.FC<MoodGoalsViewProps> = ({
  goals,
  onAddGoal,
  onEditGoal,
  onDeleteGoal,
  onRefetch,
}) => {
  const { language, mode, addNotification } = useAppContext();
  const isAr = language === 'ar';
  const isDark = mode === 'dark';
  const tones = isDark ? DARK_CARD_TONES : CARD_TONES;
  const nextYear = new Date().getFullYear() + 1;
  const [boardMode, setBoardMode] = useState<'goals' | 'board'>('goals');
  const [menuId, setMenuId] = useState<string | null>(null);
  const [milestonesMap, setMilestonesMap] = useState<Record<string, any[]>>({});
  const [addingMilestoneFor, setAddingMilestoneFor] = useState<string | null>(null);
  const [newMilestoneTitle, setNewMilestoneTitle] = useState('');

  useEffect(() => {
    const loadAllMilestones = async () => {
      if (!goals || goals.length === 0) return;
      const ids = goals.map((g) => g.id);
      const { data } = await supabase
        .from('milestones')
        .select('*')
        .in('goal_id', ids)
        .order('order_index', { ascending: true });
      if (data) {
        const grouped: Record<string, any[]> = {};
        data.forEach((m) => {
          if (!grouped[m.goal_id]) grouped[m.goal_id] = [];
          grouped[m.goal_id].push(m);
        });
        setMilestonesMap(grouped);
      }
    };
    loadAllMilestones();
  }, [goals]);

  const activeCount = goals.filter((g) => (g.progress || 0) < 100).length;
  const achievedCount = goals.filter((g) => (g.progress || 0) >= 100).length;

  const handleAdjustProgress = async (goal: any, delta: number) => {
    const next = Math.max(0, Math.min(100, (goal.progress || 0) + delta));
    const { error } = await supabase.from('goals').update({ progress: next }).eq('id', goal.id);
    if (!error) onRefetch();
  };

  const handleToggleMilestone = async (m: any, goalId: string) => {
    const nextDone = !m.is_done;
    const { error } = await supabase.from('milestones').update({ is_done: nextDone }).eq('id', m.id);
    if (!error) {
      setMilestonesMap((prev) => ({
        ...prev,
        [goalId]: (prev[goalId] || []).map((item) =>
          item.id === m.id ? { ...item, is_done: nextDone } : item,
        ),
      }));
    }
  };

  const handleAddMilestone = async (goalId: string) => {
    if (!newMilestoneTitle.trim()) return;
    const existing = milestonesMap[goalId] || [];
    const { data, error } = await supabase
      .from('milestones')
      .insert({
        goal_id: goalId,
        title: newMilestoneTitle.trim(),
        is_done: false,
        order_index: existing.length,
      })
      .select()
      .single();
    if (!error && data) {
      setMilestonesMap((prev) => ({
        ...prev,
        [goalId]: [...(prev[goalId] || []), data],
      }));
      setNewMilestoneTitle('');
      setAddingMilestoneFor(null);
      addNotification(isAr ? 'تمت إضافة الخطوة' : 'Milestone added', 'success');
    }
  };

  return (
    <div className="space-y-6 pb-16 animate-in fade-in duration-500">
      {/* Header matching reference "Where you're headed" */}
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-widest text-[#8f6b47] dark:text-[#c89b6d] mb-1">
            {isAr ? 'الأهداف' : 'Goals'}
          </p>
          <h1 className="mood-serif text-4xl sm:text-5xl font-medium text-[#2d261e] dark:text-[#f3ece1] tracking-tight leading-none">
            {isAr ? 'إلى أين تتجه' : "Where you're headed"}
          </h1>
          <p className="text-sm text-[#7b6e5e] dark:text-[#b4a999] mt-2 tabular-nums">
            {isAr
              ? `${activeCount} نشط، ${achievedCount} محقق`
              : `${activeCount} active, ${achievedCount} achieved`}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="flex items-center bg-[#fcfaf5] dark:bg-[#241f1a] border border-[#4a3d2e]/12 dark:border-[#f3ece1]/12 rounded-full p-1">
            <button
              type="button"
              onClick={() => setBoardMode('goals')}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                boardMode === 'goals'
                  ? 'bg-[#e8e0d2] dark:bg-[#3a3128] text-[#2d261e] dark:text-[#f3ece1]'
                  : 'text-[#7b6e5e] dark:text-[#b4a999] hover:text-[#2d261e] dark:hover:text-[#f3ece1]'
              }`}
            >
              {isAr ? 'الأهداف' : 'Goals'}
            </button>
            <button
              type="button"
              onClick={() => setBoardMode('board')}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer tabular-nums ${
                boardMode === 'board'
                  ? 'bg-[#e8e0d2] dark:bg-[#3a3128] text-[#2d261e] dark:text-[#f3ece1]'
                  : 'text-[#7b6e5e] dark:text-[#b4a999] hover:text-[#2d261e] dark:hover:text-[#f3ece1]'
              }`}
            >
              {isAr ? `لوحة ${nextYear}` : `${nextYear} board`}
            </button>
          </div>

          <button
            type="button"
            onClick={onAddGoal}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#8f6b47] hover:bg-[#7b5a3a] dark:bg-[#c89b6d] dark:hover:bg-[#d6ab7f] text-[#fcfaf5] dark:text-[#1c1712] text-xs font-semibold shadow-sm transition-all cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{isAr ? 'هدف جديد' : 'Goal'}</span>
          </button>
        </div>
      </header>

      {/* GOALS LIST VIEW */}
      {boardMode === 'goals' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {goals.length === 0 ? (
            <div className="col-span-full py-16 mood-card border-dashed flex flex-col items-center justify-center text-center gap-3">
              <p className="mood-serif text-xl text-[#2d261e] dark:text-[#f3ece1]">
                {isAr ? 'لسه مفيش أهداف مكتوبة' : 'No goals planted yet'}
              </p>
              <p className="text-xs text-[#7b6e5e] dark:text-[#b4a999] max-w-xs">
                {isAr ? 'ابدأ بهدف واحد واضح وحدد خطواته البسيطة.' : 'Start with one meaningful goal and take calm steps toward it.'}
              </p>
              <button
                type="button"
                onClick={onAddGoal}
                className="mt-2 px-5 py-2.5 rounded-full bg-[#8f6b47] dark:bg-[#c89b6d] text-[#fcfaf5] dark:text-[#1c1712] text-xs font-semibold cursor-pointer"
              >
                + {isAr ? 'إضافة أول هدف' : 'Add your first goal'}
              </button>
            </div>
          ) : (
            goals.map((goal, idx) => {
              const tone = tones[idx % tones.length];
              const pct = goal.progress || 0;
              const goalMilestones = milestonesMap[goal.id] || [];
              const targetLabel = goal.target_date
                ? format(new Date(goal.target_date), 'MMM yyyy')
                : null;

              return (
                <motion.article
                  key={goal.id}
                  layout
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: idx * 0.04 }}
                  className="rounded-[24px] p-6 border border-[#4a3d2e]/10 dark:border-[#f3ece1]/10 flex flex-col gap-4 relative"
                  style={{ backgroundColor: tone.bg }}
                >
                  {/* Top Header */}
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 text-[11px] font-semibold text-[#7b6e5e] dark:text-[#b8ae9e]">
                        <span className="capitalize">{goal.category || 'personal'}</span>
                        {targetLabel && (
                          <>
                            <span>·</span>
                            <span className="tabular-nums">
                              {isAr ? `بحلول ${targetLabel}` : `by ${targetLabel}`}
                            </span>
                          </>
                        )}
                      </div>
                      <h2 className="mood-serif text-2xl font-medium text-[#2d261e] dark:text-[#f3ece1] mt-1 leading-snug">
                        {goal.title}
                      </h2>
                      {goal.description && (
                        <p className="text-xs italic text-[#6d6154] dark:text-[#c7bcab] mt-1.5 line-clamp-2">
                          "{goal.description}"
                        </p>
                      )}
                    </div>

                    <div className="flex items-start gap-2 shrink-0">
                      <ProgressRing value={pct} color={tone.ring} isDark={isDark} />
                      <div className="relative">
                        <button
                          type="button"
                          onClick={() => setMenuId(menuId === goal.id ? null : goal.id)}
                          className="w-7 h-7 rounded-full flex items-center justify-center text-[#6d6154] dark:text-[#b8ae9e] hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                        >
                          <MoreHorizontal className="w-4 h-4" />
                        </button>
                        {menuId === goal.id && (
                          <div className="absolute right-0 top-8 w-36 bg-[#fcfaf5] dark:bg-[#241f1a] border border-[#4a3d2e]/12 dark:border-[#f3ece1]/14 rounded-xl shadow-lg p-1 z-20">
                            <button
                              type="button"
                              onClick={() => {
                                setMenuId(null);
                                onEditGoal(goal);
                              }}
                              className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-[#2d261e] dark:text-[#f3ece1] hover:bg-[#efe8da] dark:hover:bg-[#352d25] cursor-pointer"
                            >
                              <Edit2 className="w-3.5 h-3.5" /> {isAr ? 'تعديل' : 'Edit'}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setMenuId(null);
                                onDeleteGoal(goal.id);
                              }}
                              className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-[#a54c43] dark:text-[#f08b82] hover:bg-[#a54c43]/10 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" /> {isAr ? 'حذف' : 'Delete'}
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Progress Stepper Bar */}
                  <div className="flex items-center gap-3">
                    <div className="flex-1 h-2 bg-white/60 dark:bg-white/10 rounded-full overflow-hidden">
                      <motion.div
                        className="h-full rounded-full"
                        style={{ backgroundColor: tone.ring }}
                        initial={{ width: 0 }}
                        animate={{ width: `${pct}%` }}
                        transition={{ duration: 0.6 }}
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => handleAdjustProgress(goal, -10)}
                      className="w-7 h-7 rounded-full bg-white/70 hover:bg-white dark:bg-white/10 dark:hover:bg-white/20 text-[#5e5143] dark:text-[#f3ece1] flex items-center justify-center cursor-pointer"
                      title="-10%"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAdjustProgress(goal, 10)}
                      className="w-7 h-7 rounded-full bg-white/70 hover:bg-white dark:bg-white/10 dark:hover:bg-white/20 text-[#5e5143] dark:text-[#f3ece1] flex items-center justify-center cursor-pointer"
                      title="+10%"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Milestones Checklist */}
                  <div className="space-y-2 pt-2 border-t border-[#4a3d2e]/8 dark:border-[#f3ece1]/10">
                    {goalMilestones.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => handleToggleMilestone(m, goal.id)}
                        className="w-full flex items-center gap-2.5 text-start text-xs group cursor-pointer"
                      >
                        <span
                          className={`w-4.5 h-4.5 rounded-full flex items-center justify-center border transition-colors shrink-0 ${
                            m.is_done
                              ? 'bg-[#6e9176] border-[#6e9176] text-white'
                              : 'border-[#4a3d2e]/25 dark:border-[#f3ece1]/25 bg-white/60 dark:bg-white/5 group-hover:border-[#8f6b47] dark:group-hover:border-[#c89b6d]'
                          }`}
                        >
                          {m.is_done && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                        </span>
                        <span
                          className={
                            m.is_done
                              ? 'line-through text-[#7b6e5e] dark:text-[#9c9284]'
                              : 'text-[#2d261e] dark:text-[#f3ece1] font-medium'
                          }
                        >
                          {m.title}
                        </span>
                      </button>
                    ))}

                    {addingMilestoneFor === goal.id ? (
                      <div className="flex items-center gap-2 pt-1">
                        <input
                          type="text"
                          autoFocus
                          value={newMilestoneTitle}
                          onChange={(e) => setNewMilestoneTitle(e.target.value)}
                          onKeyDown={(e) => e.key === 'Enter' && handleAddMilestone(goal.id)}
                          placeholder={isAr ? 'اكتب خطوة...' : 'Milestone title...'}
                          className="flex-1 px-3 py-1.5 rounded-full bg-white/85 dark:bg-[#1e1a16] border border-[#4a3d2e]/15 dark:border-[#f3ece1]/15 text-xs text-[#2d261e] dark:text-[#f3ece1] outline-none focus:border-[#8f6b47] dark:focus:border-[#c89b6d]"
                        />
                        <button
                          type="button"
                          onClick={() => handleAddMilestone(goal.id)}
                          className="px-3 py-1.5 rounded-full bg-[#8f6b47] dark:bg-[#c89b6d] text-white dark:text-[#1c1712] text-xs font-semibold cursor-pointer"
                        >
                          {isAr ? 'إضافة' : 'Add'}
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setAddingMilestoneFor(goal.id)}
                        className="text-xs font-medium text-[#7b6e5e] dark:text-[#b8ae9e] hover:text-[#2d261e] dark:hover:text-[#f3ece1] inline-flex items-center gap-1 pt-0.5 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>{isAr ? 'إضافة خطوة جديدة' : 'Add a milestone'}</span>
                      </button>
                    )}
                  </div>
                </motion.article>
              );
            })
          )}
        </div>
      )}

      {/* YEAR VISION BOARD */}
      {boardMode === 'board' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {goals.map((goal, idx) => {
            const tone = tones[idx % tones.length];
            return (
              <div
                key={goal.id}
                onClick={() => onEditGoal(goal)}
                className="rounded-[24px] p-6 border border-[#4a3d2e]/10 dark:border-[#f3ece1]/10 flex flex-col justify-between min-h-[190px] cursor-pointer hover:-translate-y-1 transition-all shadow-sm"
                style={{ backgroundColor: tone.bg }}
              >
                <div className="flex items-center justify-between text-[11px] font-semibold text-[#7b6e5e] dark:text-[#b8ae9e]">
                  <span className="capitalize">{goal.category || 'vision'}</span>
                  <span className="tabular-nums">{goal.progress || 0}%</span>
                </div>
                <div className="my-4">
                  <h3 className="mood-serif text-2xl font-medium text-[#2d261e] dark:text-[#f3ece1] leading-snug">
                    {goal.title}
                  </h3>
                  {goal.description && (
                    <p className="text-xs italic text-[#6d6154] dark:text-[#c7bcab] mt-2 line-clamp-3">
                      "{goal.description}"
                    </p>
                  )}
                </div>
                <div className="h-1.5 bg-white/60 dark:bg-white/10 rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full"
                    style={{ width: `${goal.progress || 0}%`, backgroundColor: tone.ring }}
                  />
                </div>
              </div>
            );
          })}
          <button
            type="button"
            onClick={onAddGoal}
            className="rounded-[24px] p-6 border-2 border-dashed border-[#d8cfc0] dark:border-[#42382e] bg-[#f8f4ec]/60 dark:bg-[#1e1a16]/70 hover:bg-[#efe8da] dark:hover:bg-[#2b241d] min-h-[190px] flex flex-col items-center justify-center gap-2 text-[#7b6e5e] dark:text-[#b4a999] hover:text-[#2d261e] dark:hover:text-[#f3ece1] transition-all cursor-pointer"
          >
            <Plus className="w-6 h-6" />
            <span className="text-xs font-semibold">
              {isAr ? 'أضف رؤية للعام القادم' : `Pin a ${nextYear} intention`}
            </span>
          </button>
        </div>
      )}
    </div>
  );
};
