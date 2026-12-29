import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { supabase } from '../lib/supabase';
import { authFetch } from '../lib/api';
import {
  getPreferredFocusMinutes,
  normalizePomodoroStorage,
  pullSyncedPreferences,
  pushSyncedPreferences,
} from '../lib/preferences';

export type Theme = 'teal' | 'midnight' | 'aurora' | 'solar' | 'blush' | 'ocean' | 'lavender' | 'winter';
export type Mode = 'dark' | 'light';
export type MoodPreset = 'classic' | 'mood-1' | 'mood-2';
type Language = 'en' | 'ar';

export interface MoodPresetMeta {
  id: MoodPreset;
  label: string;
  nameEn: string;
  nameAr: string;
  descEn: string;
  descAr: string;
  vibeTagEn: string;
  vibeTagAr: string;
  lightBg: string;
  lightCard: string;
  lightAccent: string;
  darkBg: string;
  darkCard: string;
  darkAccent: string;
}

export const COLOR_PALETTES_META: { id: Theme; nameEn: string; nameAr: string; lightColor: string; darkColor: string }[] = [
  { id: 'teal', nameEn: 'Teal', nameAr: 'تركواز', lightColor: '#0d9488', darkColor: '#2dd4bf' },
  { id: 'midnight', nameEn: 'Midnight', nameAr: 'بنفسجي', lightColor: '#7C5CFC', darkColor: '#9d84fd' },
  { id: 'aurora', nameEn: 'Aurora', nameAr: 'أخضر', lightColor: '#00C896', darkColor: '#20d8a8' },
  { id: 'solar', nameEn: 'Solar', nameAr: 'عنبر', lightColor: '#F5A623', darkColor: '#f7b84f' },
  { id: 'blush', nameEn: 'Blush Rose', nameAr: 'وردي ناعم', lightColor: '#c46874', darkColor: '#e28d98' },
  { id: 'ocean', nameEn: 'Ocean Sage', nameAr: 'محيط ومرمية', lightColor: '#357a7c', darkColor: '#69b8b9' },
  { id: 'lavender', nameEn: 'Lavender', nameAr: 'لافندر', lightColor: '#7765b8', darkColor: '#a99be6' },
  { id: 'winter', nameEn: 'Nordic Frost', nameAr: 'شتاء بارد', lightColor: '#456c8f', darkColor: '#88b5de' },
];

export const MOOD_PRESETS_META: MoodPresetMeta[] = [
  {
    id: 'classic',
    label: 'Classic',
    nameEn: 'Modern Workspace',
    nameAr: 'مساحة عمل عصرية',
    descEn: 'Sleek glass cards, crisp sans layout, and customizable accent colors',
    descAr: 'تصميم عصري زجاجي سريع مع إمكانية تغيير لون التمييز من الإعدادات',
    vibeTagEn: 'Glass · Bento',
    vibeTagAr: 'زجاجي · عملي',
    lightBg: '#f8f6f2',
    lightCard: '#ffffff',
    lightAccent: '#0d9488',
    darkBg: '#0d0d0f',
    darkCard: '#1a1a1e',
    darkAccent: '#2dd4bf',
  },
  {
    id: 'mood-1',
    label: 'Mood 1',
    nameEn: 'Botanical Garden',
    nameAr: 'الحديقة الدافئة',
    descEn: 'Illustrated meadow sky hero, linen cards, wooden bookshelf & orchard trackers',
    descAr: 'بانر طبيعة وغيوم مرسوم، بطاقات كتان دافئة، رف كتب خشبي، وتصميم بستان هادئ',
    vibeTagEn: 'Illustrated · Linen',
    vibeTagAr: 'مرسوم · دافئ',
    lightBg: '#f2ede3',
    lightCard: '#fcfaf5',
    lightAccent: '#8f6b47',
    darkBg: '#171411',
    darkCard: '#241f1a',
    darkAccent: '#c89b6d',
  },
  {
    id: 'mood-2',
    label: 'Mood 2',
    nameEn: 'Soft Journal',
    nameAr: 'مفكرة ناعمة',
    descEn: 'Dotted confetti canvas, editorial serif titles, circular progress rings & pastel covers',
    descAr: 'خلفية منقطة ناعمة، عناوين سيريف أنيقة، حلقات تقدم دائرية، وأغلفة كتب باستيل',
    vibeTagEn: 'Editorial · Rings',
    vibeTagAr: 'تحريري · حلقات',
    lightBg: '#fdf6f6',
    lightCard: '#ffffff',
    lightAccent: '#c96f7b',
    darkBg: '#1a1214',
    darkCard: '#261b1e',
    darkAccent: '#e4939e',
  },
];

export interface ConfirmOptions {
  title?: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  danger?: boolean;
}

interface Notification {
  id: string;
  message: string;
  type: 'success' | 'error' | 'info';
}

interface AppContextType {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  mode: Mode;
  setMode: (mode: Mode) => void;
  moodPreset: MoodPreset;
  setMoodPreset: (mood: MoodPreset) => void;
  toggleMode: () => void;
  requestConfirm: (options: ConfirmOptions | string) => Promise<boolean>;
  language: Language;
  setLanguage: (lang: Language) => void;
  t: (key: string) => string;
  addNotification: (message: string, type: 'success' | 'error' | 'info', opts?: { title?: string; persist?: boolean }) => void;
  sendTestNotification: () => Promise<void>;
  notifications: Notification[];

