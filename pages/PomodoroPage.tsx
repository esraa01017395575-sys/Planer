import React, { useEffect, useMemo, useState, useCallback, useRef } from 'react';
import { useLocation } from 'wouter';
import { motion, AnimatePresence } from 'framer-motion';
import { getPreferredFocusMinutes, pushSyncedPreferences } from '../lib/preferences';
import {
  Play,
  Pause,
  RotateCcw,
  SkipForward,
  Check,
  CheckCircle2,
  Volume2,
  VolumeX,
  ArrowLeft,
  ArrowRight,
  SlidersHorizontal,
  Sun,
  Moon,
  Plus,
  X,
  Clock,
  Flame,
  ListTodo,
  CloudRain,
  Wind,
  Waves,
  Maximize2,
  Minimize2,
  Timer,
  Coffee,
  MoonStar,
  Calendar,
  Image as ImageIcon,
  PictureInPicture2,
  Shrink,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAppContext, MOOD_PRESETS_META } from '../context/AppContext';
import {
  useGetTasks,
  useCreateTask,
  useRecordPomodoroSession,
  useUpdateTask,
} from '../lib/hooks';
import { openFloatingPomodoroWindow, FloatingPiPController } from '../lib/pomodoroPiP';
import { AccentStarIcon } from '../components/ui/CoachIcons';
import pomoMeadowImg from '../src/assets/images/pomo_garden_meadow_1798222188412.jpg';
import pomoBlossomImg from '../src/assets/images/pomo_blossom_paper_1798222187160.jpg';
import pomoAuroraImg from '../src/assets/images/pomo_night_aurora_1798222187653.jpg';
import pomoRainyImg from '../src/assets/images/pomo_rainy_window_1798222188181.jpg';

type TimerPhase = 'focus' | 'short-break' | 'long-break';
type AmbientType = 'off' | 'rain' | 'wind' | 'brown';
type BgDesignId = 'mood' | 'meadow' | 'blossom' | 'aurora' | 'rainy' | 'gradient';

const BG_DESIGNS: Array<{
  id: BgDesignId;
  nameEn: string;
  nameAr: string;
  image?: string;
  isLightBackdrop: boolean;
  swatch: string;
}> = [
  { id: 'mood', nameEn: 'Theme', nameAr: 'المود', isLightBackdrop: true, swatch: 'linear-gradient(135deg,#fdf7f7,#f0e6da)' },
  { id: 'meadow', nameEn: 'Meadow', nameAr: 'مرج', image: pomoMeadowImg, isLightBackdrop: true, swatch: `url(${pomoMeadowImg}) center/cover` },
  { id: 'blossom', nameEn: 'Blossom', nameAr: 'أزهار', image: pomoBlossomImg, isLightBackdrop: true, swatch: `url(${pomoBlossomImg}) center/cover` },
  { id: 'aurora', nameEn: 'Aurora', nameAr: 'شفق', image: pomoAuroraImg, isLightBackdrop: false, swatch: `url(${pomoAuroraImg}) center/cover` },
  { id: 'rainy', nameEn: 'Rainy', nameAr: 'نافذة مطر', image: pomoRainyImg, isLightBackdrop: false, swatch: `url(${pomoRainyImg}) center/cover` },
  { id: 'gradient', nameEn: 'Calm Aura', nameAr: 'تدرج هادئ', isLightBackdrop: false, swatch: 'linear-gradient(135deg,#2b3556,#476678,#2f4858)' },
];

const QUICK_FOCUS_PRESETS = [15, 25, 45, 60];

const formatSeconds = (total: number) => {
  const safe = Math.max(0, Math.floor(total));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
};

const readStoredInt = (key: string, fallback: number, min = 1, max = 180) => {
  const raw = Number(localStorage.getItem(key));
  if (!Number.isFinite(raw) || raw < min || raw > max) return fallback;
  return Math.round(raw);
};

// Lightweight synthetic Web Audio ambient sound generator (zero external broken URLs)
function createAmbientGraph(ctx: AudioContext, type: Exclude<AmbientType, 'off'>) {
  const bufferSize = ctx.sampleRate * 2;
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);

  if (type === 'brown') {
    let lastOut = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      data[i] = (lastOut + 0.02 * white) / 1.02;
      lastOut = data[i];
      data[i] *= 2.8;
    }
  } else if (type === 'wind') {
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.06;
      b6 = white * 0.115926;
    }
  } else {
    // Rain: softly filtered white noise with light shimmer
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * 0.35;
    }
  }

  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.loop = true;

  const filter = ctx.createBiquadFilter();
  if (type === 'rain') {
    filter.type = 'bandpass';
    filter.frequency.value = 1100;
    filter.Q.value = 0.45;
  } else if (type === 'wind') {
    filter.type = 'lowpass';
    filter.frequency.value = 520;
  } else {
    filter.type = 'lowpass';
    filter.frequency.value = 260;
  }

  const gain = ctx.createGain();
  gain.gain.value = 0;

  source.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  source.start();

  return { source, gain };
}

const MiniRing: React.FC<{
  progress: number;
  color: string;
  trackColor: string;
  size?: number;
  strokeWidth?: number;
  children?: React.ReactNode;
}> = ({ progress, color, trackColor, size = 40, strokeWidth = 3.5, children }) => {
  const r = (size - strokeWidth) / 2;
  const c = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(1, progress));
  return (
    <div
      className="relative flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={trackColor} strokeWidth={strokeWidth} />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={c}
          animate={{ strokeDashoffset: c - clamped * c }}
          transition={{ duration: 0.5, ease: 'easeOut' }}
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">{children}</div>
    </div>
  );
};

