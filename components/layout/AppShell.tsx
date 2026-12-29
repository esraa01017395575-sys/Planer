import React, { useState, useRef, useEffect } from 'react';
import { 
  LayoutDashboard, MessageSquare, FolderGit2, Target, CheckSquare, 
  Activity, StickyNote, Settings, Heart, Calendar, 
  Bell, Sun, Moon, Search, Plus, User, LogOut, Check, Trash2, Clock,
  Volume2, VolumeX, Maximize2, GripHorizontal, Play, Pause, TrendingUp, X, Home, ChevronDown, Palette, PictureInPicture2
} from 'lucide-react';
import { useAppContext, MOOD_PRESETS_META } from '../../context/AppContext';
import { motion, AnimatePresence } from 'framer-motion';
import { Link, useLocation } from 'wouter';
import { useGetNotifications, useMarkNotificationRead, useDeleteNotification, useGetProfile } from '../../lib/hooks';
import { openFloatingPomodoroWindow, FloatingPiPController } from '../../lib/pomodoroPiP';

const Sidebar = () => {
  const { t, language, moodPreset } = useAppContext();
  const [isHovered, setIsHovered] = useState(false);
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [location, setLocation] = useLocation();
  const { data: profile } = useGetProfile();
  const isMood = moodPreset !== 'classic';
  const isJournal = moodPreset === 'mood-2';
  const isAr = language === 'ar';

  const navItems = [
    { id: 'dashboard', icon: isMood ? Home : LayoutDashboard, label: t('dashboard'), path: '/dashboard' },
    { id: 'calendar', icon: Calendar, label: t('calendar'), path: '/calendar' },
    { id: 'plans', icon: Target, label: isMood ? t('goals') : t('plans'), path: '/plans' },
    { id: 'tasks', icon: CheckSquare, label: t('tasks'), path: '/tasks' },
    { id: 'habits', icon: Activity, label: t('habits'), path: '/habits' },
    { id: 'notes', icon: StickyNote, label: t('notes'), path: '/notes' },
    { id: 'projects', icon: FolderGit2, label: t('projects'), path: '/projects' },
    { id: 'chat', icon: MessageSquare, label: t('chat'), path: '/chat' },
    { id: 'insights', icon: TrendingUp, label: t('insights'), path: '/insight' },
  ];

  const quickActions = [
    { label: isAr ? 'مهمة جديدة' : 'New task', path: '/tasks', icon: CheckSquare },
    { label: isAr ? 'حدث بالتقويم' : 'New event', path: '/calendar', icon: Calendar },
    { label: isAr ? 'هدف جديد' : 'New goal', path: '/plans', icon: Target },
    { label: isAr ? 'عادة جديدة' : 'New habit', path: '/habits', icon: Activity },
    { label: isAr ? 'ملاحظة جديدة' : 'New note', path: '/notes', icon: StickyNote },
  ];

  return (
    <motion.div
      className={`hidden md:flex fixed z-50 flex-col transition-all duration-300 ${
        isJournal
          ? `top-4 bottom-4 ${isAr ? 'right-4' : 'left-4'} bg-bg-card border border-border rounded-[28px] shadow-[var(--mood-shadow)]`
          : isMood
            ? `top-0 bottom-0 ${isAr ? 'right-0 border-l' : 'left-0 border-r'} bg-bg-card border-border`
            : `top-4 bottom-4 ${isAr ? 'right-4' : 'left-4'} glass-card border-none shadow-xl overflow-hidden`
      }`}
      animate={{ width: isHovered ? (isMood ? 232 : 260) : (isJournal ? 72 : isMood ? 68 : 72) }}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => {
        setIsHovered(false);
        setQuickAddOpen(false);
      }}
    >
      {isMood ? (
        <div className="p-3 pt-4 pb-2 flex flex-col gap-2 relative">
          <button
            type="button"
            onClick={() => setQuickAddOpen((v) => !v)}
            className="flex items-center gap-3 px-1.5 py-1 cursor-pointer group"
            title={isAr ? 'إضافة سريعة' : 'Quick add'}
          >
            <span className="w-10 h-10 rounded-full bg-accent hover:opacity-90 text-white flex items-center justify-center shadow-sm transition-transform group-hover:scale-105 shrink-0">
              <Plus className="w-5 h-5" />
            </span>
            <AnimatePresence>
              {isHovered && (
                <motion.span
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -8 }}
                  className="text-sm font-semibold text-text-primary whitespace-nowrap"
                >
                  {isAr ? 'إضافة سريعة' : 'Quick add'}
                </motion.span>
              )}
            </AnimatePresence>
          </button>

          <AnimatePresence>
            {quickAddOpen && (
              <motion.div
                initial={{ opacity: 0, y: 6, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 6, scale: 0.97 }}
                className={`absolute top-16 ${isAr ? 'right-3' : 'left-3'} w-48 bg-bg-card border border-border rounded-2xl shadow-xl p-1.5 z-50`}
              >
                {quickActions.map((qa) => (
                  <button
                    key={qa.path}
                    type="button"
                    onClick={() => {
                      setQuickAddOpen(false);
                      setLocation(qa.path);
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-text-primary hover:bg-bg-secondary transition-colors cursor-pointer"
                  >
                    <qa.icon className="w-3.5 h-3.5 text-accent" />
                    <span className="whitespace-nowrap">{qa.label}</span>
                  </button>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      ) : (
        <Link href="/myprofile">
          <div className="p-3 pb-2 flex items-center gap-3 mb-2 cursor-pointer hover:opacity-90 transition-opacity">
            <div className="w-10 h-10 rounded-xl bg-bg-secondary border border-border/10 flex items-center justify-center shadow-lg overflow-hidden flex-shrink-0">
              {profile?.avatar_url ? (
                <img src={profile.avatar_url} alt="Avatar" className="w-full h-full object-cover animate-fade-in" referrerPolicy="no-referrer" />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-accent to-indigo-500 flex items-center justify-center text-white font-bold text-xl">A</div>
              )}
            </div>
            <AnimatePresence>
              {isHovered && (
                <motion.span 
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -10 }}
                  className="font-display font-bold text-lg whitespace-nowrap"
                >
                  {profile?.name || 'AI Coach Pro'}
                </motion.span>
              )}
            </AnimatePresence>
          </div>
        </Link>
      )}

      <div className="flex-1 px-3 py-1 space-y-0.5 overflow-y-auto no-scrollbar">
        {navItems.map((item) => {
          const active = location === item.path;
          return (
            <Link key={item.id} href={item.path}>
              <div
                title={item.label}
                className={`flex items-center gap-3.5 px-3 py-2 transition-all cursor-pointer group ${
                  isJournal ? 'rounded-2xl' : 'rounded-xl'
                } ${
                  active
                    ? isJournal
                      ? 'bg-accent/12 text-accent font-semibold'
                      : isMood
                        ? 'bg-bg-secondary text-text-primary font-semibold'
                        : 'bg-accent text-white shadow-lg shadow-accent/20'
                    : isMood
                      ? 'text-text-secondary hover:bg-bg-secondary hover:text-text-primary'
                      : 'text-text-secondary hover:bg-accent/10 hover:text-accent'
                }`}
              >
                <item.icon className={`w-5 h-5 flex-shrink-0 ${active && !isMood ? 'text-white' : 'group-hover:scale-105 transition-transform'}`} />
                <AnimatePresence>
                  {isHovered && (
                    <motion.span
                      initial={{ opacity: 0, x: -8 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -8 }}
                      className="whitespace-nowrap text-sm font-medium"
                    >
                      {item.label}
                    </motion.span>
                  )}
                </AnimatePresence>
              </div>
            </Link>
          );
        })}
      </div>

      <div className={`p-3 py-2 space-y-0.5 border-t ${isMood ? 'border-border' : 'border-border/10'}`}>
        <Link href="/favorites">
          <div
            className={`flex items-center gap-3.5 px-3 py-2 rounded-xl transition-all cursor-pointer group ${
              location === '/favorites'
                ? isMood ? 'bg-bg-secondary text-text-primary font-semibold' : 'bg-accent text-white shadow-lg shadow-accent/20'
                : isMood ? 'text-text-secondary hover:bg-bg-secondary/70 hover:text-text-primary' : 'text-text-secondary hover:bg-accent/10 hover:text-accent'
            }`}
          >
            <Heart className="w-5 h-5 flex-shrink-0 group-hover:scale-105 transition-transform" />
            <AnimatePresence>
              {isHovered && (
                <motion.span 
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -8 }}
                  className="whitespace-nowrap text-sm font-medium"
                >
                  {t('favorites')}
                </motion.span>
              )}
            </AnimatePresence>
          </div>
        </Link>
        
        <Link href="/settings">
          <div
            className={`flex items-center gap-3.5 px-3 py-2 rounded-xl transition-all cursor-pointer group ${
              location === '/settings'
                ? isMood ? 'bg-bg-secondary text-text-primary font-semibold' : 'bg-accent text-white shadow-lg shadow-accent/20'
                : isMood ? 'text-text-secondary hover:bg-bg-secondary/70 hover:text-text-primary' : 'text-text-secondary hover:bg-accent/10 hover:text-accent'
            }`}
          >
            <Settings className="w-5 h-5 flex-shrink-0 group-hover:scale-105 transition-transform" />
            <AnimatePresence>
              {isHovered && (
                <motion.span 
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -8 }}
                  className="whitespace-nowrap text-sm font-medium"
                >
                  {t('settings')}
                </motion.span>
              )}
            </AnimatePresence>
          </div>
        </Link>
      </div>
    </motion.div>
  );
};

