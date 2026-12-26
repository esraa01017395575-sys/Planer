import React, { useEffect, useState } from 'react';
import { Link, useLocation } from 'wouter';
import { motion, AnimatePresence } from 'framer-motion';
import { AccentStarIcon } from '../components/ui/CoachIcons';
import {
  Sun,
  Moon,
  Check,
  ArrowRight,
  ArrowLeft,
  ArrowDown,
  BookOpen,
  Calendar,
  BarChart3,
  StickyNote,
  Droplets,
  Bell,
  ChevronDown,
  Plus,
  Minus,
  CheckSquare,
  Timer,
  Smile,
  Meh,
  Frown,
  Laugh,
  CloudRain,
  Globe,
  Flower2,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAppContext, MOOD_PRESETS_META, MoodPreset } from '../context/AppContext';

type PreviewTab = 'daily' | 'calendar' | 'insights' | 'notes';

interface DemoHabit {
  id: string;
  labelEn: string;
  labelAr: string;
  detailEn: string;
  detailAr: string;
  done: boolean;
}

const INITIAL_DEMO_HABITS: DemoHabit[] = [
  { id: 'h1', labelEn: 'Morning walk', labelAr: 'مشي صباحي', detailEn: '25 min', detailAr: '٢٥ دقيقة', done: true },
  { id: 'h2', labelEn: 'Deep work', labelAr: 'تركيز عميق', detailEn: '90 min', detailAr: '٩٠ دقيقة', done: true },
  { id: 'h3', labelEn: 'Read 20 pages', labelAr: 'قراءة ٢٠ صفحة', detailEn: 'Evening', detailAr: 'مساءً', done: false },
  { id: 'h4', labelEn: 'Evening stretch', labelAr: 'تمارين إطالة', detailEn: '10 min', detailAr: '١٠ دقائق', done: false },
];

const DEMO_MOODS = [
  { id: 1, icon: CloudRain, labelEn: 'Low', labelAr: 'مرهق' },
  { id: 2, icon: Frown, labelEn: 'Down', labelAr: 'هادئ' },
  { id: 3, icon: Meh, labelEn: 'Steady', labelAr: 'متوازن' },
  { id: 4, icon: Smile, labelEn: 'Good', labelAr: 'رايق' },
  { id: 5, icon: Laugh, labelEn: 'Great', labelAr: 'ممتاز' },
];

const DEMO_BOOKS = [
  { id: 'b1', titleEn: 'Atomic Habits', titleAr: 'العادات الذرية', pages: '184 / 320', pct: 58, tone: '#c48f6e' },
  { id: 'b2', titleEn: 'Deep Work', titleAr: 'العمل العميق', pages: '240 / 296', pct: 81, tone: '#5c8596' },
  { id: 'b3', titleEn: 'Four Thousand Weeks', titleAr: 'أربعة آلاف أسبوع', pages: '112 / 288', pct: 39, tone: '#7c8b6f' },
];

