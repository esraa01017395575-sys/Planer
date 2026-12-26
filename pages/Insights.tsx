import React, { useMemo, useState, useEffect } from 'react';
import { format, subDays, startOfDay, differenceInCalendarDays } from 'date-fns';
import { ar, enUS } from 'date-fns/locale';
import { motion } from 'framer-motion';
import { CoachIdeaIcon } from '../components/ui/CoachIcons';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import {
  Trophy,
  AlertCircle,
  Clock,
  Droplets,
  Moon,
  Smile,
  Layers,
  BarChart3,
  TrendingUp,
} from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import { useGetTasks, useGetHabits, useGetGoals, useGetUserXP } from '../lib/hooks';
import { supabase } from '../lib/supabase';
import {
  getInsightPalette,
  MomentumRingCard,
  GoalsInsightCard,
  ReadingInsightCard,
  HabitsTodayCard,
  InsightBook,
} from '../components/insights/InsightWidgets';

type TimeRange = '7d' | '30d' | '90d';
type ChartView = 'bars' | 'trend';

interface DailyTrackerEntry {
  date: string;
  water_glasses: number;
  water_goal: number;
  mood: string | null;
  energy: number | null;
  sleep_hours: number | null;
}

const WEEKDAY_NAMES_EN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const WEEKDAY_NAMES_AR = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

const MOOD_META = [
  { id: 'rough', en: 'Rough', ar: 'صعب', color: '#e2a392' },
  { id: 'low', en: 'Low', ar: 'منخفض', color: '#e5c185' },
  { id: 'okay', en: 'Okay', ar: 'عادي', color: '#dad28e' },
  { id: 'good', en: 'Good', ar: 'جيد', color: '#9cc495' },
  { id: 'great', en: 'Great', ar: 'ممتاز', color: '#e8c455' },
];

const parseHour = (timeStr?: string | null): number | null => {
  if (!timeStr) return null;
  const s = String(timeStr).trim().toLowerCase();
  const ampm = s.match(/^(\d{1,2}):(\d{2})\s*(am|pm)$/);
  if (ampm) {
    let h = parseInt(ampm[1], 10);
    if (ampm[3] === 'pm' && h < 12) h += 12;
    if (ampm[3] === 'am' && h === 12) h = 0;
    return h;
  }
  const parts = s.split(':');
  if (parts.length >= 2) {
    const h = parseInt(parts[0], 10);
    if (!Number.isNaN(h)) return h;
  }
  return null;
};

const toDateKey = (value?: string | null): string | null => {
  if (!value) return null;
  const s = String(value);
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return null;
  return format(d, 'yyyy-MM-dd');
};

