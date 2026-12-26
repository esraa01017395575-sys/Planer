import React, { useState, useEffect, useMemo } from 'react';
import { motion } from 'framer-motion';
import { Flame, Play, Square } from 'lucide-react';
import { format, subDays } from 'date-fns';
import { useAppContext } from '../../context/AppContext';
import { AccentStarIcon } from '../ui/CoachIcons';

/* ================= ORCHARD CARD ================= */
export const OrchardCard: React.FC<{
  level: number;
  currentXp: number;
  nextLevelXp: number;
  streakDays: number;
  xpToday: number;
  bloomedCount: number;
}> = ({ level, currentXp, nextLevelXp, streakDays, xpToday, bloomedCount }) => {
  const { language, mode } = useAppContext();
  const isAr = language === 'ar';
  const isDark = mode === 'dark';
  const remaining = Math.max(0, nextLevelXp - currentXp);
  const progress = Math.min(1, currentXp / Math.max(1, nextLevelXp));

  const stageLabel =
    level >= 10
      ? isAr ? 'غابة مزهرة' : 'Forest'
      : level >= 6
        ? isAr ? 'بستان' : 'Orchard'
        : level >= 3
          ? isAr ? 'شجرة نامية' : 'Sapling'
          : isAr ? 'بذرة' : 'Sprout';

  return (
    <section className="mood-card p-5 sm:p-6 flex flex-col justify-between min-h-[260px] overflow-hidden min-w-0">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="mood-serif text-xl font-medium text-[#2d261e] dark:text-[#f3ece1] leading-none">
            {isAr ? 'البستان' : 'Orchard'}
          </h2>
          <p className="text-[11px] text-[#7b6e5e] dark:text-[#b4a999] mt-1 tabular-nums">
            {isAr
              ? `المستوى ${level} · متبقي ${remaining} نقطة`
              : `Level ${level}, ${remaining} XP until ${stageLabel}`}
          </p>
        </div>
        <div className="flex items-center gap-2 text-[11px] font-semibold text-[#5e5143] dark:text-[#d8cec0] tabular-nums">
          <span className="inline-flex items-center gap-0.5">
            <Flame className="w-3.5 h-3.5 text-[#c97c4b] dark:text-[#e39662]" />
            {streakDays}
          </span>
          <span className="inline-flex items-center gap-0.5">
            <AccentStarIcon size={14} className="text-[#8a80bc] dark:text-[#b0a6e0]" />
            {bloomedCount}
          </span>
        </div>
      </div>

      {/* Growing Blooming Tree SVG */}
      <div className="flex items-center justify-center my-2">
        <svg viewBox="0 0 220 150" className="w-full max-w-[210px] h-[140px]" aria-hidden="true">
          <ellipse cx="110" cy="140" rx="88" ry="11" fill={isDark ? '#324230' : '#c7d8b9'} />
          {/* Trunk & Branches */}
          <path d="M104 140 Q107 108 106 86 Q102 68 88 54" stroke="#7d5c42" strokeWidth="10" strokeLinecap="round" fill="none" />
          <path d="M116 140 Q113 108 114 88 Q119 66 136 52" stroke="#7d5c42" strokeWidth="9" strokeLinecap="round" fill="none" />
          <path d="M110 100 L110 48" stroke="#7d5c42" strokeWidth="7" strokeLinecap="round" />
          {/* Canopy Foliage */}
          <circle cx="80" cy="54" r={22 + progress * 4} fill={isDark ? '#58784e' : '#88aa7a'} opacity="0.92" />
          <circle cx="140" cy="54" r={22 + progress * 4} fill={isDark ? '#4d6c44' : '#7a9e6d'} opacity="0.92" />
          <circle cx="110" cy="40" r={28 + progress * 5} fill={isDark ? '#648559' : '#95b787'} opacity="0.95" />
          <circle cx="112" cy="64" r="24" fill={isDark ? '#54734b' : '#82a575'} opacity="0.9" />
          {/* Blossoms */}
          {[
            [74, 48], [96, 30], [118, 26], [138, 44], [126, 62], [90, 62], [110, 48], [148, 56],
          ].map(([cx, cy], i) => (
            <g key={i} opacity={i <= Math.max(2, Math.floor(progress * 8)) ? 1 : 0.25}>
              <circle cx={cx} cy={cy} r="5" fill="#f3bfd0" />
              <circle cx={cx} cy={cy} r="1.8" fill="#fbe7a3" />
            </g>
          ))}
        </svg>
      </div>

      <div className="space-y-2">
        <div className="h-1.5 bg-[#e8e1d4] dark:bg-[#383028] rounded-full overflow-hidden">
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: `${Math.max(8, progress * 100)}%` }}
            className="h-full bg-[#6f9671] dark:bg-[#8ab58c] rounded-full"
          />
        </div>
        <div className="text-[11px] font-medium text-[#7b6e5e] dark:text-[#b4a999] text-center tabular-nums">
          {isAr ? `${xpToday} نقطة مكتسبة اليوم` : `${xpToday} earned today`}
        </div>
      </div>
    </section>
  );
};

