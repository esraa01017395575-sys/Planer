import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Check, Flame, Play, Plus, MoreHorizontal } from 'lucide-react';
import { AccentStarIcon } from '../ui/CoachIcons';
import { useAppContext } from '../../context/AppContext';
import { Link } from 'wouter';

interface MoodHabitsGridProps {
  habits: any[];
  onComplete: (habit: any) => Promise<void> | void;
  onAddNew: () => void;
}

const PASTEL_PALETTES = [
  { bg: '#dfe9f3', border: '#c5d7e8', petal: '#6d9ec4', dot: '#6d9ec4' }, // sky
  { bg: '#f4e8e1', border: '#e6d2c6', petal: '#d18e76', dot: '#d18e76' }, // blush peach
  { bg: '#e3e0f1', border: '#cfc9e6', petal: '#8a80bc', dot: '#8a80bc' }, // lavender
  { bg: '#dfebe0', border: '#c6dbc8', petal: '#6ea177', dot: '#6ea177' }, // sage
  { bg: '#f4ebd4', border: '#e6d6b0', petal: '#c9a252', dot: '#c9a252' }, // butter
  { bg: '#dce6ec', border: '#c2d3de', petal: '#678ba1', dot: '#678ba1' }, // slate
  { bg: '#f6e4d5', border: '#e8ceb7', petal: '#d38a5c', dot: '#d38a5c' }, // apricot
  { bg: '#f0dfe6', border: '#e0c7d1', petal: '#bc7895', dot: '#bc7895' }, // dusty rose
];

const DARK_PASTEL_PALETTES = [
  { bg: '#23303d', border: '#334659', petal: '#7fb2d9', dot: '#7fb2d9' }, // muted sky
  { bg: '#362925', border: '#4c3a34', petal: '#dfa089', dot: '#dfa089' }, // muted blush
  { bg: '#2c2838', border: '#403a52', petal: '#a79dd9', dot: '#a79dd9' }, // muted lavender
  { bg: '#233128', border: '#33473a', petal: '#88bd92', dot: '#88bd92' }, // muted sage
  { bg: '#352e21', border: '#4b412e', petal: '#deb968', dot: '#deb968' }, // muted butter
  { bg: '#243036', border: '#34454e', petal: '#82a9bf', dot: '#82a9bf' }, // muted slate
  { bg: '#382b22', border: '#503d30', petal: '#e39e72', dot: '#e39e72' }, // muted apricot
  { bg: '#35262e', border: '#4c3742', petal: '#d28fae', dot: '#d28fae' }, // muted rose
];

const MiniFlowerSVG: React.FC<{ color: string; bloomed: boolean; variant: number }> = ({
  color,
  bloomed,
  variant,
}) => {
  const petalAngles = variant % 3 === 0 ? [0, 72, 144, 216, 288] : [0, 60, 120, 180, 240, 300];
  return (
    <svg viewBox="0 0 64 96" className="w-12 h-16 shrink-0 overflow-visible" aria-hidden="true">
      {/* Ground line */}
      <ellipse cx="32" cy="88" rx="14" ry="3.5" fill="rgba(64,54,42,0.08)" />
      {/* Stem */}
      <motion.path
        d={variant % 2 === 0 ? 'M32 88 Q29 66 32 42' : 'M32 88 Q35 66 32 42'}
        stroke={bloomed ? '#5d8663' : '#8ea391'}
        strokeWidth="3"
        strokeLinecap="round"
        fill="none"
        initial={false}
        animate={{ pathLength: bloomed ? 1 : 0.72 }}
        transition={{ duration: 0.45 }}
      />
      {/* Leaves */}
      <motion.path
        d="M31 70 Q18 65 20 58 Q28 60 31 66"
        fill={bloomed ? '#6f9b74' : '#9fb3a1'}
        initial={false}
        animate={{ scale: bloomed ? 1 : 0.75 }}
        style={{ transformOrigin: '31px 68px' }}
      />
      <motion.path
        d="M33 62 Q46 57 44 50 Q36 52 33 58"
        fill={bloomed ? '#7faa84' : '#a8bca9'}
        initial={false}
        animate={{ scale: bloomed ? 1 : 0.65 }}
        style={{ transformOrigin: '33px 60px' }}
      />
      {/* Flower Head */}
      <motion.g
        style={{ transformOrigin: '32px 38px' }}
        initial={false}
        animate={{
          scale: bloomed ? 1.05 : 0.55,
          opacity: bloomed ? 1 : 0.65,
          y: bloomed ? 0 : 12,
        }}
        transition={{ type: 'spring', stiffness: 280, damping: 20 }}
      >
        {bloomed ? (
          <>
            {petalAngles.map((deg) => (
              <ellipse
                key={deg}
                cx="32"
                cy="27"
                rx="6.5"
                ry="11"
                fill={color}
                opacity="0.92"
                transform={`rotate(${deg} 32 38)`}
              />
            ))}
            <circle cx="32" cy="38" r="6" fill="#f6d57a" />
            <circle cx="30" cy="36" r="1.5" fill="#fff4d1" opacity="0.9" />
          </>
        ) : (
          <path
            d="M32 24 C25 32 26 42 32 45 C38 42 39 32 32 24Z"
            fill={color}
            opacity="0.72"
          />
        )}
      </motion.g>
    </svg>
  );
};