  // Global Pomodoro
  activePomodoro: any;
  setActivePomodoro: (task: any) => void;
  pomodoroTime: number;
  setPomodoroTime: (time: number) => void;
  initialPomodoroTime: number;
  setInitialPomodoroTime: (time: number) => void;
  isPomodoroRunning: boolean;
  setIsPomodoroRunning: (running: boolean) => void;
  pomodoroPhase: 'focus' | 'break' | 'long-break';
  setPomodoroPhase: (phase: 'focus' | 'break' | 'long-break') => void;
  pomodoroCount: number;
  setPomodoroCount: (count: number) => void;
  soundMuted: boolean;
  setSoundMuted: (muted: boolean) => void;
  isPomodoroMinimized: boolean;
  setIsPomodoroMinimized: (minimized: boolean) => void;
  startPomodoroGlobal: (task: any) => void;
  showPomodoroEncouragement: boolean;
  setShowPomodoroEncouragement: (show: boolean) => void;
  taskRemindersEnabled: boolean;
  setTaskRemindersEnabled: (enabled: boolean) => void;
  habitRemindersEnabled: boolean;
  setHabitRemindersEnabled: (enabled: boolean) => void;
  aiSuggestionsEnabled: boolean;
  setAiSuggestionsEnabled: (enabled: boolean) => void;
  pomodoroMode: 'countdown' | 'stopwatch';
  setPomodoroMode: (mode: 'countdown' | 'stopwatch') => void;
  handleSaveStopwatchSession: (customDurationMins?: number) => Promise<void>;
  unlockPomodoroAudio: () => void;
  playTickPreview: () => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

const translations: Record<Language, Record<string, string>> = {
  en: {
    dashboard: 'Dashboard',
    chat: 'AI Chat',
    projects: 'Projects',
    plans: 'Plans',
    tasks: 'Tasks',
    habits: 'Habits',
    notes: 'Notes',
    settings: 'Settings',
    favorites: 'Favorites',
    calendar: 'Calendar',
    insights: 'Insights',
    good_morning: 'Good morning',
    good_afternoon: 'Good afternoon',
    good_evening: 'Good evening',
    good_night: 'Good night',
    daily_quote: 'Quote',
    pending_yesterday: 'PENDING FROM YESTERDAY',
    today_tasks: "TODAY'S TASKS",
    habits_today: 'HABITS TODAY',
    daily_habits: 'Daily Habits',
    view_all_tasks: 'View all tasks',
    start: 'Start',
    reschedule: 'Reschedule',
    remove: 'Remove',
    add_task: 'Add task',
    new_plan_via_ai: 'New Plan via AI',
    search_notes: 'Search notes...',
    grid: 'Grid',
    list: 'List',
    new_note: 'New Note',
    new_section: 'New section',
    all_notes: 'All Notes',
    search_favorites: 'Search favorites...',
    add_manually: 'Add manually',
    send_to_ai: 'Send to AI',
    language: 'Language',
    theme: 'Theme',
    notifications: 'Notifications',
    profile: 'Profile',
    your_tasks: 'Your tasks',
    accept_all: 'Accept all',
    delete_all: 'Delete all',
    career_discovery: 'Career Discovery & Analysis',
    discovery_phase: 'Discovery & Analysis Phase',
    add_to_plan: 'Add to plan',
    smart_suggestions: 'Smart Suggestions',
    based_on_chat: 'Based on our conversation',
    ai_assistant: 'AI Assistant',
    analyzing: 'Analyzing...',
    chat_placeholder: 'Talk to your career coach...',
    long_term_plans: 'Long-term Plans',
    monthly: 'Monthly',
    quarterly: 'Quarterly',
    yearly: 'Yearly',
    view_full_plan: 'View Full Plan',
    add_task_today: 'Add Task Today',
    streak: 'Streak',
    focus_score: 'Focus Score',
    habit_streak: 'Habit Streak',
    goals_met: 'Goals Met',
    daily_progress: 'Daily Progress',
    tasks_completed: 'TASKS COMPLETED',
    energy_level: 'ENERGY LEVEL',
    weekly_review: 'Weekly Review',
    today_schedule: "Today's Schedule",
    view_all: 'View All',
    manage: 'Manage',
    habit_tracker: 'Habit Tracker',
    note_saved: 'Note saved successfully',
    note_deleted: 'Note deleted',
    confirm_delete_note: 'Are you sure you want to delete this note?',
    save_note: 'Save Note',
    new_note_title: 'New Note',
    note_title_placeholder: 'Note title...',
    note_content_placeholder: 'Write your thoughts...',
    task_completed_xp: 'Task completed! +XP',
    task_rescheduled: 'Task rescheduled successfully',
    task_deleted: 'Task deleted',
    task_updated: 'Task updated successfully',
    task_added: 'Task added successfully',
    start_pomodoro: 'Start Pomodoro',
    habit_logged: 'Habit logged successfully! +XP',
    habit_created: 'Habit created successfully',
    favorite_added: 'Added to favorites',
    favorite_removed: 'Removed from favorites',
    notification_permission: 'Notification permission requested',
    streakDays: 'streak days',
    timesPerDay: 'Times per day',
    frequency: 'Frequency',
    reminderTime: 'Reminder Time',
    remindBefore: 'Remind me before',
    minutes: 'min',
    addHabit: 'Add Habit',
    editHabit: 'Edit Habit',
    deleteHabit: 'Delete Habit',
    activeHabits: 'Active habits',
    markDone: 'Mark Done',
    streak_maintained: 'Streak maintained!',
    confirmDelete: 'Are you sure you want to delete this?',
    cancel: 'Cancel',
    delete: 'Delete',
    save: 'Save',
    newHabit: 'New Habit',
    daily: 'Daily',
    weekly: 'Weekly',
    loading: 'Loading...',
    please_login: 'Please login first',
    error_saving_task: 'Error saving task',
    tomorrow: 'Tomorrow',
    next_week: 'Next Week',
    ideas: 'Ideas',
    work: 'Work',
    personal: 'Personal',
    current_phase: 'Current Phase',
    planned: 'Planned',
    defining_milestones: 'Defining milestones',
    flexible_duration: 'Flexible duration',
    new_plan: 'New Plan',
    plan_created: 'Plan created successfully',
    mode_light: 'Light',
    mode_dark: 'Dark',
    mode_mood: 'Mood 1',
    mood_classic: 'Classic',
    mood_1: 'Mood 1',
    drink_water: 'Drink water',
    how_do_you_feel: 'How do you feel?',
    top_3_today: 'Top 3 today',
    library: 'Library',
    sleep: 'Sleep',
    orchard: 'Orchard',
    breathe: 'Breathe',
    life_balance: 'Life balance',
    consistency: 'Consistency',
    plant_another: 'Plant another',
    open_day: 'Open day',
    where_youre_headed: "Where you're headed",
    goals: 'Goals',
  },
  ar: {
    dashboard: 'لوحة التحكم',
    chat: 'المحادثة الذكية',
    projects: 'المشاريع',
    plans: 'الخطط',
    tasks: 'المهام',
    habits: 'العادات',
    notes: 'الملاحظات',
    settings: 'الإعدادات',
    favorites: 'المفضلات',
    calendar: 'التقويم',
    insights: 'التحليلات والتقارير',
    good_morning: 'صباح الخير',
    good_afternoon: 'مساء الخير',
    good_evening: 'مساء الخير',
    good_night: 'طابت ليلتك',
    daily_quote: 'اقتباس اليوم',
    pending_yesterday: 'مهام معلقة من الأمس',
    today_tasks: 'مهام اليوم',
    habits_today: 'عادات اليوم',
    daily_habits: 'العادات اليومية',
    view_all_tasks: 'عرض كل المهام',
    start: 'ابدأ',
    reschedule: 'إعادة جدولة',
    remove: 'حذف',
    add_task: 'إضافة مهمة',
    new_plan_via_ai: 'خطة جديدة بالذكاء الاصطناعي',
    search_notes: 'البحث في الملاحظات...',
    grid: 'شبكة',
    list: 'قائمة',
    new_note: 'ملاحظة جديدة',
    new_section: 'قسم جديد',
    all_notes: 'كل الملاحظات',
    search_favorites: 'البحث في المفضلات...',
    add_manually: 'إضافة يدوياً',
    send_to_ai: 'إرسال للذكاء الاصطناعي',
    language: 'اللغة',
    theme: 'السمة',
    notifications: 'التنبيهات',
    profile: 'الملف الشخصي',
    your_tasks: 'مهامك المقترحة',
    accept_all: 'قبول الكل',
    delete_all: 'حذف الكل',
    career_discovery: 'اكتشاف وتحليل المسار المهني',
    discovery_phase: 'مرحلة الاكتشاف والتحليل',
    add_to_plan: 'إضافة للخطة',
    smart_suggestions: 'اقتراحات ذكية',
    based_on_chat: 'بناءً على محادثتنا',
    ai_assistant: 'المساعد الذكي',
    analyzing: 'جاري التحليل...',
    chat_placeholder: 'تحدث مع مدربك المهني...',
    long_term_plans: 'الخطط طويلة المدى',
    monthly: 'شهري',
    quarterly: 'ربع سنوي',
    yearly: 'سنوي',
    view_full_plan: 'عرض الخطة الكاملة',
    add_task_today: 'إضافة مهمة لليوم',
    streak: 'سلسلة',
    focus_score: 'درجة التركيز',
    habit_streak: 'سلسلة العادات',
    goals_met: 'الأهداف المحققة',
    daily_progress: 'التقدم اليومي',
    tasks_completed: 'المهام المكتملة',
    energy_level: 'مستوى الطاقة',
    weekly_review: 'المراجعة الأسبوعية',
    today_schedule: 'جدول اليوم',
    view_all: 'عرض الكل',
    manage: 'إدارة',
    habit_tracker: 'تتبع العادات',
    note_saved: 'تم حفظ الملاحظة بنجاح',
    note_deleted: 'تم حذف الملاحظة',
    confirm_delete_note: 'هل أنت متأكد من حذف هذه الملاحظة؟',
    save_note: 'حفظ الملاحظة',
    new_note_title: 'ملاحظة جديدة',
    note_title_placeholder: 'عنوان الملاحظة...',
    note_content_placeholder: 'اكتب أفكارك...',
    task_completed_xp: 'تم إكمال المهمة! +XP',
    task_rescheduled: 'تم إعادة جدولة المهمة بنجاح',
    task_deleted: 'تم حذف المهمة',
    task_updated: 'تم تحديث المهمة بنجاح',
    task_added: 'تم إضافة المهمة بنجاح',
    start_pomodoro: 'بدء بومودورو',
    habit_logged: 'تم تسجيل العادة بنجاح! +XP',
    habit_created: 'تم إنشاء العادة بنجاح',
    favorite_added: 'تمت الإضافة للمفضلة',
    favorite_removed: 'تم الحذف من المفضلة',
    notification_permission: 'تم طلب إذن التنبيهات',
    streakDays: 'أيام متتالية',
    timesPerDay: 'مرات يومياً',
    frequency: 'التكرار',
    reminderTime: 'وقت التذكير',
    remindBefore: 'ذكرني قبل',
    minutes: 'دقيقة',
    addHabit: 'إضافة عادة',
    editHabit: 'تعديل العادة',
    deleteHabit: 'حذف العادة',
    activeHabits: 'العادات النشطة',
    markDone: 'تم الإنجاز',
    streak_maintained: 'حافظت على تتابع أيامك!',
    confirmDelete: 'هل أنت متأكد من الحذف؟',
    cancel: 'إلغاء',
    delete: 'حذف',
    save: 'حفظ',
    newHabit: 'عادة جديدة',
    daily: 'يومي',
    weekly: 'أسبوعي',
    loading: 'جاري التحميل...',
    please_login: 'يرجى تسجيل الدخول أولاً',
    error_saving_task: 'حدث خطأ أثناء حفظ المهمة',
    tomorrow: 'غداً',
    next_week: 'الأسبوع القادم',
    ideas: 'أفكار',
    work: 'عمل',
    personal: 'شخصي',
    current_phase: 'المرحلة الحالية',
    planned: 'مخطط له',
    defining_milestones: 'تحديد الأهداف',
    flexible_duration: 'مدة مرنة',
    new_plan: 'خطة جديدة',
    plan_created: 'تم إنشاء الخطة بنجاح',
    mode_light: 'فاتح',
    mode_dark: 'داكن',
    mode_mood: 'Mood 1',
    mood_classic: 'Classic',
    mood_1: 'Mood 1',
    drink_water: 'شرب الماء',
    how_do_you_feel: 'إيه شعورك النهاردة؟',
    top_3_today: 'أهم ٣ مهام اليوم',
    library: 'المكتبة',
    sleep: 'النوم',
    orchard: 'البستان',
    breathe: 'تنفّس',
    life_balance: 'توازن الحياة',
    consistency: 'الاستمرارية',
    plant_another: 'ازرع عادة جديدة',
    open_day: 'افتح اليوم',
    where_youre_headed: 'إلى أين تتجه',
    goals: 'الأهداف',
  }
};

export const AppContextProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [theme, setTheme] = useState<Theme>(() => {
    const saved = localStorage.getItem('theme') as Theme | null;
    if (saved && ['teal', 'midnight', 'aurora', 'solar', 'blush', 'ocean', 'lavender', 'winter'].includes(saved)) {
      return saved;
    }
    const savedMood = localStorage.getItem('moodPreset');
    if (savedMood === 'mood-3') return 'ocean';
    if (savedMood === 'mood-4') return 'lavender';
    if (savedMood === 'winter') return 'winter';
    return 'midnight';
  });
  const [mode, setModeState] = useState<Mode>(() => {
    const saved = localStorage.getItem('mode');
    if (saved === 'light' || saved === 'dark') return saved;
    if (saved === 'mood') return 'light';
    return 'dark';
  });
  const [moodPreset, setMoodPresetState] = useState<MoodPreset>(() => {
    const savedMood = localStorage.getItem('moodPreset');
    if (savedMood === 'classic' || savedMood === 'mood-1' || savedMood === 'mood-2') {
      return savedMood;
    }
    if (savedMood === 'mood-3' || savedMood === 'mood-4' || savedMood === 'winter') {
      return 'classic';
    }
    if (localStorage.getItem('mode') === 'mood') return 'mood-1';
    return 'classic';
  });
  const setMode = (next: Mode) => setModeState(next);
  const setMoodPreset = (next: MoodPreset) => setMoodPresetState(next);
  const [language, setLanguage] = useState<Language>(() => (localStorage.getItem('language') as Language) || 'en');
  const prefsHydratedRef = useRef(false);