export default function LandingPage() {
  const [, setLocation] = useLocation();
  const { language, setLanguage, mode, toggleMode, moodPreset, setMoodPreset } = useAppContext();
  const isAr = language === 'ar';
  const isDark = mode === 'dark';

  const [hasSession, setHasSession] = useState(false);
  const [activePreview, setActivePreview] = useState<PreviewTab>('daily');
  const [expandedFaq, setExpandedFaq] = useState<number | null>(0);

  // Interactive demo state inside the hero canvas
  const [demoHabits, setDemoHabits] = useState<DemoHabit[]>(INITIAL_DEMO_HABITS);
  const [demoWater, setDemoWater] = useState(5);
  const [demoMood, setDemoMood] = useState(4);

  useEffect(() => {
    let active = true;
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (active) setHasSession(!!session);
    });
    return () => {
      active = false;
    };
  }, []);

  const currentMeta = MOOD_PRESETS_META.find((m) => m.id === moodPreset) || MOOD_PRESETS_META[0];
  const activeAccent = isDark ? currentMeta.darkAccent : currentMeta.lightAccent;
  const activeBg = isDark ? currentMeta.darkBg : currentMeta.lightBg;
  const activeCard = isDark ? currentMeta.darkCard : currentMeta.lightCard;
  const doneHabitCount = demoHabits.filter((h) => h.done).length;
  const ArrowIcon = isAr ? ArrowLeft : ArrowRight;

  const handlePrimaryAction = () => {
    setLocation(hasSession ? '/dashboard' : '/auth');
  };

  const toggleDemoHabit = (id: string) => {
    setDemoHabits((prev) => prev.map((h) => (h.id === id ? { ...h, done: !h.done } : h)));
  };

  const features = [
    {
      num: '01',
      icon: Flower2,
      titleEn: 'Habits & Daily Care',
      titleAr: 'العادات والعناية اليومية',
      descEn: 'Build steady routines alongside your daily water glasses, mood check-ins, and sleep duration in one quiet view.',
      descAr: 'تابع عاداتك اليومية مع أكواب المياه، وحالتك المزاجية، وساعات النوم في مساحة واحدة هادئة ومريحة.',
    },
    {
      num: '02',
      icon: BookOpen,
      titleEn: 'Personal Library Shelf',
      titleAr: 'مكتبتك الشخصية',
      descEn: 'Organize books you are reading, update page progress effortlessly, and keep your finished shelf synced across devices.',
      descAr: 'نظم الكتب التي تقرؤها، وحدّث تقدم الصفحات بسهولة، واحتفظ برف كتبك المكتملة متزامنًا على كل أجهزتك.',
    },
    {
      num: '03',
      icon: Calendar,
      titleEn: 'Calendar & Tasks',
      titleAr: 'التقويم والمهام',
      descEn: 'Plan across day, week, and month views with tasks and custom calendar events saved directly to your account.',
      descAr: 'خطط ليومك وأسبوعك وشهرك مع ربط المهام والأحداث الشخصية وحفظها مباشرة في حسابك.',
    },
    {
      num: '04',
      icon: BarChart3,
      titleEn: 'Real-Data Insights',
      titleAr: 'إحصائيات حقيقية من بياناتك',
      descEn: 'Dynamic charts, activity heatmaps, and completion breakdowns calculated straight from your actual records.',
      descAr: 'رسوم بيانية تفاعلية وخريطة نشاط ومعدلات إنجاز مبنية بالكامل على سجلاتك الفعلية بدون أي تخمين.',
    },
    {
      num: '05',
      icon: StickyNote,
      titleEn: 'Notes, Projects & Focus',
      titleAr: 'الملاحظات والمشاريع والتركيز',
      descEn: 'Link notes with @ mentions, break projects into milestones, track logged time, and run Pomodoro focus sessions.',
      descAr: 'اربط ملاحظاتك بالإشارة @، وقسم مشاريعك لمراحل واضحة، وسجل وقت العمل مع مؤقت بومودورو.',
    },
    {
      num: '06',
      icon: Bell,
      titleEn: 'Calm Alerts & Sounds',
      titleAr: 'تنبيهات هادئة مع صوت',
      descEn: 'Receive in-app reminders with an audible chime you can test anytime, and swipe notifications aside to dismiss.',
      descAr: 'استقبل تنبيهاتك داخل التطبيق مع صوت ناعم يمكنك تجربته فورًا، واسحب أي إشعار جانبًا لإخفائه بسهولة.',
    },
  ];

  const previewTabs: { id: PreviewTab; labelEn: string; labelAr: string; icon: React.FC<{ className?: string }> }[] = [
    { id: 'daily', labelEn: 'Daily Care', labelAr: 'اليوميات', icon: Droplets },
    { id: 'calendar', labelEn: 'Calendar', labelAr: 'التقويم', icon: Calendar },
    { id: 'insights', labelEn: 'Insights', labelAr: 'الإحصائيات', icon: BarChart3 },
    { id: 'notes', labelEn: 'Focus & Notes', labelAr: 'التركيز والملاحظات', icon: Timer },
  ];

  const faqs = [
    {
      qEn: 'What is the difference between a Mood and Color Palettes?',
      qAr: 'ما الفرق بين الـ Mood وألوان الموقع؟',
      aEn: 'A Mood transforms the entire vibe, layout, typography, cards, and background — Classic (modern glass workspace), Mood 1 (illustrated botanical garden & linen cards), and Mood 2 (dotted editorial journal with circular progress rings). Each Mood has its own Light and Dark version, and Classic lets you freely pick from 8 accent colors inside Settings.',
      aAr: 'الـ Mood يغيّر فايب الموقع بالكامل وتصميمه وخطوطه وبطاقاته — كلاسيك (تصميم عصري زجاجي)، Mood 1 (الحديقة الدافئة ببانر طبيعة مرسوم)، وMood 2 (مفكرة ناعمة بخلفية منقطة وحلقات تقدم دائرية). لكل مود وضع فاتح وداكن مستقل، وتقدر كمان تغير ألوان التمييز براحتك من الإعدادات.',
    },
    {
      qEn: 'Are my water logs, mood, sleep, books, and events synced?',
      qAr: 'هل يتم حفظ سجلات المياه والمزاج والنوم والكتب والأحداث؟',
      aEn: 'Yes. Daily trackers, your library shelf, calendar events, tasks, habits, notes, and projects all sync with your Supabase account with instant local caching so everything feels immediate.',
      aAr: 'نعم، تتزامن المتتبعات اليومية، ومكتبة الكتب، وأحداث التقويم، والمهام، والعادات، والملاحظات، والمشاريع مع حسابك في Supabase مع حفظ محلي سريع لمنع أي بطء.',
    },
    {
      qEn: 'Are the Insights charts based on real activity?',
      qAr: 'هل الرسوم البيانية في الإحصائيات حقيقية من بياناتي؟',
      aEn: 'Completely. Insights uses interactive charts and consistency heatmaps computed directly from your completed tasks, habits, focus sessions, and logged records over your selected timeframe.',
      aAr: 'بالكامل. تعتمد صفحة الإحصائيات على رسوم بيانية وخريطة التزام محسوبة مباشرة من مهامك وعاداتك وجلسات التركيز المسجلة خلال الفترة التي تختارها.',
    },
    {
      qEn: 'Can I switch between Arabic and English anytime?',
      qAr: 'هل يمكنني التبديل بين العربية والإنجليزية في أي وقت؟',
      aEn: 'Yes. The entire workspace supports full Arabic RTL and English LTR layouts seamlessly, including typography, navigation, calendar labels, and dialogs.',
      aAr: 'نعم، يدعم التطبيق بالكامل الاتجاه من اليمين لليسار للعربية ومن اليسار لليمين للإنجليزية في جميع الصفحات والتقويم والقوائم.',
    },
  ];

  const handleSelectMood = (preset: MoodPreset) => {
    setMoodPreset(preset);
  };

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      className="min-h-screen bg-bg-primary text-text-primary transition-colors duration-300 selection:bg-accent/20"
    >
      {/* Clean 3-zone sticky header */}
      <header className="sticky top-0 z-40 bg-bg-primary/85 backdrop-blur-md border-b border-border/60">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-6">
          {/* Brand */}
          <Link href="/home" className="flex items-center gap-2.5 shrink-0 group">
            <span className="w-8 h-8 rounded-xl bg-accent text-white flex items-center justify-center shadow-sm transition-transform group-hover:scale-105">
              <Flower2 className="w-4 h-4" />
            </span>
            <span className="font-display font-bold text-base tracking-tight whitespace-nowrap text-text-primary">
              AI Coach Pro
            </span>
          </Link>

          {/* Center nav links */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-text-secondary">
            <a href="#moods" className="hover:text-text-primary transition-colors whitespace-nowrap shrink-0">
              {isAr ? 'الثيمات' : 'Moods'}
            </a>
            <a href="#features" className="hover:text-text-primary transition-colors whitespace-nowrap shrink-0">
              {isAr ? 'المميزات' : 'Features'}
            </a>
            <a href="#preview" className="hover:text-text-primary transition-colors whitespace-nowrap shrink-0">
              {isAr ? 'نظرة داخلية' : 'Preview'}
            </a>
            <a href="#faq" className="hover:text-text-primary transition-colors whitespace-nowrap shrink-0">
              {isAr ? 'الأسئلة' : 'FAQ'}
            </a>
          </nav>

          {/* Actions */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setLanguage(isAr ? 'en' : 'ar')}
              className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-text-secondary hover:text-text-primary hover:bg-bg-secondary transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              title={isAr ? 'Switch to English' : 'التبديل للعربية'}
            >
              <Globe className="w-3.5 h-3.5" />
              <span>{isAr ? 'EN' : 'عربي'}</span>
            </button>
            <button
              type="button"
              onClick={handlePrimaryAction}
              className="px-4 py-2 rounded-xl bg-accent text-white text-sm font-semibold hover:opacity-90 transition-all shadow-sm cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-1.5"
            >
              <span>{hasSession ? (isAr ? 'افتح لوحة التحكم' : 'Open App') : isAr ? 'ابدأ الآن' : 'Get Started'}</span>
              <ArrowIcon className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </header>

      <main>
        {/* HERO SECTION */}
        <section className="max-w-6xl mx-auto px-5 sm:px-8 pt-14 sm:pt-20 pb-16 sm:pb-24">
          <div className="max-w-3xl mx-auto text-center">
            <h1 className="font-display font-bold tracking-tight text-text-primary leading-[1.12] [text-wrap:balance] text-[clamp(2.25rem,4.5vw,3.75rem)]">
              {isAr
                ? 'مساحة يومية هادئة تنظم حياتك، عاداتك، ومزاجك.'
                : 'A calm daily workspace for your habits, plans, and peace of mind.'}
            </h1>
            <p className="mt-5 text-base sm:text-lg text-text-secondary leading-relaxed max-w-2xl mx-auto">
              {isAr
                ? 'اجمع مهامك، عاداتك، شرب المياه، النوم، مكتبة كتبك، تقويمك، وإحصائياتك الحقيقية في مساحة تتغيّر روحها وتصميمها بالكامل مع ٣ مودات مختلفة — لكل مود وضع فاتح وداكن مستقل.'
                : 'Bring together tasks, habits, hydration, sleep, reading, calendar events, and real-data insights across three genuinely distinct site vibes — each with its own Light and Dark mode.'}
            </p>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
              <button
                type="button"
                onClick={handlePrimaryAction}
                className="px-6 py-3 rounded-xl bg-accent text-white text-sm sm:text-base font-semibold hover:opacity-90 transition-all shadow-sm cursor-pointer flex items-center gap-2"
              >
                <span>{hasSession ? (isAr ? 'الذهاب إلى مساحتي' : 'Go to Workspace') : isAr ? 'ابدأ استخدامك مجانًا' : 'Start Free Workspace'}</span>
                <ArrowIcon className="w-4 h-4" />
              </button>
              <a
                href="#moods"
                className="px-4 py-3 text-sm font-semibold text-text-secondary hover:text-text-primary transition-colors flex items-center gap-1.5"
              >
                <span>{isAr ? 'اكتشف الـ ٣ مودات' : 'Compare all 3 vibes'}</span>
                <ArrowDown className="w-4 h-4" />
              </a>
            </div>
          </div>

          {/* LIVE INTERACTIVE MOOD BAR */}
          <div className="mt-12 sm:mt-14 max-w-4xl mx-auto">
            <div className="flex flex-wrap items-center justify-center gap-2 p-2 rounded-2xl bg-bg-card border border-border shadow-sm">
              {MOOD_PRESETS_META.map((preset) => {
                const selected = moodPreset === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleSelectMood(preset.id)}
                    className={`flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                      selected
                        ? 'bg-bg-secondary text-text-primary ring-1 ring-accent/50 shadow-sm'
                        : 'text-text-secondary hover:text-text-primary hover:bg-bg-secondary/60'
                    }`}
                    title={isAr ? preset.descAr : preset.descEn}
                  >
                    <span className="w-4 h-4 rounded-full overflow-hidden flex border border-border/60 shrink-0">
                      <span className="w-1/2 h-full" style={{ backgroundColor: preset.lightAccent }} />
                      <span className="w-1/2 h-full" style={{ backgroundColor: preset.darkBg }} />
                    </span>
                    <span>{isAr ? preset.nameAr : preset.label}</span>
                  </button>
                );
              })}

              <div className="h-5 w-px bg-border mx-1 hidden sm:block" />

              <button
                type="button"
                onClick={toggleMode}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-bg-secondary text-text-primary hover:opacity-90 transition-all cursor-pointer whitespace-nowrap"
                aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              >
                {isDark ? <Sun className="w-3.5 h-3.5 text-amber-400" /> : <Moon className="w-3.5 h-3.5 text-text-secondary" />}
                <span>{isDark ? (isAr ? 'داكن' : 'Dark') : isAr ? 'فاتح' : 'Light'}</span>
              </button>
            </div>
          </div>

          {/* LIVE EDITORIAL WORKSPACE CANVAS */}
          <motion.div
            layout
            className="mt-6 rounded-3xl border border-border bg-bg-card overflow-hidden shadow-[var(--mood-shadow)]"
          >
            {/* Atmospheric theme-adaptive horizon strip */}
            <div className="relative h-36 sm:h-44 overflow-hidden border-b border-border/70">
              <svg
                viewBox="0 0 1200 220"
                preserveAspectRatio="xMidYMid slice"
                className="w-full h-full block"
                aria-hidden="true"
              >
                <defs>
                  <linearGradient id="heroSky" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={activeBg} />
                    <stop offset="100%" stopColor={activeCard} />
                  </linearGradient>
                  <linearGradient id="heroHillA" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={activeAccent} stopOpacity={isDark ? '0.32' : '0.22'} />
                    <stop offset="100%" stopColor={activeAccent} stopOpacity={isDark ? '0.12' : '0.06'} />
                  </linearGradient>
                  <linearGradient id="heroHillB" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={activeAccent} stopOpacity={isDark ? '0.52' : '0.36'} />
                    <stop offset="100%" stopColor={activeAccent} stopOpacity={isDark ? '0.2' : '0.12'} />
                  </linearGradient>
                </defs>
                <rect width="1200" height="220" fill="url(#heroSky)" />
                {/* Sun / Moon */}
                <circle
                  cx={isAr ? 210 : 980}
                  cy="68"
                  r={isDark ? '24' : '28'}
                  fill={activeAccent}
                  fillOpacity={isDark ? '0.28' : '0.18'}
                />
                {isDark && (
                  <circle cx={isAr ? 220 : 990} cy="62" r="21" fill={activeBg} />
                )}
                {/* Layered horizon hills */}
                <path
                  d="M0,152 Q210,108 420,148 T840,136 T1200,154 L1200,220 L0,220 Z"
                  fill="url(#heroHillA)"
                />
                <path
                  d="M0,176 Q260,136 560,172 T1200,162 L1200,220 L0,220 Z"
                  fill="url(#heroHillB)"
                />
              </svg>

              {/* Greeting inside banner */}
              <div className="absolute inset-0 flex flex-col justify-end p-5 sm:p-8">
                <div className="flex items-end justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-widest text-text-secondary">
                      {isAr ? `${currentMeta.nameAr} · ${isDark ? 'الوضع الداكن' : 'الوضع الفاتح'}` : `${currentMeta.label} — ${currentMeta.nameEn} · ${isDark ? 'Dark' : 'Light'}`}
                    </p>
                    <h2 className="mt-1 font-display font-bold text-2xl sm:text-3xl text-text-primary tracking-tight">
                      {isAr ? 'صباح الهدوء والتركيز' : 'Good morning, ready when you are'}
                    </h2>
                  </div>
                  <div className="hidden sm:flex items-center gap-3 text-xs font-semibold tabular-nums text-text-primary bg-bg-card/85 backdrop-blur-sm border border-border rounded-xl px-3.5 py-2">
                    <AccentStarIcon size={15} className="text-accent" />
                    <span>
                      {isAr ? `${doneHabitCount} من ${demoHabits.length} مكتملة` : `${doneHabitCount} of ${demoHabits.length} in bloom`}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Interactive preview grid inside canvas */}
            <div className="p-5 sm:p-7 grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Habits demo card */}
              <div className="lg:col-span-5 rounded-2xl bg-bg-secondary/50 border border-border/70 p-4 sm:p-5 flex flex-col justify-between">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h3 className="font-display font-bold text-base text-text-primary">
                      {isAr ? 'عادات اليوم' : 'Today’s habits'}
                    </h3>
                    <p className="text-xs text-text-secondary">
                      {isAr ? 'اضغط لتجربة التحديد' : 'Click any habit to try it'}
                    </p>
                  </div>
                  <span className="text-xs font-bold tabular-nums text-accent">
                    {Math.round((doneHabitCount / demoHabits.length) * 100)}%
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {demoHabits.map((h) => (
                    <button
                      key={h.id}
                      type="button"
                      onClick={() => toggleDemoHabit(h.id)}
                      className={`text-start p-3 rounded-xl border transition-all cursor-pointer flex items-start gap-2.5 ${
                        h.done
                          ? 'bg-bg-card border-accent/40 shadow-sm'
                          : 'bg-bg-card/60 border-border hover:border-accent/30'
                      }`}
                    >
                      <span
                        className={`mt-0.5 w-5 h-5 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                          h.done ? 'bg-accent text-white' : 'border border-border bg-bg-primary'
                        }`}
                      >
                        {h.done && <Check className="w-3 h-3" />}
                      </span>
                      <div className="min-w-0">
                        <p className={`text-xs font-semibold truncate ${h.done ? 'text-text-primary' : 'text-text-primary/90'}`}>
                          {isAr ? h.labelAr : h.labelEn}
                        </p>
                        <p className="text-[11px] text-text-secondary mt-0.5">
                          {isAr ? h.detailAr : h.detailEn}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Water glass interactive demo */}
              <div className="lg:col-span-3 rounded-2xl bg-bg-secondary/50 border border-border/70 p-4 sm:p-5 flex flex-col items-center justify-between">
                <div className="w-full flex items-center justify-between">
                  <h3 className="font-display font-bold text-base text-text-primary">
                    {isAr ? 'شرب المياه' : 'Hydration'}
                  </h3>
                  <span className="text-xs font-bold tabular-nums text-accent">
                    {demoWater}/8
                  </span>
                </div>

                {/* Minimal glass SVG */}
                <div className="my-3 relative w-20 h-24">
                  <svg viewBox="0 0 80 96" className="w-full h-full">
                    <defs>
                      <clipPath id="demoGlassClip">
                        <path d="M12 10 L68 10 L61 86 Q60 90 56 90 L24 90 Q20 90 19 86 Z" />
                      </clipPath>
                    </defs>
                    <path
                      d="M12 10 L68 10 L61 86 Q60 90 56 90 L24 90 Q20 90 19 86 Z"
                      fill="none"
                      stroke="currentColor"
                      strokeOpacity="0.22"
                      strokeWidth="2.5"
                    />
                    <rect
                      x="0"
                      y={90 - (demoWater / 8) * 76}
                      width="80"
                      height={(demoWater / 8) * 76 + 6}
                      fill={activeAccent}
                      fillOpacity={isDark ? '0.68' : '0.48'}
                      clipPath="url(#demoGlassClip)"
                      className="transition-all duration-300"
                    />
                  </svg>
                </div>

                <div className="w-full flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setDemoWater((w) => Math.max(0, w - 1))}
                    className="w-9 h-9 rounded-xl bg-bg-card border border-border flex items-center justify-center text-text-secondary hover:text-text-primary cursor-pointer"
                    aria-label={isAr ? 'إنقاص كوب' : 'Remove glass'}
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDemoWater((w) => Math.min(8, w + 1))}
                    className="flex-1 h-9 rounded-xl bg-accent text-white text-xs font-semibold flex items-center justify-center gap-1 hover:opacity-90 transition-opacity cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{isAr ? 'كوب ماء' : 'Pour glass'}</span>
                  </button>
                </div>
              </div>

              {/* Mood + mini bookshelf column */}
              <div className="lg:col-span-4 flex flex-col gap-5">
                {/* Mood check-in */}
                <div className="rounded-2xl bg-bg-secondary/50 border border-border/70 p-4 sm:p-5">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="font-display font-bold text-base text-text-primary">
                      {isAr ? 'كيف تشعر اليوم؟' : 'How do you feel?'}
                    </h3>
                    <span className="text-xs font-medium text-text-secondary">
                      {isAr ? DEMO_MOODS[demoMood - 1].labelAr : DEMO_MOODS[demoMood - 1].labelEn}
                    </span>
                  </div>
                  <div className="grid grid-cols-5 gap-1.5">
                    {DEMO_MOODS.map((m) => {
                      const Icon = m.icon;
                      const active = demoMood === m.id;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => setDemoMood(m.id)}
                          className={`py-2.5 rounded-xl flex flex-col items-center gap-1 transition-all cursor-pointer border ${
                            active
                              ? 'bg-accent text-white border-accent shadow-sm'
                              : 'bg-bg-card border-border text-text-secondary hover:text-text-primary'
                          }`}
                        >
                          <Icon className="w-4 h-4" />
                          <span className="text-[10px] font-semibold">{isAr ? m.labelAr : m.labelEn}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Mini library progress */}
                <div className="rounded-2xl bg-bg-secondary/50 border border-border/70 p-4 sm:p-5 flex-1">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="font-display font-bold text-base text-text-primary">
                      {isAr ? 'المكتبة' : 'Reading shelf'}
                    </h3>
                    <BookOpen className="w-4 h-4 text-accent" />
                  </div>
                  <div className="space-y-2.5">
                    {DEMO_BOOKS.map((book) => (
                      <div key={book.id} className="space-y-1">
                        <div className="flex items-center justify-between text-xs gap-2">
                          <span className="font-semibold text-text-primary truncate">
                            {isAr ? book.titleAr : book.titleEn}
                          </span>
                          <span className="text-text-secondary tabular-nums shrink-0">{book.pages}</span>
                        </div>
                        <div className="h-1.5 rounded-full bg-bg-card overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all"
                            style={{ width: `${book.pct}%`, backgroundColor: book.tone }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        </section>

        {/* MOOD THEMES GALLERY */}
        <section id="moods" className="py-16 sm:py-24 border-t border-border/60 bg-bg-secondary/25">
          <div className="max-w-6xl mx-auto px-5 sm:px-8">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
              <div className="max-w-xl">
                <p className="text-xs font-bold uppercase tracking-widest text-accent">
                  {isAr ? '٣ مودات حقيقية × وضع فاتح وداكن' : 'Three Distinct Vibes · Light & Dark'}
                </p>
                <h2 className="mt-2 font-display font-bold text-3xl sm:text-4xl text-text-primary tracking-tight [text-wrap:balance]">
                  {isAr ? 'كل مود يغيّر روح وتخطيط الموقع كاملًا' : 'Each Mood changes the entire vibe — not just colors'}
                </h2>
                <p className="mt-3 text-sm sm:text-base text-text-secondary leading-relaxed">
                  {isAr
                    ? 'اختر ما بين التصميم العصري الزجاجي، أو الحديقة الدافئة المرسومة، أو المفكرة الوردية المنقطة بحلقات التقدم. الألوان الإضافية موجودة بشكل مستقل داخل الإعدادات.'
                    : 'Choose between a sleek glass workspace, an illustrated botanical garden, or a dotted editorial journal with progress rings. Extra color palettes live cleanly inside Settings.'}
                </p>
              </div>
              <button
                type="button"
                onClick={toggleMode}
                className="self-start md:self-auto px-4 py-2.5 rounded-xl bg-bg-card border border-border text-sm font-semibold text-text-primary hover:border-accent/50 transition-all flex items-center gap-2 cursor-pointer"
              >
                {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-text-secondary" />}
                <span>{isDark ? (isAr ? 'جرّب الوضع الفاتح' : 'Preview Light Mode') : isAr ? 'جرّب الوضع الداكن' : 'Preview Dark Mode'}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {MOOD_PRESETS_META.map((preset) => {
                const selected = moodPreset === preset.id;
                const cardBg = isDark ? preset.darkBg : preset.lightBg;
                const innerBg = isDark ? preset.darkCard : preset.lightCard;
                const ac = isDark ? preset.darkAccent : preset.lightAccent;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleSelectMood(preset.id)}
                    className={`group text-start rounded-3xl border overflow-hidden transition-all cursor-pointer bg-bg-card flex flex-col ${
                      selected
                        ? 'border-accent shadow-md ring-1 ring-accent/30'
                        : 'border-border hover:border-accent/50'
                    }`}
                  >
                    {/* Distinct architectural mini-preview per vibe */}
                    <div
                      className="h-44 p-4 border-b border-border/50 relative overflow-hidden flex flex-col justify-between"
                      style={{
                        backgroundColor: cardBg,
                        backgroundImage:
                          preset.id === 'mood-2'
                            ? `radial-gradient(${isDark ? 'rgba(228,147,158,0.22)' : 'rgba(229,176,184,0.6)'} 2px, transparent 2.2px)`
                            : undefined,
                        backgroundSize: preset.id === 'mood-2' ? '26px 26px' : undefined,
                      }}
                    >
                      {preset.id === 'classic' && (
                        <>
                          <div className="flex items-center justify-between">
                            <span className="h-2.5 w-20 rounded-full bg-current opacity-20" />
                            <span className="w-5 h-5 rounded-md" style={{ backgroundColor: ac }} />
                          </div>
                          <div className="grid grid-cols-3 gap-2 mt-3 flex-1">
                            <div className="col-span-2 rounded-xl border border-black/10 p-2.5 flex flex-col justify-end" style={{ backgroundColor: innerBg }}>
                              <div className="h-2 w-2/3 rounded-full mb-1.5" style={{ backgroundColor: ac, opacity: 0.7 }} />
                              <div className="h-1.5 w-1/2 rounded-full bg-current opacity-15" />
                            </div>
                            <div className="rounded-xl border border-black/10 p-2 flex flex-col gap-1.5 justify-center" style={{ backgroundColor: innerBg }}>
                              <div className="h-1.5 w-full rounded-full bg-current opacity-15" />
                              <div className="h-1.5 w-3/4 rounded-full" style={{ backgroundColor: ac, opacity: 0.55 }} />
                            </div>
                          </div>
                        </>
                      )}

                      {preset.id === 'mood-1' && (
                        <>
                          <div className="h-16 rounded-xl overflow-hidden border border-black/8 relative" style={{ backgroundColor: innerBg }}>
                            <svg viewBox="0 0 240 64" className="w-full h-full block" preserveAspectRatio="xMidYMid slice">
                              <circle cx="195" cy="18" r="10" fill={ac} fillOpacity="0.35" />
                              <path d="M0,48 Q60,26 125,44 T240,36 L240,64 L0,64 Z" fill={ac} fillOpacity="0.28" />
                              <path d="M0,56 Q80,38 155,54 T240,46 L240,64 L0,64 Z" fill={ac} fillOpacity="0.48" />
                            </svg>
                          </div>
                          <div className="grid grid-cols-3 gap-2 mt-2.5">
                            {[0, 1, 2].map((i) => (
                              <div key={i} className="h-14 rounded-xl border border-black/8 p-2 flex flex-col justify-between" style={{ backgroundColor: innerBg }}>
                                <span className="w-3 h-3 rounded-full" style={{ backgroundColor: ac, opacity: 0.4 + i * 0.2 }} />
                                <span className="h-1.5 w-3/4 rounded-full bg-current opacity-15" />
                              </div>
                            ))}
                          </div>
                        </>
                      )}

                      {preset.id === 'mood-2' && (
                        <div className="flex flex-col justify-between h-full">
                          <div className="grid grid-cols-3 gap-2">
                            {[62, 80, 48].map((pct, i) => (
                              <div key={i} className="rounded-2xl p-2 border border-black/6 flex flex-col items-center justify-center shadow-sm" style={{ backgroundColor: innerBg }}>
                                <svg width="34" height="34" className="-rotate-90">
                                  <circle cx="17" cy="17" r="13" fill="none" stroke={ac} strokeOpacity="0.2" strokeWidth="3.5" />
                                  <circle
                                    cx="17"
                                    cy="17"
                                    r="13"
                                    fill="none"
                                    stroke={i === 1 ? '#6e9a6b' : i === 2 ? '#5a8cd1' : ac}
                                    strokeWidth="3.5"
                                    strokeLinecap="round"
                                    strokeDasharray={82}
                                    strokeDashoffset={82 - (pct / 100) * 82}
                                  />
                                </svg>
                              </div>
                            ))}
                          </div>
                          <div className="rounded-2xl p-2.5 border border-black/6 shadow-sm flex items-center gap-2" style={{ backgroundColor: innerBg }}>
                            {['#e3b39f', '#9dc0bb', '#9db38e'].map((bg, i) => (
                              <span key={i} className="h-10 flex-1 rounded-lg border border-white/60" style={{ backgroundColor: bg }} />
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="p-5 flex items-start justify-between gap-3 flex-1">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <h3 className="font-display font-bold text-base text-text-primary">
                            {isAr ? `${preset.label} · ${preset.nameAr}` : `${preset.label} · ${preset.nameEn}`}
                          </h3>
                        </div>
                        <p className="text-[11px] font-semibold text-accent mt-1">
                          {isAr ? preset.vibeTagAr : preset.vibeTagEn}
                        </p>
                        <p className="text-xs text-text-secondary mt-1.5 leading-relaxed">
                          {isAr ? preset.descAr : preset.descEn}
                        </p>
                      </div>
                      <span
                        className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                          selected
                            ? 'bg-accent text-white'
                            : 'bg-bg-secondary text-text-secondary group-hover:text-text-primary'
                        }`}
                      >
                        <Check className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* CORE CAPABILITIES GRID */}
        <section id="features" className="max-w-6xl mx-auto px-5 sm:px-8 py-16 sm:py-24">
          <div className="max-w-2xl mb-12">
            <p className="text-xs font-bold uppercase tracking-widest text-accent">
              {isAr ? 'كل أدواتك في مكان واحد' : 'Everything You Need Daily'}
            </p>
            <h2 className="mt-2 font-display font-bold text-3xl sm:text-4xl text-text-primary tracking-tight [text-wrap:balance]">
              {isAr ? 'مصمم ليقلل التشتت ويزيد الوضوح' : 'Designed for steady momentum, not clutter'}
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {features.map((feat) => {
              const Icon = feat.icon;
              return (
                <article
                  key={feat.num}
                  className="rounded-2xl border border-border bg-bg-card p-6 flex flex-col justify-between transition-colors hover:border-accent/40"
                >
                  <div>
                    <div className="flex items-center justify-between mb-5">
                      <span className="w-10 h-10 rounded-xl bg-bg-secondary text-accent flex items-center justify-center">
                        <Icon className="w-5 h-5" />
                      </span>
                      <span className="text-xs font-mono text-text-secondary tabular-nums">{feat.num}</span>
                    </div>
                    <h3 className="font-display font-bold text-lg text-text-primary">
                      {isAr ? feat.titleAr : feat.titleEn}
                    </h3>
                    <p className="mt-2 text-sm text-text-secondary leading-relaxed">
                      {isAr ? feat.descAr : feat.descEn}
                    </p>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* INTERACTIVE MODULE PREVIEW */}
        <section id="preview" className="py-16 sm:py-24 border-t border-border/60 bg-bg-secondary/25">
          <div className="max-w-6xl mx-auto px-5 sm:px-8">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-8">
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-accent">
                  {isAr ? 'جولة سريعة' : 'Inside the Workspace'}
                </p>
                <h2 className="mt-2 font-display font-bold text-3xl sm:text-4xl text-text-primary tracking-tight">
                  {isAr ? 'كل قسم مترابط مع الباقي' : 'See how every view fits together'}
                </h2>
              </div>

              <div className="flex flex-wrap gap-1.5 p-1.5 rounded-xl bg-bg-card border border-border">
                {previewTabs.map((tab) => {
                  const Icon = tab.icon;
                  const active = activePreview === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActivePreview(tab.id)}
                      className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-accent text-white shadow-sm'
                          : 'text-text-secondary hover:text-text-primary hover:bg-bg-secondary'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{isAr ? tab.labelAr : tab.labelEn}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="rounded-3xl border border-border bg-bg-card p-6 sm:p-8 min-h-[280px] shadow-[var(--mood-shadow)]">
              <AnimatePresence mode="wait">
                {activePreview === 'daily' && (
                  <motion.div
                    key="daily"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    transition={{ duration: 0.22 }}
                    className="grid grid-cols-1 md:grid-cols-3 gap-6 items-center"
                  >
                    <div className="md:col-span-1 space-y-3">
                      <h3 className="font-display font-bold text-2xl text-text-primary">
                        {isAr ? 'متابعة يومية هادئة' : 'Quiet daily rhythms'}
                      </h3>
                      <p className="text-sm text-text-secondary leading-relaxed">
                        {isAr
                          ? 'سجل أكواب المياه، حالة مزاجك، وساعات نومك، مع حفظ فوري في قاعدة البيانات لكل يوم.'
                          : 'Log hydration, emotional check-ins, and sleep hours with automatic per-day cloud sync.'}
                      </p>
                    </div>
                    <div className="md:col-span-2 grid grid-cols-1 sm:grid-cols-3 gap-4">
                      {[
                        { labelEn: 'Hydration', labelAr: 'المياه', val: '6 / 8', subEn: 'Glasses today', subAr: 'أكواب اليوم' },
                        { labelEn: 'Mood', labelAr: 'المزاج', val: isAr ? 'رايق' : 'Good', subEn: 'Daily check-in', subAr: 'تسجيل اليوم' },
                        { labelEn: 'Sleep', labelAr: 'النوم', val: '7.5 h', subEn: 'Restful night', subAr: 'ساعات راحة' },
                      ].map((stat) => (
                        <div key={stat.labelEn} className="rounded-2xl bg-bg-secondary/60 border border-border p-5">
                          <p className="text-xs font-semibold text-text-secondary">{isAr ? stat.labelAr : stat.labelEn}</p>
                          <p className="mt-2 font-display font-bold text-2xl text-text-primary tabular-nums">{stat.val}</p>
                          <p className="mt-1 text-xs text-text-secondary">{isAr ? stat.subAr : stat.subEn}</p>
                        </div>
                      ))}
                    </div>
                  </motion.div>
                )}

                {activePreview === 'calendar' && (
                  <motion.div
                    key="calendar"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    transition={{ duration: 0.22 }}
                    className="grid grid-cols-1 md:grid-cols-3 gap-6 items-center"
                  >
                    <div className="md:col-span-1 space-y-3">
                      <h3 className="font-display font-bold text-2xl text-text-primary">
                        {isAr ? 'تقويمك وأولوياتك معًا' : 'Events and tasks side by side'}
                      </h3>
                      <p className="text-sm text-text-secondary leading-relaxed">
                        {isAr
                          ? 'اعرض يومك أو أسبوعك أو شهرك بالكامل مع إمكانية إضافة أحداث مخصصة ومزامنتها تلقائيًا.'
                          : 'Switch cleanly between Day, Week, and Month views with synced custom events and task due dates.'}
                      </p>
                    </div>
                    <div className="md:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {[
                        { time: '09:00', titleEn: 'Focus block: Design review', titleAr: 'جلسة تركيز: مراجعة التصميم' },
                        { time: '11:30', titleEn: 'Team stand-up', titleAr: 'اجتماع الفريق اليومي' },
                        { time: '14:00', titleEn: 'Project milestone check', titleAr: 'مراجعة مرحلة المشروع' },
                        { time: '18:30', titleEn: 'Evening walk & reading', titleAr: 'مشي مسائي وقراءة' },
                      ].map((ev) => (
                        <div key={ev.time} className="rounded-xl bg-bg-secondary/60 border border-border p-4 flex items-center gap-3">
                          <span className="text-xs font-mono font-bold text-accent tabular-nums shrink-0">{ev.time}</span>
                          <span className="text-sm font-medium text-text-primary truncate">
                            {isAr ? ev.titleAr : ev.titleEn}
                          </span>
                        </div>
                      ))}
                    </div>
                  </motion.div>
                )}

                {activePreview === 'insights' && (
                  <motion.div
                    key="insights"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    transition={{ duration: 0.22 }}
                    className="grid grid-cols-1 md:grid-cols-3 gap-6 items-center"
                  >
                    <div className="md:col-span-1 space-y-3">
                      <h3 className="font-display font-bold text-2xl text-text-primary">
                        {isAr ? 'رسوم بيانية من إنجازاتك الفعلية' : 'Visual proof of your consistency'}
                      </h3>
                      <p className="text-sm text-text-secondary leading-relaxed">
                        {isAr
                          ? 'تتحرك الرسوم البيانية وخريطة النشاط تلقائيًا مع كل مهمة وعادة تنجزها بدون أي بيانات وهمية.'
                          : 'Interactive bars, trends, and consistency heatmaps update automatically from your real Supabase records.'}
                      </p>
                    </div>
                    <div className="md:col-span-2 rounded-2xl bg-bg-secondary/60 border border-border p-5">
                      <div className="flex items-end gap-2.5 h-32">
                        {[38, 62, 50, 78, 66, 90, 74, 86, 58, 94].map((height, i) => (
                          <div key={i} className="flex-1 h-full flex items-end">
                            <div
                              className="w-full rounded-t-md bg-accent transition-all duration-300"
                              style={{ height: `${height}%`, opacity: 0.45 + (height / 180) }}
                            />
                          </div>
                        ))}
                      </div>
                      <div className="mt-3 flex items-center justify-between text-[11px] text-text-secondary font-medium">
                        <span>{isAr ? 'آخر ١٠ أسابيع' : 'Last 10 weeks'}</span>
                        <span className="tabular-nums">{isAr ? 'يتحدث تلقائيًا' : 'Live from your data'}</span>
                      </div>
                    </div>
                  </motion.div>
                )}

                {activePreview === 'notes' && (
                  <motion.div
                    key="notes"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    transition={{ duration: 0.22 }}
                    className="grid grid-cols-1 md:grid-cols-3 gap-6 items-center"
                  >
                    <div className="md:col-span-1 space-y-3">
                      <h3 className="font-display font-bold text-2xl text-text-primary">
                        {isAr ? 'ملاحظات مترابطة ومؤقت تركيز' : 'Linked notes & focused timers'}
                      </h3>
                      <p className="text-sm text-text-secondary leading-relaxed">
                        {isAr
                          ? 'اربط ملاحظاتك بمهامك ومشاريعك باستخدام @، وادخل في جلسة تركيز عميق ببومودورو.'
                          : 'Keep notes connected to your projects and tasks while running calm Pomodoro work sessions.'}
                      </p>
                    </div>
                    <div className="md:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="rounded-2xl bg-bg-secondary/60 border border-border p-5 space-y-2">
                        <div className="flex items-center gap-2 text-accent text-xs font-semibold">
                          <CheckSquare className="w-3.5 h-3.5" />
                          <span>{isAr ? 'ملاحظة مرتبطة' : 'Linked Note'}</span>
                        </div>
                        <p className="text-sm font-semibold text-text-primary">
                          {isAr ? 'خطة الربع الجديد' : 'Q2 planning draft'}
                        </p>
                        <p className="text-xs text-text-secondary leading-relaxed">
                          {isAr ? 'ربط مباشر مع @المشروع و@المهام اليومية لسهولة المتابعة.' : 'Directly linked to active milestones and daily priorities.'}
                        </p>
                      </div>
                      <div className="rounded-2xl bg-bg-secondary/60 border border-border p-5 flex flex-col justify-between">
                        <div className="flex items-center gap-2 text-accent text-xs font-semibold">
                          <Timer className="w-3.5 h-3.5" />
                          <span>{isAr ? 'جلسة تركيز' : 'Focus Timer'}</span>
                        </div>
                        <p className="font-display font-bold text-3xl text-text-primary tabular-nums mt-2">
                          25:00
                        </p>
                        <p className="text-xs text-text-secondary mt-1">
                          {isAr ? 'بومودورو قابل للتخصيص' : 'Customizable work & break intervals'}
                        </p>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </section>

        {/* FAQ ACCORDION */}
        <section id="faq" className="max-w-3xl mx-auto px-5 sm:px-8 py-16 sm:py-24">
          <div className="text-center mb-10">
            <h2 className="font-display font-bold text-3xl sm:text-4xl text-text-primary tracking-tight">
              {isAr ? 'أسئلة شائعة' : 'Frequently asked questions'}
            </h2>
          </div>

          <div className="divide-y divide-border border-t border-b border-border">
            {faqs.map((item, idx) => {
              const open = expandedFaq === idx;
              return (
                <div key={idx}>
                  <button
                    type="button"
                    onClick={() => setExpandedFaq(open ? null : idx)}
                    className="w-full py-5 flex items-center justify-between gap-4 text-start cursor-pointer group"
                  >
                    <span className="font-display font-semibold text-base sm:text-lg text-text-primary group-hover:text-accent transition-colors">
                      {isAr ? item.qAr : item.qEn}
                    </span>
                    <ChevronDown
                      className={`w-5 h-5 text-text-secondary shrink-0 transition-transform duration-200 ${
                        open ? 'rotate-180 text-accent' : ''
                      }`}
                    />
                  </button>
                  <AnimatePresence initial={false}>
                    {open && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.2 }}
                        className="overflow-hidden"
                      >
                        <p className="pb-5 text-sm sm:text-base text-text-secondary leading-relaxed">
                          {isAr ? item.aAr : item.aEn}
                        </p>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </section>

        {/* CLOSING CTA */}
        <section className="max-w-5xl mx-auto px-5 sm:px-8 pb-20">
          <div className="rounded-3xl border border-border bg-bg-card p-8 sm:p-12 text-center shadow-[var(--mood-shadow)]">
            <h2 className="font-display font-bold text-2xl sm:text-4xl text-text-primary tracking-tight [text-wrap:balance]">
              {isAr ? 'جاهز تبدأ يومك بهدوء وتركيز؟' : 'Ready for a calmer way to organize your day?'}
            </h2>
            <p className="mt-3 text-sm sm:text-base text-text-secondary max-w-xl mx-auto">
              {isAr
                ? 'اختَر المود الذي يعجبك، سجل دخولك، وابدأ متابعة عاداتك ومهامك ومكتبتك في مكان واحد.'
                : 'Keep the mood you just picked, sign in, and start tracking your routines, goals, and library seamlessly.'}
            </p>
            <div className="mt-7 flex justify-center">
              <button
                type="button"
                onClick={handlePrimaryAction}
                className="px-7 py-3.5 rounded-xl bg-accent text-white text-sm sm:text-base font-semibold hover:opacity-90 transition-all shadow-sm cursor-pointer flex items-center gap-2"
              >
                <span>{hasSession ? (isAr ? 'افتح التطبيق' : 'Open Dashboard') : isAr ? 'إنشاء حسابك الآن' : 'Get Started'}</span>
                <ArrowIcon className="w-4 h-4" />
              </button>
            </div>
          </div>
        </section>
      </main>

      {/* QUIET FOOTER */}
      <footer className="border-t border-border/60 py-8">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-text-secondary">
          <div className="flex items-center gap-2">
            <Flower2 className="w-4 h-4 text-accent" />
            <span className="font-semibold text-text-primary">AI Coach Pro</span>
          </div>
          <div className="flex items-center gap-6">
            <Link href="/privacy" className="hover:text-text-primary transition-colors">
              {isAr ? 'الخصوصية' : 'Privacy'}
            </Link>
            <Link href="/terms" className="hover:text-text-primary transition-colors">
              {isAr ? 'الشروط' : 'Terms'}
            </Link>
            <button
              type="button"
              onClick={handlePrimaryAction}
              className="hover:text-text-primary transition-colors cursor-pointer"
            >
              {hasSession ? (isAr ? 'لوحة التحكم' : 'Dashboard') : isAr ? 'تسجيل الدخول' : 'Sign In'}
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
