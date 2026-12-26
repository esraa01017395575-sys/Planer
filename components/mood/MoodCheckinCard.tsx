import React from 'react';
import { format } from 'date-fns';
import { useAppContext } from '../../context/AppContext';
import { useDailyTracker } from '../../lib/hooks';

const MOODS = [
  { id: 'rough', en: 'Rough', ar: 'صعب', bg: '#e9c8be', stroke: '#6c4940', mouth: 'M14 27 Q20 21 26 27' },
  { id: 'low', en: 'Low', ar: 'منخفض', bg: '#ebd7b5', stroke: '#6f5a38', mouth: 'M14 26 Q20 23 26 26' },
  { id: 'okay', en: 'Okay', ar: 'عادي', bg: '#e8e4bc', stroke: '#5d5a34', mouth: 'M14 25 L26 25' },
  { id: 'good', en: 'Good', ar: 'جيد', bg: '#d7e6cf', stroke: '#445c3b', mouth: 'M14 23 Q20 28 26 23' },
  { id: 'great', en: 'Great', ar: 'ممتاز', bg: '#f2d98d', stroke: '#6b5220', mouth: 'M13 22 Q20 30 27 22' },
] as const;

export const MoodCheckinCard: React.FC = () => {
  const { language } = useAppContext();
  const isAr = language === 'ar';
  const todayKey = format(new Date(), 'yyyy-MM-dd');
  const { tracker, updateTracker } = useDailyTracker(todayKey);
  const selectedMood = tracker.mood || '';
  const energy = tracker.energy || 0;

  return (
    <section className="mood-card p-5 sm:p-6 flex flex-col justify-between gap-4">
      <div className="flex items-center justify-between">
        <h2 className="mood-serif text-lg sm:text-xl font-medium text-text-primary">
          {isAr ? 'إيه شعورك النهاردة؟' : 'How do you feel?'}
        </h2>
        {selectedMood && (
          <span className="text-[11px] font-medium text-text-secondary">
            {isAr ? 'تم الحفظ' : 'Saved'}
          </span>
        )}
      </div>

      {/* 5 Expressive Face Buttons */}
      <div className="grid grid-cols-5 gap-2">
        {MOODS.map((m) => {
          const active = selectedMood === m.id;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => updateTracker({ mood: m.id })}
              className={`flex flex-col items-center gap-1.5 py-2 px-1 rounded-2xl transition-all cursor-pointer ${
                active
                  ? 'bg-bg-secondary scale-[1.04] ring-1 ring-accent/50'
                  : 'hover:bg-bg-secondary/60'
              }`}
            >
              <svg viewBox="0 0 40 40" className="w-9 h-9 sm:w-10 sm:h-10" aria-hidden="true">
                <circle cx="20" cy="20" r="17" fill={m.bg} stroke={active ? 'var(--accent)' : 'rgba(74,61,46,0.12)'} strokeWidth={active ? '2.2' : '1'} />
                <circle cx="14.5" cy="16" r="1.8" fill={m.stroke} />
                <circle cx="25.5" cy="16" r="1.8" fill={m.stroke} />
                <path d={m.mouth} stroke={m.stroke} strokeWidth="2.1" strokeLinecap="round" fill="none" />
              </svg>
              <span
                className={`text-[11px] font-medium ${
                  active ? 'text-text-primary' : 'text-text-secondary'
                }`}
              >
                {isAr ? m.ar : m.en}
              </span>
            </button>
          );
        })}
      </div>

      {/* Energy Check */}
      <div className="pt-2 border-t border-border flex items-center justify-between gap-3">
        <span className="text-xs text-text-secondary font-medium">
          {isAr ? 'طاقتك عاملة إيه؟' : "How's your energy?"}
        </span>
        <div className="flex items-center gap-1.5">
          {[1, 2, 3, 4, 5].map((lvl) => (
            <button
              key={lvl}
              type="button"
              onClick={() => updateTracker({ energy: lvl })}
              aria-label={`Energy level ${lvl}`}
              className={`h-2.5 w-6 rounded-full transition-all cursor-pointer ${
                lvl <= energy
                  ? 'bg-accent'
                  : 'bg-bg-secondary hover:opacity-80'
              }`}
            />
          ))}
        </div>
      </div>
    </section>
  );
};

