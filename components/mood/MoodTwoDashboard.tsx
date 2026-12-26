import React from 'react';
import { motion } from 'framer-motion';
import { Link } from 'wouter';
import {
  ChevronRight,
  ChevronLeft,
  Target,
  BookOpen,
  Droplets,
  Sparkles,
  Flame,
  Plus,
  Minus,
  Moon,
  Check,
  Dumbbell,
  Brain,
  Heart,
  Sun,
  CheckCircle2,
  Smile,
  Laugh,
  Meh,
  Frown,
  CloudRain,
  Calendar,
} from 'lucide-react';
import { useAppContext } from '../../context/AppContext';
import { useBooks, useDailyTracker, useGetGoals } from '../../lib/hooks';
import { format } from 'date-fns';
import { ar, enUS } from 'date-fns/locale';

interface MoodTwoDashboardProps {
  userName: string;
  habits: any[];
  tasks: any[];
  onCompleteHabit: (habit: any) => void;
  onAddHabit: () => void;
  onToggleTask: (task: any) => void;
}

const HABIT_PASTEL_THEMES = [
  {
    bgLight: '#fbf1f2',
    bgDark: '#332226',
    ringLight: '#c96f7b',
    ringDark: '#e4939e',
    trackLight: '#f1dfe2',
    trackDark: '#473035',
  },
  {
    bgLight: '#f1f5f0',
    bgDark: '#202b22',
    ringLight: '#6e9a6b',
    ringDark: '#8ab987',
    trackLight: '#dfe9dd',
    trackDark: '#2e3f30',
  },
  {
    bgLight: '#fbf4ec',
    bgDark: '#31261e',
    ringLight: '#d8915d',
    ringDark: '#e8ad7e',
    trackLight: '#f1e3d3',
    trackDark: '#463529',
  },
  {
    bgLight: '#f3f1f9',
    bgDark: '#262235',
    ringLight: '#8b77bd',
    ringDark: '#ad9be0',
    trackLight: '#e3ddf2',
    trackDark: '#38314d',
  },
  {
    bgLight: '#eef4fc',
    bgDark: '#1e2736',
    ringLight: '#5a8cd1',
    ringDark: '#7caee8',
    trackLight: '#dce7f5',
    trackDark: '#2c3a4f',
  },
];

const BOOK_PASTEL_COVERS = ['#e3b39f', '#9dc0bb', '#9db38e', '#c9a6be', '#a6b7d4'];

const getHabitGlyph = (habit: any) => {
  const txt = `${habit.title || ''} ${habit.category || ''} ${habit.emoji || ''}`.toLowerCase();
  if (txt.includes('read') || txt.includes('book') || txt.includes('قرا')) return BookOpen;
  if (txt.includes('gym') || txt.includes('move') || txt.includes('work') || txt.includes('تمر') || txt.includes('رياض')) return Dumbbell;
  if (txt.includes('water') || txt.includes('drink') || txt.includes('مياه') || txt.includes('ماء')) return Droplets;
  if (txt.includes('skin') || txt.includes('care') || txt.includes('بشر')) return Sparkles;
  if (txt.includes('sleep') || txt.includes('phone') || txt.includes('night') || txt.includes('نوم')) return Moon;
  if (txt.includes('medit') || txt.includes('mind') || txt.includes('تأمل')) return Brain;
  if (txt.includes('love') || txt.includes('family') || txt.includes('قلب')) return Heart;
  return Sun;
};

const MOOD_FACES = [
  { id: 'low', icon: CloudRain, labelEn: 'Low', labelAr: 'مرهق' },
  { id: 'down', icon: Frown, labelEn: 'Down', labelAr: 'هادئ' },
  { id: 'okay', icon: Meh, labelEn: 'Okay', labelAr: 'متوازن' },
  { id: 'good', icon: Smile, labelEn: 'Good', labelAr: 'رايق' },
  { id: 'great', icon: Laugh, labelEn: 'Great', labelAr: 'ممتاز' },
];