  // Normalize legacy Pomodoro localStorage keys once and hydrate synced preferences from Supabase
  useEffect(() => {
    normalizePomodoroStorage();
    let mounted = true;
    pullSyncedPreferences().then((remote) => {
      if (!mounted) return;
      if (remote) {
        if (remote.theme && ['teal', 'midnight', 'aurora', 'solar', 'blush', 'ocean', 'lavender', 'winter'].includes(remote.theme)) {
          setTheme(remote.theme as Theme);
        }
        if (remote.mode === 'light' || remote.mode === 'dark') {
          setModeState(remote.mode);
        }
        if (remote.moodPreset && ['classic', 'mood-1', 'mood-2'].includes(remote.moodPreset)) {
          setMoodPresetState(remote.moodPreset);
        }
        if (remote.language === 'ar' || remote.language === 'en') {
          setLanguage(remote.language);
        }
      }
      prefsHydratedRef.current = true;
    });
    return () => {
      mounted = false;
    };
  }, []);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [confirmState, setConfirmState] = useState<{
    options: ConfirmOptions;
    resolve: (result: boolean) => void;
  } | null>(null);

  const requestConfirm = (input: ConfirmOptions | string): Promise<boolean> => {
    const options: ConfirmOptions = typeof input === 'string' ? { message: input } : input;
    return new Promise((resolve) => {
      setConfirmState({ options, resolve });
    });
  };

  const handleCloseConfirm = (accepted: boolean) => {
    if (confirmState) {
      confirmState.resolve(accepted);
      setConfirmState(null);
    }
  };

  // Notifications Preferences
  const [taskRemindersEnabled, setTaskRemindersEnabled] = useState<boolean>(() => localStorage.getItem('taskRemindersEnabled') !== 'false');
  const [habitRemindersEnabled, setHabitRemindersEnabled] = useState<boolean>(() => localStorage.getItem('habitRemindersEnabled') !== 'false');
  const [aiSuggestionsEnabled, setAiSuggestionsEnabled] = useState<boolean>(() => localStorage.getItem('aiSuggestionsEnabled') !== 'false');

