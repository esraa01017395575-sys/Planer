import React, { useMemo, useState } from 'react';
import { format } from 'date-fns';
import { ar, enUS } from 'date-fns/locale';
import { Flame, Sun, Sunset, Moon, CloudSun } from 'lucide-react';
import { AccentStarIcon } from '../ui/CoachIcons';
import { useAppContext } from '../../context/AppContext';
import { pushSyncedPreferences } from '../../lib/preferences';

export type SceneMode = 'morning' | 'afternoon' | 'evening' | 'night';

interface MoodHeroBannerProps {
  userName: string;
  doneHabits: number;
  totalHabits: number;
  streakDays: number;
  xpToday: number;
}

const getAutoScene = (): SceneMode => {
  const h = new Date().getHours();
  if (h >= 5 && h < 12) return 'morning';
  if (h >= 12 && h < 17) return 'afternoon';
  if (h >= 17 && h < 20) return 'evening';
  return 'night';
};

export const MoodHeroBanner: React.FC<MoodHeroBannerProps> = ({
  userName,
  doneHabits,
  totalHabits,
  streakDays,
  xpToday,
}) => {
  const { language, mode } = useAppContext();
  const isAr = language === 'ar';
  const [manualScene, setManualScene] = useState<SceneMode | null>(() => {
    const saved = localStorage.getItem('mood_hero_scene') as SceneMode | null;
    if (saved && ['morning', 'afternoon', 'evening', 'night'].includes(saved)) return saved;
    return null;
  });

  // Automatically follow Light/Dark polarity when switching mode
  const prevModeRef = React.useRef(mode);
  React.useEffect(() => {
    if (prevModeRef.current !== mode) {
      prevModeRef.current = mode;
      if (mode === 'dark') {
        setManualScene('night');
        localStorage.setItem('mood_hero_scene', 'night');
      } else if (manualScene === 'night' || !manualScene) {
        const dayScene = getAutoScene() === 'night' ? 'morning' : getAutoScene();
        setManualScene(dayScene);
        localStorage.setItem('mood_hero_scene', dayScene);
      }
    }
  }, [mode, manualScene]);

  const scene: SceneMode = manualScene || (mode === 'dark' ? 'night' : getAutoScene() === 'night' ? 'morning' : getAutoScene());

  const handleSelectScene = (next: SceneMode) => {
    setManualScene(next);
    localStorage.setItem('mood_hero_scene', next);
    pushSyncedPreferences({ mood_hero_scene: next });
  };

  const isDarkScene = scene === 'night';

  const bgImage = useMemo(() => {
    if (scene === 'night') return '/images/mood-night.jpg';
    if (scene === 'afternoon' || scene === 'evening') return '/images/mood-afternoon.jpg';
    return '/images/mood-morning.jpg';
  }, [scene]);

  const greetingText = useMemo(() => {
    if (scene === 'morning') return isAr ? 'صباح الخير' : 'Good morning';
    if (scene === 'afternoon') return isAr ? 'مساء الخير' : 'Good afternoon';
    if (scene === 'evening') return isAr ? 'مساء الهدوء' : 'Good evening';
    return isAr ? 'ليلة سعيدة' : 'Good night';
  }, [scene, isAr]);

  const dateLabel = useMemo(() => {
    return format(new Date(), isAr ? 'eeee، d MMMM' : 'EEEE d MMMM', {
      locale: isAr ? ar : enUS,
    });
  }, [isAr]);

  const sceneButtons: { id: SceneMode; icon: React.ComponentType<{ className?: string }>; label: string }[] = [
    { id: 'morning', icon: Sun, label: isAr ? 'صباح' : 'Morning' },
    { id: 'afternoon', icon: CloudSun, label: isAr ? 'ظهيرة' : 'Afternoon' },
    { id: 'evening', icon: Sunset, label: isAr ? 'غروب' : 'Golden hour' },
    { id: 'night', icon: Moon, label: isAr ? 'ليل' : 'Night' },
  ];

  return (
    <section
      className="relative w-full h-[220px] sm:h-[250px] md:h-[268px] rounded-[26px] overflow-hidden border border-[#4a3d2e]/10 dark:border-[#f3ece1]/12 shadow-[0_6px_28px_-12px_rgba(74,61,46,0.18)] dark:shadow-[0_12px_36px_-14px_rgba(0,0,0,0.65)] select-none"
      aria-label="Daily greeting banner"
    >
      {/* Background Gouache Landscape (scaled slightly to crop any edge margin cleanly) */}
      <img
        key={bgImage}
        src={bgImage}
        alt={greetingText}
        referrerPolicy="no-referrer"
        className={`absolute inset-0 w-full h-full object-cover object-bottom transition-all duration-700 ${
          scene === 'night'
            ? 'scale-[1.09]'
            : scene === 'evening'
              ? 'scale-[1.04] saturate-[1.18] brightness-[0.94] hue-rotate-[-8deg]'
              : 'scale-[1.03]'
        }`}
      />

      {/* Subtle readability wash only behind headline side */}
      <div
        className={`absolute inset-0 transition-colors duration-500 ${
          isDarkScene
            ? 'bg-gradient-to-r from-[#0e162e]/65 via-[#0e162e]/25 to-transparent'
            : scene === 'evening'
              ? 'bg-gradient-to-r from-[#f7e7da]/55 via-[#f4d7cb]/15 to-transparent'
              : 'bg-gradient-to-r from-[#e5f1f8]/55 via-[#e5f1f8]/15 to-transparent'
        }`}
      />

      {/* Foreground Content */}
      <div className="relative z-10 h-full p-5 sm:p-7 md:p-8 flex flex-col justify-between">
        <div className="flex flex-wrap items-start justify-between gap-4">
          {/* Headline & Date Summary */}
          <div className="max-w-xl">
            <h1
              className={`mood-serif text-3xl sm:text-4xl md:text-[2.95rem] font-medium tracking-tight leading-[1.08] ${
                isDarkScene ? 'text-[#f8f4eb]' : 'text-[#24201a]'
              }`}
            >
              {greetingText}, {userName || (isAr ? 'صديقي' : 'Friend')}
            </h1>
            <p
              className={`mt-2 text-sm sm:text-[15px] font-medium ${
                isDarkScene ? 'text-[#e3dccd]/90' : 'text-[#3f382f]/85'
              }`}
            >
              {dateLabel}.{' '}
              <span className="tabular-nums">
                {isAr
                  ? `${doneHabits} من ${totalHabits} عادات مزهرة`
                  : `${doneHabits} of ${totalHabits} in bloom.`}
              </span>
            </p>
          </div>

          {/* Right HUD: Streak + XP + 4 Scene Buttons */}
          <div className="flex flex-col items-end gap-2">
            <div className="flex items-center gap-2">
              <div
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold tabular-nums backdrop-blur-md border ${
                  isDarkScene
                    ? 'bg-[#19223c]/75 border-white/15 text-[#f7f2e8]'
                    : 'bg-[#fcfaf5]/85 border-[#4a3d2e]/10 text-[#2d261e]'
                }`}
              >
                <Flame className="w-3.5 h-3.5 text-[#d97742]" />
                <span>{streakDays} {isAr ? 'يوم' : 'days'}</span>
              </div>
              <div
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold tabular-nums backdrop-blur-md border ${
                  isDarkScene
                    ? 'bg-[#19223c]/75 border-white/15 text-[#f7f2e8]'
                    : 'bg-[#fcfaf5]/85 border-[#4a3d2e]/10 text-[#2d261e]'
                }`}
              >
                <AccentStarIcon size={15} className="text-[#c99636]" />
                <span>{xpToday} {isAr ? 'نقطة اليوم' : 'XP today'}</span>
              </div>
            </div>

            <div
              className={`flex items-center gap-1 p-1 rounded-full backdrop-blur-md border ${
                isDarkScene
                  ? 'bg-[#19223c]/70 border-white/15'
                  : 'bg-[#fcfaf5]/75 border-[#4a3d2e]/10'
              }`}
            >
              {sceneButtons.map((btn) => {
                const Icon = btn.icon;
                const active = scene === btn.id;
                return (
                  <button
                    key={btn.id}
                    type="button"
                    onClick={() => handleSelectScene(btn.id)}
                    title={btn.label}
                    className={`w-7 h-7 rounded-full flex items-center justify-center transition-all cursor-pointer ${
                      active
                        ? isDarkScene
                          ? 'bg-[#f8f4eb] text-[#19223c] shadow-sm'
                          : 'bg-[#8f6b47] text-[#fcfaf5] shadow-sm'
                        : isDarkScene
                          ? 'text-[#dce2f0]/75 hover:text-white hover:bg-white/10'
                          : 'text-[#5b5043]/80 hover:text-[#2d261e] hover:bg-[#e8e1d4]/70'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
