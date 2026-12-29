import React from 'react';
import { motion } from 'framer-motion';
import { Link } from 'wouter';
import {
  ChevronRight,
  ChevronLeft,
  Target,
  BookOpen,
  CheckCircle2,
  Flame,
  Dumbbell,
  Sparkles,
  Moon,
  Droplets,
  Heart,
  Brain,
  Briefcase,
  Sun,
  Activity,
} from 'lucide-react';
import { AccentStarIcon } from '../ui/CoachIcons';

export interface InsightPalette {
  surface: string;
  border: string;
  ink: string;
  muted: string;
  accent: string;
  accentSoft: string;
  track: string;
  iconBg: string;
  isMood: boolean;
  isDark: boolean;
}

import { MoodPreset } from '../../context/AppContext';

export const getInsightPalette = (isMood: boolean, isDark: boolean, moodPreset?: MoodPreset): InsightPalette => {
  if (isMood) {
    const accents: Record<string, { light: string; dark: string; softLight: string; softDark: string; trackLight: string; trackDark: string }> = {
      'mood-1': { light: '#8f6b47', dark: '#c89b6d', softLight: '#efe6d8', softDark: '#332920', trackLight: '#e6ddd0', trackDark: '#362d24' },
      'mood-2': { light: '#c96f7b', dark: '#e4939e', softLight: '#f6e8ea', softDark: '#38272a', trackLight: '#efe3e4', trackDark: '#3d2c30' },
    };
    const tone = accents[moodPreset || 'mood-2'] || accents['mood-2'];
    return {
      surface: 'bg-bg-card',
      border: 'border-border',
      ink: 'text-text-primary',
      muted: 'text-text-secondary',
      accent: isDark ? tone.dark : tone.light,
      accentSoft: isDark ? 'bg-bg-secondary' : 'bg-bg-secondary',
      track: isDark ? tone.trackDark : tone.trackLight,
      iconBg: isDark ? 'bg-bg-secondary text-accent' : 'bg-bg-secondary text-accent',
      isMood,
      isDark,
    };
  }
  if (isDark) {
    return {
      surface: 'bg-bg-card',
      border: 'border-border',
      ink: 'text-text-primary',
      muted: 'text-text-secondary',
      accent: 'var(--accent)',
      accentSoft: 'bg-accent/12',
      track: 'rgba(255,255,255,0.08)',
      iconBg: 'bg-accent/15 text-accent',
      isMood,
      isDark,
    };
  }
  return {
    surface: 'bg-bg-card',
    border: 'border-border',
    ink: 'text-text-primary',
    muted: 'text-text-secondary',
    accent: 'var(--accent)',
    accentSoft: 'bg-accent/10',
    track: 'rgba(0,0,0,0.07)',
    iconBg: 'bg-accent/10 text-accent',
    isMood,
    isDark,
  };
};

/* ================= Circular Progress Ring ================= */
export const ProgressRingCircle: React.FC<{
  percent: number;
  size?: number;
  strokeWidth?: number;
  color: string;
  trackColor: string;
  children?: React.ReactNode;
}> = ({ percent, size = 104, strokeWidth = 9, color, trackColor, children }) => {
  const clamped = Math.max(0, Math.min(100, percent));
  const r = (size - strokeWidth) / 2;
  const circ = 2 * Math.PI * r;
  const offset = circ * (1 - clamped / 100);

  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={trackColor}
          strokeWidth={strokeWidth}
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circ}
          initial={{ strokeDashoffset: circ }}
          animate={{ strokeDashoffset: offset }}
          transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        {children}
      </div>
    </div>
  );
};

