import React from 'react';
import { useAppContext, MOOD_PRESETS_META, COLOR_PALETTES_META } from '../context/AppContext';
import { 
  Moon, Sun, Bell, Globe, 
  Palette, LogOut, Check
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useLocation } from 'wouter';

export const Settings = () => {
  const { 
    t, language, setLanguage, theme, setTheme, mode, setMode,
    moodPreset, setMoodPreset,
    taskRemindersEnabled, setTaskRemindersEnabled,
    habitRemindersEnabled, setHabitRemindersEnabled,
    soundMuted, setSoundMuted,
    sendTestNotification
  } = useAppContext();
  const [, setLocation] = useLocation();
  const isAr = language === 'ar';
  const activeMoodMeta = MOOD_PRESETS_META.find((m) => m.id === moodPreset) || MOOD_PRESETS_META[0];

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setLocation('/');
  };

  const notificationOptions = [
    { 
      key: 'task', 
      label: isAr ? 'تذكير المهام (30 دقيقة قبلها)' : 'Task Reminders (30m before)', 
      value: taskRemindersEnabled, 
      setValue: setTaskRemindersEnabled 
    },
    { 
      key: 'habit', 
      label: isAr ? 'تذكير العادات حسب الوقت المحدد' : 'Habit Reminders at scheduled time', 
      value: habitRemindersEnabled, 
      setValue: setHabitRemindersEnabled 
    },
    { 
      key: 'sound', 
      label: isAr ? 'تفعيل أصوات التنبيهات ونقرات الساعة' : 'Enable alert sounds and ticking chimes', 
      value: !soundMuted, 
      setValue: (val: boolean) => setSoundMuted(!val) 
    }
  ];

  return (
    <div className="max-w-5xl mx-auto space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div>
        <h1 className={`text-3xl text-text-primary mb-2 ${moodPreset !== 'classic' ? 'mood-serif font-semibold' : 'font-display font-bold'}`}>
          {isAr ? 'الإعدادات' : 'Settings'}
        </h1>
        <p className="text-text-secondary">
          {isAr ? 'خصص شكل وتجربة نظام حياتك.' : 'Customize your life OS experience.'}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-7">
        
        {/* Appearance */}
        <section className="glass-card p-6 sm:p-8 space-y-7 flex flex-col lg:col-span-7">
          <h2 className="text-xl font-bold flex items-center gap-2 border-b border-border/40 pb-4 text-text-primary">
            <Palette size={20} className="text-accent" /> {isAr ? 'المظهر والـ Moods' : 'Appearance & Moods'}
          </h2>

          {/* 1. Mood / Full Site Vibe Selection (3 true vibes x Light & Dark) */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-bold text-text-secondary tracking-wide">
                {isAr ? 'الـ Mood (يغيّر فايب وتخطيط الموقع بالكامل)' : 'Site Mood (changes the entire layout & vibe)'}
              </label>
              <span className="text-[11px] font-semibold text-text-secondary tabular-nums">
                {MOOD_PRESETS_META.length} × 2
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {MOOD_PRESETS_META.map((mp) => {
                const active = moodPreset === mp.id;
                return (
                  <button
                    key={mp.id}
                    type="button"
                    onClick={() => setMoodPreset(mp.id)}
                    className={`flex flex-col items-start gap-2.5 p-3 rounded-2xl border-2 transition-all cursor-pointer text-start ${
                      active
                        ? 'border-accent bg-bg-secondary/70 shadow-sm'
                        : 'border-border bg-bg-secondary/30 hover:border-accent/45'
                    }`}
                  >
                    <div className="w-full h-14 rounded-xl overflow-hidden border border-border grid grid-cols-2 relative">
                      <div style={{ backgroundColor: mp.lightBg }} className="flex items-end p-1.5">
                        <span className="w-full h-3 rounded-sm border border-black/8" style={{ backgroundColor: mp.lightCard }} />
                      </div>
                      <div style={{ backgroundColor: mp.darkBg }} className="flex items-end p-1.5">
                        <span className="w-full h-3 rounded-sm border border-white/10" style={{ backgroundColor: mp.darkCard }} />
                      </div>
                      <span
                        className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full ring-2 ring-white/70 shadow-sm flex items-center justify-center"
                        style={{ backgroundColor: mode === 'dark' ? mp.darkAccent : mp.lightAccent }}
                      >
                        {active && <Check className="w-2.5 h-2.5 text-white" strokeWidth={3} />}
                      </span>
                    </div>
                    <div className="space-y-0.5 w-full min-w-0">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-text-primary font-bold text-sm truncate">{mp.label}</span>
                        <span className="text-[9.5px] font-semibold text-accent shrink-0">
                          {isAr ? mp.vibeTagAr : mp.vibeTagEn}
                        </span>
                      </div>
                      <p className="text-[11.5px] font-semibold text-text-primary/85 truncate">
                        {isAr ? mp.nameAr : mp.nameEn}
                      </p>
                      <p className="text-[10px] text-text-secondary leading-snug line-clamp-2">
                        {isAr ? mp.descAr : mp.descEn}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Light / Dark polarity for active Mood */}
          <div className="space-y-3">
            <label className="text-xs font-bold text-text-secondary tracking-wide">
              {isAr
                ? `إضاءة ${activeMoodMeta.label} (${activeMoodMeta.nameAr})`
                : `${activeMoodMeta.label} (${activeMoodMeta.nameEn}) mode`}
            </label>
            <div className="flex bg-bg-secondary p-1 rounded-xl border border-border gap-1">
              <button
                type="button"
                onClick={() => setMode('light')}
                className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg font-bold text-sm transition-all cursor-pointer ${
                  mode === 'light'
                    ? 'bg-bg-card shadow-sm text-text-primary'
                    : 'text-text-secondary hover:text-text-primary'
                }`}
              >
                <Sun size={16} /> {isAr ? 'فاتح' : 'Light'}
              </button>
              <button
                type="button"
                onClick={() => setMode('dark')}
                className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg font-bold text-sm transition-all cursor-pointer ${
                  mode === 'dark'
                    ? 'bg-bg-card shadow-sm text-text-primary'
                    : 'text-text-secondary hover:text-text-primary'
                }`}
              >
                <Moon size={16} /> {isAr ? 'داكن' : 'Dark'}
              </button>
            </div>
          </div>

          {/* 3. Color Palette (simple accent color change — separate from Moods) */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-bold text-text-secondary tracking-wide">
                {isAr ? 'ألوان الموقع (Classic)' : 'Color Palette (Classic)'}
              </label>
              {moodPreset !== 'classic' && (
                <button
                  type="button"
                  onClick={() => setMoodPreset('classic')}
                  className="text-[11px] font-semibold text-accent hover:underline cursor-pointer"
                >
                  {isAr ? 'تبديل لكلاسيك لاستخدام الألوان' : 'Switch to Classic to apply'}
                </button>
              )}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {COLOR_PALETTES_META.map((pal) => {
                const active = moodPreset === 'classic' && theme === pal.id;
                const swatch = mode === 'dark' ? pal.darkColor : pal.lightColor;
                return (
                  <button
                    key={pal.id}
                    type="button"
                    onClick={() => {
                      setTheme(pal.id);
                      if (moodPreset !== 'classic') setMoodPreset('classic');
                    }}
                    className={`flex items-center gap-2.5 p-2.5 rounded-xl border-2 transition-all cursor-pointer text-start ${
                      active
                        ? 'border-accent bg-accent/5'
                        : 'border-border bg-bg-secondary/40 hover:border-accent/45'
                    }`}
                  >
                    <span
                      className="w-5 h-5 rounded-full shadow-sm shrink-0 flex items-center justify-center"
                      style={{ backgroundColor: swatch }}
                    >
                      {active && <Check className="w-3 h-3 text-white" strokeWidth={3} />}
                    </span>
                    <span className="text-[11px] font-semibold text-text-primary truncate">
                      {isAr ? pal.nameAr : pal.nameEn}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Preferences */}
        <div className="lg:col-span-5 space-y-8">
          <section className="glass-card p-8 space-y-6">
            <h2 className="text-xl font-bold flex items-center gap-2 border-b border-border/30 pb-4 text-text-primary">
              <Globe size={20} className="text-accent" /> {isAr ? 'اللغة' : 'Language'}
            </h2>
            
            <div className="flex gap-4">
              <button 
                type="button"
                onClick={() => setLanguage('en')}
                className={`flex-1 py-3 rounded-xl border-2 font-bold transition-all cursor-pointer ${language === 'en' ? 'border-accent text-accent bg-accent/5' : 'border-border text-text-secondary hover:text-text-primary'}`}
              >
                English
              </button>
              <button 
                type="button"
                onClick={() => setLanguage('ar')}
                className={`flex-1 py-3 rounded-xl border-2 font-bold transition-all cursor-pointer ${language === 'ar' ? 'border-accent text-accent bg-accent/5' : 'border-border text-text-secondary hover:text-text-primary'}`}
              >
                العربية
              </button>
            </div>
          </section>

          <section className="glass-card p-8 space-y-6">
            <h2 className="text-xl font-bold flex items-center gap-2 border-b border-border/30 pb-4 text-text-primary">
              <Bell size={20} className="text-accent" /> {isAr ? 'التنبيهات' : 'Notifications'}
            </h2>
            
            <div className="space-y-4">
              {notificationOptions.map(notif => (
                <div key={notif.key} className="flex items-center justify-between gap-3 group">
                  <span className="font-bold text-sm text-text-primary group-hover:text-accent transition-colors">
                    {notif.label}
                  </span>
                  <button 
                    type="button"
                    onClick={() => notif.setValue(!notif.value)}
                    className={`w-12 h-6 rounded-full p-1 transition-colors duration-200 ease-in-out shrink-0 cursor-pointer ${
                      notif.value ? 'bg-accent' : 'bg-bg-primary border border-border/40'
                    } flex items-center ${notif.value ? 'justify-end' : 'justify-start'}`}
                  >
                    <span className="bg-white w-4 h-4 rounded-full shadow-sm transition-all duration-200" />
                  </button>
                </div>
              ))}

              <div className="pt-3 border-t border-border/30 flex items-center justify-between gap-3">
                <span className="text-xs text-text-secondary">
                  {isAr ? 'تأكد إن الإشعارات والجرس شغالين دلوقتي' : 'Verify bell & toast alerts right now'}
                </span>
                <button
                  type="button"
                  onClick={sendTestNotification}
                  className="px-3.5 py-2 rounded-xl bg-accent text-white text-xs font-bold hover:opacity-90 transition-all cursor-pointer whitespace-nowrap shrink-0"
                >
                  {isAr ? 'اختبار تنبيه' : 'Test alert'}
                </button>
              </div>
            </div>
          </section>
          
          <button 
            type="button"
            onClick={handleLogout}
            className="w-full py-4 rounded-2xl bg-red-500/10 text-red-500 font-bold hover:bg-red-500 hover:text-white transition-all flex items-center justify-center gap-2 border border-red-500/20 shadow-lg shadow-red-500/5 cursor-pointer"
          >
            <LogOut className="w-5 h-5" />
            {isAr ? 'تسجيل الخروج' : 'Logout Account'}
          </button>
        </div>

      </div>
    </div>
  );
};

export default Settings;