  // Pomodoro Global State (Restored from localStorage for tab-close/background resilience)
  const [activePomodoro, setActivePomodoro] = useState<any | null>(() => {
    try {
      const saved = localStorage.getItem('pomodoro_active_task');
      return saved ? JSON.parse(saved) : null;
    } catch { return null; }
  });
  const [pomodoroMode, setPomodoroMode] = useState<'countdown' | 'stopwatch'>(() => {
    const saved = localStorage.getItem('pomodoro_mode');
    return saved === 'stopwatch' ? 'stopwatch' : 'countdown';
  });
  const [pomodoroTime, setPomodoroTime] = useState(() => {
    const isRunning = localStorage.getItem('pomodoro_is_running') === 'true';
    const mode = localStorage.getItem('pomodoro_mode') || 'countdown';
    if (isRunning) {
      if (mode === 'countdown') {
        const endTimestamp = localStorage.getItem('pomodoro_end_timestamp');
        if (endTimestamp) {
          const left = Math.max(0, Math.ceil((parseInt(endTimestamp, 10) - Date.now()) / 1000));
          return left;
        }
      } else {
        // Stopwatch
        const startTimestamp = localStorage.getItem('pomodoro_start_timestamp');
        if (startTimestamp) {
          const elapsed = Math.max(0, Math.floor((Date.now() - parseInt(startTimestamp, 10)) / 1000));
          return elapsed;
        }
      }
    }
    const savedTime = localStorage.getItem('pomodoro_time_left');
    return savedTime ? parseInt(savedTime, 10) : 25 * 60;
  });
  const [initialPomodoroTime, setInitialPomodoroTime] = useState(() => {
    const saved = localStorage.getItem('pomodoro_initial_time');
    return saved ? parseInt(saved, 10) : 25 * 60;
  });
  const [isPomodoroRunning, setIsPomodoroRunning] = useState(() => {
    const isRunning = localStorage.getItem('pomodoro_is_running') === 'true';
    const mode = localStorage.getItem('pomodoro_mode') || 'countdown';
    if (isRunning) {
      if (mode !== 'stopwatch') {
        const endTimestamp = localStorage.getItem('pomodoro_end_timestamp');
        if (endTimestamp) {
          const left = parseInt(endTimestamp, 10) - Date.now();
          if (left > 0) return true;
        }
      } else {
        return true;
      }
    }
    return false;
  });
  const [pomodoroPhase, setPomodoroPhase] = useState<'focus' | 'break' | 'long-break'>(() => {
    return (localStorage.getItem('pomodoro_phase') as any) || 'focus';
  });
  const [pomodoroCount, setPomodoroCount] = useState(() => {
    const saved = localStorage.getItem('pomodoro_count');
    return saved ? parseInt(saved, 10) : 0;
  });
  const [soundMuted, setSoundMuted] = useState<boolean>(() => localStorage.getItem('soundMuted') === 'true');
  const [isPomodoroMinimized, setIsPomodoroMinimized] = useState(false);
  const [showPomodoroEncouragement, setShowPomodoroEncouragement] = useState(false);

  // Sync state changes to localStorage
  useEffect(() => {
    localStorage.setItem('pomodoro_is_running', String(isPomodoroRunning));
  }, [isPomodoroRunning]);

  useEffect(() => {
    if (activePomodoro) {
      localStorage.setItem('pomodoro_active_task', JSON.stringify(activePomodoro));
    } else {
      localStorage.removeItem('pomodoro_active_task');
    }
  }, [activePomodoro]);

  useEffect(() => {
    localStorage.setItem('pomodoro_mode', pomodoroMode);
  }, [pomodoroMode]);

  useEffect(() => {
    localStorage.setItem('pomodoro_phase', pomodoroPhase);
  }, [pomodoroPhase]);

  useEffect(() => {
    localStorage.setItem('pomodoro_count', String(pomodoroCount));
  }, [pomodoroCount]);

  useEffect(() => {
    localStorage.setItem('pomodoro_initial_time', String(initialPomodoroTime));
  }, [initialPomodoroTime]);

  useEffect(() => {
    localStorage.setItem('pomodoro_time_left', String(pomodoroTime));
  }, [pomodoroTime]);


  // Audio Synthesizer Helpers for warm clearly-audible mechanical tick-tock and chime
  const tickCtxRef = useRef<AudioContext | null>(null);