/* ================= BREATHE CARD ================= */
export const BreatheCard: React.FC = () => {
  const { language, mode } = useAppContext();
  const isAr = language === 'ar';
  const isDark = mode === 'dark';
  const [minutes, setMinutes] = useState(1);
  const [running, setRunning] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(60);
  const [phase, setPhase] = useState<'inhale' | 'hold' | 'exhale'>('inhale');

  useEffect(() => {
    if (!running) {
      setSecondsLeft(minutes * 60);
      setPhase('inhale');
      return;
    }
    let elapsed = 0;
    const timer = setInterval(() => {
      elapsed += 1;
      const cycle = elapsed % 12;
      if (cycle < 4) setPhase('inhale');
      else if (cycle < 8) setPhase('hold');
      else setPhase('exhale');

      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          return minutes * 60;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [running, minutes]);

  const phaseText = !running
    ? isAr ? 'ابدأ' : 'Begin'
    : phase === 'inhale'
      ? isAr ? 'شهيق' : 'Inhale'
      : phase === 'hold'
        ? isAr ? 'اثبت' : 'Hold'
        : isAr ? 'زفير' : 'Exhale';

  const scale = !running ? 1 : phase === 'inhale' ? 1.24 : phase === 'hold' ? 1.24 : 0.88;

  return (
    <section
      className="rounded-[22px] p-5 sm:p-6 border border-[#c8dcd2] dark:border-[#344943] flex flex-col justify-between min-h-[260px]"
      style={{
        background: isDark
          ? 'linear-gradient(155deg, #1d2b27 0%, #1d2930 100%)'
          : 'linear-gradient(155deg, #e5f1ea 0%, #dfecf0 100%)',
      }}
    >
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="mood-serif text-xl font-medium text-[#24322b] dark:text-[#e3f0ea]">
          {isAr ? 'تنفّس' : 'Breathe'}
        </h2>
        <span className="text-[11px] text-[#556f64] dark:text-[#98b5aa] tabular-nums">
          {running
            ? `${Math.floor(secondsLeft / 60)}:${String(secondsLeft % 60).padStart(2, '0')}`
            : isAr ? 'دقيقة واحدة تكفي' : 'A minute is enough'}
        </span>
      </div>

      {/* Concentric Breathing Petals */}
      <button
        type="button"
        onClick={() => setRunning((r) => !r)}
        className="relative flex items-center justify-center my-2 h-[142px] cursor-pointer group"
        aria-label={running ? 'Stop breathing timer' : 'Start breathing timer'}
      >
        {[0, 45, 90, 135].map((rot, idx) => (
          <motion.span
            key={rot}
            animate={{ scale, rotate: rot + (running ? 18 : 0) }}
            transition={{ duration: running ? 3.8 : 0.6, ease: 'easeInOut' }}
            className="absolute w-24 h-24 rounded-[42%] opacity-45 dark:opacity-35"
            style={{ backgroundColor: idx % 2 === 0 ? '#8bc2a8' : '#8cb9d1' }}
          />
        ))}
        <span className="relative z-10 mood-serif text-lg font-medium text-[#24352f] dark:text-[#edf6f2] flex items-center gap-1.5">
          {running ? <Square className="w-3 h-3 fill-current opacity-60" /> : <Play className="w-3 h-3 fill-current opacity-0 group-hover:opacity-60 transition-opacity" />}
          <span>{phaseText}</span>
        </span>
      </button>

      {/* Duration Segmented Buttons */}
      <div className="grid grid-cols-4 gap-1.5">
        {[1, 3, 5, 10].map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => {
              setMinutes(m);
              setRunning(false);
              setSecondsLeft(m * 60);
            }}
            className={`py-1.5 rounded-full text-[11px] font-semibold transition-all cursor-pointer tabular-nums ${
              minutes === m
                ? 'bg-[#2d261e] text-[#fcfaf5] dark:bg-[#c89b6d] dark:text-[#1c1712]'
                : 'bg-[#fcfaf5]/75 text-[#495f56] hover:bg-[#fcfaf5] dark:bg-white/10 dark:text-[#b9cfc6] dark:hover:bg-white/18'
            }`}
          >
            {m} {isAr ? 'د' : 'min'}
          </button>
        ))}
      </div>
    </section>
  );
};

