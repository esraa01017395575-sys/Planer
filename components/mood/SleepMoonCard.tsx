import React from 'react';
import { format } from 'date-fns';
import { useAppContext } from '../../context/AppContext';
import { useDailyTracker } from '../../lib/hooks';

export const SleepMoonCard: React.FC = () => {
  const { language } = useAppContext();
  const isAr = language === 'ar';
  const todayKey = format(new Date(), 'yyyy-MM-dd');
  const { tracker, updateTracker } = useDailyTracker(todayKey);
  const hours = Math.max(4, Math.min(12, tracker.sleep_hours || 8));
  const setHours = (next: number) => updateTracker({ sleep_hours: Math.max(4, Math.min(12, next)) });

  const qualityLabel =
    hours >= 7.5
      ? isAr ? 'نوم ممتاز ومريح' : 'Well rested'
      : hours >= 6
        ? isAr ? 'نوم جيد' : 'Good rest'
        : isAr ? 'تحتاج راحة أكثر' : 'Needs more rest';

  const progress = (hours - 4) / 8; // 0..1
  const moonX = 36 + progress * 168;
  const moonY = 92 - Math.sin(progress * Math.PI) * 56;

  return (
    <section
      className="relative rounded-[22px] overflow-hidden border border-white/10 shadow-[0_6px_22px_-8px_rgba(20,24,56,0.45)] p-5 sm:p-6 flex flex-col justify-between h-full min-h-[290px]"
      style={{ background: 'linear-gradient(160deg, #1d2250 0%, #313474 52%, #4a4586 100%)' }}
    >
      {/* Subtle twinkling star dots */}
      <svg viewBox="0 0 240 220" className="absolute inset-0 w-full h-full pointer-events-none" aria-hidden="true">
        {[
          [22, 34, 1.3], [60, 24, 1], [110, 42, 1.5], [164, 28, 1.1], [212, 48, 1.6],
          [40, 88, 1], [190, 96, 1.2], [75, 138, 1.1], [218, 148, 0.9], [28, 165, 1.3],
          [148, 175, 1], [95, 18, 0.9], [182, 62, 1],
        ].map(([cx, cy, r], i) => (
          <circle key={i} cx={cx} cy={cy} r={r} fill="#fff9ea" opacity={0.45 + (i % 3) * 0.2} />
        ))}
        {/* Soft dashed moon arc */}
        <path
          d="M36 92 Q120 -18 204 92"
          fill="none"
          stroke="rgba(255,255,255,0.22)"
          strokeWidth="1.2"
          strokeDasharray="3 6"
        />
        {/* Glowing Crescent Moon following hours */}
        <g transform={`translate(${moonX}, ${moonY})`}>
          <circle cx="0" cy="0" r="18" fill="#f7e5b7" opacity="0.16" />
          <path
            d="M4 -12 A12 12 0 1 0 11 10 A10 10 0 1 1 4 -12Z"
            fill="#faf0cf"
          />
        </g>
      </svg>

      <div className="relative z-10 flex items-center justify-between gap-2">
        <h2 className="mood-serif text-xl font-medium text-[#f8f4eb]">
          {isAr ? 'النوم' : 'Sleep'}
        </h2>
        <span className="text-[11px] font-medium text-[#d7d9f2]/90">
          {qualityLabel}
        </span>
      </div>

      <div className="relative z-10 my-auto pt-12 text-center">
        <div className="mood-serif text-5xl font-medium text-[#f8f4eb] tabular-nums leading-none">
          {Number.isInteger(hours) ? hours : hours.toFixed(1)}h
        </div>
        <p className="text-[11.5px] text-[#c8cce8]/80 mt-2">
          {isAr ? 'حرّك القمر لضبط ساعات نومك' : 'Drag the moon'}
        </p>
      </div>

      <div className="relative z-10 pt-2">
        <input
          type="range"
          min={4}
          max={12}
          step={0.5}
          value={hours}
          onChange={(e) => setHours(parseFloat(e.target.value))}
          aria-label="Sleep hours"
          className="w-full accent-[#f2dfad] cursor-pointer"
        />
        <div className="flex justify-between text-[10px] text-[#c8cce8]/70 tabular-nums mt-1">
          <span>4h</span>
          <span>8h</span>
          <span>12h</span>
        </div>
      </div>
    </section>
  );
};