/* ================= Card 1: Completion Momentum Ring ================= */
export const MomentumRingCard: React.FC<{
  completionRate: number;
  completedCount: number;
  totalCount: number;
  streakDays: number;
  periodLabel: string;
  xpEarned: number;
  palette: InsightPalette;
  isAr: boolean;
}> = ({
  completionRate,
  completedCount,
  totalCount,
  streakDays,
  periodLabel,
  xpEarned,
  palette,
  isAr,
}) => {
  const Arrow = isAr ? ChevronLeft : ChevronRight;
  const titleFont = palette.isMood ? 'mood-serif' : 'font-display';

  return (
    <section
      className={`rounded-[26px] ${palette.surface} border ${palette.border} p-5 sm:p-6 shadow-[0_4px_20px_-10px_rgba(74,61,46,0.12)] flex flex-col justify-between gap-5`}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${palette.iconBg}`}>
            <Activity className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h2 className={`${titleFont} text-xl font-semibold ${palette.ink} leading-tight truncate`}>
              {isAr ? 'معدل الإنجاز' : 'Momentum'}
            </h2>
            <p className={`text-xs ${palette.muted} truncate`}>{periodLabel}</p>
          </div>
        </div>
        <Link href="/tasks">
          <span
            className={`w-8 h-8 rounded-full flex items-center justify-center ${palette.muted} hover:opacity-100 opacity-75 transition-opacity cursor-pointer shrink-0`}
            title={isAr ? 'فتح المهام' : 'Open tasks'}
          >
            <Arrow className="w-4 h-4" />
          </span>
        </Link>
      </div>

      <div className="flex items-center gap-5">
        <ProgressRingCircle
          percent={completionRate}
          size={108}
          strokeWidth={10}
          color={palette.accent}
          trackColor={palette.track}
        >
          <span className={`text-[10px] font-semibold ${palette.muted} leading-none`}>
            {isAr ? 'الإنجاز' : 'Rate'}
          </span>
          <span className={`text-2xl font-bold ${palette.ink} tabular-nums leading-tight mt-0.5`}>
            {completionRate}%
          </span>
        </ProgressRingCircle>

        <div className="space-y-3 min-w-0 flex-1">
          <div>
            <p className={`text-[11px] font-medium ${palette.muted}`}>
              {isAr ? 'المهام المنجزة' : 'Tasks done'}
            </p>
            <p className={`text-base font-bold ${palette.ink} tabular-nums`}>
              {completedCount} <span className={`font-normal text-xs ${palette.muted}`}>/ {totalCount}</span>
            </p>
          </div>
          <div>
            <p className={`text-[11px] font-medium ${palette.muted}`}>
              {isAr ? 'السلسلة الحالية' : 'Active streak'}
            </p>
            <p className={`text-base font-bold ${palette.ink} tabular-nums`}>
              {streakDays} {isAr ? 'يوم' : 'days'}
              {xpEarned > 0 && (
                <span className={`text-[11px] font-medium ${palette.muted} ms-1.5`}>
                  · {xpEarned} XP
                </span>
              )}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
};

/* ================= Card 2: Goals Card (matches screenshot 1) ================= */
export const GoalsInsightCard: React.FC<{
  goals: any[];
  palette: InsightPalette;
  isAr: boolean;
}> = ({ goals, palette, isAr }) => {
  const Arrow = isAr ? ChevronLeft : ChevronRight;
  const titleFont = palette.isMood ? 'mood-serif' : 'font-display';
  const activeGoals = goals.filter((g) => (Number(g.progress) || 0) < 100);
  const displayGoals = (activeGoals.length > 0 ? activeGoals : goals).slice(0, 4);

  return (
    <section
      className={`rounded-[26px] ${palette.surface} border ${palette.border} p-5 sm:p-6 shadow-[0_4px_20px_-10px_rgba(74,61,46,0.12)] flex flex-col justify-between gap-4`}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${palette.iconBg}`}>
            <Target className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h2 className={`${titleFont} text-xl font-semibold ${palette.ink} leading-tight`}>
              {isAr ? 'الأهداف' : 'Goals'}
            </h2>
            <p className={`text-xs ${palette.muted} tabular-nums`}>
              {isAr ? `${activeGoals.length} نشط` : `${activeGoals.length} active`}
            </p>
          </div>
        </div>
        <Link href="/plans">
          <span
            className={`w-8 h-8 rounded-full flex items-center justify-center ${palette.muted} hover:opacity-100 opacity-75 transition-opacity cursor-pointer shrink-0`}
            title={isAr ? 'عرض الأهداف' : 'View goals'}
          >
            <Arrow className="w-4 h-4" />
          </span>
        </Link>
      </div>

      {displayGoals.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center py-4 text-center gap-2">
          <p className={`text-xs ${palette.muted}`}>
            {isAr ? 'لا توجد أهداف مضافة بعد' : 'No goals added yet'}
          </p>
          <Link href="/plans">
            <span
              className="text-xs font-semibold hover:underline cursor-pointer"
              style={{ color: palette.accent }}
            >
              {isAr ? '+ أضف أول هدف' : '+ Add your first goal'}
            </span>
          </Link>
        </div>
      ) : (
        <div className="space-y-3.5 my-auto">
          {displayGoals.map((goal) => {
            const pct = Math.max(0, Math.min(100, Math.round(Number(goal.progress) || 0)));
            return (
              <div key={goal.id} className="flex items-center gap-3">
                <span className={`text-[13px] font-semibold ${palette.ink} truncate flex-1 min-w-0`}>
                  {goal.title}
                </span>
                <div
                  className="w-24 sm:w-28 h-2.5 rounded-full overflow-hidden shrink-0"
                  style={{ backgroundColor: palette.track }}
                >
                  <motion.div
                    className="h-full rounded-full"
                    style={{ backgroundColor: palette.accent }}
                    initial={{ width: 0 }}
                    animate={{ width: `${Math.max(pct > 0 ? 6 : 0, pct)}%` }}
                    transition={{ duration: 0.65, ease: 'easeOut' }}
                  />
                </div>
                <span className={`text-xs font-semibold ${palette.muted} tabular-nums w-9 text-end shrink-0`}>
                  {pct}%
                </span>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};

/* ================= Card 3: Reading Card (matches screenshot 1) ================= */
export interface InsightBook {
  id: string;
  title: string;
  author?: string;
  pages_read: number;
  total_pages: number;
  status: 'reading' | 'finished';
  color: string;
}

const BOOK_COVER_PALETTE = [
  { bg: '#e6b8a2', text: '#573628' },
  { bg: '#9ec4be', text: '#1f4440' },
  { bg: '#a9c19a', text: '#29401f' },
  { bg: '#c8b8da', text: '#3b2e4d' },
  { bg: '#aec5dc', text: '#213a52' },
];

export const ReadingInsightCard: React.FC<{
  books: InsightBook[];
  yearlyGoal?: number;
  palette: InsightPalette;
  isAr: boolean;
}> = ({ books, yearlyGoal = 24, palette, isAr }) => {
  const titleFont = palette.isMood ? 'mood-serif' : 'font-display';
  const finishedCount = books.filter((b) => b.status === 'finished').length;
  const pct = Math.min(100, Math.round((finishedCount / Math.max(1, yearlyGoal)) * 100));
  const shelf = books.slice(0, 3);

  return (
    <section
      className={`rounded-[26px] ${palette.surface} border ${palette.border} p-5 sm:p-6 shadow-[0_4px_20px_-10px_rgba(74,61,46,0.12)] flex flex-col justify-between gap-4`}
    >
      <div className="flex items-center gap-3">
        <div className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${palette.iconBg}`}>
          <BookOpen className="w-5 h-5" />
        </div>
        <div className="min-w-0">
          <h2 className={`${titleFont} text-xl font-semibold ${palette.ink} leading-tight`}>
            {isAr ? 'القراءة' : 'Reading'}
          </h2>
          <p className={`text-xs ${palette.muted} tabular-nums`}>
            {isAr
              ? `${finishedCount} من ${yearlyGoal} كتاب هذا العام`
              : `${finishedCount} of ${yearlyGoal} books this year`}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-4 my-auto">
        <ProgressRingCircle
          percent={pct}
          size={86}
          strokeWidth={8}
          color={palette.accent}
          trackColor={palette.track}
        >
          <span className={`text-xl font-bold ${palette.ink} tabular-nums`}>
            {finishedCount}
          </span>
        </ProgressRingCircle>

        {shelf.length === 0 ? (
          <div className="flex-1 text-center py-2">
            <p className={`text-xs ${palette.muted}`}>
              {isAr ? 'أضف كتبك من لوحة التحكم' : 'Add books from your shelf'}
            </p>
          </div>
        ) : (
          <div className="flex items-center gap-2.5 flex-1 min-w-0 overflow-hidden">
            {shelf.map((book, idx) => {
              const cover = BOOK_COVER_PALETTE[idx % BOOK_COVER_PALETTE.length];
              const progressPct = Math.round(
                (Math.max(0, book.pages_read) / Math.max(1, book.total_pages)) * 100,
              );
              return (
                <div
                  key={book.id}
                  title={`${book.title} (${progressPct}%)`}
                  className="flex-1 min-w-[54px] max-w-[74px] h-[94px] rounded-[10px] p-2 flex flex-col justify-between items-center text-center border border-black/8 shadow-sm transition-transform hover:-translate-y-1"
                  style={{ backgroundColor: cover.bg, color: cover.text }}
                >
                  <span className="text-[9px] font-bold leading-tight line-clamp-3 mt-1">
                    {book.title}
                  </span>
                  <div className="w-full space-y-1">
                    <AccentStarIcon className="w-3 h-3 mx-auto opacity-75" />
                    <div className="h-1 w-full bg-black/15 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-white/85 rounded-full"
                        style={{ width: `${Math.min(100, progressPct)}%` }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
};

/* ================= Row 2: Habits Today Card (matches screenshot 2) ================= */
const HABIT_THEMES_LIGHT = [
  { bg: '#faf1f2', iconBg: '#c97b84', ring: '#c97b84', track: '#efe0e2' }, // rose
  { bg: '#f1f5ef', iconBg: '#6d9b72', ring: '#6d9b72', track: '#e0e9dd' }, // sage
  { bg: '#fcf5ec', iconBg: '#d9985e', ring: '#d9985e', track: '#f2e4d3' }, // apricot
  { bg: '#f4f1fa', iconBg: '#8e7ec2', ring: '#8e7ec2', track: '#e5dff2' }, // lavender
  { bg: '#edf4fc', iconBg: '#5b90d1', ring: '#5b90d1', track: '#dbe6f5' }, // sky
];

const HABIT_THEMES_DARK = [
  { bg: '#302426', iconBg: '#c97b84', ring: '#dfa0a7', track: '#4a373a' },
  { bg: '#222d24', iconBg: '#6d9b72', ring: '#8ec294', track: '#324235' },
  { bg: '#312820', iconBg: '#d9985e', ring: '#eab07c', track: '#4a3b2e' },
  { bg: '#282536', iconBg: '#8e7ec2', ring: '#aea0dc', track: '#3d3852' },
  { bg: '#202b38', iconBg: '#5b90d1', ring: '#80afe8', track: '#314254' },
];

const getHabitIcon = (category?: string, title?: string) => {
  const s = `${category || ''} ${title || ''}`.toLowerCase();
  if (s.includes('read') || s.includes('book') || s.includes('قراء') || s.includes('كتاب')) return BookOpen;
  if (s.includes('gym') || s.includes('move') || s.includes('workout') || s.includes('fitness') || s.includes('رياض') || s.includes('تمرين')) return Dumbbell;
  if (s.includes('water') || s.includes('drink') || s.includes('ماء') || s.includes('مياه')) return Droplets;
  if (s.includes('sleep') || s.includes('phone') || s.includes('night') || s.includes('نوم') || s.includes('ليل')) return Moon;
  if (s.includes('skin') || s.includes('care') || s.includes('بشرة') || s.includes('عناية')) return Sparkles;
  if (s.includes('health') || s.includes('heart') || s.includes('صح') || s.includes('صحة')) return Heart;
  if (s.includes('learn') || s.includes('study') || s.includes('mind') || s.includes('تعلم') || s.includes('مذاكر')) return Brain;
  if (s.includes('work') || s.includes('deep') || s.includes('شغل') || s.includes('عمل')) return Briefcase;
  if (s.includes('morning') || s.includes('sun') || s.includes('صباح')) return Sun;
  return CheckCircle2;
};

export const HabitsTodayCard: React.FC<{
  habits: any[];
  palette: InsightPalette;
  isAr: boolean;
}> = ({ habits, palette, isAr }) => {
  const Arrow = isAr ? ChevronLeft : ChevronRight;
  const titleFont = palette.isMood ? 'mood-serif' : 'font-display';
  const activeHabits = habits.filter((h) => h.is_active !== false);
  const doneCount = activeHabits.filter((h) => h.completed_today).length;
  const themes = palette.isDark ? HABIT_THEMES_DARK : HABIT_THEMES_LIGHT;

  return (
    <section
      className={`rounded-[26px] ${palette.surface} border ${palette.border} p-5 sm:p-7 shadow-[0_4px_20px_-10px_rgba(74,61,46,0.12)]`}
    >
      <div className="flex items-center justify-between gap-3 mb-5">
        <div className="flex items-center gap-3">
          <div className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${palette.iconBg}`}>
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div>
            <h2 className={`${titleFont} text-xl sm:text-2xl font-semibold ${palette.ink} leading-tight`}>
              {isAr ? 'عادات اليوم' : 'Habits today'}
            </h2>
            <p className={`text-xs ${palette.muted} tabular-nums`}>
              {isAr
                ? `${doneCount} من ${activeHabits.length} مكتمل`
                : `${doneCount} of ${activeHabits.length} done`}
            </p>
          </div>
        </div>

        <Link href="/habits">
          <span
            className="inline-flex items-center gap-1 text-xs font-semibold hover:underline cursor-pointer shrink-0"
            style={{ color: palette.accent }}
          >
            <span>{isAr ? 'العادات' : 'Habits'}</span>
            <Arrow className="w-3.5 h-3.5" />
          </span>
        </Link>
      </div>

      {activeHabits.length === 0 ? (
        <div className="py-10 text-center">
          <p className={`text-sm ${palette.muted}`}>
            {isAr ? 'لا توجد عادات مسجلة بعد. ابدأ ببناء أول عادة!' : 'No habits tracked yet. Start building your first habit.'}
          </p>
          <Link href="/habits">
            <span
              className="inline-block mt-2 text-xs font-semibold hover:underline cursor-pointer"
              style={{ color: palette.accent }}
            >
              {isAr ? '+ إضافة عادة' : '+ Add a habit'}
            </span>
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {activeHabits.map((habit, idx) => {
            const theme = themes[idx % themes.length];
            const Icon = getHabitIcon(habit.category, habit.title);
            const done = Boolean(habit.completed_today);
            const weekLogs: boolean[] = Array.isArray(habit.week_logs) ? habit.week_logs : [];
            const weekDone = weekLogs.filter(Boolean).length;
            const ringPct = done
              ? Math.max(60, weekLogs.length > 0 ? Math.round((weekDone / weekLogs.length) * 100) : 100)
              : weekLogs.length > 0
                ? Math.round((weekDone / weekLogs.length) * 100)
                : 0;
            const streak = Number(habit.current_streak) || 0;

            return (
              <Link key={habit.id} href="/habits">
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: Math.min(idx * 0.03, 0.24) }}
                  className="rounded-[22px] p-3.5 flex items-center gap-3.5 transition-all hover:-translate-y-0.5 cursor-pointer border border-transparent hover:border-black/5 dark:hover:border-white/10"
                  style={{
                    backgroundColor: done
                      ? theme.bg
                      : palette.isDark
                        ? 'rgba(255,255,255,0.035)'
                        : 'rgba(120,100,85,0.045)',
                  }}
                >
                  <ProgressRingCircle
                    percent={ringPct}
                    size={54}
                    strokeWidth={4}
                    color={theme.ring}
                    trackColor={theme.track}
                  >
                    <div
                      className="w-10 h-10 rounded-full flex items-center justify-center transition-colors"
                      style={{
                        backgroundColor: done ? theme.iconBg : theme.track,
                        color: done ? '#ffffff' : theme.iconBg,
                      }}
                    >
                      <Icon className="w-4.5 h-4.5" />
                    </div>
                  </ProgressRingCircle>

                  <div className="min-w-0 flex-1">
                    <p className={`text-sm font-bold ${palette.ink} truncate leading-snug`}>
                      {habit.title}
                    </p>
                    <p className={`text-xs ${palette.muted} flex items-center gap-1 mt-0.5 tabular-nums`}>
                      <Flame className="w-3.5 h-3.5 text-[#df8652] shrink-0" />
                      <span>
                        {streak} {isAr ? (streak === 1 ? 'يوم' : 'أيام') : streak === 1 ? 'day' : 'days'}
                      </span>
                    </p>
                  </div>
                </motion.div>
              </Link>
            );
          })}
        </div>
      )}
    </section>
  );
};