export const MoodHabitsGrid: React.FC<MoodHabitsGridProps> = ({
  habits,
  onComplete,
  onAddNew,
}) => {
  const { language, mode } = useAppContext();
  const isAr = language === 'ar';
  const isDark = mode === 'dark';
  const palettes = isDark ? DARK_PASTEL_PALETTES : PASTEL_PALETTES;
  const [recentXpId, setRecentXpId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const activeHabits = habits.filter((h) => h.is_active !== false);
  const doneCount = activeHabits.filter((h) => h.completed_today).length;

  const handleCheck = async (habit: any) => {
    if (habit.completed_today || busyId === habit.id) return;
    setBusyId(habit.id);
    try {
      await onComplete(habit);
      setRecentXpId(habit.id);
      setTimeout(() => {
        setRecentXpId((curr) => (curr === habit.id ? null : curr));
      }, 1500);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section className="mood-card p-5 sm:p-6">
      {/* Header with Bloom Dot Timeline */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div>
          <h2 className="mood-serif text-xl sm:text-2xl font-medium text-[#2d261e] dark:text-[#f3ece1] leading-none">
            {isAr ? 'العادات' : 'Habits'}
          </h2>
          <p className="text-xs text-[#7b6e5e] dark:text-[#b4a999] mt-1 tabular-nums">
            {isAr
              ? `${doneCount} من ${activeHabits.length} مكتمل`
              : `${doneCount} of ${activeHabits.length} done`}
          </p>
        </div>

        <div className="flex items-center gap-3 flex-1 justify-end min-w-[180px]">
          {/* Horizontal Bloom Progress Strip */}
          {activeHabits.length > 0 && (
            <div className="hidden sm:flex items-center flex-1 max-w-[340px] relative">
              <div className="h-[2px] w-full bg-[#e6dfd2] dark:bg-[#3a3128] rounded-full" />
              <div className="absolute inset-0 flex items-center justify-between">
                {activeHabits.slice(0, 12).map((h, idx) => {
                  const pal = palettes[idx % palettes.length];
                  return (
                    <span
                      key={h.id}
                      title={h.title}
                      className={`w-3.5 h-3.5 rounded-full border-2 border-[#fcfaf5] dark:border-[#241f1a] transition-all flex items-center justify-center ${
                        h.completed_today ? 'scale-110 shadow-sm' : 'opacity-45'
                      }`}
                      style={{ backgroundColor: h.completed_today ? pal.dot : isDark ? '#4a3f34' : '#d8cfc0' }}
                    >
                      {h.completed_today && <AccentStarIcon size={9} className="text-white" />}
                    </span>
                  );
                })}
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={onAddNew}
            className="w-8 h-8 rounded-full bg-[#f0ebe1] hover:bg-[#e4dccb] dark:bg-[#332b23] dark:hover:bg-[#3f352b] text-[#5e5143] dark:text-[#e6dccd] flex items-center justify-center transition-colors cursor-pointer shrink-0"
            title={isAr ? 'إضافة عادة' : 'Add habit'}
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
        {activeHabits.map((habit, idx) => {
          const pal = palettes[idx % palettes.length];
          const done = Boolean(habit.completed_today);
          const xp = habit.xp_per_complete || 20;

          return (
            <motion.div
              key={habit.id}
              layout
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.03 }}
              className="relative rounded-[18px] p-3.5 border flex flex-col justify-between min-h-[126px] transition-all hover:-translate-y-0.5 hover:shadow-sm group"
              style={{
                backgroundColor: pal.bg,
                borderColor: pal.border,
              }}
            >
              {/* Floating +XP feedback */}
              <AnimatePresence>
                {recentXpId === habit.id && (
                  <motion.span
                    initial={{ opacity: 0, y: 6, scale: 0.9 }}
                    animate={{ opacity: 1, y: -12, scale: 1 }}
                    exit={{ opacity: 0, y: -24 }}
                    className="absolute top-2 right-3 text-[11px] font-bold text-[#4b6f50] dark:text-[#9ed0a5] bg-[#fcfaf5]/90 dark:bg-[#1a1612]/90 px-2 py-0.5 rounded-full shadow-sm z-20 tabular-nums"
                  >
                    +{xp} XP
                  </motion.span>
                )}
              </AnimatePresence>

              {/* Top row: check circle + streak + more */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleCheck(habit)}
                    disabled={done || busyId === habit.id}
                    aria-label={done ? 'Completed' : `Complete ${habit.title}`}
                    className={`w-7 h-7 rounded-full flex items-center justify-center transition-all cursor-pointer shrink-0 ${
                      done
                        ? 'bg-[#463e36] text-[#fcfaf5] dark:bg-[#c89b6d] dark:text-[#1c1712]'
                        : 'bg-[#fcfaf5]/85 dark:bg-black/25 border border-[#4a3d2e]/15 dark:border-white/20 text-transparent hover:border-[#8f6b47] hover:text-[#8f6b47] dark:hover:border-[#c89b6d] dark:hover:text-[#c89b6d]'
                    }`}
                  >
                    <Check className="w-3.5 h-3.5 stroke-[2.75]" />
                  </button>
                  <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-[#5a4f42] dark:text-[#d8cec0] tabular-nums">
                    <Flame className="w-3 h-3 text-[#c97c4b] dark:text-[#e39662]" />
                    {habit.current_streak || 0}
                  </span>
                </div>

                <Link href="/habits">
                  <button
                    type="button"
                    className="w-6 h-6 rounded-full flex items-center justify-center text-[#6e6154]/60 dark:text-[#d8cec0]/60 hover:text-[#2d261e] dark:hover:text-white hover:bg-[#fcfaf5]/60 dark:hover:bg-white/10 opacity-0 group-hover:opacity-100 transition-all cursor-pointer"
                    title={isAr ? 'إدارة العادة' : 'Manage habit'}
                  >
                    <MoreHorizontal className="w-3.5 h-3.5" />
                  </button>
                </Link>
              </div>

              {/* Bottom row: title + status + mini flower + play button */}
              <div className="flex items-end justify-between gap-2 mt-2">
                <div className="min-w-0 flex-1">
                  <p className="text-[13.5px] font-semibold text-[#2d261e] dark:text-[#f3ece1] truncate leading-snug">
                    {habit.title}
                  </p>
                  <p className="text-[11px] text-[#6d6154] dark:text-[#b8ae9e] mt-0.5 tabular-nums">
                    {done
                      ? isAr ? 'تم اليوم' : 'Done'
                      : habit.target_per_day && habit.target_per_day > 1
                        ? `0 / ${habit.target_per_day}`
                        : isAr ? 'لسه اليوم' : 'Not yet'}
                  </p>
                </div>

                <div className="flex items-end gap-1">
                  <MiniFlowerSVG color={pal.petal} bloomed={done} variant={idx} />
                  {!done && (
                    <button
                      type="button"
                      onClick={() => handleCheck(habit)}
                      className="w-6 h-6 rounded-full bg-[#fcfaf5]/75 hover:bg-[#fcfaf5] dark:bg-white/12 dark:hover:bg-white/20 text-[#5e5143] dark:text-[#f3ece1] flex items-center justify-center transition-colors cursor-pointer shrink-0 mb-1"
                      title={isAr ? 'ابدأ / علّم تم' : 'Complete now'}
                    >
                      <Play className="w-2.5 h-2.5 fill-current" />
                    </button>
                  )}
                </div>
              </div>
            </motion.div>
          );
        })}

        {/* Plant Another dashed add card */}
        <button
          type="button"
          onClick={onAddNew}
          className="rounded-[18px] p-4 border-2 border-dashed border-[#d8cfc0] dark:border-[#42382e] bg-[#f8f4ec]/60 dark:bg-[#1e1a16]/70 hover:bg-[#f2ece0] dark:hover:bg-[#2b241d] hover:border-[#b59f84] dark:hover:border-[#c89b6d]/60 flex flex-col items-center justify-center gap-2 min-h-[126px] text-[#7c6f5f] dark:text-[#b4a999] hover:text-[#2d261e] dark:hover:text-[#f3ece1] transition-all cursor-pointer"
        >
          <Plus className="w-5 h-5" />
          <span className="text-xs font-semibold">
            {isAr ? 'ازرع عادة جديدة' : 'Plant another'}
          </span>
        </button>
      </div>
    </section>
  );
};