const Topbar = ({ 
  mobileMenuOpen, 
  onToggleMobileMenu,
  showTopbar = true
}: { 
  mobileMenuOpen: boolean; 
  onToggleMobileMenu: () => void;
  showTopbar?: boolean;
}) => {
  const { t, language, mode, toggleMode, moodPreset, setMoodPreset } = useAppContext();
  const { data: notifications, refetch } = useGetNotifications();
  const { mutate: markRead } = useMarkNotificationRead();
  const { mutate: deleteNotif } = useDeleteNotification();
  const { data: profile } = useGetProfile();
  const [showNotifications, setShowNotifications] = useState(false);
  const [showMoodMenu, setShowMoodMenu] = useState(false);
  const [dismissedIds, setDismissedIds] = useState<string[]>([]);
  const [seenIds, setSeenIds] = useState<string[]>([]);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const moodMenuRef = useRef<HTMLDivElement>(null);
  const isMood = moodPreset !== 'classic';
  const activeMoodMeta = MOOD_PRESETS_META.find((m) => m.id === moodPreset) || MOOD_PRESETS_META[0];

  const visibleNotifications = (notifications || []).filter((n) => !dismissedIds.includes(n.id));
  const unreadCount = visibleNotifications.filter((n) => !n.is_read && !seenIds.includes(n.id)).length;

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setShowNotifications(false);
      }
      if (moodMenuRef.current && !moodMenuRef.current.contains(event.target as Node)) {
        setShowMoodMenu(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleMarkAllRead = async () => {
    const unread = visibleNotifications.filter((n) => !n.is_read);
    if (unread.length === 0) return;
    setSeenIds((prev) => Array.from(new Set([...prev, ...unread.map((n) => n.id)])));
    await Promise.all(unread.map((n) => markRead(n.id)));
    refetch();
  };

  const handleDismissOne = async (id: string) => {
    setDismissedIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
    await deleteNotif(id);
    refetch();
  };

  const handleDeleteAll = async () => {
    const allIds = visibleNotifications.map((n) => n.id);
    setDismissedIds((prev) => Array.from(new Set([...prev, ...allIds])));
    await Promise.all(allIds.map((id) => deleteNotif(id)));
    refetch();
  };

  return (
    <div
      className={`fixed transition-all duration-300 z-40 flex items-center justify-between px-4 md:px-6 ${
        showTopbar ? (isMood ? 'top-2.5' : 'top-4') : '-top-20 opacity-0 pointer-events-none'
      } ${
        language === 'ar'
          ? isMood ? 'right-4 md:right-[84px] left-4' : 'right-4 md:right-24 left-4'
          : isMood ? 'left-4 md:left-[84px] right-4' : 'left-4 md:left-24 right-4'
      } ${
        isMood
          ? 'h-12 bg-bg-primary/90 backdrop-blur-md rounded-2xl border border-border'
          : 'h-16 glass-card border-none shadow-lg'
      }`}
    >
      <button 
        onClick={onToggleMobileMenu}
        className="flex items-center gap-2 cursor-pointer active:scale-95 transition-transform text-left outline-none"
      >
        <div className="w-8 h-8 rounded-lg bg-bg-secondary border border-border/10 flex items-center justify-center md:hidden shadow-sm overflow-hidden flex-shrink-0">
          {profile?.avatar_url ? (
            <img src={profile.avatar_url} alt="Avatar" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-accent to-indigo-500 flex items-center justify-center text-white font-bold text-sm">A</div>
          )}
        </div>
        <span className="font-display font-bold text-sm block md:hidden whitespace-nowrap">
          {profile?.name || 'AI Coach'}
        </span>
        <span className="text-[9px] text-accent font-black px-1.5 py-0.5 rounded bg-accent/10 md:hidden scale-[0.8] border border-accent/15 whitespace-nowrap">
          {mobileMenuOpen ? '▲' : '▼'}
        </span>
      </button>

      <div className="flex items-center gap-1.5 md:gap-2.5">
        {/* Mood Preset Dropdown Switcher (6 moods x Light & Dark) */}
        <div className="relative" ref={moodMenuRef}>
          <button
            type="button"
            onClick={() => setShowMoodMenu((v) => !v)}
            className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl border border-border bg-bg-secondary/80 hover:bg-bg-secondary text-text-primary text-xs font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0"
            aria-label="Mood preset switcher"
          >
            <span
              className="w-3.5 h-3.5 rounded-full border border-black/15 shrink-0"
              style={{
                background: mode === 'dark' ? activeMoodMeta.darkAccent : activeMoodMeta.lightAccent,
              }}
            />
            <span className="hidden sm:inline">{activeMoodMeta.label}</span>
            <ChevronDown className="w-3.5 h-3.5 text-text-secondary" />
          </button>

          <AnimatePresence>
            {showMoodMenu && (
              <motion.div
                initial={{ opacity: 0, y: 8, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 8, scale: 0.96 }}
                transition={{ duration: 0.16 }}
                className={`absolute top-full mt-2 ${language === 'ar' ? 'left-0' : 'right-0'} w-72 bg-bg-card border border-border rounded-2xl shadow-2xl p-3 z-50`}
              >
                <div className="flex items-center justify-between px-1 pb-2 mb-2 border-b border-border/60">
                  <span className="text-[11px] font-bold text-text-secondary flex items-center gap-1.5">
                    <Palette className="w-3.5 h-3.5 text-accent" />
                    {language === 'ar' ? 'فايب الموقع (Mood)' : 'Site mood / vibe'}
                  </span>
                  <span className="text-[10px] text-text-secondary/80">
                    {mode === 'dark' ? (language === 'ar' ? 'داكن' : 'Dark') : (language === 'ar' ? 'فاتح' : 'Light')}
                  </span>
                </div>
                <div className="space-y-1.5">
                  {MOOD_PRESETS_META.map((mp) => {
                    const active = moodPreset === mp.id;
                    return (
                      <button
                        key={mp.id}
                        type="button"
                        onClick={() => {
                          setMoodPreset(mp.id);
                          setShowMoodMenu(false);
                        }}
                        className={`w-full flex items-center gap-3 p-2.5 rounded-xl border text-start transition-all cursor-pointer ${
                          active
                            ? 'border-accent bg-bg-secondary shadow-sm'
                            : 'border-transparent hover:border-border hover:bg-bg-secondary/50'
                        }`}
                      >
                        <div className="w-11 h-9 rounded-lg overflow-hidden border border-border grid grid-cols-2 shrink-0 relative">
                          <div style={{ backgroundColor: mp.lightBg }} />
                          <div style={{ backgroundColor: mp.darkBg }} />
                          <span
                            className="absolute bottom-1 right-1 w-2.5 h-2.5 rounded-full ring-1 ring-white/70"
                            style={{ backgroundColor: mode === 'dark' ? mp.darkAccent : mp.lightAccent }}
                          />
                        </div>
                        <div className="leading-tight min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-xs font-bold text-text-primary truncate">{mp.label}</p>
                            <span className="text-[9.5px] font-medium text-text-secondary shrink-0">
                              {language === 'ar' ? mp.vibeTagAr : mp.vibeTagEn}
                            </span>
                          </div>
                          <p className="text-[10.5px] text-text-secondary truncate mt-0.5">
                            {language === 'ar' ? mp.nameAr : mp.nameEn}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Independent Light / Dark toggle for the active Mood */}
        <button
          type="button"
          onClick={toggleMode}
          className="p-2 text-text-secondary hover:text-accent hover:bg-accent/10 rounded-xl border border-border bg-bg-secondary/60 transition-all cursor-pointer"
          title={mode === 'dark' ? (language === 'ar' ? 'التبديل للوضع الفاتح' : 'Switch to Light') : (language === 'ar' ? 'التبديل للوضع الداكن' : 'Switch to Dark')}
        >
          {mode === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>
        
        <div className="relative" ref={dropdownRef}>
          <button 
            onClick={() => {
              const nextVal = !showNotifications;
              setShowNotifications(nextVal);
              if (nextVal) {
                refetch();
                // Clear unread count immediately once user opens the notification window
                handleMarkAllRead();
              }
            }}
            className="p-2 text-text-secondary hover:text-accent hover:bg-accent/10 rounded-xl transition-all relative cursor-pointer"
            title={t('notifications')}
          >
            <Bell className="w-4.5 h-4.5" />
            {unreadCount > 0 && (
              <span className="absolute top-1 right-1 min-w-[14px] h-[14px] bg-red-500 text-white text-[8px] font-bold flex items-center justify-center rounded-full px-0.5 border border-bg-primary shadow-sm tabular-nums">
                {unreadCount}
              </span>
            )}
          </button>

          <AnimatePresence>
            {showNotifications && (
              <motion.div
                initial={{ opacity: 0, y: 10, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 10, scale: 0.95 }}
                className={`absolute top-full mt-2 ${language === 'ar' ? 'left-0' : 'right-0'} w-72 md:w-80 glass-card bg-bg-card shadow-2xl border border-border p-4 z-50 overflow-hidden`}
              >
                <div className="flex items-center justify-between mb-3 pb-2 border-b border-border/50">
                  <div>
                    <h3 className="font-bold text-sm tracking-tight">{t('notifications')}</h3>
                    {visibleNotifications.length > 0 && (
                      <p className="text-[10px] text-text-secondary/80 mt-0.5">
                        {language === 'ar' ? 'اسحب التنبيه يمين أو شمال لإخفائه' : 'Swipe left or right to dismiss'}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <button onClick={handleDeleteAll} className="p-1 text-text-secondary hover:text-red-500 transition-colors cursor-pointer" title={language === 'ar' ? 'مسح الكل' : 'Clear all'}>
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="max-h-80 overflow-y-auto overflow-x-hidden no-scrollbar space-y-2">
                  {visibleNotifications.length > 0 ? (
                    <AnimatePresence initial={false}>
                      {visibleNotifications.map((n) => {
                        const isRead = n.is_read || seenIds.includes(n.id);
                        return (
                          <motion.div
                            key={n.id}
                            layout
                            initial={{ opacity: 0, y: -6 }}
                            animate={{ opacity: 1, y: 0, x: 0 }}
                            exit={{ opacity: 0, x: 180, height: 0, marginBottom: 0, paddingTop: 0, paddingBottom: 0 }}
                            transition={{ duration: 0.2 }}
                            drag="x"
                            dragConstraints={{ left: 0, right: 0 }}
                            dragElastic={0.85}
                            onDragEnd={(_event, info) => {
                              if (Math.abs(info.offset.x) > 75 || Math.abs(info.velocity.x) > 450) {
                                handleDismissOne(n.id);
                              }
                            }}
                            whileDrag={{ opacity: 0.65, scale: 0.98 }}
                            className={`p-3 rounded-xl border select-none touch-pan-y cursor-grab active:cursor-grabbing group transition-colors ${
                              isRead
                                ? 'bg-bg-secondary/40 border-border/40 opacity-85'
                                : 'bg-accent/8 border-accent/20'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div className="flex-1 min-w-0">
                                <p className={`text-xs font-bold leading-snug ${isRead ? 'text-text-secondary' : 'text-text-primary'}`}>
                                  {n.title || 'System Notification'}
                                </p>
                                <p className="text-[11px] text-text-secondary mt-1 leading-relaxed">{n.message}</p>
                                <div className="flex items-center gap-1.5 mt-2 opacity-60">
                                  <Clock className="w-3 h-3" />
                                  <span className="text-[9px] font-bold uppercase tabular-nums">
                                    {new Date(n.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                  </span>
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleDismissOne(n.id);
                                }}
                                className="p-1 text-text-secondary/60 hover:text-red-500 hover:bg-red-500/10 rounded-lg transition-all cursor-pointer shrink-0 opacity-70 group-hover:opacity-100"
                                title={language === 'ar' ? 'إخفاء التنبيه' : 'Dismiss'}
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </motion.div>
                        );
                      })}
                    </AnimatePresence>
                  ) : (
                    <div className="py-8 text-center">
                      <Bell className="w-8 h-8 text-text-secondary mx-auto mb-2 opacity-20" />
                      <p className="text-[11px] font-bold text-text-secondary uppercase tracking-widest opacity-50">
                        {language === 'ar' ? 'لا توجد تنبيهات حالياً' : 'All caught up!'}
                      </p>
                    </div>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <div className="h-6 w-px bg-border/10 mx-1 md:mx-2" />
        <Link href="/myprofile">
          <div className="flex items-center gap-2 pl-1 cursor-pointer hover:opacity-85 transition-opacity">
            <div className="text-right hidden sm:block">
              <p className="text-xs font-bold leading-none">{profile?.name || 'Israa'}</p>
              {!isMood && <p className="text-[10px] text-text-secondary uppercase tracking-widest mt-1">Pro Member</p>}
            </div>
            <div className={`${isMood ? 'w-7 h-7 md:w-8 md:h-8 rounded-full' : 'w-8 h-8 md:w-10 md:h-10 rounded-xl'} bg-bg-secondary border border-border/20 flex items-center justify-center overflow-hidden`}>
              {profile?.avatar_url ? (
                <img src={profile.avatar_url} alt="Avatar" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
              ) : (
                <User className="w-4 h-4 text-text-secondary" />
              )}
            </div>
          </div>
        </Link>
      </div>
    </div>
  );
};

const PersistentFloatingPomodoro = () => {
  const [location, setLocation] = useLocation();
  const { 
    language,
    mode,
    activePomodoro, setActivePomodoro,
    pomodoroTime,
    initialPomodoroTime,
    isPomodoroRunning, setIsPomodoroRunning,
    pomodoroPhase,
    soundMuted, setSoundMuted,
    addNotification,
    unlockPomodoroAudio,
  } = useAppContext();
  const pipRef = useRef<FloatingPiPController | null>(null);

  const minutes = String(Math.floor(pomodoroTime / 60)).padStart(2, '0');
  const seconds = String(pomodoroTime % 60).padStart(2, '0');
  const timeText = `${minutes}:${seconds}`;
  const phaseLabel =
    pomodoroPhase === 'focus'
      ? language === 'ar' ? 'تركيز' : 'Focus'
      : pomodoroPhase === 'long-break'
        ? language === 'ar' ? 'استراحة طويلة' : 'Long Break'
        : language === 'ar' ? 'استراحة' : 'Break';
  const progress =
    initialPomodoroTime > 0
      ? Math.max(0, Math.min(1, (initialPomodoroTime - pomodoroTime) / initialPomodoroTime))
      : 0;

  useEffect(() => {
    if (pipRef.current) {
      pipRef.current.update({
        timeText,
        phaseLabel,
        taskTitle: activePomodoro?.title || (language === 'ar' ? 'جلسة تركيز' : 'Focus session'),
        progress,
        isRunning: isPomodoroRunning,
        accentColor: pomodoroPhase === 'focus' ? '#c96f7b' : '#4f9a82',
        isDark: mode === 'dark',
      });
    }
  }, [timeText, phaseLabel, activePomodoro?.title, progress, isPomodoroRunning, pomodoroPhase, mode, language]);

  if (!activePomodoro) return null;

  const handleToggleRun = () => {
    if (!isPomodoroRunning) {
      unlockPomodoroAudio();
      localStorage.setItem('pomodoro_end_timestamp', String(Date.now() + pomodoroTime * 1000));
      localStorage.setItem('pomodoro_is_running', 'true');
      setIsPomodoroRunning(true);
    } else {
      localStorage.removeItem('pomodoro_end_timestamp');
      localStorage.setItem('pomodoro_is_running', 'false');
      setIsPomodoroRunning(false);
    }
  };

  const handlePopOutPiP = async () => {
    if (pipRef.current) {
      pipRef.current.close();
      pipRef.current = null;
      return;
    }
    const ctrl = await openFloatingPomodoroWindow(
      {
        timeText,
        phaseLabel,
        taskTitle: activePomodoro.title,
        progress,
        isRunning: isPomodoroRunning,
        accentColor: pomodoroPhase === 'focus' ? '#c96f7b' : '#4f9a82',
        isDark: mode === 'dark',
      },
      {
        onToggleRun: handleToggleRun,
        onReset: () => setIsPomodoroRunning(false),
        onClose: () => {
          pipRef.current = null;
        },
      },
    );
    if (ctrl) {
      pipRef.current = ctrl;
    } else {
      addNotification(
        language === 'ar'
          ? 'افتح التطبيق في تبويب متصفح مستقل لتفعيل نافذة المؤقت العائمة فوق التطبيقات.'
          : 'Open the app in its own browser tab to pop out the always-on-top floating window.',
        'info',
      );
    }
  };

  const handleCancel = () => {
    pipRef.current?.close();
    pipRef.current = null;
    setIsPomodoroRunning(false);
    setActivePomodoro(null);
  };

  return (
    <motion.div
      drag
      dragMomentum={false}
      dragElastic={0.05}
      initial={{ opacity: 0, y: 50, scale: 0.9 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, scale: 0.9 }}
      className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-[99999] cursor-grab active:cursor-grabbing w-[min(272px,calc(100vw-2rem))] shadow-2xl rounded-2xl p-3.5 border border-border bg-bg-card/95 backdrop-blur-xl select-none"
    >
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between pb-1.5 border-b border-border/50">
          <div className="flex items-center gap-1.5 text-[10px] uppercase font-bold text-text-secondary tracking-wider leading-none">
            <GripHorizontal className="w-3.5 h-3.5 opacity-45" />
            <span className={pomodoroPhase === 'focus' ? 'text-accent' : 'text-emerald-500'}>
              {phaseLabel}
            </span>
          </div>

          <div className="flex items-center gap-0.5">
            <button
              type="button"
              onClick={handlePopOutPiP}
              className="p-1 hover:bg-accent/10 rounded-lg text-text-secondary hover:text-accent transition-colors cursor-pointer"
              title={language === 'ar' ? 'نافذة عائمة خارج المتصفح' : 'Float outside browser'}
            >
              <PictureInPicture2 className="w-3.5 h-3.5" />
            </button>
            <button 
              type="button"
              onClick={() => setSoundMuted(!soundMuted)} 
              className="p-1 hover:bg-accent/10 rounded-lg text-text-secondary hover:text-accent transition-colors cursor-pointer"
              title={soundMuted ? 'Unmute' : 'Mute'}
            >
              {soundMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
            </button>
            <button 
              type="button"
              onClick={() => setLocation(`/pomodoro/${activePomodoro.id}`)} 
              className="p-1 hover:bg-accent/10 rounded-lg text-text-secondary hover:text-accent transition-colors cursor-pointer"
              title="Expand Focus Studio"
            >
              <Maximize2 className="w-3 h-3" />
            </button>
            <button 
              type="button"
              onClick={handleCancel} 
              className="p-1 hover:bg-red-500/10 rounded-lg text-text-secondary hover:text-red-500 transition-colors cursor-pointer"
              title="Close"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 py-0.5">
          <div className="flex-1 min-w-0">
            <h4 className="text-xs font-bold text-text-primary leading-tight truncate">
              {activePomodoro.title}
            </h4>
            <p className="text-[10px] text-text-secondary mt-0.5">
              {isPomodoroRunning ? (language === 'ar' ? 'قيد العد...' : 'Running') : (language === 'ar' ? 'متوقف مؤقتاً' : 'Paused')}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="font-mono text-base font-bold text-text-primary tabular-nums">
              {timeText}
            </div>

            <button
              type="button"
              onClick={handleToggleRun}
              className="w-8 h-8 flex items-center justify-center rounded-full bg-accent hover:opacity-90 text-white shadow-md transition-all active:scale-95 cursor-pointer"
            >
              {isPomodoroRunning ? <Pause className="w-3.5 h-3.5 fill-current" /> : <Play className="w-3.5 h-3.5 fill-current ml-0.5" />}
            </button>
          </div>
        </div>
      </div>
    </motion.div>
  );
};

export const AppShell = ({ children, hideNav = false, hideTopbar = false }: { children: React.ReactNode, hideNav?: boolean, hideTopbar?: boolean }) => {
  const { language, activePomodoro } = useAppContext();
  const [location] = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showTopbar, setShowTopbar] = useState(true);
  const lastScrollY = useRef(0);

  const showFloating = activePomodoro && !location.startsWith('/pomodoro');
  
  const isChat = location === '/chat';
  const isTasks = location === '/tasks';
  const isFullHeight = isChat || isTasks;

  const handleScroll = (e: React.UIEvent<HTMLElement>) => {
    if (isFullHeight) return; // No scroll tracking needed if full height overflow-hidden
    const currentScrollY = e.currentTarget.scrollTop;
    if (currentScrollY > lastScrollY.current && currentScrollY > 60) {
      // Scrolling down - hide Topbar
      setShowTopbar(false);
    } else {
      // Scrolling up - show Topbar
      setShowTopbar(true);
    }
    lastScrollY.current = currentScrollY;
  };

  if (hideNav) {
    return (
      <div className="min-h-screen bg-bg-primary text-text-primary font-sans selection:bg-accent/30">
        <main className="min-h-screen transition-all duration-300">
          <div className="max-w-full mx-auto pb-12 px-0">
            {children}
          </div>
        </main>
        {showFloating && <PersistentFloatingPomodoro />}
      </div>
    );
  }

  return (
    <div className="h-screen overflow-hidden bg-bg-primary text-text-primary font-sans selection:bg-accent/30 relative flex">
      <Sidebar />
      <div className="flex-1 flex flex-col h-screen overflow-hidden">
        {!hideTopbar && (
          <Topbar 
            mobileMenuOpen={mobileMenuOpen} 
            onToggleMobileMenu={() => setMobileMenuOpen(!mobileMenuOpen)} 
            showTopbar={showTopbar}
          />
        )}
        <main
          onScroll={handleScroll}
          className={`flex-1 ${isFullHeight ? "overflow-hidden flex flex-col" : "overflow-y-auto"} ${hideTopbar ? "pt-4" : "pt-16 md:pt-20"} ${
            language === "ar" 
              ? "md:pr-[76px] pr-3 pl-3" 
              : "md:pl-[76px] pl-3 pr-3"
          } ${isFullHeight ? "pb-0" : "pb-12"} transition-all duration-300`}
        >
          {isFullHeight ? (
            <div className={`w-full h-full flex flex-col ${isTasks ? "max-w-[1440px] mx-auto px-1.5 md:px-4" : ""}`}>
              {children}
            </div>
          ) : (
            <div className="max-w-[1440px] mx-auto pb-12 px-1.5 md:px-4">
              {children}
            </div>
          )}
        </main>
      </div>

      <MobileDropdownMenu isOpen={mobileMenuOpen} onClose={() => setMobileMenuOpen(false)} />

      {showFloating && <PersistentFloatingPomodoro />}
    </div>
  );
};

const MobileDropdownMenu = ({ isOpen, onClose }: { isOpen: boolean, onClose: () => void }) => {
  const [location] = useLocation();
  const { t, language } = useAppContext();

  const navItems = [
    { id: 'dashboard', icon: LayoutDashboard, label: t('dashboard'), path: '/dashboard' },
    { id: 'calendar', icon: Calendar, label: t('calendar'), path: '/calendar' },
    { id: 'plans', icon: Target, label: t('plans'), path: '/plans' },
    { id: 'tasks', icon: CheckSquare, label: t('tasks'), path: '/tasks' },
    { id: 'habits', icon: Activity, label: t('habits'), path: '/habits' },
    { id: 'notes', icon: StickyNote, label: t('notes'), path: '/notes' },
    { id: 'projects', icon: FolderGit2, label: t('projects'), path: '/projects' },
    { id: 'chat', icon: MessageSquare, label: t('chat'), path: '/chat' },
    { id: 'insights', icon: TrendingUp, label: t('insights'), path: '/insight' },
    { id: 'favorites', icon: Heart, label: t('favorites'), path: '/favorites' },
    { id: 'settings', icon: Settings, label: t('settings'), path: '/settings' },
  ];

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <div 
            className="fixed inset-0 z-30 bg-black/40 backdrop-blur-sm md:hidden cursor-pointer"
            onClick={onClose}
          />
          <motion.div 
            initial={{ opacity: 0, y: -40, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -40, scale: 0.95 }}
            transition={{ type: 'spring', damping: 25, stiffness: 200 }}
            className="fixed top-[5.2rem] inset-x-4 bg-bg-card/98 border border-border/80 p-5 rounded-2xl shadow-2xl z-40 md:hidden backdrop-blur-xl max-h-[calc(100vh-6rem)] overflow-y-auto no-scrollbar"
          >
            <div className="grid grid-cols-3 gap-3">
              {navItems.map((item) => {
                const isActive = location === item.path;
                return (
                  <Link key={item.id} href={item.path} onClick={onClose}>
                    <div className={`flex flex-col items-center justify-center p-3 rounded-2xl border transition-all duration-200 cursor-pointer ${
                      isActive 
                        ? 'bg-accent/15 border-accent text-accent shadow-md shadow-accent/5 scale-[1.02]' 
                        : 'bg-bg-secondary/40 border-transparent text-text-primary hover:bg-bg-secondary/80'
                    }`}>
                      <div className={`p-2 rounded-xl mb-1.5 transition-colors ${isActive ? 'bg-accent text-white' : 'bg-bg-secondary text-text-secondary'}`}>
                        <item.icon className="w-5 h-5" />
                      </div>
                      <span className="text-[10px] font-bold tracking-tight text-center">{item.label}</span>
                    </div>
                  </Link>
                );
              })}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};