/* ================= LIFE BALANCE CARD ================= */
export const LifeBalanceCard: React.FC<{ habits: any[]; tasks: any[] }> = ({ habits, tasks }) => {
  const { language, mode } = useAppContext();
  const isAr = language === 'ar';
  const isDark = mode === 'dark';

  const metrics = useMemo(() => {
    const scoreByCategories = (cats: string[], fallback: number) => {
      const hMatch = habits.filter((h) => cats.includes(String(h.category || '').toLowerCase()));
      const tMatch = tasks.filter((t) => cats.includes(String(t.category || '').toLowerCase()));
      const total = hMatch.length + tMatch.length;
      if (total === 0) return fallback;
      const done =
        hMatch.filter((h) => h.completed_today).length +
        tMatch.filter((t) => t.status === 'done').length;
      return Math.round((done / total) * 100);
    };

    const body = scoreByCategories(['health', 'fitness', 'body', 'sleep'], 68);
    const mind = scoreByCategories(['learning', 'mindfulness', 'mind', 'spiritual', 'reading'], 42);
    const life = scoreByCategories(['work', 'productivity', 'social', 'personal', 'life', 'finance'], 58);
    const overall = Math.round((body + mind + life) / 3);
    return { body, mind, life, overall };
  }, [habits, tasks]);

  const rings = [
    { key: 'body', label: isAr ? 'الجسد' : 'Body', value: metrics.body, color: isDark ? '#c89b6d' : '#8f6b47', r: 58 },
    { key: 'mind', label: isAr ? 'الذهن' : 'Mind', value: metrics.mind, color: isDark ? '#d9b377' : '#b5925d', r: 44 },
    { key: 'life', label: isAr ? 'الحياة' : 'Life', value: metrics.life, color: isDark ? '#98a6b8' : '#c9a68b', r: 30 },
  ];

  return (
    <section className="mood-card p-5 sm:p-6 flex flex-col justify-between min-h-[260px] overflow-hidden min-w-0">
      <h2 className="mood-serif text-xl font-medium text-[#2d261e] dark:text-[#f3ece1]">
        {isAr ? 'توازن الحياة' : 'Life balance'}
      </h2>

      <div className="flex flex-col sm:flex-row md:flex-col xl:flex-row items-center justify-center xl:justify-between gap-4 sm:gap-5 md:gap-4 my-auto pt-3 min-w-0 w-full">
        <div className="relative w-[116px] h-[116px] xl:w-[128px] xl:h-[128px] shrink-0">
          <svg viewBox="0 0 140 140" className="w-full h-full -rotate-90">
            {rings.map((ring) => {
              const circ = 2 * Math.PI * ring.r;
              const offset = circ * (1 - Math.min(100, Math.max(4, ring.value)) / 100);
              return (
                <g key={ring.key}>
                  <circle cx="70" cy="70" r={ring.r} fill="none" stroke={isDark ? '#352d25' : '#efe9dc'} strokeWidth="9" />
                  <motion.circle
                    cx="70"
                    cy="70"
                    r={ring.r}
                    fill="none"
                    stroke={ring.color}
                    strokeWidth="9"
                    strokeLinecap="round"
                    strokeDasharray={circ}
                    initial={{ strokeDashoffset: circ }}
                    animate={{ strokeDashoffset: offset }}
                    transition={{ duration: 0.9, ease: 'easeOut' }}
                  />
                </g>
              );
            })}
          </svg>
          <div className="absolute inset-0 flex items-center justify-center">
            <span className="mood-serif text-lg xl:text-xl font-medium text-[#2d261e] dark:text-[#f3ece1] tabular-nums">
              {metrics.overall}%
            </span>
          </div>
        </div>

        <div className="w-full xl:flex-1 min-w-0 space-y-2">
          {rings.map((ring) => (
            <div key={ring.key} className="flex items-center justify-between gap-3 text-xs min-w-0">
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: ring.color }} />
                <span className="text-[#4f4438] dark:text-[#c7bcab] font-medium truncate">{ring.label}</span>
              </div>
              <span className="font-semibold text-[#2d261e] dark:text-[#f3ece1] tabular-nums shrink-0">{ring.value}%</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

/* ================= CONSISTENCY 37-WEEK HEATMAP ================= */
export const ConsistencyHeatmapCard: React.FC<{ habits: any[]; tasks: any[] }> = ({
  habits,
  tasks,
}) => {
  const { language, mode } = useAppContext();
  const isAr = language === 'ar';
  const isDark = mode === 'dark';
  const [hoverInfo, setHoverInfo] = useState<{ date: string; count: number } | null>(null);

  const weeks = 37;
  const daysData = useMemo(() => {
    const counts: Record<string, number> = {};
    habits.forEach((h) => {
      (h.habit_logs || []).forEach((log: any) => {
        if (!log?.completed_at) return;
        const d = String(log.completed_at).split('T')[0];
        counts[d] = (counts[d] || 0) + 1;
      });
    });
    tasks.forEach((t) => {
      if (t.status === 'done' && (t.updated_at || t.due_date)) {
        const d = String(t.updated_at || t.due_date).split('T')[0];
        counts[d] = (counts[d] || 0) + 1;
      }
    });

    const today = new Date();
    const totalDays = weeks * 7;
    const cols: { date: string; count: number }[][] = [];
    for (let w = 0; w < weeks; w++) {
      const col: { date: string; count: number }[] = [];
      for (let d = 0; d < 7; d++) {
        const daysAgo = totalDays - 1 - (w * 7 + d);
        const dt = subDays(today, daysAgo);
        const key = format(dt, 'yyyy-MM-dd');
        col.push({ date: key, count: counts[key] || 0 });
      }
      cols.push(col);
    }
    return cols;
  }, [habits, tasks]);

  const cellColor = (count: number) => {
    if (isDark) {
      if (count === 0) return '#2f2821';
      if (count === 1) return '#594432';
      if (count === 2) return '#7f5e42';
      if (count <= 4) return '#a87d56';
      return '#c89b6d';
    }
    if (count === 0) return '#efe9dc';
    if (count === 1) return '#d8c2ab';
    if (count === 2) return '#c29f7e';
    if (count <= 4) return '#9f7b58';
    return '#745439';
  };

  return (
    <section className="mood-card p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <div className="flex items-baseline gap-2.5">
          <h2 className="mood-serif text-xl font-medium text-[#2d261e] dark:text-[#f3ece1]">
            {isAr ? 'الاستمرارية' : 'Consistency'},
          </h2>
          <span className="text-xs text-[#7b6e5e] dark:text-[#b4a999]">
            {isAr ? `آخر ${weeks} أسبوعاً` : `last ${weeks} weeks`}
          </span>
        </div>

        <div className="text-[11px] font-medium text-[#6d6154] dark:text-[#c7bcab] min-h-[18px] tabular-nums">
          {hoverInfo
            ? `${hoverInfo.date}: ${hoverInfo.count} ${isAr ? 'إنجازات' : 'completed'}`
            : ''}
        </div>
      </div>

      <div className="overflow-x-auto no-scrollbar pb-1">
        <div className="flex gap-[4px] min-w-[680px]">
          {daysData.map((col, wIdx) => (
            <div key={wIdx} className="flex flex-col gap-[4px] flex-1">
              {col.map((cell) => (
                <div
                  key={cell.date}
                  onMouseEnter={() => setHoverInfo(cell)}
                  onMouseLeave={() => setHoverInfo(null)}
                  className="aspect-square rounded-[4px] transition-transform hover:scale-125 cursor-default"
                  style={{ backgroundColor: cellColor(cell.count) }}
                />
              ))}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