export const Insights = () => {
  const { language, moodPreset, mode } = useAppContext();
  const isAr = language === 'ar';
  const isMood = moodPreset !== 'classic';
  const isDark = mode === 'dark';
  const palette = getInsightPalette(isMood, isDark, moodPreset);
  const titleFont = isMood ? 'mood-serif' : 'font-display';
  const locale = isAr ? ar : enUS;

  const [range, setRange] = useState<TimeRange>('7d');
  const [chartView, setChartView] = useState<ChartView>('bars');

  const { data: tasks = [], loading: tasksLoading } = useGetTasks();
  const { data: habits = [], loading: habitsLoading } = useGetHabits();
  const { data: goals = [], loading: goalsLoading } = useGetGoals();
  const { data: xpData } = useGetUserXP();

  const [books, setBooks] = useState<InsightBook[]>([]);
  const [trackers, setTrackers] = useState<DailyTrackerEntry[]>([]);

  // Load real books & daily_trackers from Supabase if tables exist, otherwise seamlessly read localStorage
  useEffect(() => {
    let active = true;

    const loadExtras = async () => {
      // 1. Read local fallbacks first so UI populates instantaneously
      const localBooks: InsightBook[] = (() => {
        try {
          const raw = localStorage.getItem('mood_library_books');
          if (!raw) return [];
          const parsed = JSON.parse(raw);
          return Array.isArray(parsed)
            ? parsed.map((b: any) => ({
                id: String(b.id),
                title: String(b.title || 'Book'),
                author: b.author,
                pages_read: Number(b.pagesRead ?? b.pages_read ?? 0),
                total_pages: Number(b.totalPages ?? b.total_pages ?? 250),
                status: b.status === 'finished' ? 'finished' : 'reading',
                color: b.color || '#4e7496',
              }))
            : [];
        } catch {
          return [];
        }
      })();

      const localTrackers: DailyTrackerEntry[] = [];
      const today = new Date();
      const defaultWaterGoal = Math.max(1, parseInt(localStorage.getItem('mood_water_goal') || '8', 10) || 8);
      for (let i = 0; i < 90; i++) {
        const key = format(subDays(today, i), 'yyyy-MM-dd');
        const w = localStorage.getItem(`mood_water_${key}`);
        const sl = localStorage.getItem(`mood_sleep_${key}`);
        const ch = localStorage.getItem(`mood_checkin_${key}`);
        let moodVal: string | null = null;
        let energyVal: number | null = null;
        if (ch) {
          try {
            const p = JSON.parse(ch);
            moodVal = p.mood || null;
            energyVal = typeof p.energy === 'number' && p.energy > 0 ? p.energy : null;
          } catch {}
        }
        if (w !== null || sl !== null || moodVal !== null || energyVal !== null) {
          localTrackers.push({
            date: key,
            water_glasses: w ? Math.max(0, parseInt(w, 10) || 0) : 0,
            water_goal: defaultWaterGoal,
            mood: moodVal,
            energy: energyVal,
            sleep_hours: sl ? parseFloat(sl) : null,
          });
        }
      }

      if (active) {
        setBooks(localBooks);
        setTrackers(localTrackers);
      }

      // 2. Override with Supabase rows when signed in and tables exist
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user || !active) return;

        const [booksRes, trackersRes] = await Promise.all([
          supabase.from('books').select('*').eq('user_id', user.id).order('created_at', { ascending: false }),
          supabase
            .from('daily_trackers')
            .select('*')
            .eq('user_id', user.id)
            .gte('date', format(subDays(today, 90), 'yyyy-MM-dd'))
            .order('date', { ascending: false }),
        ]);

        if (active && !booksRes.error && Array.isArray(booksRes.data) && booksRes.data.length > 0) {
          setBooks(
            booksRes.data.map((b: any) => ({
              id: String(b.id),
              title: String(b.title),
              author: b.author || undefined,
              pages_read: Number(b.pages_read) || 0,
              total_pages: Number(b.total_pages) || 250,
              status: b.status === 'finished' ? 'finished' : 'reading',
              color: b.color || '#4e7496',
            })),
          );
        }

        if (active && !trackersRes.error && Array.isArray(trackersRes.data) && trackersRes.data.length > 0) {
          setTrackers(
            trackersRes.data.map((t: any) => ({
              date: String(t.date).slice(0, 10),
              water_glasses: Number(t.water_glasses) || 0,
              water_goal: Number(t.water_goal) || 8,
              mood: t.mood || null,
              energy: typeof t.energy === 'number' ? t.energy : null,
              sleep_hours: t.sleep_hours !== null && t.sleep_hours !== undefined ? Number(t.sleep_hours) : null,
            })),
          );
        }
      } catch {
        // Silently stick to local fallback if optional tables are not created yet
      }
    };

    loadExtras();
    return () => {
      active = false;
    };
  }, []);

  const rangeDays = range === '7d' ? 7 : range === '30d' ? 30 : 90;
  const periodLabel =
    range === '7d'
      ? isAr ? 'آخر ٧ أيام' : 'Last 7 days'
      : range === '30d'
        ? isAr ? 'آخر ٣٠ يوم' : 'Last 30 days'
        : isAr ? 'آخر ٩٠ يوم' : 'Last 90 days';

  /* ================= Derived Real Analytics ================= */
  const analytics = useMemo(() => {
    const today = startOfDay(new Date());
    const cutoffKey = format(subDays(today, rangeDays - 1), 'yyyy-MM-dd');

    // Tasks within selected timeframe (by due_date, daily_schedule, updated_at, or created_at)
    const tasksInRange = tasks.filter((t) => {
      const refKey = toDateKey(t.daily_schedule || t.due_date || t.updated_at || t.created_at);
      return refKey ? refKey >= cutoffKey : true;
    });
    const activeTasksPool = tasksInRange.length > 0 ? tasksInRange : tasks;
    const completedTasks = activeTasksPool.filter((t) => t.status === 'done' || t.status === 'completed');
    const completionRate =
      activeTasksPool.length > 0
        ? Math.round((completedTasks.length / activeTasksPool.length) * 100)
        : 0;

    // Daily counts maps from real DB records
    const taskDoneByDate: Record<string, number> = {};
    tasks.forEach((t) => {
      if (t.status === 'done' || t.status === 'completed') {
        const key = toDateKey(t.updated_at || t.daily_schedule || t.due_date || t.created_at);
        if (key) taskDoneByDate[key] = (taskDoneByDate[key] || 0) + 1;
      }
    });

    const habitDoneByDate: Record<string, number> = {};
    let xpEarnedInRange = 0;
    const hourBuckets = { morning: 0, afternoon: 0, evening: 0, night: 0 };

    habits.forEach((h) => {
      (h.habit_logs || []).forEach((log: any) => {
        if (!log?.completed_at) return;
        const key = toDateKey(log.completed_at);
        if (key) {
          habitDoneByDate[key] = (habitDoneByDate[key] || 0) + 1;
          if (key >= cutoffKey) {
            xpEarnedInRange += Number(log.xp_earned) || Number(h.xp_per_complete) || 10;
          }
        }
        const dt = new Date(log.completed_at);
        if (!Number.isNaN(dt.getTime())) {
          const hr = dt.getHours();
          if (hr >= 5 && hr < 12) hourBuckets.morning += 1;
          else if (hr >= 12 && hr < 17) hourBuckets.afternoon += 1;
          else if (hr >= 17 && hr < 22) hourBuckets.evening += 1;
          else hourBuckets.night += 1;
        }
      });
    });

    tasks.forEach((t) => {
      if (t.status === 'done' || t.status === 'completed') {
        const hr = parseHour(t.scheduled_time || t.start_time);
        if (hr !== null) {
          if (hr >= 5 && hr < 12) hourBuckets.morning += 1;
          else if (hr >= 12 && hr < 17) hourBuckets.afternoon += 1;
          else if (hr >= 17 && hr < 22) hourBuckets.evening += 1;
          else hourBuckets.night += 1;
        }
      }
    });

    // Build series data for Recharts
    let chartSeries: { label: string; tasks: number; habits: number; total: number }[] = [];
    if (range === '90d') {
      // Group into 12 weekly buckets
      for (let w = 11; w >= 0; w--) {
        const bucketEnd = subDays(today, w * 7);
        const bucketStart = subDays(bucketEnd, 6);
        let tSum = 0;
        let hSum = 0;
        for (let d = 0; d < 7; d++) {
          const k = format(subDays(bucketEnd, d), 'yyyy-MM-dd');
          tSum += taskDoneByDate[k] || 0;
          hSum += habitDoneByDate[k] || 0;
        }
        chartSeries.push({
          label: format(bucketStart, 'd MMM', { locale }),
          tasks: tSum,
          habits: hSum,
          total: tSum + hSum,
        });
      }
    } else {
      for (let i = rangeDays - 1; i >= 0; i--) {
        const dt = subDays(today, i);
        const k = format(dt, 'yyyy-MM-dd');
        const tCount = taskDoneByDate[k] || 0;
        const hCount = habitDoneByDate[k] || 0;
        chartSeries.push({
          label: range === '7d' ? format(dt, 'EEE', { locale }) : format(dt, 'd/M'),
          tasks: tCount,
          habits: hCount,
          total: tCount + hCount,
        });
      }
    }

    // Weekday breakdown (Best / Opportunity day)
    const weekdayTotals = [0, 0, 0, 0, 0, 0, 0];
    Object.entries(taskDoneByDate).forEach(([k, val]) => {
      if (k >= cutoffKey) {
        const dt = new Date(`${k}T12:00:00`);
        if (!Number.isNaN(dt.getTime())) weekdayTotals[dt.getDay()] += val;
      }
    });
    Object.entries(habitDoneByDate).forEach(([k, val]) => {
      if (k >= cutoffKey) {
        const dt = new Date(`${k}T12:00:00`);
        if (!Number.isNaN(dt.getTime())) weekdayTotals[dt.getDay()] += val;
      }
    });

    const totalWeekdayActivity = weekdayTotals.reduce((a, b) => a + b, 0);
    let bestDayIdx = 0;
    let weakDayIdx = 0;
    for (let i = 1; i < 7; i++) {
      if (weekdayTotals[i] > weekdayTotals[bestDayIdx]) bestDayIdx = i;
      if (weekdayTotals[i] < weekdayTotals[weakDayIdx]) weakDayIdx = i;
    }

    const bestDayLabel =
      totalWeekdayActivity > 0
        ? (isAr ? WEEKDAY_NAMES_AR[bestDayIdx] : WEEKDAY_NAMES_EN[bestDayIdx])
        : isAr ? 'لا يوجد بعد' : 'Not enough data';
    const weakDayLabel =
      totalWeekdayActivity > 0
        ? (isAr ? WEEKDAY_NAMES_AR[weakDayIdx] : WEEKDAY_NAMES_EN[weakDayIdx])
        : isAr ? 'لا يوجد بعد' : 'Not enough data';

    const peakEntry = Object.entries(hourBuckets).sort((a, b) => b[1] - a[1])[0];
    const peakKey = peakEntry && peakEntry[1] > 0 ? peakEntry[0] : 'morning';
    const peakLabelMap: Record<string, { label: string; window: string }> = {
      morning: { label: isAr ? 'الصباح' : 'Morning', window: isAr ? '5 ص – 12 م' : '5 AM – 12 PM' },
      afternoon: { label: isAr ? 'الظهيرة' : 'Afternoon', window: isAr ? '12 م – 5 م' : '12 PM – 5 PM' },
      evening: { label: isAr ? 'المساء' : 'Evening', window: isAr ? '5 م – 10 م' : '5 PM – 10 PM' },
      night: { label: isAr ? 'الليل' : 'Night', window: isAr ? '10 م – 5 ص' : '10 PM – 5 AM' },
    };

    // Category balance from real tasks + habits
    const catMap: Record<string, { total: number; done: number }> = {};
    const addCat = (rawCat: string | null | undefined, done: boolean) => {
      const cat = String(rawCat || 'general').trim().toLowerCase();
      if (!catMap[cat]) catMap[cat] = { total: 0, done: 0 };
      catMap[cat].total += 1;
      if (done) catMap[cat].done += 1;
    };
    tasks.forEach((t) => addCat(t.category || t.priority, t.status === 'done' || t.status === 'completed'));
    habits.forEach((h) => addCat(h.category, Boolean(h.completed_today)));

    const categoryRows = Object.entries(catMap)
      .map(([name, stats]) => ({
        name: name.charAt(0).toUpperCase() + name.slice(1),
        pct: Math.round((stats.done / Math.max(1, stats.total)) * 100),
        done: stats.done,
        total: stats.total,
      }))
      .sort((a, b) => b.total - a.total)
      .slice(0, 6);

    // Consistency heatmap (16 weeks)
    const weeks = 16;
    const totalHeatDays = weeks * 7;
    const heatmapCols: { date: string; count: number }[][] = [];
    for (let w = 0; w < weeks; w++) {
      const col: { date: string; count: number }[] = [];
      for (let d = 0; d < 7; d++) {
        const ago = totalHeatDays - 1 - (w * 7 + d);
        const key = format(subDays(today, ago), 'yyyy-MM-dd');
        col.push({ date: key, count: (taskDoneByDate[key] || 0) + (habitDoneByDate[key] || 0) });
      }
      heatmapCols.push(col);
    }

    // Trackers summary in range
    const trackersInRange = trackers.filter((tr) => tr.date >= cutoffKey);
    const waterRows = trackersInRange.filter((tr) => tr.water_glasses > 0);
    const avgWater =
      waterRows.length > 0
        ? (waterRows.reduce((s, r) => s + r.water_glasses, 0) / waterRows.length).toFixed(1)
        : '0';
    const avgWaterGoal = waterRows[0]?.water_goal || 8;

    const sleepRows = trackersInRange.filter((tr) => tr.sleep_hours !== null && tr.sleep_hours > 0);
    const avgSleep =
      sleepRows.length > 0
        ? (sleepRows.reduce((s, r) => s + (r.sleep_hours || 0), 0) / sleepRows.length).toFixed(1)
        : '0';

    const moodCounts: Record<string, number> = { rough: 0, low: 0, okay: 0, good: 0, great: 0 };
    trackersInRange.forEach((tr) => {
      if (tr.mood && tr.mood in moodCounts) moodCounts[tr.mood] += 1;
    });
    const totalMoodLogs = Object.values(moodCounts).reduce((a, b) => a + b, 0);

    // Streak calculation (prefers user_xp streak, falls back to habit_logs streak)
    let activeStreak = Number(xpData?.current_streak || 0);
    if (activeStreak === 0) {
      for (let i = 0; i < 60; i++) {
        const k = format(subDays(today, i), 'yyyy-MM-dd');
        if ((habitDoneByDate[k] || 0) + (taskDoneByDate[k] || 0) > 0) activeStreak += 1;
        else if (i > 0) break;
      }
    }

    const totalLoggedDaysInRange = new Set([
      ...Object.entries(taskDoneByDate)
        .filter(([k, v]) => k >= cutoffKey && v > 0)
        .map(([k]) => k),
      ...Object.entries(habitDoneByDate)
        .filter(([k, v]) => k >= cutoffKey && v > 0)
        .map(([k]) => k),
    ]).size;

    const lastActiveDate = [...Object.keys(taskDoneByDate), ...Object.keys(habitDoneByDate)].sort().pop();
    const daysSinceActive = lastActiveDate ? differenceInCalendarDays(today, new Date(`${lastActiveDate}T12:00:00`)) : null;

    return {
      completionRate,
      completedTasksCount: completedTasks.length,
      totalTasksCount: activeTasksPool.length,
      activeStreak,
      xpEarnedInRange,
      chartSeries,
      bestDayLabel,
      weakDayLabel,
      totalWeekdayActivity,
      peakInfo: peakLabelMap[peakKey],
      hasPeakData: Boolean(peakEntry && peakEntry[1] > 0),
      categoryRows,
      heatmapCols,
      avgWater,
      avgWaterGoal,
      avgSleep,
      moodCounts,
      totalMoodLogs,
      totalLoggedDaysInRange,
      daysSinceActive,
    };
  }, [tasks, habits, trackers, xpData, range, rangeDays, isAr, locale]);

  const [hoveredHeat, setHoveredHeat] = useState<{ date: string; count: number } | null>(null);
  const loading = tasksLoading || habitsLoading || goalsLoading;

  const moodHeatmapRamps: Record<string, { light: string[]; dark: string[]; habitLight: string; habitDark: string }> = {
    'mood-1': {
      light: ['#ebe4d8', '#dccab3', '#c8aa86', '#ab8359', '#8f6b47'],
      dark: ['#2f2822', '#4f3d2d', '#73563c', '#9c7550', '#c89b6d'],
      habitLight: '#648369',
      habitDark: '#87b58f',
    },
    'mood-2': {
      light: ['#f2e8e6', '#ecc7ca', '#dea0a6', '#ce7b84', '#b45662'],
      dark: ['#312924', '#5c3c3f', '#855157', '#b06972', '#d88892'],
      habitLight: '#6d9b72',
      habitDark: '#88bd92',
    },
  };
  const activeRamp = moodHeatmapRamps[moodPreset] || moodHeatmapRamps['mood-2'];
  const taskBarColor = isMood ? palette.accent : '#7C5CFC';
  const habitBarColor = isMood ? (isDark ? activeRamp.habitDark : activeRamp.habitLight) : '#10b981';
  const gridStroke = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.07)';
  const axisColor = isDark ? '#b4a999' : '#6f655c';

  const heatCellColor = (count: number) => {
    if (isMood) {
      const ramp = isDark ? activeRamp.dark : activeRamp.light;
      if (count === 0) return ramp[0];
      if (count === 1) return ramp[1];
      if (count === 2) return ramp[2];
      if (count <= 4) return ramp[3];
      return ramp[4];
    }
    if (isDark) {
      if (count === 0) return 'rgba(255,255,255,0.05)';
      if (count === 1) return 'rgba(124,92,252,0.35)';
      if (count === 2) return 'rgba(124,92,252,0.55)';
      if (count <= 4) return 'rgba(124,92,252,0.78)';
      return '#7C5CFC';
    }
    if (count === 0) return '#eef0f4';
    if (count === 1) return '#d6ccfb';
    if (count === 2) return '#b5a2f8';
    if (count <= 4) return '#957af6';
    return '#7C5CFC';
  };

  return (
    <div className="space-y-6 pb-16 animate-in fade-in duration-500">
      {/* Header + Interactive Range Switcher */}
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className={`${titleFont} text-3xl sm:text-4xl font-semibold ${palette.ink} tracking-tight leading-none`}>
            {isAr ? 'التحليلات والإنجازات' : 'Insights'}
          </h1>
          <p className={`text-sm ${palette.muted} mt-2`}>
            {isAr
              ? `بيانات حية من مهامك وعاداتك وأهدافك · ${analytics.totalLoggedDaysInRange} يوم نشاط في الفترة`
              : `Live from your tasks, habits, goals & logs · ${analytics.totalLoggedDaysInRange} active days`}
          </p>
        </div>

        <div
          className={`inline-flex items-center p-1 rounded-2xl border ${palette.border} ${palette.surface} self-start sm:self-auto`}
        >
          {(
            [
              { id: '7d', label: isAr ? '٧ أيام' : '7D' },
              { id: '30d', label: isAr ? '٣٠ يوم' : '30D' },
              { id: '90d', label: isAr ? '٩٠ يوم' : '90D' },
            ] as const
          ).map((item) => {
            const active = range === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setRange(item.id)}
                className={`px-4 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer tabular-nums ${
                  active
                    ? 'bg-accent text-white shadow-sm'
                    : `${palette.muted} hover:opacity-100`
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </header>

      {/* Row 1: 3 Signature Visual Cards (matching screenshot 1) */}
      <div className={`grid grid-cols-1 lg:grid-cols-3 gap-5 transition-opacity ${loading ? 'opacity-70' : 'opacity-100'}`}>
        <MomentumRingCard
          completionRate={analytics.completionRate}
          completedCount={analytics.completedTasksCount}
          totalCount={analytics.totalTasksCount}
          streakDays={analytics.activeStreak}
          periodLabel={periodLabel}
          xpEarned={analytics.xpEarnedInRange}
          palette={palette}
          isAr={isAr}
        />

        <GoalsInsightCard goals={goals} palette={palette} isAr={isAr} />

        <ReadingInsightCard books={books} yearlyGoal={24} palette={palette} isAr={isAr} />
      </div>

      {/* Row 2: Habits Today Grid (matching screenshot 2) */}
      <HabitsTodayCard habits={habits} palette={palette} isAr={isAr} />

      {/* Row 3: Dynamic Activity Chart + Real Derived Rhythm Stats */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section
          className={`lg:col-span-8 rounded-[26px] ${palette.surface} border ${palette.border} p-5 sm:p-6 shadow-[0_4px_20px_-10px_rgba(74,61,46,0.12)] flex flex-col gap-5`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className={`${titleFont} text-xl font-semibold ${palette.ink} leading-tight`}>
                {isAr ? 'النشاط اليومي' : 'Activity over time'}
              </h2>
              <p className={`text-xs ${palette.muted} mt-0.5`}>
                {isAr ? 'المهام والعادات المنجزة فعلياً' : 'Completed tasks & habit check-ins'} · {periodLabel}
              </p>
            </div>

            <div className="flex items-center gap-3">
              <div className="hidden sm:flex items-center gap-3 text-[11px] font-medium">
                <span className={`inline-flex items-center gap-1.5 ${palette.muted}`}>
                  <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: taskBarColor }} />
                  {isAr ? 'المهام' : 'Tasks'}
                </span>
                <span className={`inline-flex items-center gap-1.5 ${palette.muted}`}>
                  <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: habitBarColor }} />
                  {isAr ? 'العادات' : 'Habits'}
                </span>
              </div>

              <div className={`inline-flex items-center p-0.5 rounded-xl border ${palette.border}`}>
                <button
                  type="button"
                  onClick={() => setChartView('bars')}
                  title={isAr ? 'أعمدة' : 'Bars'}
                  className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                    chartView === 'bars'
                      ? 'bg-[#efe3e4] dark:bg-[#3b312b] text-[#b85b67] dark:text-[#f3ece1]'
                      : `${palette.muted}`
                  }`}
                >
                  <BarChart3 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setChartView('trend')}
                  title={isAr ? 'منحنى' : 'Trend'}
                  className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                    chartView === 'trend'
                      ? 'bg-[#efe3e4] dark:bg-[#3b312b] text-[#b85b67] dark:text-[#f3ece1]'
                      : `${palette.muted}`
                  }`}
                >
                  <TrendingUp className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              {chartView === 'bars' ? (
                <BarChart data={analytics.chartSeries} margin={{ top: 8, right: 6, left: -24, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={gridStroke} />
                  <XAxis
                    dataKey="label"
                    stroke={axisColor}
                    fontSize={11}
                    tickLine={false}
                    axisLine={false}
                    interval={range === '30d' ? 4 : 0}
                  />
                  <YAxis stroke={axisColor} fontSize={11} tickLine={false} axisLine={false} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'var(--bg-card)',
                      borderColor: 'var(--border)',
                      borderRadius: '14px',
                      color: 'var(--text-primary)',
                      fontSize: '12px',
                    }}
                  />
                  <Bar
                    dataKey="tasks"
                    name={isAr ? 'المهام' : 'Tasks'}
                    stackId="a"
                    fill={taskBarColor}
                    radius={[0, 0, 6, 6]}
                  />
                  <Bar
                    dataKey="habits"
                    name={isAr ? 'العادات' : 'Habits'}
                    stackId="a"
                    fill={habitBarColor}
                    radius={[6, 6, 0, 0]}
                  />
                </BarChart>
              ) : (
                <AreaChart data={analytics.chartSeries} margin={{ top: 8, right: 6, left: -24, bottom: 0 }}>
                  <defs>
                    <linearGradient id="insTasksGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={taskBarColor} stopOpacity={0.32} />
                      <stop offset="95%" stopColor={taskBarColor} stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="insHabitsGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={habitBarColor} stopOpacity={0.32} />
                      <stop offset="95%" stopColor={habitBarColor} stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={gridStroke} />
                  <XAxis
                    dataKey="label"
                    stroke={axisColor}
                    fontSize={11}
                    tickLine={false}
                    axisLine={false}
                    interval={range === '30d' ? 4 : 0}
                  />
                  <YAxis stroke={axisColor} fontSize={11} tickLine={false} axisLine={false} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'var(--bg-card)',
                      borderColor: 'var(--border)',
                      borderRadius: '14px',
                      color: 'var(--text-primary)',
                      fontSize: '12px',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="tasks"
                    name={isAr ? 'المهام' : 'Tasks'}
                    stroke={taskBarColor}
                    strokeWidth={2.5}
                    fill="url(#insTasksGrad)"
                  />
                  <Area
                    type="monotone"
                    dataKey="habits"
                    name={isAr ? 'العادات' : 'Habits'}
                    stroke={habitBarColor}
                    strokeWidth={2.5}
                    fill="url(#insHabitsGrad)"
                  />
                </AreaChart>
              )}
            </ResponsiveContainer>
          </div>
        </section>

        {/* Right: Real Rhythm Highlights */}
        <section
          className={`lg:col-span-4 rounded-[26px] ${palette.surface} border ${palette.border} p-5 sm:p-6 shadow-[0_4px_20px_-10px_rgba(74,61,46,0.12)] flex flex-col justify-between gap-4`}
        >
          <div>
            <h2 className={`${titleFont} text-xl font-semibold ${palette.ink} leading-tight`}>
              {isAr ? 'إيقاعك الحقيقي' : 'Your rhythm'}
            </h2>
            <p className={`text-xs ${palette.muted} mt-0.5`}>
              {isAr ? 'محسوبة مباشرة من سجلاتك' : 'Computed directly from your logs'}
            </p>
          </div>

          <div className="space-y-3 my-auto">
            <div className="flex items-center gap-3.5 p-3.5 rounded-2xl bg-[#f1f5ef] dark:bg-[#222d24]">
              <div className="w-9 h-9 rounded-xl bg-[#6d9b72] text-white flex items-center justify-center shrink-0">
                <Trophy className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-[#5c6d5f] dark:text-[#9eb5a1]">
                  {isAr ? 'أفضل يوم' : 'Best day'}
                </p>
                <p className={`text-sm font-bold ${palette.ink} truncate`}>
                  {analytics.bestDayLabel}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3.5 p-3.5 rounded-2xl bg-[#faf1f2] dark:bg-[#302426]">
              <div className="w-9 h-9 rounded-xl bg-[#c97b84] text-white flex items-center justify-center shrink-0">
                <AlertCircle className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-[#7b5c60] dark:text-[#c7a1a6]">
                  {isAr ? 'يوم قابل للتحسين' : 'Opportunity day'}
                </p>
                <p className={`text-sm font-bold ${palette.ink} truncate`}>
                  {analytics.weakDayLabel}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3.5 p-3.5 rounded-2xl bg-[#fcf5ec] dark:bg-[#312820]">
              <div className="w-9 h-9 rounded-xl bg-[#d9985e] text-white flex items-center justify-center shrink-0">
                <Clock className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-[#7a6450] dark:text-[#cbb39c]">
                  {isAr ? 'وقت ذروة النشاط' : 'Peak window'}
                </p>
                <p className={`text-sm font-bold ${palette.ink} truncate`}>
                  {analytics.hasPeakData
                    ? `${analytics.peakInfo.label} · ${analytics.peakInfo.window}`
                    : isAr ? 'لسه ما فيش أوقات مسجلة' : 'No timestamps yet'}
                </p>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Row 4: Category Balance + Wellness Trackers Snapshot */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section
          className={`lg:col-span-6 rounded-[26px] ${palette.surface} border ${palette.border} p-5 sm:p-6 shadow-[0_4px_20px_-10px_rgba(74,61,46,0.12)] flex flex-col gap-4`}
        >
          <div className="flex items-center gap-3">
            <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${palette.iconBg}`}>
              <Layers className="w-4.5 h-4.5" />
            </div>
            <div>
              <h2 className={`${titleFont} text-xl font-semibold ${palette.ink} leading-tight`}>
                {isAr ? 'توزيع الفئات' : 'Category balance'}
              </h2>
              <p className={`text-xs ${palette.muted}`}>
                {isAr ? 'نسبة إنجازك في كل مجال' : 'Completion rate across your categories'}
              </p>
            </div>
          </div>

          {analytics.categoryRows.length === 0 ? (
            <div className={`py-8 text-center text-xs ${palette.muted}`}>
              {isAr ? 'أضف مهام أو عادات مصنفة لعرض التوازن.' : 'Add tasks or habits to see your balance.'}
            </div>
          ) : (
            <div className="space-y-3.5 my-auto">
              {analytics.categoryRows.map((row, idx) => {
                const colors = ['#c46874', '#6d9b72', '#d9985e', '#8e7ec2', '#5b90d1', '#b5925d'];
                const color = colors[idx % colors.length];
                return (
                  <div key={row.name} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className={`font-semibold ${palette.ink}`}>{row.name}</span>
                      <span className={`${palette.muted} tabular-nums`}>
                        {row.done}/{row.total} · {row.pct}%
                      </span>
                    </div>
                    <div
                      className="h-2.5 w-full rounded-full overflow-hidden"
                      style={{ backgroundColor: palette.track }}
                    >
                      <motion.div
                        className="h-full rounded-full"
                        style={{ backgroundColor: color }}
                        initial={{ width: 0 }}
                        animate={{ width: `${Math.max(row.pct > 0 ? 5 : 0, row.pct)}%` }}
                        transition={{ duration: 0.7, ease: 'easeOut' }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section
          className={`lg:col-span-6 rounded-[26px] ${palette.surface} border ${palette.border} p-5 sm:p-6 shadow-[0_4px_20px_-10px_rgba(74,61,46,0.12)] flex flex-col gap-5`}
        >
          <div className="flex items-center gap-3">
            <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${palette.iconBg}`}>
              <CoachIdeaIcon size={18} />
            </div>
            <div>
              <h2 className={`${titleFont} text-xl font-semibold ${palette.ink} leading-tight`}>
                {isAr ? 'الماء والنوم والمزاج' : 'Daily wellness'}
              </h2>
              <p className={`text-xs ${palette.muted}`}>
                {isAr ? `متوسطات ${periodLabel}` : `Averages across ${periodLabel.toLowerCase()}`}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3.5">
            <div className="rounded-2xl p-4 bg-[#edf4fc] dark:bg-[#202b38]">
              <div className="flex items-center gap-2 text-[#4c7bae] dark:text-[#89b6e6] mb-2">
                <Droplets className="w-4 h-4" />
                <span className="text-xs font-semibold">{isAr ? 'الماء' : 'Water'}</span>
              </div>
              <p className={`text-2xl font-bold ${palette.ink} tabular-nums`}>
                {analytics.avgWater}
                <span className={`text-xs font-normal ${palette.muted} ms-1`}>/ {analytics.avgWaterGoal}</span>
              </p>
              <p className={`text-[11px] ${palette.muted} mt-1`}>
                {isAr ? 'كوب يومياً بالمتوسط' : 'glasses per day avg'}
              </p>
            </div>

            <div className="rounded-2xl p-4 bg-[#f4f1fa] dark:bg-[#282536]">
              <div className="flex items-center gap-2 text-[#7a69b0] dark:text-[#b4a7e3] mb-2">
                <Moon className="w-4 h-4" />
                <span className="text-xs font-semibold">{isAr ? 'النوم' : 'Sleep'}</span>
              </div>
              <p className={`text-2xl font-bold ${palette.ink} tabular-nums`}>
                {analytics.avgSleep}
                <span className={`text-xs font-normal ${palette.muted} ms-1`}>{isAr ? 'ساعة' : 'hrs'}</span>
              </p>
              <p className={`text-[11px] ${palette.muted} mt-1`}>
                {isAr ? 'متوسط ساعات النوم' : 'average nightly rest'}
              </p>
            </div>
          </div>

          {/* Mood distribution */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className={`inline-flex items-center gap-1.5 font-semibold ${palette.ink}`}>
                <Smile className="w-3.5 h-3.5" style={{ color: palette.accent }} />
                {isAr ? 'توزيع المزاج' : 'Mood check-ins'}
              </span>
              <span className={`${palette.muted} tabular-nums`}>
                {analytics.totalMoodLogs} {isAr ? 'تسجيل' : 'logged'}
              </span>
            </div>

            <div className="grid grid-cols-5 gap-2">
              {MOOD_META.map((m) => {
                const count = analytics.moodCounts[m.id] || 0;
                const pct = analytics.totalMoodLogs > 0 ? Math.round((count / analytics.totalMoodLogs) * 100) : 0;
                return (
                  <div key={m.id} className="flex flex-col items-center gap-1.5">
                    <div
                      className="w-full h-14 rounded-xl flex items-end overflow-hidden p-1"
                      style={{ backgroundColor: palette.track }}
                    >
                      <motion.div
                        className="w-full rounded-lg"
                        style={{ backgroundColor: m.color }}
                        initial={{ height: '0%' }}
                        animate={{ height: `${count > 0 ? Math.max(18, pct) : 0}%` }}
                        transition={{ duration: 0.6 }}
                      />
                    </div>
                    <span className={`text-[10.5px] font-medium ${palette.muted}`}>
                      {isAr ? m.ar : m.en}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </div>

      {/* Row 5: Real 16-Week Consistency Heatmap */}
      <section
        className={`rounded-[26px] ${palette.surface} border ${palette.border} p-5 sm:p-6 shadow-[0_4px_20px_-10px_rgba(74,61,46,0.12)]`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div className="flex items-baseline gap-2.5">
            <h2 className={`${titleFont} text-xl font-semibold ${palette.ink}`}>
              {isAr ? 'الاستمرارية' : 'Consistency'}
            </h2>
            <span className={`text-xs ${palette.muted}`}>
              {isAr ? 'آخر ١٦ أسبوعاً' : 'last 16 weeks'}
            </span>
          </div>
          <span className={`text-xs font-medium ${palette.muted} min-h-[18px] tabular-nums`}>
            {hoveredHeat
              ? `${hoveredHeat.date} · ${hoveredHeat.count} ${isAr ? 'إنجازات' : 'completed'}`
              : analytics.daysSinceActive !== null
                ? isAr
                  ? `آخر نشاط قبل ${analytics.daysSinceActive} يوم`
                  : analytics.daysSinceActive === 0
                    ? 'Active today'
                    : `Last active ${analytics.daysSinceActive}d ago`
                : ''}
          </span>
        </div>

        <div className="overflow-x-auto no-scrollbar pb-1">
          <div className="flex gap-[5px] min-w-[540px]">
            {analytics.heatmapCols.map((col, wIdx) => (
              <div key={wIdx} className="flex flex-col gap-[5px] flex-1">
                {col.map((cell) => (
                  <div
                    key={cell.date}
                    onMouseEnter={() => setHoveredHeat(cell)}
                    onMouseLeave={() => setHoveredHeat(null)}
                    className="aspect-square rounded-[5px] transition-transform hover:scale-125 cursor-default"
                    style={{ backgroundColor: heatCellColor(cell.count) }}
                  />
                ))}
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};
