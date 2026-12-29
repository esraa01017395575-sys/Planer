import { supabase } from './supabase';

export interface SyncedPreferences {
  moodPreset?: 'classic' | 'mood-1' | 'mood-2';
  theme?: string;
  mode?: 'dark' | 'light';
  language?: 'ar' | 'en';
  mood_hero_scene?: string;
  mood_water_goal?: number;
  pomodoro_focus_minutes?: number;
  pomodoro_short_break?: number;
  pomodoro_long_break?: number;
  pomodoro_long_interval?: number;
  pomodoro_auto_breaks?: boolean;
  pomodoro_auto_focus?: boolean;
  pomodoro_tick_enabled?: boolean;
  pomodoro_bg_design?: string;
}

const PREF_STORAGE_KEYS = {
  moodPreset: 'moodPreset',
  theme: 'theme',
  mode: 'mode',
  language: 'language',
  mood_hero_scene: 'mood_hero_scene',
  mood_water_goal: 'mood_water_goal',
  pomodoro_focus_minutes: 'pomodoro_focus_minutes',
  pomodoro_short_break: 'pomodoro_short_break',
  pomodoro_long_break: 'pomodoro_long_break',
  pomodoro_long_interval: 'pomodoro_long_interval',
  pomodoro_auto_breaks: 'pomodoro_auto_breaks',
  pomodoro_auto_focus: 'pomodoro_auto_focus',
  pomodoro_tick_enabled: 'pomodoro_tick_enabled',
  pomodoro_bg_design: 'pomodoro_bg_design',
} as const;

let syncTimer: ReturnType<typeof setTimeout> | null = null;
let pendingUpdates: SyncedPreferences = {};

/**
 * Reads the canonical Pomodoro focus duration in minutes, migrating legacy `pomodoroSessionLength`.
 */
export function getPreferredFocusMinutes(): number {
  const canonical = Number(localStorage.getItem(PREF_STORAGE_KEYS.pomodoro_focus_minutes));
  if (canonical >= 1 && canonical <= 180) return canonical;

  const legacy = Number(localStorage.getItem('pomodoroSessionLength'));
  if (legacy >= 1 && legacy <= 180) {
    localStorage.setItem(PREF_STORAGE_KEYS.pomodoro_focus_minutes, String(legacy));
    localStorage.setItem('pomodoro_initial_time', String(legacy * 60));
    localStorage.removeItem('pomodoroSessionLength');
    return legacy;
  }
  return 25;
}

/**
 * Normalizes fragmented legacy Pomodoro localStorage keys to one consistent contract.
 */
export function normalizePomodoroStorage(): void {
  try {
    const legacyLen = localStorage.getItem('pomodoroSessionLength');
    if (legacyLen) {
      const parsed = Number(legacyLen);
      if (parsed >= 1 && parsed <= 180 && !localStorage.getItem(PREF_STORAGE_KEYS.pomodoro_focus_minutes)) {
        localStorage.setItem(PREF_STORAGE_KEYS.pomodoro_focus_minutes, String(parsed));
      }
      localStorage.removeItem('pomodoroSessionLength');
    }

    const mode = localStorage.getItem('pomodoro_mode');
    if (mode === 'timer') {
      localStorage.setItem('pomodoro_mode', 'countdown');
    } else if (mode && mode !== 'countdown' && mode !== 'stopwatch') {
      localStorage.setItem('pomodoro_mode', 'countdown');
    }

    const phase = localStorage.getItem('pomodoro_phase');
    if (phase === 'work') {
      localStorage.setItem('pomodoro_phase', 'focus');
    } else if (phase && !['focus', 'break', 'long-break'].includes(phase)) {
      localStorage.setItem('pomodoro_phase', 'focus');
    }
  } catch {
    // Ignore storage access errors
  }
}

/**
 * Pulls synced preferences from Supabase Auth user_metadata (cross-device source of truth)
 * and hydrates localStorage as a fast offline cache.
 */
export async function pullSyncedPreferences(): Promise<SyncedPreferences | null> {
  try {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return null;

    const remote = (user.user_metadata?.app_preferences || null) as SyncedPreferences | null;
    if (!remote || typeof remote !== 'object') return null;

    if (remote.moodPreset) localStorage.setItem(PREF_STORAGE_KEYS.moodPreset, remote.moodPreset);
    if (remote.theme) localStorage.setItem(PREF_STORAGE_KEYS.theme, remote.theme);
    if (remote.mode) localStorage.setItem(PREF_STORAGE_KEYS.mode, remote.mode);
    if (remote.language) localStorage.setItem(PREF_STORAGE_KEYS.language, remote.language);
    if (remote.mood_hero_scene) localStorage.setItem(PREF_STORAGE_KEYS.mood_hero_scene, remote.mood_hero_scene);
    if (typeof remote.mood_water_goal === 'number') {
      localStorage.setItem(PREF_STORAGE_KEYS.mood_water_goal, String(remote.mood_water_goal));
    }
    if (typeof remote.pomodoro_focus_minutes === 'number') {
      localStorage.setItem(PREF_STORAGE_KEYS.pomodoro_focus_minutes, String(remote.pomodoro_focus_minutes));
    }
    if (typeof remote.pomodoro_short_break === 'number') {
      localStorage.setItem(PREF_STORAGE_KEYS.pomodoro_short_break, String(remote.pomodoro_short_break));
    }
    if (typeof remote.pomodoro_long_break === 'number') {
      localStorage.setItem(PREF_STORAGE_KEYS.pomodoro_long_break, String(remote.pomodoro_long_break));
    }
    if (typeof remote.pomodoro_long_interval === 'number') {
      localStorage.setItem(PREF_STORAGE_KEYS.pomodoro_long_interval, String(remote.pomodoro_long_interval));
    }
    if (typeof remote.pomodoro_auto_breaks === 'boolean') {
      localStorage.setItem(PREF_STORAGE_KEYS.pomodoro_auto_breaks, String(remote.pomodoro_auto_breaks));
    }
    if (typeof remote.pomodoro_auto_focus === 'boolean') {
      localStorage.setItem(PREF_STORAGE_KEYS.pomodoro_auto_focus, String(remote.pomodoro_auto_focus));
    }
    if (typeof remote.pomodoro_tick_enabled === 'boolean') {
      localStorage.setItem(PREF_STORAGE_KEYS.pomodoro_tick_enabled, String(remote.pomodoro_tick_enabled));
    }
    if (remote.pomodoro_bg_design) {
      localStorage.setItem(PREF_STORAGE_KEYS.pomodoro_bg_design, remote.pomodoro_bg_design);
    }

    return remote;
  } catch (err) {
    console.warn('[preferences] Could not pull synced preferences:', err);
    return null;
  }
}

/**
 * Debounced push of user preferences to Supabase Auth user_metadata.
 * Works immediately without requiring any extra DB column migration.
 */
export function pushSyncedPreferences(partial: SyncedPreferences): void {
  pendingUpdates = { ...pendingUpdates, ...partial };
  if (syncTimer) clearTimeout(syncTimer);

  syncTimer = setTimeout(async () => {
    const batch = { ...pendingUpdates };
    pendingUpdates = {};
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const existing = (user.user_metadata?.app_preferences || {}) as SyncedPreferences;
      await supabase.auth.updateUser({
        data: {
          ...user.user_metadata,
          app_preferences: {
            ...existing,
            ...batch,
          },
        },
      });
    } catch (err) {
      console.warn('[preferences] Could not push synced preferences:', err);
    }
  }, 600);
}