const CircularRing: React.FC<{
  percent: number;
  size: number;
  stroke: number;
  color: string;
  trackColor: string;
  children?: React.ReactNode;
}> = ({ percent, size, stroke, color, trackColor, children }) => {
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(100, percent));
  const offset = circ - (clamped / 100) * circ;

  return (
    <div className="relative inline-flex items-center justify-center shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={trackColor} strokeWidth={stroke} />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circ}
          initial={{ strokeDashoffset: circ }}
          animate={{ strokeDashoffset: offset }}
          transition={{ duration: 0.7, ease: 'easeOut' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">{children}</div>
    </div>
  );
};

export const MoodTwoDashboard: React.FC<MoodTwoDashboardProps> = ({
  userName,
  habits,
  tasks,
  onCompleteHabit,
  onAddHabit,
  onToggleTask,
}) => {
  const { language, mode } = useAppContext();
  const isAr = language === 'ar';
  const isDark = mode === 'dark';
  const locale = isAr ? ar : enUS;
  const todayKey = format(new Date(), 'yyyy-MM-dd');
  const todayDisplay = format(new Date(), isAr ? 'eeee، d MMMM' : 'EEEE, MMMM d', { locale });
  const Chevron = isAr ? ChevronLeft : ChevronRight;

  const { tracker, updateTracker } = useDailyTracker(todayKey);
  const { books } = useBooks();
  const { data: goals } = useGetGoals();

  const activeHabits = (habits || []).filter((h: any) => h.is_active !== false);
  const doneHabits = activeHabits.filter((h: any) => h.completed_today).length;
  const habitPct = activeHabits.length > 0 ? Math.round((doneHabits / activeHabits.length) * 100) : 0;

  const waterPct = tracker.water_goal > 0 ? Math.round((tracker.water_glasses / tracker.water_goal) * 100) : 0;
  const sleepPct = Math.round((Math.min(tracker.sleep_hours, 8) / 8) * 100);
  const balancePct = Math.round(habitPct * 0.5 + Math.min(waterPct, 100) * 0.25 + sleepPct * 0.25);

  const activeGoals = (goals || []).filter((g: any) => g.status !== 'completed').slice(0, 4);
  const finishedBooks = (books || []).filter((b) => b.status === 'finished').length;
  const totalBooksGoal = Math.max(books.length, finishedBooks || 1);
  const readingPct = books.length > 0 ? Math.round((finishedBooks / totalBooksGoal) * 100) : 0;
  const featuredBooks = (books || []).slice(0, 3);

  const pendingTasks = (tasks || []).filter((t: any) => t.status !== 'done').slice(0, 4);

  const hour = new Date().getHours();
  const greeting =
    hour < 12
      ? isAr ? 'صباح الخير' : 'Good morning'
      : hour < 17
        ? isAr ? 'مساء النور' : 'Good afternoon'
        : isAr ? 'مساء الخير' : 'Good evening';

  const accentColor = isDark ? '#e4939e' : '#c96f7b';
  const trackColor = isDark ? '#3a292d' : '#f4e6e8';
  const chipBg = isDark ? 'bg-[#38262a] text-[#e4939e]' : 'bg-[#f8ecef] text-[#c06874]';

  return (
    <div className="space-y-6 pb-12 animate-in fade-in duration-500 max-w-6xl mx-auto">
      {/* Editorial Greeting Header (No meadow illustration — distinct airy journal vibe) */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pt-1">
        <div>
          <p className="text-xs font-medium tracking-wide text-text-secondary flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-accent" />
            <span>{todayDisplay}</span>
          </p>
          <h1 className="mt-1 journal-serif font-semibold text-3xl sm:text-4xl text-text-primary tracking-tight">
            {greeting}, {userName}
          </h1>
        </div>

        <div className="flex items-center gap-3 self-start sm:self-auto">
          <div className="rounded-full bg-bg-card border border-border px-4 py-2 text-xs font-semibold text-text-primary shadow-sm tabular-nums flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-accent" />
            <span>
              {isAr ? `${doneHabits} من ${activeHabits.length} عادة` : `${doneHabits} of ${activeHabits.length} done`}
            </span>
          </div>
          <button
            type="button"
            onClick={onAddHabit}
            className="rounded-full bg-accent text-white px-4 py-2 text-xs font-semibold shadow-sm hover:opacity-90 transition-opacity flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{isAr ? 'عادة جديدة' : 'New habit'}</span>
          </button>
        </div>
      </div>

      {/* ROW 1 — Signature 3-Column Editorial Trio (Rhythm · Goals · Reading) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-5">
        {/* Card 1: Daily Rhythm Ring */}
        <section className="bg-bg-card border border-border rounded-[28px] p-5 sm:p-6 shadow-[var(--mood-shadow)] flex flex-col justify-between overflow-hidden min-w-0">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3.5">
              <div className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${chipBg}`}>
                <Droplets className="w-5 h-5" />
              </div>
              <div>
                <h2 className="journal-serif font-semibold text-xl text-text-primary leading-tight">
                  {isAr ? 'توازن اليوم' : 'Rhythm'}
                </h2>
                <p className="text-xs text-text-secondary mt-0.5">
                  {isAr ? 'معدل العناية والإنجاز' : 'Daily balance score'}
                </p>
              </div>
            </div>
            <Link href="/insight" className="p-1 text-accent hover:opacity-70 transition-opacity">
              <Chevron className="w-4 h-4" />
            </Link>
          </div>

          <div className="mt-5 sm:mt-6 flex flex-wrap sm:flex-nowrap items-center gap-4 sm:gap-6 min-w-0">
            <CircularRing percent={balancePct} size={102} stroke={9} color={accentColor} trackColor={trackColor}>
              <span className="text-[10px] font-medium text-text-secondary">{isAr ? 'اليوم' : 'Today'}</span>
              <span className="journal-serif font-bold text-2xl text-text-primary tabular-nums leading-none mt-0.5">
                {balancePct}%
              </span>
            </CircularRing>

            <div className="space-y-3 min-w-0 flex-1">
              <div>
                <p className="text-[11px] text-text-secondary">{isAr ? 'شرب المياه' : 'Hydration'}</p>
                <p className="text-sm font-bold text-text-primary tabular-nums">
                  {tracker.water_glasses} / {tracker.water_goal} {isAr ? 'أكواب' : 'glasses'}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-text-secondary">{isAr ? 'ساعات النوم' : 'Sleep'}</p>
                <p className="text-sm font-bold text-text-primary tabular-nums">
                  {tracker.sleep_hours} {isAr ? 'ساعة' : 'hours'}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Card 2: Goals Horizontal Progress Bars */}
        <section className="bg-bg-card border border-border rounded-[28px] p-6 shadow-[var(--mood-shadow)] flex flex-col justify-between">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3.5">
              <div className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${chipBg}`}>
                <Target className="w-5 h-5" />
              </div>
              <div>
                <h2 className="journal-serif font-semibold text-xl text-text-primary leading-tight">
                  {isAr ? 'الأهداف' : 'Goals'}
                </h2>
                <p className="text-xs text-text-secondary mt-0.5 tabular-nums">
                  {isAr ? `${activeGoals.length} أهداف نشطة` : `${activeGoals.length} active`}
                </p>
              </div>
            </div>
            <Link href="/plans" className="p-1 text-accent hover:opacity-70 transition-opacity">
              <Chevron className="w-4 h-4" />
            </Link>
          </div>

          <div className="mt-6 space-y-3.5 flex-1 flex flex-col justify-center">
            {activeGoals.length > 0 ? (
              activeGoals.map((goal: any) => {
                const pct = Math.max(
                  0,
                  Math.min(100, Number(goal.progress ?? goal.completion_percentage ?? 0)),
                );
                return (
                  <div key={goal.id} className="grid grid-cols-[1fr_72px_34px] items-center gap-3">
                    <span className="text-xs font-semibold text-text-primary truncate">{goal.title}</span>
                    <div className="h-2 rounded-full overflow-hidden" style={{ backgroundColor: trackColor }}>
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${pct}%` }}
                        transition={{ duration: 0.6 }}
                        className="h-full rounded-full"
                        style={{ backgroundColor: accentColor }}
                      />
                    </div>
                    <span className="text-[11px] font-bold text-text-secondary tabular-nums text-end">
                      {Math.round(pct)}%
                    </span>
                  </div>
                );
              })
            ) : (
              <div className="text-center py-4">
                <p className="text-xs text-text-secondary">
                  {isAr ? 'لا توجد أهداف نشطة بعد' : 'No active goals yet'}
                </p>
                <Link href="/plans" className="inline-block mt-2 text-xs font-semibold text-accent hover:underline">
                  {isAr ? 'أضف هدفك الأول' : 'Add your first goal'}
                </Link>
              </div>
            )}
          </div>
        </section>

        {/* Card 3: Reading Ring & Standing Pastel Book Covers */}
        <section className="bg-bg-card border border-border rounded-[28px] p-6 shadow-[var(--mood-shadow)] flex flex-col justify-between">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3.5">
              <div className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${chipBg}`}>
                <BookOpen className="w-5 h-5" />
              </div>
              <div>
                <h2 className="journal-serif font-semibold text-xl text-text-primary leading-tight">
                  {isAr ? 'القراءة' : 'Reading'}
                </h2>
                <p className="text-xs text-text-secondary mt-0.5 tabular-nums">
                  {isAr
                    ? `${finishedBooks} كتاب مكتمل من ${books.length}`
                    : `${finishedBooks} of ${books.length} books finished`}
                </p>
              </div>
            </div>
            <Link href="/insight" className="p-1 text-accent hover:opacity-70 transition-opacity">
              <Chevron className="w-4 h-4" />
            </Link>
          </div>

          <div className="mt-6 flex items-center gap-4">
            <CircularRing percent={readingPct} size={78} stroke={7} color={accentColor} trackColor={trackColor}>
              <span className="journal-serif font-bold text-lg text-text-primary tabular-nums">
                {finishedBooks}
              </span>
            </CircularRing>

            <div className="flex-1 flex items-center gap-2.5 overflow-x-auto no-scrollbar">
              {featuredBooks.length > 0 ? (
                featuredBooks.map((book, idx) => (
                  <div
                    key={book.id}
                    className="w-[62px] h-[84px] rounded-xl p-1.5 flex flex-col items-center justify-between text-center shrink-0 border border-white/60 shadow-sm relative overflow-hidden"
                    style={{
                      backgroundColor: BOOK_PASTEL_COVERS[idx % BOOK_PASTEL_COVERS.length],
                    }}
                    title={book.title}
                  >
                    <div className="w-full h-full border border-white/55 rounded-lg p-1 flex flex-col items-center justify-between">
                      <span className="text-[8.5px] font-semibold leading-tight text-white line-clamp-3 journal-serif drop-shadow-sm">
                        {book.title}
                      </span>
                      <span className="text-white/90 text-[10px]">✦</span>
                    </div>
                  </div>
                ))
              ) : (
                <div className="flex items-center gap-2 opacity-75">
                  {BOOK_PASTEL_COVERS.slice(0, 3).map((bg, i) => (
                    <div
                      key={i}
                      className="w-[54px] h-[74px] rounded-xl border border-dashed border-white/60 flex items-center justify-center"
                      style={{ backgroundColor: bg, opacity: 0.45 }}
                    >
                      <BookOpen className="w-4 h-4 text-white" />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>
      </div>

      {/* ROW 2 — Signature `Habits today` Card with Circular Icon Progress Rings */}
      <section className="bg-bg-card border border-border rounded-[28px] p-5 sm:p-7 shadow-[var(--mood-shadow)] overflow-hidden min-w-0">
        <div className="flex items-center justify-between gap-4 mb-6">
          <div className="flex items-center gap-3.5">
            <div className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${chipBg}`}>
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="journal-serif font-semibold text-2xl text-text-primary leading-tight">
                {isAr ? 'عادات اليوم' : 'Habits today'}
              </h2>
              <p className="text-xs text-text-secondary mt-0.5 tabular-nums">
                {isAr ? `${doneHabits} من ${activeHabits.length} مكتملة` : `${doneHabits} of ${activeHabits.length} done`}
              </p>
            </div>
          </div>

          <Link
            href="/habits"
            className="text-xs font-semibold text-accent hover:opacity-75 transition-opacity flex items-center gap-0.5"
          >
            <span>{isAr ? 'العادات' : 'Habits'}</span>
            <Chevron className="w-4 h-4" />
          </Link>
        </div>

        {activeHabits.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {activeHabits.map((habit: any, idx: number) => {
              const pastel = HABIT_PASTEL_THEMES[idx % HABIT_PASTEL_THEMES.length];
              const Glyph = getHabitGlyph(habit);
              const done = !!habit.completed_today;
              const ringColor = isDark ? pastel.ringDark : pastel.ringLight;
              const ringTrack = isDark ? pastel.trackDark : pastel.trackLight;
              const tileBg = isDark ? pastel.bgDark : pastel.bgLight;
              const streakDays = Number(habit.current_streak || 0);
              const progressPct = done ? 100 : Math.min(82, Math.max(18, (streakDays % 7) * 14));

              return (
                <motion.button
                  key={habit.id}
                  type="button"
                  whileTap={{ scale: 0.985 }}
                  onClick={() => onCompleteHabit(habit)}
                  className="w-full text-start rounded-[22px] p-4 flex items-center gap-4 transition-all cursor-pointer border border-transparent hover:border-border/80"
                  style={{ backgroundColor: tileBg }}
                >
                  <CircularRing
                    percent={progressPct}
                    size={62}
                    stroke={4.5}
                    color={ringColor}
                    trackColor={ringTrack}
                  >
                    <span
                      className="w-[44px] h-[44px] rounded-full flex items-center justify-center shadow-sm transition-transform"
                      style={{
                        backgroundColor: done ? ringColor : isDark ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.85)',
                        color: done ? '#ffffff' : ringColor,
                      }}
                    >
                      {done ? <Check className="w-5 h-5" strokeWidth={2.5} /> : <Glyph className="w-4.5 h-4.5" />}
                    </span>
                  </CircularRing>

                  <div className="min-w-0 flex-1">
                    <h3 className={`text-sm font-bold text-text-primary truncate ${done ? 'opacity-80' : ''}`}>
                      {habit.title}
                    </h3>
                    <div className="mt-1 flex items-center gap-1.5 text-xs text-text-secondary tabular-nums">
                      <Flame className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                      <span>
                        {streakDays} {isAr ? 'يوم' : streakDays === 1 ? 'day' : 'days'}
                      </span>
                      {done && (
                        <span className="ms-2 text-[10px] font-bold" style={{ color: ringColor }}>
                          {isAr ? 'تم اليوم' : 'Done'}
                        </span>
                      )}
                    </div>
                  </div>
                </motion.button>
              );
            })}
          </div>
        ) : (
          <div className="text-center py-8 rounded-2xl bg-bg-secondary/40 border border-dashed border-border">
            <p className="text-sm text-text-secondary">
              {isAr ? 'لم تضف عادات بعد' : 'You have no habits yet'}
            </p>
            <button
              type="button"
              onClick={onAddHabit}
              className="mt-3 px-4 py-2 rounded-full bg-accent text-white text-xs font-semibold cursor-pointer"
            >
              {isAr ? 'إضافة أول عادة' : 'Add your first habit'}
            </button>
          </div>
        )}
      </section>

      {/* ROW 3 — Quiet Daily Care & Top Tasks */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Hydration + Sleep quick controls */}
        <section className="lg:col-span-4 bg-bg-card border border-border rounded-[28px] p-6 shadow-[var(--mood-shadow)] space-y-5">
          <h3 className="journal-serif font-semibold text-lg text-text-primary">
            {isAr ? 'المياه والنوم' : 'Water & Sleep'}
          </h3>

          <div className="flex items-center justify-between p-3.5 rounded-2xl bg-bg-secondary/60">
            <div className="flex items-center gap-2.5">
              <Droplets className="w-4 h-4 text-accent" />
              <span className="text-xs font-semibold text-text-primary tabular-nums">
                {tracker.water_glasses} / {tracker.water_goal} {isAr ? 'كوب' : 'glasses'}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => updateTracker({ water_glasses: Math.max(0, tracker.water_glasses - 1) })}
                className="w-7 h-7 rounded-full bg-bg-card border border-border flex items-center justify-center text-text-secondary hover:text-text-primary cursor-pointer"
              >
                <Minus className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() => updateTracker({ water_glasses: Math.min(20, tracker.water_glasses + 1) })}
                className="w-7 h-7 rounded-full bg-accent text-white flex items-center justify-center cursor-pointer hover:opacity-90"
              >
                <Plus className="w-3 h-3" />
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between p-3.5 rounded-2xl bg-bg-secondary/60">
            <div className="flex items-center gap-2.5">
              <Moon className="w-4 h-4 text-accent" />
              <span className="text-xs font-semibold text-text-primary tabular-nums">
                {tracker.sleep_hours} {isAr ? 'ساعات نوم' : 'hours slept'}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => updateTracker({ sleep_hours: Math.max(0, Number((tracker.sleep_hours - 0.5).toFixed(1))) })}
                className="w-7 h-7 rounded-full bg-bg-card border border-border flex items-center justify-center text-text-secondary hover:text-text-primary cursor-pointer"
              >
                <Minus className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() => updateTracker({ sleep_hours: Math.min(16, Number((tracker.sleep_hours + 0.5).toFixed(1))) })}
                className="w-7 h-7 rounded-full bg-accent text-white flex items-center justify-center cursor-pointer hover:opacity-90"
              >
                <Plus className="w-3 h-3" />
              </button>
            </div>
          </div>
        </section>

        {/* Mood Check-in */}
        <section className="lg:col-span-4 bg-bg-card border border-border rounded-[28px] p-6 shadow-[var(--mood-shadow)] flex flex-col justify-between">
          <h3 className="journal-serif font-semibold text-lg text-text-primary">
            {isAr ? 'كيف حالك اليوم؟' : 'How are you feeling?'}
          </h3>
          <div className="mt-4 grid grid-cols-5 gap-2">
            {MOOD_FACES.map((face) => {
              const Icon = face.icon;
              const active = tracker.mood === face.id;
              return (
                <button
                  key={face.id}
                  type="button"
                  onClick={() => updateTracker({ mood: face.id })}
                  className={`py-3 rounded-2xl flex flex-col items-center gap-1.5 transition-all cursor-pointer border ${
                    active
                      ? 'bg-accent text-white border-accent shadow-sm'
                      : 'bg-bg-secondary/50 border-transparent text-text-secondary hover:text-text-primary'
                  }`}
                >
                  <Icon className="w-4.5 h-4.5" />
                  <span className="text-[10px] font-semibold">{isAr ? face.labelAr : face.labelEn}</span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Top Tasks Today */}
        <section className="lg:col-span-4 bg-bg-card border border-border rounded-[28px] p-6 shadow-[var(--mood-shadow)] flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <h3 className="journal-serif font-semibold text-lg text-text-primary">
              {isAr ? 'أهم مهام اليوم' : 'Top tasks today'}
            </h3>
            <Link href="/tasks" className="text-xs font-semibold text-accent hover:opacity-75 flex items-center gap-0.5">
              <span>{isAr ? 'الكل' : 'All'}</span>
              <Chevron className="w-3.5 h-3.5" />
            </Link>
          </div>
          {pendingTasks.length > 0 ? (
            <div className="space-y-2">
              {pendingTasks.map((task: any) => (
                <button
                  key={task.id}
                  type="button"
                  onClick={() => onToggleTask(task)}
                  className="w-full text-start flex items-center gap-3 p-2.5 rounded-2xl bg-bg-secondary/45 hover:bg-bg-secondary transition-colors cursor-pointer group"
                >
                  <span className="w-5 h-5 rounded-full border border-accent/50 group-hover:bg-accent group-hover:text-white flex items-center justify-center shrink-0 transition-colors">
                    <Check className="w-3 h-3 opacity-0 group-hover:opacity-100" />
                  </span>
                  <span className="text-xs font-semibold text-text-primary truncate">{task.title}</span>
                </button>
              ))}
            </div>
          ) : (
            <p className="text-xs text-text-secondary py-4 text-center">
              {isAr ? 'لا توجد مهام معلقة اليوم' : 'All caught up for today'}
            </p>
          )}
        </section>
      </div>
    </div>
  );
};
