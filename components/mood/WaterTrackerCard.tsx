import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Minus, Plus, ChevronUp, ChevronDown } from 'lucide-react';
import { format } from 'date-fns';
import { useAppContext } from '../../context/AppContext';
import { useDailyTracker } from '../../lib/hooks';

export const WaterTrackerCard: React.FC = () => {
  const { language } = useAppContext();
  const isAr = language === 'ar';
  const todayKey = format(new Date(), 'yyyy-MM-dd');
  const { tracker, updateTracker } = useDailyTracker(todayKey);
  const glasses = tracker.water_glasses;
  const goal = Math.max(1, tracker.water_goal || 8);
  const [isPouring, setIsPouring] = useState(false);

  const fillRatio = Math.min(1, glasses / Math.max(1, goal));
  const waterTopY = 188 - fillRatio * 124; // glass interior y: 64 -> 188

  const handlePour = () => {
    setIsPouring(true);
    updateTracker({ water_glasses: Math.min(goal + 8, glasses + 1) });
    setTimeout(() => setIsPouring(false), 680);
  };

  const handleRemove = () => {
    updateTracker({ water_glasses: Math.max(0, glasses - 1) });
  };

  const handleGoalChange = (delta: number) => {
    updateTracker({ water_goal: Math.max(1, Math.min(20, goal + delta)) });
  };

  return (
    <section className="mood-card p-5 sm:p-6 flex flex-col justify-between h-full">
      <div className="flex items-start justify-between">
        <div>
          <h2 className="mood-serif text-xl sm:text-2xl font-medium text-text-primary leading-none">
            {isAr ? 'شرب الماء' : 'Drink water'}
          </h2>
          <p className="text-xs text-text-secondary mt-1.5 tabular-nums">
            <span className="font-bold text-text-primary">{glasses}</span>{' '}
            {isAr ? `من ${goal} أكواب` : `of ${goal} glasses`}
          </p>
        </div>

        <div className="flex flex-col items-center bg-bg-secondary rounded-full p-0.5 border border-border">
          <button
            type="button"
            onClick={() => handleGoalChange(1)}
            className="w-6 h-5 flex items-center justify-center text-text-secondary hover:text-text-primary cursor-pointer"
            title={isAr ? 'زيادة الهدف' : 'Increase goal'}
          >
            <ChevronUp className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => handleGoalChange(-1)}
            className="w-6 h-5 flex items-center justify-center text-text-secondary hover:text-text-primary cursor-pointer"
            title={isAr ? 'تقليل الهدف' : 'Decrease goal'}
          >
            <ChevronDown className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Illustrated Glass & Pouring Pitcher */}
      <div className="relative flex items-center justify-center my-4 min-h-[210px]">
        <svg viewBox="0 0 240 215" className="w-full max-w-[230px] h-[205px] overflow-visible" aria-hidden="true">
          <defs>
            <clipPath id="mood-glass-clip">
              <path d="M68 58 L168 58 L156 190 Q155 198 147 198 L89 198 Q81 198 80 190 Z" />
            </clipPath>
            <linearGradient id="mood-water-grad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#8bbbe3" />
              <stop offset="100%" stopColor="#4f82b8" />
            </linearGradient>
          </defs>

          {/* Soft table shadow */}
          <ellipse cx="118" cy="203" rx="48" ry="6" fill="rgba(74,61,46,0.08)" />

          {/* Pouring Pitcher Animation */}
          <AnimatePresence>
            {isPouring && (
              <motion.g
                initial={{ opacity: 0, x: 24, y: -12, rotate: 0 }}
                animate={{ opacity: 1, x: 0, y: 0, rotate: -34 }}
                exit={{ opacity: 0, x: 20, y: -10, rotate: 0 }}
                transition={{ duration: 0.35 }}
                style={{ transformOrigin: '166px 32px' }}
              >
                <path
                  d="M156 16 L192 16 L196 58 Q196 64 190 64 L162 64 Q156 64 156 58 Z"
                  fill="#dceaf6"
                  stroke="#5b88b5"
                  strokeWidth="2"
                />
                <path d="M193 26 Q209 28 206 44 Q203 52 195 50" fill="none" stroke="#5b88b5" strokeWidth="2.5" strokeLinecap="round" />
                <path d="M162 34 L190 34 L193 58 L159 58 Z" fill="#8cbbe3" opacity="0.65" />
              </motion.g>
            )}
          </AnimatePresence>

          {/* Water stream during pour */}
          <AnimatePresence>
            {isPouring && (
              <motion.path
                d={`M156 38 Q138 70 128 ${Math.max(85, waterTopY + 6)}`}
                stroke="#7db2e0"
                strokeWidth="7"
                strokeLinecap="round"
                fill="none"
                initial={{ pathLength: 0, opacity: 0.95 }}
                animate={{ pathLength: 1, opacity: 0.95 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.35 }}
              />
            )}
          </AnimatePresence>

          {/* Glass Back Wall */}
          <path
            d="M64 56 L172 56 L159 192 Q158 201 149 201 L87 201 Q78 201 77 192 Z"
            fill="#eef3f7"
            fillOpacity="0.6"
            stroke="#c5d0db"
            strokeWidth="2"
          />

          {/* Water Fill + Ice Cubes inside clipped glass */}
          <g clipPath="url(#mood-glass-clip)">
            <motion.g
              initial={false}
              animate={{ y: waterTopY }}
              transition={{ type: 'spring', stiffness: 120, damping: 18 }}
            >
              <rect x="60" y="0" width="120" height="160" fill="url(#mood-water-grad)" />
              <ellipse cx="118" cy="0" rx="52" ry="6" fill="#aad0ee" />
              {/* Ice cubes floating at surface */}
              {glasses > 0 && (
                <>
                  <rect
                    x="86"
                    y="2"
                    width="22"
                    height="18"
                    rx="4"
                    fill="#f2f8fd"
                    fillOpacity="0.72"
                    stroke="#d2e4f4"
                    strokeWidth="1"
                    transform="rotate(-8 97 11)"
                  />
                  <rect
                    x="114"
                    y="6"
                    width="24"
                    height="19"
                    rx="4"
                    fill="#f2f8fd"
                    fillOpacity="0.65"
                    stroke="#d2e4f4"
                    strokeWidth="1"
                    transform="rotate(9 126 15)"
                  />
                </>
              )}
              {/* Tiny bubbles */}
              {glasses > 0 && (
                <>
                  <circle cx="98" cy="40" r="2.2" fill="white" opacity="0.45" />
                  <circle cx="136" cy="54" r="1.8" fill="white" opacity="0.4" />
                  <circle cx="112" cy="70" r="2.5" fill="white" opacity="0.32" />
                </>
              )}
            </motion.g>
          </g>

          {/* Glass Front Rim & Specular Highlight */}
          <ellipse cx="118" cy="56" rx="54" ry="7.5" fill="none" stroke="#c5d0db" strokeWidth="2" />
          <path d="M77 72 L85 182" stroke="white" strokeWidth="4" strokeLinecap="round" opacity="0.55" />
          <path d="M159 72 L151 182" stroke="white" strokeWidth="2" strokeLinecap="round" opacity="0.35" />
        </svg>
      </div>

      {/* Controls */}
      <div className="flex items-center gap-2.5">
        <button
          type="button"
          onClick={handleRemove}
          className="w-10 h-10 rounded-full bg-bg-secondary hover:opacity-85 text-text-primary flex items-center justify-center transition-all cursor-pointer shrink-0 border border-border"
          title={isAr ? 'إنقاص كوب' : 'Remove a glass'}
        >
          <Minus className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={handlePour}
          className="flex-1 h-10 rounded-full bg-[#5a84b0] hover:bg-[#4d75a0] active:scale-[0.98] text-white text-sm font-semibold flex items-center justify-center gap-1.5 shadow-sm transition-all cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>{isAr ? 'اسكب كوب ماء' : 'Pour a glass'}</span>
        </button>
      </div>
    </section>
  );
};
