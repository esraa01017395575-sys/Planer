import React, { useMemo } from 'react';
import { Check, ArrowRight, ArrowLeft } from 'lucide-react';
import { Link } from 'wouter';
import { useAppContext } from '../../context/AppContext';
import { formatTime12h } from '../../lib/utils';

interface TopThreeAndScheduleProps {
  tasks: any[];
  onToggleTask: (task: any) => void;
  onEditTask?: (task: any) => void;
}

const parseHourDecimal = (timeStr?: string | null): number | null => {
  if (!timeStr) return null;
  const s = String(timeStr).trim().toLowerCase();
  const ampm = s.match(/^(\d{1,2}):(\d{2})\s*(am|pm)$/);
  if (ampm) {
    let h = parseInt(ampm[1], 10);
    const m = parseInt(ampm[2], 10);
    if (ampm[3] === 'pm' && h < 12) h += 12;
    if (ampm[3] === 'am' && h === 12) h = 0;
    return h + m / 60;
  }
  const parts = s.split(':');
  if (parts.length >= 2) {
    const h = parseInt(parts[0], 10);
    const m = parseInt(parts[1], 10);
    if (!Number.isNaN(h) && !Number.isNaN(m)) return h + m / 60;
  }
  return null;
};

export const TopThreeAndSchedule: React.FC<TopThreeAndScheduleProps> = ({
  tasks,
  onToggleTask,
  onEditTask,
}) => {
  const { language, mode } = useAppContext();
  const isAr = language === 'ar';
  const isDark = mode === 'dark';

  const topThree = useMemo(() => {
    const highFirst = [...tasks].sort((a, b) => {
      const aDone = a.status === 'done' ? 1 : 0;
      const bDone = b.status === 'done' ? 1 : 0;
      if (aDone !== bDone) return aDone - bDone;
      const pWeight = (p?: string) => (p === 'high' ? 0 : p === 'medium' ? 1 : 2);
      return pWeight(a.priority) - pWeight(b.priority);
    });
    return highFirst.slice(0, 3);
  }, [tasks]);

  const scheduledEvents = useMemo(() => {
    return tasks
      .map((t, idx) => {
        const parsed = parseHourDecimal(t.scheduled_time || t.start_time);
        const start = parsed !== null ? Math.max(8.5, Math.min(20, parsed)) : 9.2 + idx * 2.2;
        const duration = Math.max(0.75, Math.min(2.5, (t.estimated_min || 45) / 60));
        return { task: t, start, end: Math.min(21.5, start + duration), hasExplicitTime: parsed !== null };
      })
      .filter((e) => e.start <= 21)
      .sort((a, b) => a.start - b.start)
      .slice(0, 5);
  }, [tasks]);

  const firstEventTime = scheduledEvents[0]?.task?.scheduled_time || scheduledEvents[0]?.task?.start_time;

  const badgeColors = isDark
    ? [
        { bg: '#8f6b47', row: '#543e2d', text: '#fcfaf5' },
        { bg: '#3e352c', row: '#2f2821', text: '#f3ece1' },
        { bg: '#383027', row: '#2a241d', text: '#e6dccd' },
      ]
    : [
        { bg: '#6e523a', row: '#efe4d7', text: '#ffffff' },
        { bg: '#d8cfc0', row: '#f6f1e8', text: '#3d3328' },
        { bg: '#e3dcd0', row: '#f9f6f0', text: '#4a4035' },
      ];

  const timelineStart = 8; // 8am
  const timelineEnd = 21; // 9pm
  const timelineSpan = timelineEnd - timelineStart;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
      {/* Top 3 Today */}
      <section className="lg:col-span-5 mood-card p-5 sm:p-6 flex flex-col">
        <div className="flex items-center justify-between mb-4">
          <h2 className="mood-serif text-xl font-medium text-[#2d261e] dark:text-[#f3ece1]">
            {isAr ? 'أهم ٣ مهام اليوم' : 'Top 3 today'}
          </h2>
          <Link href="/tasks">
            <span className="text-[11px] font-medium text-[#8f6b47] dark:text-[#c89b6d] hover:underline cursor-pointer">
              {isAr ? 'الكل' : 'All'}
            </span>
          </Link>
        </div>

        <div className="space-y-2.5 flex-1 flex flex-col justify-center">
          {topThree.length === 0 ? (
            <div className="py-6 text-center rounded-2xl border border-dashed border-[#d8cfc0] dark:border-[#42382e] bg-[#f8f4ec]/60 dark:bg-[#1e1a16]/70">
              <p className="text-xs text-[#7b6e5e] dark:text-[#b4a999]">
                {isAr ? 'مفيش مهام لليوم بعد. أضف مهمة جديدة!' : 'No tasks scheduled today yet.'}
              </p>
              <Link href="/tasks">
                <span className="inline-block mt-2 text-xs font-semibold text-[#8f6b47] dark:text-[#c89b6d] hover:underline cursor-pointer">
                  + {isAr ? 'إضافة مهمة' : 'Add a task'}
                </span>
              </Link>
            </div>
          ) : (
            topThree.map((task, idx) => {
              const done = task.status === 'done';
              const style = badgeColors[idx] || badgeColors[2];
              return (
                <div
                  key={task.id}
                  className="flex items-center gap-3 p-3 rounded-[16px] border border-[#4a3d2e]/8 dark:border-[#f3ece1]/8 transition-all hover:shadow-sm"
                  style={{
                    backgroundColor:
                      idx === 0 && !done
                        ? isDark ? '#5c432e' : '#6f513b'
                        : style.row,
                  }}
                >
                  <button
                    type="button"
                    onClick={() => onToggleTask(task)}
                    className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0 transition-all cursor-pointer tabular-nums ${
                      done
                        ? 'bg-[#6e9176] text-white'
                        : idx === 0
                          ? 'bg-[#fcfaf5]/20 text-[#fcfaf5] hover:bg-[#fcfaf5]/35'
                          : 'bg-[#fcfaf5] dark:bg-[#3c332a] text-[#4a4035] dark:text-[#f3ece1] border border-[#4a3d2e]/15 dark:border-[#f3ece1]/15 hover:border-[#8f6b47]'
                    }`}
                    title={done ? (isAr ? 'إلغاء الإكمال' : 'Mark incomplete') : (isAr ? 'إكمال المهمة' : 'Complete task')}
                  >
                    {done ? <Check className="w-3.5 h-3.5 stroke-[2.75]" /> : idx + 1}
                  </button>

                  <button
                    type="button"
                    onClick={() => onEditTask?.(task)}
                    className="flex-1 min-w-0 text-start cursor-pointer"
                  >
                    <p
                      className={`text-[13.5px] font-semibold truncate ${
                        done
                          ? 'line-through opacity-55 text-[#5b5043] dark:text-[#b4a999]'
                          : idx === 0
                            ? 'text-[#fcfaf5]'
                            : 'text-[#2d261e] dark:text-[#f3ece1]'
                      }`}
                    >
                      {task.title}
                    </p>
                  </button>
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* Today's Schedule Horizontal Timeline */}
      <section className="lg:col-span-7 relative rounded-[22px] overflow-hidden border border-[#4a3d2e]/10 dark:border-[#f3ece1]/10 shadow-[0_2px_12px_-4px_rgba(74,61,46,0.06)] min-h-[218px] flex flex-col justify-between p-5 sm:p-6">
        {/* Daylight / Twilight Sky Curve Background */}
        <div
          className="absolute inset-0"
          style={{
            background: isDark
              ? 'linear-gradient(105deg, #253447 0%, #2f3b52 36%, #453844 68%, #1e2133 100%)'
              : 'linear-gradient(105deg, #b8d3e4 0%, #c8dfed 32%, #efe3c8 56%, #d9d0e2 78%, #6e7396 100%)',
          }}
        />
        <svg
          viewBox="0 0 600 180"
          preserveAspectRatio="none"
          className="absolute inset-0 w-full h-full pointer-events-none"
          aria-hidden="true"
        >
          <path
            d="M0 155 Q120 120 260 112 T600 135 L600 180 L0 180 Z"
            fill={isDark ? '#273a32' : '#8ea888'}
            opacity={isDark ? '0.68' : '0.52'}
          />
          <path
            d="M0 165 Q180 135 340 142 T600 148 L600 180 L0 180 Z"
            fill={isDark ? '#201b17' : '#6e6549'}
            opacity={isDark ? '0.78' : '0.5'}
          />
          {/* Gentle dashed arc showing sun trajectory */}
          <path
            d="M25 148 Q270 15 575 130"
            fill="none"
            stroke={isDark ? 'rgba(243,236,225,0.28)' : 'rgba(255,255,255,0.65)'}
            strokeWidth="1.5"
            strokeDasharray="4 6"
          />
        </svg>

        {/* Top Header */}
        <div className="relative z-10 flex items-center justify-between gap-3">
          <div>
            <h2 className="mood-serif text-xl font-medium text-[#24201a] dark:text-[#f7f1e6] leading-none">
              {isAr ? 'جدول اليوم' : "Today's schedule"}
            </h2>
            <p className="text-[11.5px] text-[#3a342c]/80 dark:text-[#e3dacb]/75 mt-1 tabular-nums">
              {firstEventTime
                ? isAr
                  ? `أول مهمة الساعة ${formatTime12h(firstEventTime)}`
                  : `Free until ${formatTime12h(firstEventTime)}`
                : isAr
                  ? 'يومك مفتوح وهادي'
                  : 'Open, calm day ahead'}
            </p>
          </div>
          <Link href="/calendar">
            <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#fcfaf5]/80 hover:bg-[#fcfaf5] dark:bg-[#1e1a16]/75 dark:hover:bg-[#1e1a16] text-[#2d261e] dark:text-[#f3ece1] text-[11.5px] font-semibold backdrop-blur-sm transition-all cursor-pointer whitespace-nowrap shrink-0">
              <span>{isAr ? 'افتح اليوم' : 'Open day'}</span>
              {isAr ? <ArrowLeft className="w-3 h-3" /> : <ArrowRight className="w-3 h-3" />}
            </span>
          </Link>
        </div>

        {/* Positioned Event Cards */}
        <div className="relative z-10 h-[84px] my-2">
          {scheduledEvents.length === 0 ? (
            <div className="h-full flex items-center justify-center">
              <Link href="/calendar">
                <span className="text-xs font-medium text-[#2d261e]/75 dark:text-[#f3ece1]/85 bg-[#fcfaf5]/70 dark:bg-[#1e1a16]/70 px-3.5 py-1.5 rounded-full cursor-pointer hover:bg-[#fcfaf5] dark:hover:bg-[#1e1a16]">
                  {isAr ? '+ أضف موعداً في التقويم' : '+ Schedule a focus block'}
                </span>
              </Link>
            </div>
          ) : (
            scheduledEvents.map((ev, idx) => {
              const leftPct = Math.max(0, Math.min(72, ((ev.start - timelineStart) / timelineSpan) * 100));
              const widthPct = Math.max(20, Math.min(34, ((ev.end - ev.start) / timelineSpan) * 100));
              const topPx = idx % 2 === 0 ? 4 : 40;
              return (
                <div
                  key={ev.task.id}
                  onClick={() => onEditTask?.(ev.task)}
                  style={{ left: `${leftPct}%`, width: `${widthPct}%`, top: `${topPx}px` }}
                  className="absolute bg-[#fcfaf5]/92 hover:bg-[#fcfaf5] dark:bg-[#241f1a]/92 dark:hover:bg-[#2e2720] border border-[#4a3d2e]/12 dark:border-[#f3ece1]/14 rounded-xl px-2.5 py-1.5 shadow-sm cursor-pointer transition-all hover:scale-[1.02]"
                >
                  <p className="text-[11px] font-semibold text-[#2d261e] dark:text-[#f3ece1] truncate leading-tight">
                    {ev.task.title}
                  </p>
                  <p className="text-[10px] text-[#7b6e5e] dark:text-[#b4a999] tabular-nums leading-tight mt-0.5">
                    {ev.task.scheduled_time || ev.task.start_time
                      ? formatTime12h(ev.task.scheduled_time || ev.task.start_time)
                      : `${ev.task.estimated_min || 30}m`}
                  </p>
                </div>
              );
            })
          )}
        </div>

        {/* Bottom Axis Labels */}
        <div className="relative z-10 flex items-center justify-between text-[10.5px] font-semibold text-[#f8f4eb]/90 tabular-nums px-1">
          <span>{isAr ? '٩ ص' : '9 am'}</span>
          <span>{isAr ? '١٢ م' : 'Noon'}</span>
          <span>{isAr ? '٣ م' : '3 pm'}</span>
          <span>{isAr ? '٦ م' : '6 pm'}</span>
          <span>{isAr ? '٩ م' : '9 pm'}</span>
        </div>
      </section>
    </div>
  );
};