export const PomodoroPage = ({ params }: { params: { taskId: string } }) => {
  const [, setLocation] = useLocation();
  const {
    language,
    mode,
    toggleMode,
    moodPreset,
    soundMuted,
    setSoundMuted,
    addNotification,
    activePomodoro,
    setActivePomodoro,
    pomodoroTime,
    setPomodoroTime,
    initialPomodoroTime,
    setInitialPomodoroTime,
    isPomodoroRunning,
    setIsPomodoroRunning,
    pomodoroPhase,
    setPomodoroPhase,
    pomodoroMode,
    setPomodoroMode,
    handleSaveStopwatchSession,
    requestConfirm,
    unlockPomodoroAudio,
    playTickPreview,
  } = useAppContext();

  const isAr = language === 'ar';
  const isDark = mode === 'dark';
  const isJournal = moodPreset === 'mood-2';
  const isGarden = moodPreset === 'mood-1';
  const BackArrow = isAr ? ArrowRight : ArrowLeft;
  const activeMeta = MOOD_PRESETS_META.find((m) => m.id === moodPreset) || MOOD_PRESETS_META[0];
  const baseAccent = isDark ? activeMeta.darkAccent : activeMeta.lightAccent;

  const { data: allTasks, loading: tasksLoading, refetch: refetchTasks } = useGetTasks();
  const { mutate: createTask, isPending: isCreatingTask } = useCreateTask();
  const { mutate: recordSession } = useRecordPomodoroSession();
  const { mutate: updateTask } = useUpdateTask();

  const pendingTasks = useMemo(
    () => (allTasks || []).filter((t: any) => t.status !== 'done' && t.status !== 'cancelled'),
    [allTasks],
  );

  // Customizable durations & behavior
  const [focusMins, setFocusMins] = useState<number>(() => getPreferredFocusMinutes());
  const [shortBreakMins, setShortBreakMins] = useState<number>(() =>
    readStoredInt('pomodoro_short_break', 5, 1, 60),
  );
  const [longBreakMins, setLongBreakMins] = useState<number>(() =>
    readStoredInt('pomodoro_long_break', 15, 1, 90),
  );
  const [longBreakInterval, setLongBreakInterval] = useState<number>(() =>
    readStoredInt('pomodoro_long_interval', 4, 2, 12),
  );
  const [autoStartBreaks, setAutoStartBreaks] = useState<boolean>(
    () => localStorage.getItem('pomodoro_auto_breaks') === 'true',
  );
  const [autoStartFocus, setAutoStartFocus] = useState<boolean>(
    () => localStorage.getItem('pomodoro_auto_focus') === 'true',
  );
  const [tickSoundEnabled, setTickSoundEnabled] = useState<boolean>(
    () => localStorage.getItem('pomodoro_tick_enabled') !== 'false',
  );

  // Studio UI states
  const [showSettings, setShowSettings] = useState(false);
  const [showBgPicker, setShowBgPicker] = useState(false);
  const [zenMode, setZenMode] = useState(false);
  const [isPiPOpen, setIsPiPOpen] = useState(false);
  const [bgDesign, setBgDesign] = useState<BgDesignId>(() => {
    const saved = localStorage.getItem('pomodoro_bg_design') as BgDesignId;
    return BG_DESIGNS.some((d) => d.id === saved) ? saved : 'mood';
  });
  const [ambient, setAmbient] = useState<AmbientType>('off');
  const [ambientVolume, setAmbientVolume] = useState<number>(0.28);

  const ambientCtxRef = useRef<AudioContext | null>(null);
  const ambientNodeRef = useRef<{ source: AudioBufferSourceNode; gain: GainNode } | null>(null);
  const pipRef = useRef<FloatingPiPController | null>(null);

  const selectBgDesign = (id: BgDesignId) => {
    setBgDesign(id);
    localStorage.setItem('pomodoro_bg_design', id);
    pushSyncedPreferences({ pomodoro_bg_design: id });
  };

  // Clean synthetic ambient audio controller
  useEffect(() => {
    const stopAmbient = () => {
      if (ambientNodeRef.current) {
        try {
          const { source, gain } = ambientNodeRef.current;
          const ctx = ambientCtxRef.current;
          if (ctx) {
            gain.gain.setTargetAtTime(0, ctx.currentTime, 0.08);
          }
          setTimeout(() => {
            try {
              source.stop();
              source.disconnect();
            } catch {}
          }, 220);
        } catch {}
        ambientNodeRef.current = null;
      }
    };

    if (ambient === 'off' || soundMuted) {
      stopAmbient();
      return;
    }

    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      if (!ambientCtxRef.current || ambientCtxRef.current.state === 'closed') {
        ambientCtxRef.current = new AudioCtx();
      }
      const ctx = ambientCtxRef.current;
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      stopAmbient();
      const graph = createAmbientGraph(ctx, ambient);
      graph.gain.gain.setTargetAtTime(ambientVolume, ctx.currentTime, 0.25);
      ambientNodeRef.current = graph;
    } catch {}

    return stopAmbient;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ambient, soundMuted]);

  useEffect(() => {
    if (ambientNodeRef.current && ambientCtxRef.current && !soundMuted) {
      ambientNodeRef.current.gain.gain.setTargetAtTime(
        ambientVolume,
        ambientCtxRef.current.currentTime,
        0.1,
      );
    }
  }, [ambientVolume, soundMuted]);

  // Task selection & quick creator
  const [selectedTaskId, setSelectedTaskId] = useState<string>(
    params.taskId || activePomodoro?.id || '',
  );
  const [subtasks, setSubtasks] = useState<any[]>([]);
  const [newSubtaskTitle, setNewSubtaskTitle] = useState('');
  const [showAddTask, setShowAddTask] = useState(false);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskEstMins, setNewTaskEstMins] = useState<number>(25);
  const [newTaskPriority, setNewTaskPriority] = useState<'low' | 'medium' | 'high'>('medium');

  // Real DB stats
  const [todaySessions, setTodaySessions] = useState<number>(0);
  const [todayMinutes, setTodayMinutes] = useState<number>(0);
  const [weekMinutes, setWeekMinutes] = useState<number>(0);
  const [statsLoading, setStatsLoading] = useState(true);

  const loadRealStats = useCallback(async () => {
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const user = session?.user;
      if (!user) {
        setStatsLoading(false);
        return;
      }

      const startOfWeek = new Date();
      startOfWeek.setDate(startOfWeek.getDate() - 6);
      startOfWeek.setHours(0, 0, 0, 0);

      const { data, error } = await supabase
        .from('pomodoro_sessions')
        .select('duration_minutes, completed_at')
        .eq('user_id', user.id)
        .gte('completed_at', startOfWeek.toISOString());

      if (!error && Array.isArray(data)) {
        const todayStart = new Date();
        todayStart.setHours(0, 0, 0, 0);

        let tCount = 0;
        let tMins = 0;
        let wMins = 0;

        data.forEach((row: any) => {
          const mins = Number(row.duration_minutes) || 0;
          wMins += mins;
          if (row.completed_at && new Date(row.completed_at) >= todayStart) {
            tCount += 1;
            tMins += mins;
          }
        });

        setTodaySessions(tCount);
        setTodayMinutes(Math.round(tMins));
        setWeekMinutes(Math.round(wMins));
      }
    } catch (err) {
      console.warn('Could not load Pomodoro stats:', err);
    } finally {
      setStatsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRealStats();
  }, [loadRealStats]);

  // Normalize any legacy 'timer' string immediately
  useEffect(() => {
    if ((pomodoroMode as string) !== 'countdown' && pomodoroMode !== 'stopwatch') {
      setPomodoroMode('countdown');
      localStorage.setItem('pomodoro_mode', 'countdown');
    }
    if (!isPomodoroRunning && pomodoroMode !== 'stopwatch' && (pomodoroTime <= 0 || initialPomodoroTime <= 0)) {
      const secs = focusMins * 60;
      localStorage.removeItem('pomodoro_end_timestamp');
      setPomodoroTime(secs);
      setInitialPomodoroTime(secs);
      setPomodoroPhase('focus');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (params.taskId) {
      setSelectedTaskId(params.taskId);
    } else if (!selectedTaskId && pendingTasks.length > 0) {
      setSelectedTaskId(pendingTasks[0].id);
    }
  }, [params.taskId, pendingTasks, selectedTaskId]);

  const activeTask = useMemo(() => {
    if (!selectedTaskId) return null;
    return (allTasks || []).find((t: any) => t.id === selectedTaskId) || null;
  }, [allTasks, selectedTaskId]);

  useEffect(() => {
    if (activeTask && activePomodoro?.id !== activeTask.id) {
      setActivePomodoro({
        id: activeTask.id,
        title: activeTask.title,
        project_id: activeTask.project_id,
        estimated_min: activeTask.estimated_min || focusMins,
      });
    }
  }, [activeTask, activePomodoro?.id, focusMins, setActivePomodoro]);

  useEffect(() => {
    let mounted = true;
    const fetchSubs = async () => {
      if (!selectedTaskId) {
        if (mounted) setSubtasks([]);
        return;
      }
      const { data, error } = await supabase
        .from('subtasks')
        .select('*')
        .eq('task_id', selectedTaskId)
        .order('id', { ascending: true });
      if (!error && Array.isArray(data) && mounted) {
        setSubtasks(data);
      }
    };
    fetchSubs();
    return () => {
      mounted = false;
    };
  }, [selectedTaskId]);

  const currentPhase: TimerPhase =
    pomodoroPhase === 'break'
      ? 'short-break'
      : pomodoroPhase === 'long-break'
        ? 'long-break'
        : 'focus';

  // Live tab title sync
  useEffect(() => {
    const prevTitle = document.title;
    const phaseLabel =
      pomodoroMode === 'stopwatch'
        ? isAr ? 'عداد مفتوح' : 'Stopwatch'
        : currentPhase === 'focus'
          ? isAr ? 'وقت التركيز' : 'Focus'
          : currentPhase === 'short-break'
            ? isAr ? 'استراحة قصيرة' : 'Short Break'
            : isAr ? 'استراحة طويلة' : 'Long Break';

    document.title = `${formatSeconds(pomodoroTime)} — ${phaseLabel}`;
    return () => {
      document.title = prevTitle;
    };
  }, [pomodoroTime, currentPhase, pomodoroMode, isAr]);

  const persistSettings = (next: {
    focus?: number;
    short?: number;
    long?: number;
    interval?: number;
    autoBreaks?: boolean;
    autoFocus?: boolean;
    tick?: boolean;
  }) => {
    if (next.focus !== undefined) {
      const val = Math.max(1, Math.min(180, Math.round(next.focus)));
      setFocusMins(val);
      localStorage.setItem('pomodoro_focus_minutes', String(val));
      localStorage.removeItem('pomodoroSessionLength');
      pushSyncedPreferences({ pomodoro_focus_minutes: val });
      if (!isPomodoroRunning && pomodoroMode !== 'stopwatch' && currentPhase === 'focus') {
        localStorage.removeItem('pomodoro_end_timestamp');
        setPomodoroTime(val * 60);
        setInitialPomodoroTime(val * 60);
      }
    }
    if (next.short !== undefined) {
      const val = Math.max(1, Math.min(60, Math.round(next.short)));
      setShortBreakMins(val);
      localStorage.setItem('pomodoro_short_break', String(val));
      pushSyncedPreferences({ pomodoro_short_break: val });
      if (!isPomodoroRunning && pomodoroMode !== 'stopwatch' && currentPhase === 'short-break') {
        localStorage.removeItem('pomodoro_end_timestamp');
        setPomodoroTime(val * 60);
        setInitialPomodoroTime(val * 60);
      }
    }
    if (next.long !== undefined) {
      const val = Math.max(1, Math.min(90, Math.round(next.long)));
      setLongBreakMins(val);
      localStorage.setItem('pomodoro_long_break', String(val));
      pushSyncedPreferences({ pomodoro_long_break: val });
      if (!isPomodoroRunning && pomodoroMode !== 'stopwatch' && currentPhase === 'long-break') {
        localStorage.removeItem('pomodoro_end_timestamp');
        setPomodoroTime(val * 60);
        setInitialPomodoroTime(val * 60);
      }
    }
    if (next.interval !== undefined) {
      const val = Math.max(2, Math.min(12, Math.round(next.interval)));
      setLongBreakInterval(val);
      localStorage.setItem('pomodoro_long_interval', String(val));
      pushSyncedPreferences({ pomodoro_long_interval: val });
    }
    if (next.autoBreaks !== undefined) {
      setAutoStartBreaks(next.autoBreaks);
      localStorage.setItem('pomodoro_auto_breaks', String(next.autoBreaks));
      pushSyncedPreferences({ pomodoro_auto_breaks: next.autoBreaks });
    }
    if (next.autoFocus !== undefined) {
      setAutoStartFocus(next.autoFocus);
      localStorage.setItem('pomodoro_auto_focus', String(next.autoFocus));
      pushSyncedPreferences({ pomodoro_auto_focus: next.autoFocus });
    }
    if (next.tick !== undefined) {
      setTickSoundEnabled(next.tick);
      localStorage.setItem('pomodoro_tick_enabled', String(next.tick));
      pushSyncedPreferences({ pomodoro_tick_enabled: next.tick });
    }
  };

  const getPhaseMinutes = (phase: TimerPhase) =>
    phase === 'focus' ? focusMins : phase === 'short-break' ? shortBreakMins : longBreakMins;

  const switchPhase = useCallback(
    (phase: TimerPhase) => {
      localStorage.removeItem('pomodoro_end_timestamp');
      localStorage.removeItem('pomodoro_start_timestamp');
      localStorage.setItem('pomodoro_mode', 'countdown');
      setPomodoroMode('countdown');
      setIsPomodoroRunning(false);
      setPomodoroPhase(
        phase === 'short-break' ? 'break' : phase === 'long-break' ? 'long-break' : 'focus',
      );
      const mins =
        phase === 'focus' ? focusMins : phase === 'short-break' ? shortBreakMins : longBreakMins;
      const secs = mins * 60;
      setPomodoroTime(secs);
      setInitialPomodoroTime(secs);
    },
    [
      focusMins,
      shortBreakMins,
      longBreakMins,
      setPomodoroMode,
      setIsPomodoroRunning,
      setPomodoroPhase,
      setPomodoroTime,
      setInitialPomodoroTime,
    ],
  );

  const handleSelectStopwatch = () => {
    localStorage.removeItem('pomodoro_end_timestamp');
    localStorage.removeItem('pomodoro_start_timestamp');
    localStorage.setItem('pomodoro_mode', 'stopwatch');
    setIsPomodoroRunning(false);
    setPomodoroMode('stopwatch');
    setPomodoroPhase('focus');
    setPomodoroTime(0);
    setInitialPomodoroTime(0);
  };

  const handleStartPause = useCallback(() => {
    if (isPomodoroRunning) {
      localStorage.removeItem('pomodoro_end_timestamp');
      localStorage.removeItem('pomodoro_start_timestamp');
      localStorage.setItem('pomodoro_is_running', 'false');
      setIsPomodoroRunning(false);
      return;
    }

    // Unlock Web Audio right inside user gesture so tick-tock & chime play immediately
    unlockPomodoroAudio();

    if (pomodoroMode === 'stopwatch') {
      localStorage.setItem('pomodoro_mode', 'stopwatch');
      localStorage.removeItem('pomodoro_end_timestamp');
      localStorage.setItem('pomodoro_start_timestamp', String(Date.now() - pomodoroTime * 1000));
    } else {
      const safeSecs = pomodoroTime > 0 ? pomodoroTime : getPhaseMinutes(currentPhase) * 60;
      if (pomodoroTime <= 0) {
        setPomodoroTime(safeSecs);
        setInitialPomodoroTime(safeSecs);
      }
      localStorage.setItem('pomodoro_mode', 'countdown');
      setPomodoroMode('countdown');
      localStorage.removeItem('pomodoro_start_timestamp');
      localStorage.setItem('pomodoro_end_timestamp', String(Date.now() + safeSecs * 1000));
    }
    localStorage.setItem('pomodoro_is_running', 'true');
    setIsPomodoroRunning(true);
  }, [
    isPomodoroRunning,
    pomodoroMode,
    pomodoroTime,
    currentPhase,
    focusMins,
    shortBreakMins,
    longBreakMins,
    setIsPomodoroRunning,
    setPomodoroMode,
    setPomodoroTime,
    setInitialPomodoroTime,
  ]);

  const handleReset = useCallback(() => {
    localStorage.removeItem('pomodoro_end_timestamp');
    localStorage.removeItem('pomodoro_start_timestamp');
    localStorage.setItem('pomodoro_is_running', 'false');
    setIsPomodoroRunning(false);
    if (pomodoroMode === 'stopwatch') {
      setPomodoroTime(0);
    } else {
      const mins = getPhaseMinutes(currentPhase);
      setPomodoroTime(mins * 60);
      setInitialPomodoroTime(mins * 60);
    }
  }, [
    pomodoroMode,
    currentPhase,
    focusMins,
    shortBreakMins,
    longBreakMins,
    setIsPomodoroRunning,
    setPomodoroTime,
    setInitialPomodoroTime,
  ]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showSettings) setShowSettings(false);
        else if (showBgPicker) setShowBgPicker(false);
        else if (zenMode) setZenMode(false);
        return;
      }
      const tag = (e.target as HTMLElement)?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || showSettings) return;
      if (e.code === 'Space') {
        e.preventDefault();
        handleStartPause();
      } else if (e.key.toLowerCase() === 'r' && !e.metaKey && !e.ctrlKey) {
        handleReset();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleStartPause, handleReset, showSettings, zenMode]);

  const handleFinishSession = async () => {
    localStorage.removeItem('pomodoro_end_timestamp');
    localStorage.removeItem('pomodoro_start_timestamp');
    setIsPomodoroRunning(false);

    if (pomodoroMode === 'stopwatch') {
      if (pomodoroTime < 15) {
        addNotification(isAr ? 'المدة قصيرة جداً للحفظ.' : 'Session too short to log.', 'info');
        return;
      }
      const mins = Math.max(1, Math.round(pomodoroTime / 60));
      await handleSaveStopwatchSession?.();
      addNotification(
        isAr ? `تم حفظ جلسة تركيز (${mins} دقيقة)` : `Logged ${mins}m focus session`,
        'success',
      );
      setPomodoroTime(0);
      loadRealStats();
      return;
    }

    if (currentPhase === 'focus') {
      const elapsedSec = Math.max(0, initialPomodoroTime - pomodoroTime);
      const elapsedMins = elapsedSec >= 60 ? Math.round(elapsedSec / 60) : focusMins;
      const confirmLog = await requestConfirm({
        title: isAr ? 'إنهاء وحفظ الجلسة' : 'Complete & log session',
        message: isAr
          ? `هل تريد تسجيل ${elapsedMins} دقيقة تركيز في إحصائياتك والانتقال للاستراحة؟`
          : `Log ${elapsedMins} minutes of focus and move to your break?`,
        confirmText: isAr ? 'حفظ وانتقال' : 'Log & break',
        cancelText: isAr ? 'إلغاء' : 'Cancel',
      });
      if (!confirmLog) return;

      recordSession(
        { task_id: activeTask?.id, duration_minutes: elapsedMins },
        {
          onSuccess: () => {
            addNotification(
              isAr ? `عاش! تم حفظ ${elapsedMins} دقيقة تركيز` : `Great work! Logged ${elapsedMins}m focus`,
              'success',
            );
            loadRealStats();
            const nextCount = todaySessions + 1;
            const nextPhase: TimerPhase =
              nextCount % longBreakInterval === 0 ? 'long-break' : 'short-break';
            switchPhase(nextPhase);
          },
          onError: () => {
            addNotification(isAr ? 'تعذر حفظ الجلسة' : 'Could not save session', 'error');
          },
        },
      );
    } else {
      switchPhase('focus');
    }
  };

  const handleCompleteActiveTask = async () => {
    if (!activeTask) return;
    const ok = await requestConfirm({
      title: isAr ? 'إنجاز المهمة' : 'Complete task',
      message: isAr
        ? `تحديد "${activeTask.title}" كمكتملة؟`
        : `Mark "${activeTask.title}" as done?`,
      confirmText: isAr ? 'نعم، تم' : 'Mark done',
      cancelText: isAr ? 'إلغاء' : 'Cancel',
    });
    if (!ok) return;

    updateTask(
      { id: activeTask.id, data: { status: 'done' } },
      {
        onSuccess: () => {
          addNotification(isAr ? 'مبروك! تم إنجاز المهمة' : 'Task completed!', 'success');
          refetchTasks();
          const next = pendingTasks.find((t: any) => t.id !== activeTask.id);
          setSelectedTaskId(next?.id || '');
        },
      },
    );
  };

  const handleCreateQuickTask = (e: React.FormEvent) => {
    e.preventDefault();
    const title = newTaskTitle.trim();
    if (!title) return;

    createTask(
      {
        data: {
          title,
          estimated_min: Math.max(5, Math.min(480, Number(newTaskEstMins) || 25)),
          priority: newTaskPriority,
          status: 'todo',
        },
      },
      {
        onSuccess: (created: any) => {
          setNewTaskTitle('');
          setNewTaskEstMins(25);
          setShowAddTask(false);
          refetchTasks();
          if (created?.id) setSelectedTaskId(created.id);
          addNotification(
            isAr ? 'تمت إضافة المهمة بنجاح' : 'Task added to your focus queue',
            'success',
          );
        },
        onError: () => {
          addNotification(isAr ? 'تعذر إضافة المهمة' : 'Could not create task', 'error');
        },
      },
    );
  };

  const handleToggleSubtask = async (sub: any) => {
    const nextDone = !sub.is_done;
    setSubtasks((prev) =>
      prev.map((s) => (s.id === sub.id ? { ...s, is_done: nextDone } : s)),
    );
    const { error } = await supabase
      .from('subtasks')
      .update({ is_done: nextDone })
      .eq('id', sub.id);
    if (error) {
      setSubtasks((prev) =>
        prev.map((s) => (s.id === sub.id ? { ...s, is_done: !nextDone } : s)),
      );
    }
  };

  const handleAddSubtask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTaskId || !newSubtaskTitle.trim()) return;
    const title = newSubtaskTitle.trim();
    setNewSubtaskTitle('');
    const { data, error } = await supabase
      .from('subtasks')
      .insert({ task_id: selectedTaskId, title, is_done: false })
      .select()
      .single();
    if (!error && data) {
      setSubtasks((prev) => [...prev, data]);
    }
  };

  // Phase color harmoniously tuned to Mood 1 / Mood 2 / Classic + Light/Dark
  const phaseColor = useMemo(() => {
    const p = pomodoroMode === 'stopwatch' ? 'focus' : currentPhase;
    if (p === 'short-break') {
      return isDark ? '#7ec9b0' : isJournal ? '#6b9c75' : '#3d8b7d';
    }
    if (p === 'long-break') {
      return isDark ? '#8bb4e8' : isJournal ? '#5c8ec9' : '#4a7ab5';
    }
    return isJournal
      ? isDark ? '#e4939e' : '#c96f7b'
      : isGarden
        ? isDark ? '#c89b6d' : '#8f6b47'
        : baseAccent;
  }, [pomodoroMode, currentPhase, isDark, isJournal, isGarden, baseAccent]);

  const softPhaseBg = `${phaseColor}${isDark ? '24' : '16'}`;
  const trackColor = isDark ? 'rgba(255,255,255,0.08)' : isJournal ? 'rgba(201,111,123,0.13)' : 'rgba(15,23,42,0.07)';

  // Precision dial geometry
  const dialSize = 316;
  const stroke = 11;
  const radius = (dialSize - stroke * 2 - 22) / 2;
  const circumference = 2 * Math.PI * radius;
  const progress =
    pomodoroMode === 'stopwatch'
      ? Math.min(1, (pomodoroTime % 60) / 60)
      : initialPomodoroTime > 0
        ? Math.max(0, Math.min(1, (initialPomodoroTime - pomodoroTime) / initialPomodoroTime))
        : 0;
  const dashOffset = circumference - progress * circumference;

  // Orbiting glowing dot angle on SVG circle
  const angleRad = progress * 2 * Math.PI - Math.PI / 2;
  const orbX = dialSize / 2 + radius * Math.cos(angleRad);
  const orbY = dialSize / 2 + radius * Math.sin(angleRad);

  // Projected end clock time
  const projectedEnd = useMemo(() => {
    if (pomodoroMode === 'stopwatch' || pomodoroTime <= 0) return null;
    const endDate = new Date(Date.now() + pomodoroTime * 1000);
    return endDate.toLocaleTimeString(isAr ? 'ar-EG' : 'en-US', {
      hour: '2-digit',
      minute: '2-digit',
    });
  }, [pomodoroMode, pomodoroTime, isAr]);

  const doneSubsCount = subtasks.filter((s) => s.is_done).length;
  const cycleFilled = todaySessions % longBreakInterval;
  const cardRadius = isJournal ? 'rounded-[32px]' : 'rounded-[28px]';
  const headingFont = isJournal
    ? 'journal-serif'
    : isGarden
      ? 'mood-serif'
      : 'font-display';

  const tickMarks = useMemo(() => Array.from({ length: 60 }, (_, i) => i), []);

  const taskProgress =
    activeTask?.estimated_min > 0
      ? Math.min(1, (Number(activeTask.spent_min) || 0) / Number(activeTask.estimated_min))
      : subtasks.length > 0
        ? doneSubsCount / subtasks.length
        : 0;

  const activeBg = BG_DESIGNS.find((d) => d.id === bgDesign) || BG_DESIGNS[0];
  const hasPhotoBg = Boolean(activeBg.image);
  const isCustomDarkBg = bgDesign === 'aurora' || bgDesign === 'rainy' || bgDesign === 'gradient';

  // Sync live state into open Floating Picture-in-Picture window
  useEffect(() => {
    if (pipRef.current) {
      pipRef.current.update({
        timeText: formatSeconds(pomodoroTime),
        phaseLabel:
          pomodoroMode === 'stopwatch'
            ? isAr ? 'عداد مفتوح' : 'Stopwatch'
            : currentPhase === 'focus'
              ? isAr ? 'وقت التركيز' : 'Deep Focus'
              : currentPhase === 'short-break'
                ? isAr ? 'استراحة قصيرة' : 'Short Break'
                : isAr ? 'استراحة طويلة' : 'Long Break',
        taskTitle: activeTask?.title || (isAr ? 'جلسة تركيز حرة' : 'Focus session'),
        progress,
        isRunning: isPomodoroRunning,
        accentColor: phaseColor,
        isDark: isDark || isCustomDarkBg,
      });
    }
  }, [pomodoroTime, pomodoroMode, currentPhase, activeTask?.title, progress, isPomodoroRunning, phaseColor, isDark, isCustomDarkBg, isAr]);

  const handleToggleFloatingPiP = async () => {
    if (pipRef.current) {
      pipRef.current.close();
      pipRef.current = null;
      setIsPiPOpen(false);
      return;
    }
    const ctrl = await openFloatingPomodoroWindow(
      {
        timeText: formatSeconds(pomodoroTime),
        phaseLabel:
          pomodoroMode === 'stopwatch'
            ? isAr ? 'عداد مفتوح' : 'Stopwatch'
            : currentPhase === 'focus'
              ? isAr ? 'وقت التركيز' : 'Deep Focus'
              : currentPhase === 'short-break'
                ? isAr ? 'استراحة قصيرة' : 'Short Break'
                : isAr ? 'استراحة طويلة' : 'Long Break',
        taskTitle: activeTask?.title || (isAr ? 'جلسة تركيز حرة' : 'Focus session'),
        progress,
        isRunning: isPomodoroRunning,
        accentColor: phaseColor,
        isDark: isDark || isCustomDarkBg,
      },
      {
        onToggleRun: handleStartPause,
        onReset: handleReset,
        onClose: () => {
          pipRef.current = null;
          setIsPiPOpen(false);
        },
      },
    );
    if (ctrl) {
      pipRef.current = ctrl;
      setIsPiPOpen(true);
      addNotification(
        isAr ? 'تم فتح نافذة المؤقت العائمة فوق التطبيقات!' : 'Floating timer window opened above other apps!',
        'success',
      );
    } else {
      addNotification(
        isAr
          ? 'افتح التطبيق في تبويب متصفح مستقل لتفعيل النافذة العائمة فوق باقي التطبيقات، أو استخدم زر التصغير.'
          : 'Open the app in its own browser tab for desktop floating window, or use Minimize inside the app.',
        'info',
      );
    }
  };

  const handleMinimizeToInApp = () => {
    if (!activePomodoro) {
      setActivePomodoro({
        id: activeTask?.id || 'focus-session',
        title: activeTask?.title || (isAr ? 'جلسة تركيز حرة' : 'Open Focus Session'),
        estimated_min: focusMins,
      });
    }
    setLocation('/dashboard');
  };

  const cardSurfaceClass = hasPhotoBg || bgDesign === 'gradient'
    ? 'bg-bg-card/88 backdrop-blur-xl border-white/25 dark:border-white/12'
    : 'bg-bg-card border-border';

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      className={`min-h-screen relative overflow-x-clip flex flex-col text-text-primary transition-colors duration-500 ${
        isJournal && bgDesign === 'mood' ? 'bg-transparent' : 'bg-bg-primary'
      }`}
    >
      {/* Selected Studio Background Wallpaper or Calm Aura */}
      {hasPhotoBg ? (
        <>
          <div
            className="pointer-events-none fixed inset-0 -z-20 bg-cover bg-center bg-no-repeat scale-[1.01] transition-all duration-700"
            style={{ backgroundImage: `url(${activeBg.image})` }}
          />
          <div
            className="pointer-events-none fixed inset-0 -z-10 transition-colors duration-500"
            style={{
              background: isCustomDarkBg
                ? isDark
                  ? 'linear-gradient(180deg, rgba(10,12,20,0.48), rgba(10,12,20,0.62))'
                  : 'linear-gradient(180deg, rgba(14,18,28,0.28), rgba(14,18,28,0.45))'
                : isDark
                  ? 'linear-gradient(180deg, rgba(18,16,15,0.68), rgba(18,16,15,0.78))'
                  : 'linear-gradient(180deg, rgba(255,252,248,0.34), rgba(255,252,248,0.48))',
            }}
          />
        </>
      ) : bgDesign === 'gradient' ? (
        <div
          className="pointer-events-none fixed inset-0 -z-10 transition-all duration-700"
          style={{
            background: isDark
              ? 'radial-gradient(circle at 20% 20%, #2a3457 0%, #161826 48%, #0f1722 100%)'
              : 'radial-gradient(circle at 18% 18%, #e4e9fb 0%, #f5e6ea 48%, #dfeff0 100%)',
          }}
        />
      ) : (
        <div
          className="pointer-events-none fixed inset-0 -z-10 transition-all duration-1000"
          style={{
            background: isJournal
              ? `radial-gradient(ellipse 68% 55% at 50% 18%, ${phaseColor}${isDark ? '18' : '14'}, transparent 72%)`
              : isGarden
                ? `radial-gradient(ellipse 72% 58% at 50% 16%, ${phaseColor}${isDark ? '1c' : '18'}, transparent 70%), radial-gradient(ellipse 50% 40% at 88% 85%, ${phaseColor}${isDark ? '10' : '0c'}, transparent 70%)`
                : `radial-gradient(ellipse 68% 52% at 50% 12%, ${phaseColor}${isDark ? '22' : '18'}, transparent 68%), radial-gradient(ellipse 46% 38% at 82% 86%, ${phaseColor}${isDark ? '12' : '0d'}, transparent 72%)`,
          }}
        />
      )}

      {/* Sleek Floating Top Bar (Responsive for Mobile 360px+) */}
      <header className="w-full max-w-6xl mx-auto px-3 sm:px-8 py-3.5 sm:h-20 flex items-center justify-between gap-2 relative z-30">
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
          <button
            type="button"
            onClick={() => setLocation('/tasks')}
            className={`inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 rounded-full ${cardSurfaceClass} border shadow-[var(--mood-shadow,0_2px_10px_rgba(0,0,0,0.06))] text-xs font-bold text-text-secondary hover:text-text-primary transition-all cursor-pointer shrink-0`}
          >
            <BackArrow className="w-4 h-4" />
            <span className="hidden xs:inline">{isAr ? 'رجوع' : 'Exit'}</span>
          </button>

          <button
            type="button"
            onClick={handleMinimizeToInApp}
            className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3.5 py-2 rounded-full ${cardSurfaceClass} border shadow-[var(--mood-shadow,0_2px_10px_rgba(0,0,0,0.06))] text-xs font-semibold text-text-secondary hover:text-text-primary transition-all cursor-pointer shrink-0`}
            title={isAr ? 'تصغير كمؤقت عائم داخل الموقع' : 'Minimize to floating widget'}
          >
            <Shrink className="w-3.5 h-3.5" />
            <span className="hidden md:inline">{isAr ? 'تصغير' : 'Mini'}</span>
          </button>
        </div>

        {/* Center Brand / Mood Label */}
        <div className={`hidden lg:flex items-center gap-2 px-4 py-1.5 rounded-full ${cardSurfaceClass} border text-xs font-semibold text-text-secondary`}>
          <span
            className="w-2 h-2 rounded-full transition-colors"
            style={{ backgroundColor: phaseColor }}
          />
          <span className={`${headingFont} text-text-primary font-semibold`}>
            {isAr ? 'استوديو التركيز' : 'Focus Studio'}
          </span>
          <span className="opacity-40">·</span>
          <span>{isAr ? activeBg.nameAr : activeBg.nameEn}</span>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 relative">
          {/* Background Design Picker */}
          <button
            type="button"
            onClick={() => setShowBgPicker((v) => !v)}
            className={`inline-flex items-center gap-1.5 p-2 sm:px-3 sm:py-2 rounded-full ${cardSurfaceClass} border shadow-[var(--mood-shadow,0_2px_10px_rgba(0,0,0,0.06))] text-xs font-semibold text-text-secondary hover:text-text-primary transition-all cursor-pointer`}
            title={isAr ? 'تغيير خلفية البومودورو' : 'Change background'}
            aria-label={isAr ? 'تغيير خلفية البومودورو' : 'Change background'}
          >
            <ImageIcon className="w-4 h-4" />
            <span className="hidden sm:inline">{isAr ? 'الخلفية' : 'Backdrop'}</span>
          </button>

          {/* Pop-out Out-of-Browser Picture-in-Picture Button */}
          <button
            type="button"
            onClick={handleToggleFloatingPiP}
            className={`p-2 sm:p-2.5 rounded-full ${cardSurfaceClass} border shadow-[var(--mood-shadow,0_2px_10px_rgba(0,0,0,0.06))] transition-all cursor-pointer ${
              isPiPOpen ? 'text-white border-transparent' : 'text-text-secondary hover:text-text-primary'
            }`}
            style={isPiPOpen ? { backgroundColor: phaseColor } : undefined}
            title={isAr ? 'نافذة عائمة خارج المتصفح' : 'Float outside browser'}
            aria-label={isAr ? 'نافذة عائمة خارج المتصفح' : 'Float outside browser'}
          >
            <PictureInPicture2 className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setZenMode((v) => !v)}
            className={`hidden sm:inline-flex p-2.5 rounded-full ${cardSurfaceClass} border shadow-[var(--mood-shadow,0_2px_10px_rgba(0,0,0,0.06))] text-text-secondary hover:text-text-primary transition-all cursor-pointer`}
            title={zenMode ? (isAr ? 'إظهار المهام' : 'Show tasks') : isAr ? 'وضع التركيز الصافي' : 'Zen mode'}
          >
            {zenMode ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={() => setShowSettings(true)}
            className={`p-2 sm:p-2.5 rounded-full ${cardSurfaceClass} border shadow-[var(--mood-shadow,0_2px_10px_rgba(0,0,0,0.06))] text-text-secondary hover:text-text-primary transition-all cursor-pointer`}
            aria-label={isAr ? 'إعدادات المؤقت' : 'Timer settings'}
          >
            <SlidersHorizontal className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setSoundMuted(!soundMuted)}
            className={`p-2 sm:p-2.5 rounded-full ${cardSurfaceClass} border shadow-[var(--mood-shadow,0_2px_10px_rgba(0,0,0,0.06))] text-text-secondary hover:text-text-primary transition-all cursor-pointer`}
            aria-label={soundMuted ? 'Unmute sound' : 'Mute sound'}
          >
            {soundMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={toggleMode}
            className={`p-2 sm:p-2.5 rounded-full ${cardSurfaceClass} border shadow-[var(--mood-shadow,0_2px_10px_rgba(0,0,0,0.06))] text-text-secondary hover:text-text-primary transition-all cursor-pointer`}
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          {/* Popover Gallery of Pomodoro Background Designs */}
          <AnimatePresence>
            {showBgPicker && (
              <motion.div
                initial={{ opacity: 0, y: 8, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 8, scale: 0.96 }}
                className={`absolute top-13 ${isAr ? 'left-0' : 'right-0'} w-[min(320px,calc(100vw-1.5rem))] rounded-3xl bg-bg-card/95 backdrop-blur-xl border border-border shadow-2xl p-4 z-50`}
              >
                <div className="flex items-center justify-between mb-3">
                  <span className={`${headingFont} text-sm font-bold text-text-primary`}>
                    {isAr ? 'تصميم الخلفية' : 'Studio Backdrop'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowBgPicker(false)}
                    className="p-1 rounded-full text-text-secondary hover:text-text-primary cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="grid grid-cols-3 gap-2.5">
                  {BG_DESIGNS.map((design) => {
                    const selected = bgDesign === design.id;
                    return (
                      <button
                        key={design.id}
                        type="button"
                        onClick={() => {
                          selectBgDesign(design.id);
                          setShowBgPicker(false);
                        }}
                        className="group flex flex-col items-center gap-1.5 cursor-pointer"
                      >
                        <div
                          className={`w-full aspect-[16/11] rounded-xl border-2 transition-all overflow-hidden relative ${
                            selected ? 'scale-[1.03] shadow-md' : 'border-border group-hover:opacity-90'
                          }`}
                          style={{
                            background: design.swatch,
                            borderColor: selected ? phaseColor : undefined,
                          }}
                        >
                          {selected && (
                            <span
                              className="absolute top-1 right-1 w-4 h-4 rounded-full text-white flex items-center justify-center shadow"
                              style={{ backgroundColor: phaseColor }}
                            >
                              <Check className="w-2.5 h-2.5" strokeWidth={3} />
                            </span>
                          )}
                        </div>
                        <span className="text-[10.5px] font-semibold text-text-secondary group-hover:text-text-primary truncate w-full text-center">
                          {isAr ? design.nameAr : design.nameEn}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </header>

      {/* Main Content */}
      <main
        className={`flex-1 w-full mx-auto px-3 sm:px-8 pt-2 pb-12 transition-all duration-500 ${
          zenMode
            ? 'max-w-2xl flex items-center justify-center'
            : 'max-w-6xl grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-7 items-start'
        }`}
      >
        {/* LEFT / CENTER — Precision Timer Stage Card */}
        <section
          className={`${zenMode ? 'w-full' : 'lg:col-span-7'} ${cardSurfaceClass} border ${cardRadius} shadow-[var(--mood-shadow,0_20px_50px_-24px_rgba(0,0,0,0.16))] p-5 sm:p-9 flex flex-col items-center text-center relative overflow-hidden min-w-0`}
        >
          {/* Soft Phase Accent Top Hairline */}
          <div
            className="absolute top-0 inset-x-0 h-1 transition-colors duration-500"
            style={{
              background: `linear-gradient(90deg, transparent 0%, ${phaseColor} 50%, transparent 100%)`,
              opacity: isPomodoroRunning ? 0.9 : 0.4,
            }}
          />

          {/* Sliding Segmented Phase Switcher */}
          <div className="inline-flex items-center p-1 rounded-full bg-bg-secondary/80 border border-border mb-7 flex-wrap justify-center gap-0.5">
            {([
              { id: 'focus', en: 'Pomodoro', ar: 'تركيز', Icon: Timer },
              { id: 'short-break', en: 'Short Break', ar: 'قصيرة', Icon: Coffee },
              { id: 'long-break', en: 'Long Break', ar: 'طويلة', Icon: MoonStar },
            ] as const).map(({ id, en, ar, Icon }) => {
              const active = pomodoroMode !== 'stopwatch' && currentPhase === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => switchPhase(id)}
                  className={`relative px-3.5 sm:px-4 py-2 rounded-full text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                    active ? 'text-white' : 'text-text-secondary hover:text-text-primary'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="pomodoro-phase-pill"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-full shadow-sm"
                      style={{ backgroundColor: phaseColor }}
                    />
                  )}
                  <Icon className="w-3.5 h-3.5 relative z-10" />
                  <span className="relative z-10">{isAr ? ar : en}</span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={handleSelectStopwatch}
              className={`relative px-3.5 py-2 rounded-full text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                pomodoroMode === 'stopwatch' ? 'text-white' : 'text-text-secondary hover:text-text-primary'
              }`}
            >
              {pomodoroMode === 'stopwatch' && (
                <motion.span
                  layoutId="pomodoro-phase-pill"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className="absolute inset-0 rounded-full shadow-sm"
                  style={{ backgroundColor: phaseColor }}
                />
              )}
              <Clock className="w-3.5 h-3.5 relative z-10" />
              <span className="relative z-10">{isAr ? 'مفتوح' : 'Stopwatch'}</span>
            </button>
          </div>

          {/* Focused Task Eyebrow */}
          <div className="mb-1 flex items-center gap-1.5 max-w-md">
            <AccentStarIcon size={15} className="shrink-0" style={{ color: phaseColor }} />
            <p className="text-xs font-semibold text-text-secondary truncate">
              {activeTask
                ? activeTask.title
                : isAr
                  ? 'جلسة تركيز حرة'
                  : 'Open deep focus session'}
            </p>
          </div>

          {/* Centerpiece Luxury Precision Dial */}
          <div className="relative my-3 flex items-center justify-center w-[280px] h-[280px] sm:w-[316px] sm:h-[316px]">
            {/* Breathing soft glow halo while running */}
            <motion.div
              animate={
                isPomodoroRunning
                  ? { scale: [1, 1.06, 1], opacity: [0.22, 0.42, 0.22] }
                  : { scale: 1, opacity: 0.14 }
              }
              transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
              className="absolute inset-6 rounded-full blur-3xl pointer-events-none"
              style={{ backgroundColor: phaseColor }}
            />

            <svg
              viewBox={`0 0 ${dialSize} ${dialSize}`}
              className="w-full h-full relative z-10"
            >
              {/* Outer 60 precision clock ticks */}
              {tickMarks.map((tick) => {
                const isMajor = tick % 5 === 0;
                const a = (tick / 60) * 2 * Math.PI - Math.PI / 2;
                const outerR = dialSize / 2 - 4;
                const innerR = outerR - (isMajor ? 9 : 4.5);
                return (
                  <line
                    key={tick}
                    x1={dialSize / 2 + innerR * Math.cos(a)}
                    y1={dialSize / 2 + innerR * Math.sin(a)}
                    x2={dialSize / 2 + outerR * Math.cos(a)}
                    y2={dialSize / 2 + outerR * Math.sin(a)}
                    stroke={isMajor ? phaseColor : trackColor}
                    strokeOpacity={isMajor ? 0.45 : 0.85}
                    strokeWidth={isMajor ? 2 : 1.2}
                    strokeLinecap="round"
                  />
                );
              })}

              {/* Track ring */}
              <circle
                cx={dialSize / 2}
                cy={dialSize / 2}
                r={radius}
                fill="none"
                stroke={trackColor}
                strokeWidth={stroke}
              />

              {/* Progress arc */}
              <motion.circle
                cx={dialSize / 2}
                cy={dialSize / 2}
                r={radius}
                fill="none"
                stroke={phaseColor}
                strokeWidth={stroke}
                strokeLinecap="round"
                strokeDasharray={circumference}
                animate={{ strokeDashoffset: dashOffset }}
                transition={{ duration: 0.45, ease: 'easeOut' }}
                transform={`rotate(-90 ${dialSize / 2} ${dialSize / 2})`}
              />

              {/* Glowing leading indicator orb */}
              {progress > 0.005 && (
                <g>
                  <circle cx={orbX} cy={orbY} r={10} fill={phaseColor} opacity={0.28} />
                  <circle
                    cx={orbX}
                    cy={orbY}
                    r={5.5}
                    fill="#ffffff"
                    stroke={phaseColor}
                    strokeWidth={3}
                  />
                </g>
              )}
            </svg>

            {/* Inner Display Stack */}
            <div className="absolute inset-0 z-20 flex flex-col items-center justify-center pointer-events-none">
              <span
                className="text-[11px] font-bold uppercase tracking-[0.2em] mb-1.5"
                style={{ color: phaseColor }}
              >
                {pomodoroMode === 'stopwatch'
                  ? isAr ? 'عداد مفتوح' : 'STOPWATCH'
                  : currentPhase === 'focus'
                    ? isAr ? 'وقت التركيز' : 'DEEP FOCUS'
                    : currentPhase === 'short-break'
                      ? isAr ? 'استراحة قصيرة' : 'SHORT BREAK'
                      : isAr ? 'استراحة طويلة' : 'LONG BREAK'}
              </span>

              <span className="font-display font-bold text-[56px] sm:text-[66px] leading-none tracking-tight text-text-primary tabular-nums">
                {formatSeconds(pomodoroTime)}
              </span>

              {projectedEnd && (
                <span className="mt-3 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-bg-secondary/90 border border-border/60 text-[11px] font-semibold text-text-secondary tabular-nums">
                  <Clock className="w-3 h-3" style={{ color: phaseColor }} />
                  <span>{isAr ? `ينتهي ${projectedEnd}` : `Ends ${projectedEnd}`}</span>
                </span>
              )}
            </div>
          </div>

          {/* Quick Focus Duration Chips (when stopped in focus mode) */}
          <AnimatePresence>
            {!isPomodoroRunning && pomodoroMode !== 'stopwatch' && currentPhase === 'focus' && (
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                className="flex items-center gap-2 mt-1 mb-6"
              >
                {QUICK_FOCUS_PRESETS.map((mins) => {
                  const active = focusMins === mins;
                  return (
                    <button
                      key={mins}
                      type="button"
                      onClick={() => persistSettings({ focus: mins })}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-bold tabular-nums border transition-all cursor-pointer ${
                        active
                          ? 'text-white border-transparent shadow-sm'
                          : 'bg-bg-secondary/50 border-border text-text-secondary hover:text-text-primary'
                      }`}
                      style={active ? { backgroundColor: phaseColor } : undefined}
                    >
                      {mins} {isAr ? 'د' : 'm'}
                    </button>
                  );
                })}
              </motion.div>
            )}
          </AnimatePresence>

          {/* Primary Transport Controls */}
          <div className="flex items-center justify-center gap-4 mt-2">
            <button
              type="button"
              onClick={handleReset}
              className="w-12 h-12 rounded-full bg-bg-secondary border border-border text-text-secondary hover:text-text-primary flex items-center justify-center transition-all hover:scale-105 active:scale-95 cursor-pointer"
              aria-label={isAr ? 'إعادة تعيين' : 'Reset timer'}
              title={isAr ? 'إعادة تعيين (R)' : 'Reset (R)'}
            >
              <RotateCcw className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={handleStartPause}
              className="min-w-[168px] h-14 px-8 rounded-full text-white font-bold text-sm uppercase tracking-[0.12em] flex items-center justify-center gap-2.5 transition-all hover:brightness-105 active:scale-[0.97] cursor-pointer"
              style={{
                backgroundColor: phaseColor,
                boxShadow: `0 12px 28px -8px ${phaseColor}88`,
              }}
            >
              {isPomodoroRunning ? (
                <>
                  <Pause className="w-5 h-5 fill-current" />
                  <span>{isAr ? 'إيقاف مؤقت' : 'Pause'}</span>
                </>
              ) : (
                <>
                  <Play className="w-5 h-5 fill-current" />
                  <span>{isAr ? 'ابدأ الجلسة' : 'Start Focus'}</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleFinishSession}
              className="w-12 h-12 rounded-full bg-bg-secondary border border-border text-text-secondary hover:text-text-primary flex items-center justify-center transition-all hover:scale-105 active:scale-95 cursor-pointer"
              aria-label={isAr ? 'إنهاء وحفظ الجلسة' : 'Complete & log session'}
              title={isAr ? 'إنهاء وحفظ الجلسة' : 'Complete & log'}
            >
              <SkipForward className="w-5 h-5" />
            </button>
          </div>

          {/* Session Cycle Indicator Dots */}
          <div className="mt-7 flex items-center gap-3">
            <span className="text-[11px] font-bold text-text-secondary tabular-nums">
              {isAr
                ? `الجولة ${(cycleFilled % longBreakInterval) + 1} من ${longBreakInterval}`
                : `Round ${(cycleFilled % longBreakInterval) + 1} of ${longBreakInterval}`}
            </span>
            <div className="flex items-center gap-1.5">
              {Array.from({ length: longBreakInterval }).map((_, idx) => {
                const done = idx < cycleFilled;
                return (
                  <motion.span
                    key={idx}
                    animate={{ scale: done ? 1.15 : 1 }}
                    className="w-2.5 h-2.5 rounded-full transition-colors"
                    style={{
                      backgroundColor: done ? phaseColor : trackColor,
                    }}
                  />
                );
              })}
            </div>
          </div>

          {/* Integrated Ambient Soundscape Bar (Real Web Audio synthesis) */}
          <div className="mt-7 w-full pt-5 border-t border-border/70 flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 flex-wrap justify-center">
              <span className="text-[11px] font-bold text-text-secondary me-1">
                {isAr ? 'أجواء الصوت:' : 'Ambience:'}
              </span>
              {([
                { id: 'off', en: 'Quiet', ar: 'هدوء', Icon: VolumeX },
                { id: 'rain', en: 'Rain', ar: 'مطر', Icon: CloudRain },
                { id: 'wind', en: 'Wind', ar: 'نسيم', Icon: Wind },
                { id: 'brown', en: 'Deep', ar: 'ضوضاء هادئة', Icon: Waves },
              ] as const).map(({ id, en, ar, Icon }) => {
                const active = ambient === id && (!soundMuted || id === 'off');
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      if (id !== 'off' && soundMuted) setSoundMuted(false);
                      setAmbient(id);
                    }}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-semibold border transition-all cursor-pointer ${
                      active
                        ? 'text-white border-transparent'
                        : 'bg-bg-secondary/50 border-border text-text-secondary hover:text-text-primary'
                    }`}
                    style={active ? { backgroundColor: phaseColor } : undefined}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{isAr ? ar : en}</span>
                  </button>
                );
              })}
            </div>

            {ambient !== 'off' && !soundMuted && (
              <input
                type="range"
                min={0.05}
                max={0.8}
                step={0.05}
                value={ambientVolume}
                onChange={(e) => setAmbientVolume(Number(e.target.value))}
                className="w-24 accent-current cursor-pointer"
                style={{ color: phaseColor }}
                aria-label="Ambient volume"
              />
            )}
          </div>
        </section>

        {/* RIGHT COLUMN — Editorial Stats, Focused Task & Live Queue (hidden in Zen mode) */}
        {!zenMode && (
          <div className="lg:col-span-5 space-y-5">
            {/* Live Stats Card with Soft Journal Circular Ring Badges */}
            <section
              className={`${cardSurfaceClass} border ${cardRadius} shadow-[var(--mood-shadow,0_14px_34px_-18px_rgba(0,0,0,0.12))] p-5`}
            >
              <div className="grid grid-cols-3 gap-3">
                <div className="flex flex-col items-center text-center gap-2 py-1">
                  <MiniRing
                    progress={Math.min(1, todaySessions / Math.max(1, longBreakInterval))}
                    color={phaseColor}
                    trackColor={trackColor}
                    size={46}
                    strokeWidth={4}
                  >
                    <span className="text-xs font-bold text-text-primary tabular-nums">
                      {statsLoading ? '—' : todaySessions}
                    </span>
                  </MiniRing>
                  <span className="text-[11px] font-semibold text-text-secondary">
                    {isAr ? 'جلسات اليوم' : 'Today'}
                  </span>
                </div>

                <div className="flex flex-col items-center text-center gap-2 py-1 border-x border-border/50">
                  <MiniRing
                    progress={Math.min(1, todayMinutes / 120)}
                    color={isJournal ? '#6b9c75' : '#10b981'}
                    trackColor={trackColor}
                    size={46}
                    strokeWidth={4}
                  >
                    <span className="text-[11px] font-bold text-text-primary tabular-nums">
                      {statsLoading ? '—' : `${todayMinutes}m`}
                    </span>
                  </MiniRing>
                  <span className="text-[11px] font-semibold text-text-secondary">
                    {isAr ? 'تركيز اليوم' : 'Focus min'}
                  </span>
                </div>

                <div className="flex flex-col items-center text-center gap-2 py-1">
                  <MiniRing
                    progress={Math.min(1, weekMinutes / 600)}
                    color={isJournal ? '#5c8ec9' : '#6366f1'}
                    trackColor={trackColor}
                    size={46}
                    strokeWidth={4}
                  >
                    <span className="text-[11px] font-bold text-text-primary tabular-nums">
                      {statsLoading ? '—' : `${weekMinutes}m`}
                    </span>
                  </MiniRing>
                  <span className="text-[11px] font-semibold text-text-secondary">
                    {isAr ? 'آخر 7 أيام' : '7-day total'}
                  </span>
                </div>
              </div>
            </section>

            {/* Focused Active Task Card with Mini Progress Ring & Real Subtasks */}
            {activeTask && (
              <section
                className={`${cardSurfaceClass} border ${cardRadius} shadow-[var(--mood-shadow,0_14px_34px_-18px_rgba(0,0,0,0.12))] p-5 sm:p-6`}
              >
                <div className="flex items-center justify-between gap-3 mb-4">
                  <div className="flex items-center gap-3 min-w-0">
                    <MiniRing
                      progress={taskProgress}
                      color={phaseColor}
                      trackColor={trackColor}
                      size={44}
                      strokeWidth={4}
                    >
                      <div
                        className="w-7 h-7 rounded-full flex items-center justify-center"
                        style={{ backgroundColor: softPhaseBg }}
                      >
                        <Flame className="w-3.5 h-3.5" style={{ color: phaseColor }} />
                      </div>
                    </MiniRing>
                    <div className="min-w-0">
                      <p className="text-[10.5px] font-bold uppercase tracking-wider text-text-secondary">
                        {isAr ? 'المهمة الحالية' : 'Focused Task'}
                      </p>
                      <h2 className={`${headingFont} font-bold text-base text-text-primary truncate`}>
                        {activeTask.title}
                      </h2>
                      <p className="text-[11px] text-text-secondary tabular-nums mt-0.5">
                        {activeTask.estimated_min
                          ? `${activeTask.spent_min || 0} / ${activeTask.estimated_min} ${isAr ? 'د' : 'm'}`
                          : ''}
                        {activeTask.estimated_min && subtasks.length > 0 ? ' · ' : ''}
                        {subtasks.length > 0
                          ? isAr
                            ? `${doneSubsCount}/${subtasks.length} خطوات`
                            : `${doneSubsCount}/${subtasks.length} steps`
                          : ''}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleCompleteActiveTask}
                    className="px-3.5 py-1.5 rounded-full bg-emerald-500/12 text-emerald-700 dark:text-emerald-400 border border-emerald-500/25 text-xs font-bold hover:bg-emerald-600 hover:text-white transition-all flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{isAr ? 'تم' : 'Done'}</span>
                  </button>
                </div>

                {/* Real Subtasks */}
                <div className="space-y-1.5 mb-3">
                  <AnimatePresence initial={false}>
                    {subtasks.map((sub) => (
                      <motion.button
                        key={sub.id}
                        type="button"
                        initial={{ opacity: 0, y: -4 }}
                        animate={{ opacity: 1, y: 0 }}
                        onClick={() => handleToggleSubtask(sub)}
                        className="w-full text-start flex items-center gap-2.5 px-3 py-2.5 rounded-2xl bg-bg-secondary/50 hover:bg-bg-secondary transition-colors cursor-pointer"
                      >
                        <span
                          className="w-4.5 h-4.5 rounded-full flex items-center justify-center shrink-0 border transition-colors"
                          style={
                            sub.is_done
                              ? { backgroundColor: phaseColor, borderColor: phaseColor, color: '#fff' }
                              : { borderColor: isDark ? 'rgba(255,255,255,0.2)' : 'rgba(0,0,0,0.18)' }
                          }
                        >
                          {sub.is_done && <Check className="w-3 h-3" strokeWidth={3} />}
                        </span>
                        <span
                          className={`text-xs font-medium flex-1 truncate ${
                            sub.is_done ? 'line-through text-text-secondary' : 'text-text-primary'
                          }`}
                        >
                          {sub.title}
                        </span>
                      </motion.button>
                    ))}
                  </AnimatePresence>
                </div>

                <form onSubmit={handleAddSubtask} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={newSubtaskTitle}
                    onChange={(e) => setNewSubtaskTitle(e.target.value)}
                    placeholder={isAr ? 'أضف خطوة فرعية...' : 'Add a quick step...'}
                    className="flex-1 px-3.5 py-2 rounded-full bg-bg-secondary/70 border border-border text-xs text-text-primary placeholder:text-text-secondary/70 outline-none focus:border-accent"
                  />
                  <button
                    type="submit"
                    className="w-8.5 h-8.5 rounded-full text-white flex items-center justify-center cursor-pointer hover:brightness-105 shrink-0"
                    style={{ backgroundColor: phaseColor }}
                    aria-label={isAr ? 'إضافة خطوة' : 'Add step'}
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </form>
              </section>
            )}

            {/* Real Focus Queue Card */}
            <section
              className={`${cardSurfaceClass} border ${cardRadius} shadow-[var(--mood-shadow,0_14px_34px_-18px_rgba(0,0,0,0.12))] p-5 sm:p-6`}
            >
              <div className="flex items-center justify-between gap-2 mb-4">
                <div className="flex items-center gap-2.5">
                  <div
                    className="w-9 h-9 rounded-2xl flex items-center justify-center"
                    style={{ backgroundColor: softPhaseBg }}
                  >
                    <ListTodo className="w-4 h-4" style={{ color: phaseColor }} />
                  </div>
                  <div>
                    <h2 className={`${headingFont} font-bold text-base text-text-primary leading-tight`}>
                      {isAr ? 'قائمة التركيز' : 'Focus Queue'}
                    </h2>
                    <p className="text-[11px] text-text-secondary tabular-nums">
                      {isAr ? `${pendingTasks.length} مهمة متاحة` : `${pendingTasks.length} pending`}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setShowAddTask((v) => !v)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-bold border border-border bg-bg-secondary/60 hover:bg-bg-secondary text-text-primary transition-all cursor-pointer"
                >
                  {showAddTask ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                  <span>{isAr ? 'مهمة' : 'Add'}</span>
                </button>
              </div>

              {/* Inline Add Task Form */}
              <AnimatePresence initial={false}>
                {showAddTask && (
                  <motion.form
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    onSubmit={handleCreateQuickTask}
                    className="overflow-hidden mb-3"
                  >
                    <div className="p-3.5 rounded-2xl bg-bg-secondary/70 border border-border space-y-2.5">
                      <input
                        type="text"
                        autoFocus
                        value={newTaskTitle}
                        onChange={(e) => setNewTaskTitle(e.target.value)}
                        placeholder={isAr ? 'بتشتغل على إيه دلوقتي؟' : 'What are you focusing on?'}
                        className="w-full px-3 py-2 rounded-xl bg-bg-card border border-border text-xs font-semibold text-text-primary outline-none"
                      />
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-2">
                          <input
                            type="number"
                            min={5}
                            max={480}
                            step={5}
                            value={newTaskEstMins}
                            onChange={(e) => setNewTaskEstMins(Number(e.target.value))}
                            className="w-16 px-2 py-1.5 rounded-lg bg-bg-card border border-border text-xs font-bold text-text-primary outline-none tabular-nums"
                          />
                          <span className="text-[11px] text-text-secondary">{isAr ? 'د' : 'm'}</span>
                          <select
                            value={newTaskPriority}
                            onChange={(e) =>
                              setNewTaskPriority(e.target.value as 'low' | 'medium' | 'high')
                            }
                            className="px-2 py-1.5 rounded-lg bg-bg-card border border-border text-xs font-semibold text-text-primary outline-none"
                          >
                            <option value="low">{isAr ? 'منخفضة' : 'Low'}</option>
                            <option value="medium">{isAr ? 'متوسطة' : 'Medium'}</option>
                            <option value="high">{isAr ? 'عالية' : 'High'}</option>
                          </select>
                        </div>

                        <button
                          type="submit"
                          disabled={isCreatingTask || !newTaskTitle.trim()}
                          className="px-4 py-1.5 rounded-full text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
                          style={{ backgroundColor: phaseColor }}
                        >
                          {isCreatingTask ? '...' : isAr ? 'حفظ' : 'Save'}
                        </button>
                      </div>
                    </div>
                  </motion.form>
                )}
              </AnimatePresence>

              {tasksLoading ? (
                <p className="text-xs text-text-secondary py-6 text-center">
                  {isAr ? 'جاري تحميل مهامك...' : 'Loading your tasks...'}
                </p>
              ) : pendingTasks.length > 0 ? (
                <div className="space-y-1.5 max-h-[260px] overflow-y-auto no-scrollbar">
                  {pendingTasks.map((task: any) => {
                    const active = task.id === selectedTaskId;
                    const priorityDot =
                      task.priority === 'high'
                        ? '#e06c75'
                        : task.priority === 'medium'
                          ? '#d99361'
                          : '#6b9c75';
                    return (
                      <button
                        key={task.id}
                        type="button"
                        onClick={() => setSelectedTaskId(task.id)}
                        className="w-full text-start p-3 rounded-2xl border transition-all flex items-center justify-between gap-2.5 cursor-pointer"
                        style={
                          active
                            ? {
                                backgroundColor: softPhaseBg,
                                borderColor: `${phaseColor}55`,
                              }
                            : {
                                backgroundColor: 'transparent',
                                borderColor: 'transparent',
                              }
                        }
                      >
                        <div className="min-w-0 flex items-center gap-2.5">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: priorityDot }}
                          />
                          <span
                            className={`text-xs font-semibold truncate ${
                              active ? 'text-text-primary' : 'text-text-primary/85'
                            }`}
                          >
                            {task.title}
                          </span>
                        </div>
                        <span className="text-[11px] font-semibold text-text-secondary tabular-nums shrink-0 flex items-center gap-1">
                          {task.estimated_min ? (
                            <>
                              <Clock className="w-3 h-3" />
                              {task.spent_min || 0}/{task.estimated_min}m
                            </>
                          ) : task.due_date ? (
                            <>
                              <Calendar className="w-3 h-3" />
                              {String(task.due_date).slice(5)}
                            </>
                          ) : null}
                        </span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowAddTask(true)}
                  className="w-full py-6 rounded-2xl border border-dashed border-border text-xs font-semibold text-text-secondary hover:text-text-primary hover:bg-bg-secondary/40 flex flex-col items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Plus className="w-4 h-4" style={{ color: phaseColor }} />
                  <span>{isAr ? 'أضف أول مهمة للتركيز عليها' : 'Add your first focus task'}</span>
                </button>
              )}
            </section>
          </div>
        )}
      </main>

      {/* Refined Settings Modal */}
      <AnimatePresence>
        {showSettings && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/45 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setShowSettings(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 12 }}
              onClick={(e) => e.stopPropagation()}
              dir={isAr ? 'rtl' : 'ltr'}
              className={`w-full max-w-md ${cardRadius} bg-bg-card border border-border text-text-primary shadow-2xl overflow-hidden`}
            >
              <div className="px-6 py-4 border-b border-border flex items-center justify-between">
                <h2 className={`${headingFont} font-bold text-lg`}>
                  {isAr ? 'إعدادات المؤقت' : 'Timer Settings'}
                </h2>
                <button
                  type="button"
                  onClick={() => setShowSettings(false)}
                  className="p-1.5 rounded-full text-text-secondary hover:text-text-primary cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-6 space-y-5">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-text-secondary mb-3">
                    {isAr ? 'المدة (بالدقائق)' : 'Durations (minutes)'}
                  </p>
                  <div className="grid grid-cols-3 gap-3">
                    <label className="space-y-1">
                      <span className="text-xs font-semibold text-text-secondary">
                        {isAr ? 'تركيز' : 'Focus'}
                      </span>
                      <input
                        type="number"
                        min={1}
                        max={180}
                        value={focusMins}
                        onChange={(e) => persistSettings({ focus: Number(e.target.value) || 25 })}
                        className="w-full px-3 py-2 rounded-xl bg-bg-secondary border border-border text-sm font-bold tabular-nums outline-none"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-xs font-semibold text-text-secondary">
                        {isAr ? 'قصيرة' : 'Short'}
                      </span>
                      <input
                        type="number"
                        min={1}
                        max={60}
                        value={shortBreakMins}
                        onChange={(e) => persistSettings({ short: Number(e.target.value) || 5 })}
                        className="w-full px-3 py-2 rounded-xl bg-bg-secondary border border-border text-sm font-bold tabular-nums outline-none"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-xs font-semibold text-text-secondary">
                        {isAr ? 'طويلة' : 'Long'}
                      </span>
                      <input
                        type="number"
                        min={1}
                        max={90}
                        value={longBreakMins}
                        onChange={(e) => persistSettings({ long: Number(e.target.value) || 15 })}
                        className="w-full px-3 py-2 rounded-xl bg-bg-secondary border border-border text-sm font-bold tabular-nums outline-none"
                      />
                    </label>
                  </div>
                </div>

                <div className="space-y-3.5 pt-4 border-t border-border">
                  {([
                    {
                      label: isAr ? 'تشغيل الاستراحة تلقائياً' : 'Auto-start breaks',
                      checked: autoStartBreaks,
                      toggle: () => persistSettings({ autoBreaks: !autoStartBreaks }),
                    },
                    {
                      label: isAr ? 'تشغيل التركيز تلقائياً' : 'Auto-start focus rounds',
                      checked: autoStartFocus,
                      toggle: () => persistSettings({ autoFocus: !autoStartFocus }),
                    },
                    {
                      label: isAr ? 'صوت تكتكة الساعة' : 'Clock ticking sound',
                      checked: tickSoundEnabled,
                      toggle: () => {
                        const next = !tickSoundEnabled;
                        persistSettings({ tick: next });
                        if (next) playTickPreview();
                      },
                      isTick: true,
                    },
                  ]).map((item: any) => (
                    <div key={item.label} className="flex items-center justify-between gap-3">
                      <span className="text-sm font-medium text-text-primary">{item.label}</span>
                      <div className="flex items-center gap-2">
                        {item.isTick && (
                          <button
                            type="button"
                            onClick={playTickPreview}
                            className="px-2.5 py-1 rounded-full bg-bg-secondary border border-border text-[11px] font-semibold text-text-secondary hover:text-text-primary cursor-pointer"
                          >
                            {isAr ? 'تجربة' : 'Test'}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={item.toggle}
                          className="w-11 h-6 rounded-full transition-colors relative cursor-pointer"
                          style={{
                            backgroundColor: item.checked ? phaseColor : trackColor,
                          }}
                        >
                          <span
                            className={`w-4.5 h-4.5 rounded-full bg-white shadow absolute top-[3px] transition-all ${
                              item.checked ? 'left-[22px]' : 'left-[3px]'
                            }`}
                          />
                        </button>
                      </div>
                    </div>
                  ))}

                  <div className="flex items-center justify-between pt-1">
                    <span className="text-sm font-medium text-text-primary">
                      {isAr ? 'استراحة طويلة كل (جلسات)' : 'Long break every'}
                    </span>
                    <input
                      type="number"
                      min={2}
                      max={12}
                      value={longBreakInterval}
                      onChange={(e) => persistSettings({ interval: Number(e.target.value) || 4 })}
                      className="w-16 px-2.5 py-1.5 rounded-xl bg-bg-secondary border border-border text-sm font-bold text-center tabular-nums outline-none"
                    />
                  </div>
                </div>
              </div>

              <div className="px-6 py-4 bg-bg-secondary/40 flex justify-end">
                <button
                  type="button"
                  onClick={() => setShowSettings(false)}
                  className="px-7 py-2 rounded-full text-white text-xs font-bold uppercase tracking-wider cursor-pointer"
                  style={{ backgroundColor: phaseColor }}
                >
                  {isAr ? 'حفظ وإغلاق' : 'Done'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default PomodoroPage;