  const ensureTickAudioCtx = (): AudioContext | null => {
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return null;
      if (!tickCtxRef.current || tickCtxRef.current.state === 'closed') {
        tickCtxRef.current = new AudioCtx();
      }
      const ctx = tickCtxRef.current;
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      return ctx;
    } catch {
      return null;
    }
  };

  const unlockPomodoroAudio = () => {
    const ctx = ensureTickAudioCtx();
    if (!ctx) return;
    try {
      // Short silent buffer guarantees unlock on Safari/Chrome
      const buf = ctx.createBuffer(1, 1, ctx.sampleRate);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.connect(ctx.destination);
      src.start(0);
    } catch {}
  };

  // Unlock AudioContext on first user click/key so interval ticks are never silenced by autoplay policy
  useEffect(() => {
    const unlockOnce = () => {
      if (tickCtxRef.current && tickCtxRef.current.state === 'running') return;
      ensureTickAudioCtx();
    };
    window.addEventListener('pointerdown', unlockOnce, { passive: true });
    window.addEventListener('keydown', unlockOnce, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlockOnce);
      window.removeEventListener('keydown', unlockOnce);
    };
  }, []);

  const playTickSound = (secsRemaining?: number, force = false) => {
    if (!force && (soundMuted || localStorage.getItem('pomodoro_tick_enabled') === 'false')) return;
    const audioCtx = ensureTickAudioCtx();
    if (!audioCtx || audioCtx.state !== 'running') return;
    try {
      const now = audioCtx.currentTime;
      const isTick = (secsRemaining ?? 0) % 2 === 0;

      // Crisp warm mechanical clock tick-tock (woodblock body + tiny transient click)
      const osc = audioCtx.createOscillator();
      const gainNode = audioCtx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(isTick ? 1150 : 880, now);
      osc.frequency.exponentialRampToValueAtTime(isTick ? 340 : 260, now + 0.028);

      gainNode.gain.setValueAtTime(0.0001, now);
      gainNode.gain.linearRampToValueAtTime(isTick ? 0.22 : 0.16, now + 0.002);
      gainNode.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);

      osc.connect(gainNode);
      gainNode.connect(audioCtx.destination);

      osc.start(now);
      osc.stop(now + 0.065);
    } catch {
      // Ignore audio errors gracefully
    }
  };

  const playTickPreview = () => {
    unlockPomodoroAudio();
    setTimeout(() => playTickSound(0, true), 40);
  };

  const playBeepSound = () => {
    if (soundMuted) return;
    try {
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const notes = [523.25, 659.25, 783.99]; // C5, E5, G5 triple chime
      notes.forEach((freq, idx) => {
        const osc = audioCtx.createOscillator();
        const gainNode = audioCtx.createGain();
        
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, audioCtx.currentTime + idx * 0.12);
        gainNode.gain.setValueAtTime(0.04, audioCtx.currentTime + idx * 0.12);
        gainNode.gain.exponentialRampToValueAtTime(0.00001, audioCtx.currentTime + idx * 0.12 + 0.3);
        
        osc.connect(gainNode);
        gainNode.connect(audioCtx.destination);
        
        osc.start(audioCtx.currentTime + idx * 0.12);
        osc.stop(audioCtx.currentTime + idx * 0.12 + 0.35);
      });
    } catch (e) {
      // Click restriction/permission error ignored
    }
  };

  // Global handle Pomodoro Phase completion
  const handleGlobalPomodoroEnd = async () => {
    setIsPomodoroRunning(false);
    playBeepSound();

    if (pomodoroPhase === 'focus') {
      const newCount = pomodoroCount + 1;
      setPomodoroCount(newCount);
      setShowPomodoroEncouragement(true);

      // Record canonical Pomodoro Session inside DB
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (user && activePomodoro) {
          const durationMins = Math.round(initialPomodoroTime / 60);
          await supabase.from('pomodoro_sessions').insert({
            user_id: user.id,
            task_id: activePomodoro.id,
            duration_minutes: durationMins,
            completed: true,
            completed_at: new Date().toISOString()
          });

          // UPDATE TASK SPENT MINUTES DIRECTLY (Safely)
          try {
            const { data: currentTask } = await supabase
              .from('tasks')
              .select('spent_min')
              .eq('id', activePomodoro.id)
              .maybeSingle();
            
            const currentSpent = currentTask?.spent_min || 0;
            await supabase
              .from('tasks')
              .update({ spent_min: currentSpent + durationMins })
              .eq('id', activePomodoro.id);
          } catch (taskErr) {
            console.error("Error updating task spent_min:", taskErr);
          }

          // NEW: Link/rollover task hours to project total hours if task has a project_id
          if (activePomodoro.project_id) {
            await authFetch(`/api/projects/${activePomodoro.project_id}/sessions`, {
              method: 'POST',
              body: JSON.stringify({
                title: language === 'ar' ? `جلسة تركيز بومودورو: ${activePomodoro.title}` : `Pomodoro Session: ${activePomodoro.title}`,
                description: language === 'ar' ? 'تم إكمال جلسة تركيز كاملة بنجاح' : 'Completed focus session successfully',
                duration: durationMins,
                tasksCompleted: [activePomodoro.title],
                notes: `Pomodoro session logged on task: ${activePomodoro.title}`,
                mood: 'productive',
                date: new Date().toISOString().split('T')[0]
              })
            });
          }
        }
      } catch (err) {
        console.error("Error saving global pomodoro session:", err);
      }

      const savedLongInterval = Math.max(2, Number(localStorage.getItem('pomodoro_long_interval')) || 4);
      const isLongBreak = newCount % savedLongInterval === 0;
      const shortBreakMins = Math.max(1, Number(localStorage.getItem('pomodoro_short_break')) || 5);
      const longBreakMins = Math.max(1, Number(localStorage.getItem('pomodoro_long_break')) || 15);
      const breakMins = isLongBreak ? longBreakMins : shortBreakMins;
      const nextPhaseState = isLongBreak ? 'long-break' : 'break';
      const autoStartBreaks = localStorage.getItem('pomodoro_auto_breaks') === 'true';

      setPomodoroPhase(nextPhaseState);
      setPomodoroTime(breakMins * 60);
      setInitialPomodoroTime(breakMins * 60);
      if (autoStartBreaks) {
        localStorage.setItem('pomodoro_end_timestamp', String(Date.now() + breakMins * 60 * 1000));
        localStorage.setItem('pomodoro_is_running', 'true');
        setIsPomodoroRunning(true);
      }
      addNotification(language === 'ar' ? `رائع تم إكمال جلسة التركيز! استراحة لمدة ${breakMins} دقائق 🌟` : `Fantastic job! Taking a ${breakMins} mins break 🌟`, 'success');

      if ('Notification' in window && Notification.permission === 'granted') {
        new Notification(language === 'ar' ? 'جلسة الـ Focus انتهت!' : 'Focus Session Finished!', {
          body: language === 'ar' ? `حان وقت الاستراحة (${breakMins} دقائق)` : `Time for a well-deserved ${breakMins}m break!`,
          icon: '/favicon.ico'
        });
      }
    } else {
      setPomodoroPhase('focus');
      const preferredLength = getPreferredFocusMinutes();
      const focusSecs = preferredLength * 60;
      const autoStartFocus = localStorage.getItem('pomodoro_auto_focus') === 'true';
      setPomodoroTime(focusSecs);
      setInitialPomodoroTime(focusSecs);
      if (autoStartFocus) {
        localStorage.setItem('pomodoro_end_timestamp', String(Date.now() + focusSecs * 1000));
        localStorage.setItem('pomodoro_is_running', 'true');
        setIsPomodoroRunning(true);
      }
      addNotification(language === 'ar' ? 'انتهت الاستراحة! هيا لنركز مجدداً 💪' : 'Break is over! Clear your mind and let\'s focus 💪', 'info');

      if ('Notification' in window && Notification.permission === 'granted') {
        new Notification(language === 'ar' ? 'انتهت الاستراحة!' : 'Break Over!', {
          body: language === 'ar' ? 'هل أنت مستعد لجلسة التركيز القادمة؟' : 'Ready to dive back into your focused session?',
          icon: '/favicon.ico'
        });
      }
    }
  };

  // Stopwatch completion & saving session linked to project total spent hours
  const handleSaveStopwatchSession = async (customDurationMins?: number) => {
    setIsPomodoroRunning(false);
    playBeepSound();

    const actualSeconds = pomodoroTime;
    const durationMins = customDurationMins ?? Math.max(1, Math.round(actualSeconds / 60));

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (user && activePomodoro) {
        // 1. Record canonical Pomodoro session row linked to task
        await supabase.from('pomodoro_sessions').insert({
          user_id: user.id,
          task_id: activePomodoro.id,
          duration_minutes: durationMins,
          completed: true,
          completed_at: new Date().toISOString()
        });

        // UPDATE TASK SPENT MINUTES DIRECTLY (Safely)
        try {
          const { data: currentTask } = await supabase
            .from('tasks')
            .select('spent_min')
            .eq('id', activePomodoro.id)
            .maybeSingle();
          
          const currentSpent = currentTask?.spent_min || 0;
          await supabase
            .from('tasks')
            .update({ spent_min: currentSpent + durationMins })
            .eq('id', activePomodoro.id);
        } catch (taskErr) {
          console.error("Error updating task spent_min:", taskErr);
        }

        // 2. Record workspace session linked to parent project for total spent hours tracking
        if (activePomodoro.project_id) {
          await authFetch(`/api/projects/${activePomodoro.project_id}/sessions`, {
            method: 'POST',
            body: JSON.stringify({
              title: language === 'ar' ? `ساعة توقيت: ${activePomodoro.title}` : `Stopwatch Timer: ${activePomodoro.title}`,
              description: language === 'ar' ? `جلسة عمل تتبع مستمرة مكتملة` : `Stopwatch focus tracking completed`,
              duration: durationMins,
              tasksCompleted: [activePomodoro.title],
              notes: `Stopwatch focus session logged on task: ${activePomodoro.title}`,
              mood: 'productive',
              date: new Date().toISOString().split('T')[0]
            })
          });
        }

        // Show encouragement
        setShowPomodoroEncouragement(true);
        addNotification(language === 'ar' ? 'تم حفظ تقدم الجلسة وتحديث ساعات المشروع بنجاح!' : 'Focus session saved! Project total spent hours updated.', 'success');
      }
    } catch (e) {
      console.error("Error saving stopwatch session:", e);
    }
  };

  // Global ticker effect with background-proof timestamp calculations
  useEffect(() => {
    let interval: any;
    if (isPomodoroRunning) {
      if (pomodoroMode !== 'stopwatch') {
        const storedEnd = localStorage.getItem('pomodoro_end_timestamp');
        if (!storedEnd || parseInt(storedEnd, 10) <= Date.now()) {
          localStorage.setItem('pomodoro_end_timestamp', String(Date.now() + pomodoroTime * 1000));
        }
      } else {
        const storedStart = localStorage.getItem('pomodoro_start_timestamp');
        if (!storedStart) {
          localStorage.setItem('pomodoro_start_timestamp', String(Date.now() - pomodoroTime * 1000));
        }
      }

      interval = setInterval(() => {
        if (pomodoroMode === 'stopwatch') {
          const storedStart = localStorage.getItem('pomodoro_start_timestamp');
          if (storedStart) {
            const startVal = parseInt(storedStart, 10);
            const elapsed = Math.max(0, Math.floor((Date.now() - startVal) / 1000));
            setPomodoroTime(elapsed);
            if (pomodoroPhase === 'focus') {
              playTickSound(elapsed);
            }
          } else {
            setPomodoroTime(prev => {
              if (pomodoroPhase === 'focus') playTickSound(prev);
              return prev + 1;
            });
          }
        } else {
          const storedEnd = localStorage.getItem('pomodoro_end_timestamp');
          if (storedEnd) {
            const endVal = parseInt(storedEnd, 10);
            const timeLeft = Math.max(0, Math.ceil((endVal - Date.now()) / 1000));
            setPomodoroTime(timeLeft);
            
            if (timeLeft <= 0) {
              clearInterval(interval);
              localStorage.removeItem('pomodoro_end_timestamp');
              localStorage.setItem('pomodoro_is_running', 'false');
              setTimeout(() => {
                handleGlobalPomodoroEnd();
              }, 10);
            } else {
              if (pomodoroPhase === 'focus') {
                playTickSound(timeLeft);
              }
            }
          }
        }
      }, 1000);
    } else {
      localStorage.removeItem('pomodoro_end_timestamp');
      localStorage.removeItem('pomodoro_start_timestamp');
    }
    return () => clearInterval(interval);
  }, [isPomodoroRunning, pomodoroPhase, soundMuted, activePomodoro, pomodoroMode]);

  // Global Start Action
  const startPomodoroGlobal = async (task: any) => {
    try {
      // 1. Instantly set task status to in_progress (or doing) in database
      const { error } = await supabase
        .from('tasks')
        .update({ status: 'in_progress' })
        .eq('id', task.id);
      
      if (error) {
        // Fallback or backup name: 'doing' (some workspaces use 'doing' some use 'in_progress')
        await supabase
          .from('tasks')
          .update({ status: 'doing' })
          .eq('id', task.id);
      }
    } catch (e) {
      console.error("Error setting task status:", e);
    }

    // 2. Set timer constants
    const preferredLength = getPreferredFocusMinutes();
    setActivePomodoro(task);
    if (pomodoroMode === 'stopwatch') {
      setInitialPomodoroTime(0);
      setPomodoroTime(0);
    } else {
      setInitialPomodoroTime(preferredLength * 60);
      setPomodoroTime(preferredLength * 60);
    }
    setIsPomodoroRunning(true);
    setPomodoroPhase('focus');
    setIsPomodoroMinimized(false);

    if (pomodoroMode === 'stopwatch') {
      addNotification(language === 'ar' ? 'بدأ احتساب وقت المذاكرة/العمل ساعة توقيت!' : 'Stopwatch started on active focus!', 'success');
    } else {
      addNotification(language === 'ar' ? 'بدأت جلسة بومودورو! تم تحويل المهمة إلى قيد التنفيذ' : 'Pomodoro session started! Task moved to Active Focus', 'success');
    }

    // 3. Directly redirect to /pomodoro/taskid page
    window.history.pushState(null, '', `/pomodoro/${task.id}`);
    window.dispatchEvent(new PopStateEvent('popstate'));
  };

  const sharedAudioCtxRef = React.useRef<AudioContext | null>(null);

  const playChimeSound = (variant: 'success' | 'error' | 'info' | 'alarm' = 'alarm', forcePlay = false) => {
    if (soundMuted && !forcePlay) return;
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;

      if (!sharedAudioCtxRef.current || sharedAudioCtxRef.current.state === 'closed') {
        sharedAudioCtxRef.current = new AudioCtx();
      }
      const audioCtx = sharedAudioCtxRef.current;

      const scheduleNotes = () => {
        const now = audioCtx.currentTime;
        if (variant === 'error') {
          [360, 270].forEach((freq, idx) => {
            const osc = audioCtx.createOscillator();
            const gainNode = audioCtx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(freq, now + idx * 0.14);
            gainNode.gain.setValueAtTime(0.001, now + idx * 0.14);
            gainNode.gain.linearRampToValueAtTime(0.22, now + idx * 0.14 + 0.02);
            gainNode.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.14 + 0.28);
            osc.connect(gainNode);
            gainNode.connect(audioCtx.destination);
            osc.start(now + idx * 0.14);
            osc.stop(now + idx * 0.14 + 0.3);
          });
        } else if (variant === 'alarm') {
          // Clear, warm double bell chime (D5 -> F#5 -> A5 -> D6)
          const notes = [587.33, 739.99, 880, 1174.66];
          notes.forEach((freq, idx) => {
            const osc = audioCtx.createOscillator();
            const gainNode = audioCtx.createGain();
            osc.type = 'sine';
            const start = now + idx * 0.11;
            osc.frequency.setValueAtTime(freq, start);
            gainNode.gain.setValueAtTime(0.001, start);
            gainNode.gain.linearRampToValueAtTime(0.28, start + 0.02);
            gainNode.gain.exponentialRampToValueAtTime(0.0001, start + 0.55);
            osc.connect(gainNode);
            gainNode.connect(audioCtx.destination);
            osc.start(start);
            osc.stop(start + 0.58);
          });
        } else {
          // Crisp sparkling chime (A5 -> C#6 -> E6 -> A6)
          const notes = [880, 1108.73, 1318.51, 1760];
          notes.forEach((freq, idx) => {
            const osc = audioCtx.createOscillator();
            const gainNode = audioCtx.createGain();
            osc.type = 'sine';
            const start = now + idx * 0.085;
            osc.frequency.setValueAtTime(freq, start);
            gainNode.gain.setValueAtTime(0.001, start);
            gainNode.gain.linearRampToValueAtTime(0.22, start + 0.02);
            gainNode.gain.exponentialRampToValueAtTime(0.0001, start + 0.45);
            osc.connect(gainNode);
            gainNode.connect(audioCtx.destination);
            osc.start(start);
            osc.stop(start + 0.48);
          });
        }
      };

      if (audioCtx.state === 'suspended') {
        audioCtx.resume().then(scheduleNotes).catch(() => {});
      } else {
        scheduleNotes();
      }
    } catch (e) {
      console.error('Failed to play notification sound:', e);
    }
  };

  const addNotification = (message: string, type: 'success' | 'error' | 'info') => {
    const id = Math.random().toString(36).substring(7);
    setNotifications(prev => [...prev, { id, message, type }]);

    // Play notification sound if sound is not muted
    playChimeSound(type);

    setTimeout(() => {
      setNotifications(prev => prev.filter(n => n.id !== id));
    }, 5000);
  };

  const parseTimeToHoursAndMinutes = (timeStr: string): { hours: number; minutes: number } | null => {
    if (!timeStr) return null;
    const str = String(timeStr).trim().toLowerCase();
    
    if (/am|pm/i.test(str)) {
      const match = str.match(/^(\d{1,2}):(\d{2})\s*(am|pm)$/i);
      if (match) {
        let hh = parseInt(match[1], 10);
        const mm = parseInt(match[2], 10);
        const ampm = match[3];
        if (ampm === 'pm' && hh < 12) hh += 12;
        if (ampm === 'am' && hh === 12) hh = 0;
        return { hours: hh, minutes: mm };
      }
    }
    
    const parts = str.split(':');
    if (parts.length >= 2) {
      const hh = parseInt(parts[0], 10);
      const mm = parseInt(parts[1], 10);
      if (!isNaN(hh) && !isNaN(mm)) {
        return { hours: hh, minutes: mm };
      }
    }
    return null;
  };

  const persistLocalNotification = (entry: {
    id: string;
    title: string;
    message: string;
    type: string;
    is_read: boolean;
    created_at: string;
  }) => {
    try {
      const existing = JSON.parse(localStorage.getItem('local_notifications') || '[]');
      const deduped = [entry, ...existing.filter((x: any) => x.id !== entry.id)].slice(0, 40);
      localStorage.setItem('local_notifications', JSON.stringify(deduped));
      window.dispatchEvent(new CustomEvent('notifications:updated'));
    } catch {}
  };

  const saveReminderNotification = async (params: {
    userId: string;
    type: string;
    title: string;
    body: string;
    refId?: string;
    uniqueKey: string;
  }) => {
    const localEntry = {
      id: `local_${params.uniqueKey}`,
      title: params.title,
      message: params.body,
      type: params.type,
      is_read: false,
      created_at: new Date().toISOString(),
    };

    try {
      const { error } = await supabase.from('notifications').insert({
        user_id: params.userId,
        type: params.type,
        title: params.title,
        body: params.body,
        ref_id: params.refId || null,
        is_read: false,
      });

      if (error) {
        console.warn('Supabase notifications insert failed, storing locally:', error.message);
        persistLocalNotification(localEntry);
      } else {
        window.dispatchEvent(new CustomEvent('notifications:updated'));
      }
    } catch (err) {
      console.warn('Supabase notifications insert exception, storing locally:', err);
      persistLocalNotification(localEntry);
    }

    // Play alarm sound on reminder (respecting mute toggle)
    playChimeSound('alarm');

    try {
      if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
        new Notification(params.title, {
          body: params.body,
          icon: '/favicon.ico',
          tag: params.uniqueKey,
        });
      }
    } catch (err) {
      console.warn('Browser notification skipped:', err);
    }
  };

  const sendTestNotification = async () => {
    const title = language === 'ar' ? 'اختبار التنبيهات' : 'Notification Test';
    const body =
      language === 'ar'
        ? 'نظام التنبيهات شغال بنجاح! هتصلك تذكيرات المهام والعادات هنا.'
        : 'Notifications are working! Task and habit reminders will appear here.';

    // Play immediately inside the click gesture (before any await) so browsers never block audio
    playChimeSound('alarm', true);

    try {
      if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'default') {
        await Notification.requestPermission().catch(() => {});
      }
    } catch {}

    addNotification(body, 'info');

    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.user) {
        await saveReminderNotification({
          userId: session.user.id,
          type: 'system_test',
          title,
          body,
          uniqueKey: `test_${Date.now()}`,
        });
        return;
      }
    } catch {}

    persistLocalNotification({
      id: `local_test_${Date.now()}`,
      title,
      message: body,
      type: 'system_test',
      is_read: false,
      created_at: new Date().toISOString(),
    });
  };

  const firedNotifications = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (typeof window === 'undefined') return;
    // Load previously fired keys from today so reloads don't spam duplicates
    try {
      const now = new Date();
      const todayKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
      const saved = JSON.parse(localStorage.getItem(`fired_notifs_${todayKey}`) || '[]');
      if (Array.isArray(saved)) saved.forEach((k) => firedNotifications.current.add(k));
    } catch {}

    try {
      if ('Notification' in window && Notification.permission === 'default') {
        Notification.requestPermission().catch(() => {});
      }
    } catch {}

    const markFired = (todayKey: string, key: string) => {
      firedNotifications.current.add(key);
      try {
        localStorage.setItem(
          `fired_notifs_${todayKey}`,
          JSON.stringify(Array.from(firedNotifications.current).slice(-120)),
        );
      } catch {}
    };

    const checkReminders = async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (!session?.user) return;
        const userId = session.user.id;
        const now = new Date();

        const todayKey = [
          now.getFullYear(),
          String(now.getMonth() + 1).padStart(2, '0'),
          String(now.getDate()).padStart(2, '0'),
        ].join('-');

        // --- 1. TASK REMINDERS (30 MINUTES BEFORE TIME, UP TO 10 MIN AFTER) ---
        const taskReminders = localStorage.getItem('taskRemindersEnabled') !== 'false';
        if (taskReminders) {
          const { data: tasks, error: tasksError } = await supabase
            .from('tasks')
            .select('*')
            .eq('user_id', userId);

          if (!tasksError && tasks) {
            tasks.forEach((task: any) => {
              const status = String(task.status || '').toLowerCase();
              if (status === 'done' || status === 'completed') return;
              const taskDate = String(task.daily_schedule || task.due_date || '').split('T')[0];
              if (taskDate !== todayKey) return;

              const rawTime = task.scheduled_time || task.start_time;
              if (!rawTime) return;
              const parsedTime = parseTimeToHoursAndMinutes(rawTime);
              if (!parsedTime) return;

              const scheduledDateTime = new Date(now);
              scheduledDateTime.setHours(parsedTime.hours, parsedTime.minutes, 0, 0);

              const timeDiffMs = scheduledDateTime.getTime() - now.getTime();
              const isWithinWindow = timeDiffMs > -10 * 60_000 && timeDiffMs <= 30 * 60_000;

              if (isWithinWindow) {
                const uniqueKey = `task-${task.id}-${todayKey}-30m`;
                if (!firedNotifications.current.has(uniqueKey)) {
                  markFired(todayKey, uniqueKey);
                  const minsLeft = Math.max(0, Math.round(timeDiffMs / 60_000));
                  const msgAr =
                    minsLeft <= 1
                      ? `حان وقت المهمة "${task.title}" الآن!`
                      : `المهمة "${task.title}" ستبدأ خلال ${minsLeft} دقيقة!`;
                  const msgEn =
                    minsLeft <= 1
                      ? `Task "${task.title}" is starting now!`
                      : `Task "${task.title}" starts in ${minsLeft} minutes!`;

                  const body = language === 'ar' ? msgAr : msgEn;
                  addNotification(body, 'info');
                  saveReminderNotification({
                    userId,
                    type: 'task_reminder',
                    title: task.title,
                    body,
                    refId: task.id,
                    uniqueKey,
                  });
                }
              }
            });
          }
        }

        // --- 2. HABIT REMINDERS (GLOBAL BACKGROUND SUPPORT) ---
        const habitReminders = localStorage.getItem('habitRemindersEnabled') !== 'false';
        if (habitReminders) {
          const { data: habits, error: habitsError } = await supabase
            .from('habits')
            .select('*')
            .eq('user_id', userId)
            .eq('is_active', true);

          if (!habitsError && habits) {
            habits.forEach((h: any) => {
              if (!h.reminder_time) return;
              if (h.last_completed_on === todayKey) return;

              const parsedTime = parseTimeToHoursAndMinutes(h.reminder_time);
              if (!parsedTime) return;

              const targetTime = new Date(now);
              targetTime.setHours(parsedTime.hours, parsedTime.minutes, 0, 0);

              const reminderOffsets =
                Array.isArray(h.reminders) && h.reminders.length > 0 ? h.reminders : [0];

              reminderOffsets.forEach((mins: number) => {
                const fireAt = new Date(targetTime.getTime() - mins * 60_000);
                const uniqueKey = `habit-${h.id}:${todayKey}:${mins}`;

                if (!firedNotifications.current.has(uniqueKey)) {
                  const diff = now.getTime() - fireAt.getTime();
                  if (diff >= 0 && diff < 15 * 60_000) {
                    markFired(todayKey, uniqueKey);

                    const bodyAr =
                      mins === 0
                        ? `حان وقت العادة "${h.title}" الآن!`
                        : `تبدأ العادة "${h.title}" خلال ${mins} دقيقة!`;
                    const bodyEn =
                      mins === 0
                        ? `Time for habit "${h.title}" now!`
                        : `Habit "${h.title}" starts in ${mins} minutes!`;
                    const body = language === 'ar' ? bodyAr : bodyEn;

                    addNotification(body, 'info');
                    saveReminderNotification({
                      userId,
                      type: 'habit_reminder',
                      title: h.title,
                      body,
                      refId: h.id,
                      uniqueKey,
                    });
                  }
                }
              });
            });
          }
        }
      } catch (err) {
        console.error('Error in global reminders checker:', err);
      }
    };

    checkReminders();
    const intervalId = setInterval(checkReminders, 30_000);
    return () => clearInterval(intervalId);
  }, [language]);

  useEffect(() => {
    localStorage.setItem('theme', theme);
    document.documentElement.setAttribute('data-theme', theme);
    if (prefsHydratedRef.current) pushSyncedPreferences({ theme });
  }, [theme]);

  useEffect(() => {
    localStorage.setItem('mode', mode);
    localStorage.setItem('moodPreset', moodPreset);
    document.documentElement.classList.remove('dark', 'mood', 'mood-1', 'mood-2', 'mood-3', 'mood-4', 'winter');
    if (moodPreset !== 'classic') {
      document.documentElement.classList.add(moodPreset);
      if (moodPreset === 'mood-1') {
        document.documentElement.classList.add('mood');
      }
    }
    if (mode === 'dark') {
      document.documentElement.classList.add('dark');
    }
    document.documentElement.setAttribute('data-mode', mode);
    document.documentElement.setAttribute('data-mood', moodPreset);
    if (prefsHydratedRef.current) pushSyncedPreferences({ mode, moodPreset });
  }, [mode, moodPreset]);

  useEffect(() => {
    localStorage.setItem('language', language);
    document.documentElement.setAttribute('lang', language);
    document.documentElement.setAttribute('dir', language === 'ar' ? 'rtl' : 'ltr');
    if (prefsHydratedRef.current) pushSyncedPreferences({ language });
  }, [language]);

  const toggleMode = () => setModeState(prev => (prev === 'dark' ? 'light' : 'dark'));

  const t = (key: string) => translations[language][key] || key;

  const handleSetTaskReminders = (enabled: boolean) => {
    setTaskRemindersEnabled(enabled);
    localStorage.setItem('taskRemindersEnabled', String(enabled));
  };

  const handleSetHabitReminders = (enabled: boolean) => {
    setHabitRemindersEnabled(enabled);
    localStorage.setItem('habitRemindersEnabled', String(enabled));
  };

  const handleSetAiSuggestions = (enabled: boolean) => {
    setAiSuggestionsEnabled(enabled);
    localStorage.setItem('aiSuggestionsEnabled', String(enabled));
  };

  const handleSetSoundMuted = (muted: boolean) => {
    setSoundMuted(muted);
    localStorage.setItem('soundMuted', String(muted));
  };

  return (
    <AppContext.Provider value={{ 
      theme, setTheme, mode, setMode, moodPreset, setMoodPreset, toggleMode, requestConfirm, language, setLanguage, t, 
      addNotification, sendTestNotification, notifications,
      activePomodoro, setActivePomodoro,
      pomodoroTime, setPomodoroTime,
      initialPomodoroTime, setInitialPomodoroTime,
      isPomodoroRunning, setIsPomodoroRunning,
      pomodoroPhase, setPomodoroPhase,
      pomodoroCount, setPomodoroCount,
      soundMuted, setSoundMuted: handleSetSoundMuted,
      isPomodoroMinimized, setIsPomodoroMinimized,
      startPomodoroGlobal,
      showPomodoroEncouragement, setShowPomodoroEncouragement,
      taskRemindersEnabled, setTaskRemindersEnabled: handleSetTaskReminders,
      habitRemindersEnabled, setHabitRemindersEnabled: handleSetHabitReminders,
      aiSuggestionsEnabled, setAiSuggestionsEnabled: handleSetAiSuggestions,
      pomodoroMode, setPomodoroMode,
      handleSaveStopwatchSession,
      unlockPomodoroAudio,
      playTickPreview
    }}>
      {children}
      
      {/* Toast Notifications UI (swipe left or right to dismiss) */}
      <div className={`fixed bottom-6 ${language === 'ar' ? 'left-6' : 'right-6'} z-[9999] flex flex-col gap-3 pointer-events-none`}>
        <AnimatePresence>
          {notifications.map((n) => (
            <motion.div
              key={n.id}
              layout
              initial={{ opacity: 0, x: language === 'ar' ? -40 : 40, scale: 0.96 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: language === 'ar' ? -180 : 180, scale: 0.92 }}
              transition={{ duration: 0.22 }}
              drag="x"
              dragConstraints={{ left: 0, right: 0 }}
              dragElastic={0.85}
              onDragEnd={(_e, info) => {
                if (Math.abs(info.offset.x) > 70 || Math.abs(info.velocity.x) > 400) {
                  setNotifications((prev) => prev.filter((item) => item.id !== n.id));
                }
              }}
              whileDrag={{ opacity: 0.7, scale: 0.97 }}
              onClick={() => setNotifications((prev) => prev.filter((item) => item.id !== n.id))}
              className={`pointer-events-auto px-5 py-3.5 rounded-2xl shadow-2xl border flex items-center gap-3 select-none touch-pan-y cursor-grab active:cursor-grabbing max-w-sm ${
                n.type === 'success' ? 'bg-emerald-600 text-white border-emerald-500' :
                n.type === 'error' ? 'bg-red-600 text-white border-red-500' :
                'bg-accent text-white border-accent-glow'
              }`}
            >
              <div className="w-2.5 h-2.5 rounded-full bg-white shrink-0" />
              <span className="font-bold text-sm tracking-wide">{n.message}</span>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {/* Global In-App Confirmation Dialog (replaces blocked native confirm()) */}
      <AnimatePresence>
        {confirmState && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100000] bg-black/55 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => handleCloseConfirm(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 8 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => e.stopPropagation()}
              dir={language === 'ar' ? 'rtl' : 'ltr'}
              className="w-full max-w-sm rounded-[22px] bg-bg-card border border-border shadow-2xl p-6 space-y-5 text-text-primary"
              role="alertdialog"
              aria-modal="true"
            >
              <div className="space-y-2">
                <h3 className={`text-lg font-bold text-text-primary ${moodPreset !== 'classic' ? 'mood-serif font-semibold' : 'font-display'}`}>
                  {confirmState.options.title || (language === 'ar' ? 'تأكيد الإجراء' : 'Confirm action')}
                </h3>
                <p className="text-sm text-text-secondary leading-relaxed">
                  {confirmState.options.message}
                </p>
              </div>
              <div className="flex items-center justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => handleCloseConfirm(false)}
                  className="px-4 py-2 rounded-xl text-sm font-semibold bg-bg-secondary text-text-primary hover:opacity-85 transition-opacity cursor-pointer whitespace-nowrap"
                >
                  {confirmState.options.cancelText || (language === 'ar' ? 'إلغاء' : 'Cancel')}
                </button>
                <button
                  type="button"
                  onClick={() => handleCloseConfirm(true)}
                  className={`px-4 py-2 rounded-xl text-sm font-semibold text-white transition-all active:scale-[0.98] cursor-pointer whitespace-nowrap ${
                    confirmState.options.danger !== false
                      ? 'bg-red-600 hover:bg-red-700'
                      : 'bg-accent hover:opacity-90'
                  }`}
                >
                  {confirmState.options.confirmText || (language === 'ar' ? 'تأكيد' : 'Confirm')}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </AppContext.Provider>
  );
};

export const useAppContext = () => {
  const context = useContext(AppContext);
  if (!context) throw new Error('useAppContext must be used within AppProvider');
  return context;
};
