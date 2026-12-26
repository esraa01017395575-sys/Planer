import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  User, Mail, Sun, Moon, Zap, Check, Camera, Upload, 
  Loader2, Award, Calendar, Activity, CheckSquare, Clock, ArrowLeft,
  Target, PieChart as PieChartIcon, BarChart3, TrendingUp, Flag
} from 'lucide-react';
import { CoachIdeaIcon } from '../components/ui/CoachIcons';
import { 
  RadialBarChart, RadialBar, BarChart, Bar, Cell, XAxis, YAxis, Tooltip as RechartsTooltip, ResponsiveContainer, PolarAngleAxis
} from 'recharts';
import { supabase } from '../lib/supabase';
import { useAppContext } from '../context/AppContext';
import { useLocation } from 'wouter';

const PRESET_AVATARS = [
  "https://api.dicebear.com/7.x/personas/svg?seed=Esraa&mouth=smile&eyes=happy&hair=curly",
  "https://api.dicebear.com/7.x/lorelei/svg?seed=Yasmin&hair=long02&eyebrows=up",
  "https://api.dicebear.com/7.x/adventurer/svg?seed=Amir&hair=short01&eyes=happy",
  "https://api.dicebear.com/7.x/notionists/svg?seed=Nour",
  "https://api.dicebear.com/7.x/personas/svg?seed=Ziad&mouth=smile&eyes=happy",
  "https://api.dicebear.com/7.x/lorelei/svg?seed=Lina&hair=short04&eyebrows=up",
  "https://api.dicebear.com/7.x/open-peeps/svg?seed=Karim",
  "https://api.dicebear.com/7.x/adventurer/svg?seed=Farida&hair=long05&eyes=happy",
  "https://api.dicebear.com/7.x/notionists/svg?seed=Mariam",
  "https://api.dicebear.com/7.x/personas/svg?seed=Hana&mouth=smile&eyes=happy&hair=long",
  "https://api.dicebear.com/7.x/lorelei/svg?seed=Omar&hair=short02&eyebrows=up",
  "https://api.dicebear.com/7.x/bottts/svg?seed=AI-Coach"
];

export function ProfilePage() {
  const { language, addNotification } = useAppContext();
  const isAr = language === 'ar';
  const [, setLocation] = useLocation();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [user, setUser] = useState<any>(null);
  const [formData, setFormData] = useState({
    name: '',
    wakeTime: '07:00',
    sleepTime: '23:00',
    energyPeak: 'morning',
    lifeAreas: [] as string[],
    avatarUrl: ''
  });

  const [showAvatarModal, setShowAvatarModal] = useState(false);
  const [stats, setStats] = useState({
    tasksCompleted: 0,
    tasksTotal: 0,
    habitsActive: 0,
    xpTotal: 0,
    streakDays: 0
  });

  // Goals Visualization state
  const [goals, setGoals] = useState<any[]>([]);
  const [isUsingDemoGoals, setIsUsingDemoGoals] = useState(false);
  const [vizType, setVizType] = useState<'ring' | 'bars'>('ring');
  const [timeframeFilter, setTimeframeFilter] = useState<'all' | 'quarterly' | 'yearly'>('all');

  const fetchProfileAndStats = async () => {
    try {
      setLoading(true);
      const { data: { user: authUser } } = await supabase.auth.getUser();
      if (!authUser) {
        setLocation('/auth');
        return;
      }
      setUser(authUser);

      // Fetch user row
      const { data: userRow } = await supabase
        .from('users')
        .select('*')
        .eq('id', authUser.id)
        .single();

      // Fetch life_profile row
      const { data: lifeRow } = await supabase
        .from('life_profiles')
        .select('*')
        .eq('user_id', authUser.id)
        .maybeSingle();

      const nameVal = userRow?.name || lifeRow?.name || 'Israa';
      const avatarVal = userRow?.avatar_url || lifeRow?.avatar_url || '';

      setFormData({
        name: nameVal,
        wakeTime: lifeRow?.wake_time ? String(lifeRow.wake_time).slice(0, 5) : '07:00',
        sleepTime: lifeRow?.sleep_time ? String(lifeRow.sleep_time).slice(0, 5) : '23:00',
        energyPeak: lifeRow?.energy_peak || 'morning',
        lifeAreas: Array.isArray(lifeRow?.life_areas) ? lifeRow.life_areas : [],
        avatarUrl: avatarVal
      });

      // Fetch Stats
      const { count: completedTasks } = await supabase
        .from('tasks')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', authUser.id)
        .eq('status', 'done');

      const { count: totalTasks } = await supabase
        .from('tasks')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', authUser.id);

      const { count: activeHabits } = await supabase
        .from('habits')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', authUser.id)
        .eq('is_active', true);

      // Try fetching XP from user_xp or fallback to a calculated number
      let xp = 150;
      let streak = 3;
      try {
        const { data: xpRow } = await supabase
          .from('user_xp')
          .select('*')
          .eq('user_id', authUser.id)
          .maybeSingle();
        if (xpRow) {
          xp = xpRow.total_xp || 0;
          streak = xpRow.streak_days || 0;
        }
      } catch (e) {
        // Fallback or ignore
      }

      setStats({
        tasksCompleted: completedTasks || 0,
        tasksTotal: totalTasks || 0,
        habitsActive: activeHabits || 0,
        xpTotal: xp,
        streakDays: streak
      });

      // Fetch Quarterly and Annual Goals and their Milestones
      const { data: goalsData, error: goalsErr } = await supabase
        .from('goals')
        .select('*')
        .eq('user_id', authUser.id)
        .in('timeframe', ['quarterly', 'yearly']);

      if (!goalsErr && goalsData && goalsData.length > 0) {
        const { data: milestonesData } = await supabase
          .from('milestones')
          .select('goal_id, is_done')
          .in('goal_id', goalsData.map(g => g.id));

        const processedGoals = goalsData.map(goal => {
          const goalMilestones = milestonesData?.filter(m => m.goal_id === goal.id) || [];
          const totalMilestones = goalMilestones.length;
          const completedMilestones = goalMilestones.filter(m => m.is_done).length;
          const progressPercent = totalMilestones > 0 ? Math.round((completedMilestones / totalMilestones) * 100) : 0;
          return {
            id: goal.id,
            title: goal.title,
            timeframe: goal.timeframe,
            progress: progressPercent,
            total: totalMilestones,
            completed: completedMilestones
          };
        });

        setGoals(processedGoals);
        setIsUsingDemoGoals(false);
      } else {
        // Use demo goals as fallbacks
        const demoGoalsList = [
          { id: 'demo-1', title: isAr ? 'إتقان هندسة برمجيات الذكاء الاصطناعي' : 'Master AI Software Engineering', timeframe: 'yearly', progress: 65, total: 6, completed: 4 },
          { id: 'demo-2', title: isAr ? 'تحسين جودة النوم واليقظة الذهنية' : 'Improve Sleep Quality & Mindfulness', timeframe: 'quarterly', progress: 40, total: 5, completed: 2 },
          { id: 'demo-3', title: isAr ? 'إكمال دورة إدارة الأعمال الاستراتيجية' : 'Complete Strategic Business Management Course', timeframe: 'quarterly', progress: 80, total: 5, completed: 4 },
          { id: 'demo-4', title: isAr ? 'بناء شبكة تواصل مهنية قوية' : 'Build a Strong Professional Network', timeframe: 'yearly', progress: 20, total: 5, completed: 1 }
        ];
        setGoals(demoGoalsList);
        setIsUsingDemoGoals(true);
      }

    } catch (error) {
      console.error("Error fetching profile:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProfileAndStats();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const { data: { user: authUser } } = await supabase.auth.getUser();
      if (!authUser) return;

      // Update users table
      const { error: userErr } = await supabase
        .from('users')
        .update({
          name: formData.name,
          avatar_url: formData.avatarUrl
        })
        .eq('id', authUser.id);

      if (userErr) throw userErr;

      // Format times
      const formattedWake = formData.wakeTime ? (formData.wakeTime.length === 5 ? `${formData.wakeTime}:00` : formData.wakeTime) : '07:00:00';
      const formattedSleep = formData.sleepTime ? (formData.sleepTime.length === 5 ? `${formData.sleepTime}:00` : formData.sleepTime) : '23:00:00';

      // Update life_profiles table
      const { error: lifeErr } = await supabase
        .from('life_profiles')
        .upsert({
          user_id: authUser.id,
          email: authUser.email || '',
          name: formData.name,
          wake_time: formattedWake,
          sleep_time: formattedSleep,
          energy_peak: formData.energyPeak,
          life_areas: formData.lifeAreas,
          is_onboarded: true
        }, { onConflict: 'user_id' });

      if (lifeErr) throw lifeErr;

      addNotification(
        isAr ? "تم حفظ التعديلات بنجاح! ✨" : "Profile preferences updated successfully! ✨",
        "success"
      );
      
      // Reload page to propagate changes to sidebar/topbar
      window.location.reload();
    } catch (error: any) {
      console.error("Error updating profile:", error);
      addNotification(
        isAr ? "فشل حفظ التعديلات. حاول مرة أخرى." : "Failed to update profile. Please try again.",
        "error"
      );
    } finally {
      setSaving(false);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 2 * 1024 * 1024) {
      addNotification(
        isAr ? "حجم الصورة كبير جداً (الأقصى 2 ميجابايت)" : "Image is too large (maximum 2MB)",
        "error"
      );
      return;
    }

    const reader = new FileReader();
    reader.onloadend = () => {
      setFormData(prev => ({ ...prev, avatarUrl: reader.result as string }));
      addNotification(
        isAr ? "تم تحميل الصورة بنجاح!" : "Image uploaded successfully!",
        "success"
      );
    };
    reader.readAsDataURL(file);
  };

  const toggleLifeArea = (areaKey: string) => {
    setFormData(prev => {
      const isSelected = prev.lifeAreas.includes(areaKey);
      return {
        ...prev,
        lifeAreas: isSelected 
          ? prev.lifeAreas.filter(a => a !== areaKey)
          : [...prev.lifeAreas, areaKey]
      };
    });
  };

  const filteredGoals = goals.filter(g => timeframeFilter === 'all' || g.timeframe === timeframeFilter);

  const COLORS = ['#6366f1', '#10b981', '#f59e0b', '#ec4899', '#3b82f6', '#8b5cf6'];

  const ringData = filteredGoals.map((g, idx) => ({
    name: g.title,
    value: g.progress,
    fill: COLORS[idx % COLORS.length],
    fullName: g.title,
    timeframe: g.timeframe === 'yearly' ? (isAr ? 'سنوي' : 'Annual') : (isAr ? 'ربع سنوي' : 'Quarterly')
  }));

  const barData = filteredGoals.map(g => ({
    name: g.title.length > 20 ? g.title.substring(0, 20) + '...' : g.title,
    fullName: g.title,
    progress: g.progress,
    timeframe: g.timeframe === 'yearly' ? (isAr ? 'سنوي' : 'Annual') : (isAr ? 'ربع سنوي' : 'Quarterly')
  }));

  const CustomTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      return (
        <div className="bg-bg-primary/95 border border-border p-3 rounded-xl shadow-xl backdrop-blur-md">
          <p className="text-xs font-bold text-text-primary leading-tight max-w-[200px]">
            {data.fullName || data.name}
          </p>
          <div className="flex items-center gap-2 mt-2">
            <span 
              className="w-2.5 h-2.5 rounded-full" 
              style={{ backgroundColor: payload[0].fill || payload[0].color }} 
            />
            <p className="text-xs font-black text-accent">
              {payload[0].value}% {isAr ? 'إنجاز' : 'Completed'}
            </p>
          </div>
          {data.timeframe && (
            <p className="text-[10px] text-text-secondary mt-1 font-bold">
              {data.timeframe}
            </p>
          )}
        </div>
      );
    }
    return null;
  };

  if (loading) {
    return (
      <div className="min-h-[400px] flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-accent animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-8" style={{ direction: isAr ? 'rtl' : 'ltr' }}>
      <header className="flex items-center gap-4">
        <button 
          onClick={() => setLocation('/dashboard')}
          className="p-2.5 bg-bg-secondary hover:bg-bg-secondary/80 text-text-secondary hover:text-text-primary rounded-xl border border-border/10 transition-all cursor-pointer active:scale-95"
        >
          <ArrowLeft className={`w-5 h-5 ${isAr ? 'rotate-180' : ''}`} />
        </button>
        <div>
          <h1 className="text-3xl font-display font-bold text-text-primary tracking-tight">
            {isAr ? 'الملف الشخصي والإعدادات الاستراتيجية' : 'My Personal Profile & Strategy'}
          </h1>
          <p className="text-sm text-text-secondary mt-1">
            {isAr ? 'إدارة إيقاعك اليومي وعاداتك وبياناتك الكوتش.' : 'Manage your daily rhythm, personal habits, and AI Coach parameters.'}
          </p>
        </div>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Left Column: Avatar & Analytics Summary */}
        <div className="space-y-6 lg:col-span-1">
          {/* Avatar Card */}
          <div className="glass-card p-6 text-center space-y-4 flex flex-col items-center">
            <div className="relative group cursor-pointer" onClick={() => setShowAvatarModal(true)}>
              <div className="w-28 h-28 rounded-3xl bg-bg-secondary border border-border/10 flex items-center justify-center overflow-hidden shadow-xl transition-all group-hover:scale-105">
                {formData.avatarUrl ? (
                  <img src={formData.avatarUrl} alt="Avatar" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                ) : (
                  <User className="w-12 h-12 text-text-secondary" />
                )}
              </div>
              <div className="absolute inset-0 bg-black/40 rounded-3xl opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity text-white">
                <Camera className="w-5 h-5" />
              </div>
            </div>

            <div>
              <h2 className="text-lg font-bold font-display text-text-primary">{formData.name}</h2>
              <p className="text-xs text-text-secondary mt-1">{user?.email}</p>
            </div>

            <div className="flex gap-2 w-full">
              <button 
                type="button"
                onClick={() => setShowAvatarModal(true)}
                className="flex-1 py-2.5 bg-bg-secondary hover:bg-bg-secondary/80 text-text-secondary text-xs font-bold rounded-xl border border-border/10 transition-colors"
              >
                {isAr ? 'تغيير الأفاتار' : 'Select Avatar'}
              </button>
              <label className="flex-1 py-2.5 bg-accent hover:bg-accent/90 text-white text-xs font-bold rounded-xl transition-all shadow-md shadow-accent/15 cursor-pointer text-center flex items-center justify-center gap-1.5">
                <Upload className="w-3.5 h-3.5" />
                <span>{isAr ? 'رفع صورة' : 'Upload Image'}</span>
                <input type="file" accept="image/*" onChange={handleFileUpload} className="hidden" />
              </label>
            </div>
          </div>

          {/* Quick Stats / Analytics */}
          <div className="glass-card p-6 space-y-4">
            <h3 className="text-sm font-black text-text-secondary uppercase tracking-wider mb-2">
              {isAr ? 'مؤشرات الأداء السريعة' : 'Performance Analytics'}
            </h3>

            <div className="grid grid-cols-2 gap-3">
              <div className="bg-bg-secondary/40 p-4 rounded-2xl border border-border/10 space-y-2">
                <div className="p-2 bg-emerald-500/10 text-emerald-500 rounded-xl w-fit">
                  <CheckSquare className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-xl font-bold text-text-primary tabular-nums">
                    {stats.tasksCompleted}
                  </p>
                  <p className="text-[10px] text-text-secondary font-medium">
                    {isAr ? 'المهام المنجزة' : 'Tasks Completed'}
                  </p>
                </div>
              </div>

              <div className="bg-bg-secondary/40 p-4 rounded-2xl border border-border/10 space-y-2">
                <div className="p-2 bg-accent/10 text-accent rounded-xl w-fit">
                  <Activity className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-xl font-bold text-text-primary tabular-nums">
                    {stats.habitsActive}
                  </p>
                  <p className="text-[10px] text-text-secondary font-medium">
                    {isAr ? 'العادات النشطة' : 'Active Habits'}
                  </p>
                </div>
              </div>

              <div className="bg-bg-secondary/40 p-4 rounded-2xl border border-border/10 space-y-2">
                <div className="p-2 bg-amber-500/10 text-amber-500 rounded-xl w-fit">
                  <Award className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-xl font-bold text-text-primary tabular-nums">
                    {stats.xpTotal} XP
                  </p>
                  <p className="text-[10px] text-text-secondary font-medium">
                    {isAr ? 'إجمالي الخبرة' : 'Total XP'}
                  </p>
                </div>
              </div>

              <div className="bg-bg-secondary/40 p-4 rounded-2xl border border-border/10 space-y-2">
                <div className="p-2 bg-red-500/10 text-red-500 rounded-xl w-fit">
                  <Clock className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-xl font-bold text-text-primary tabular-nums">
                    {stats.streakDays} {isAr ? 'أيام' : 'Days'}
                  </p>
                  <p className="text-[10px] text-text-secondary font-medium">
                    {isAr ? 'سلسلة النشاط' : 'Active Streak'}
                  </p>
                </div>
              </div>
            </div>

            {/* Completion rate progress bar */}
            <div className="space-y-2 pt-2">
              <div className="flex items-center justify-between text-xs font-bold text-text-primary">
                <span>{isAr ? 'معدل إنجاز المهام الكلي' : 'Overall Completion Rate'}</span>
                <span>{stats.tasksTotal > 0 ? Math.round((stats.tasksCompleted / stats.tasksTotal) * 100) : 0}%</span>
              </div>
              <div className="h-2 bg-bg-secondary rounded-full overflow-hidden border border-border/50">
                <div 
                  className="h-full bg-emerald-500 transition-all duration-500" 
                  style={{ width: `${stats.tasksTotal > 0 ? (stats.tasksCompleted / stats.tasksTotal) * 100 : 0}%` }}
                />
              </div>
            </div>
          </div>

          {/* Goals Strategy & Progress Visualization Card */}
          <div className="glass-card p-6 space-y-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Target className="w-5 h-5 text-accent" />
                <h3 className="text-base font-bold font-display text-text-primary">
                  {isAr ? 'مؤشرات تقدم الأهداف الاستراتيجية' : 'Strategic Goal Progress'}
                </h3>
              </div>
            </div>

            {/* Timeframe selector & chart type selector */}
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2 p-1 bg-bg-secondary/40 rounded-xl border border-border/30">
                <button
                  type="button"
                  onClick={() => setVizType('ring')}
                  className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
                    vizType === 'ring' 
                      ? 'bg-accent text-white shadow-md shadow-accent/15' 
                      : 'text-text-secondary hover:text-text-primary'
                  }`}
                >
                  <PieChartIcon className="w-3.5 h-3.5" />
                  <span>{isAr ? 'حلقي' : 'Ring'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setVizType('bars')}
                  className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
                    vizType === 'bars' 
                      ? 'bg-accent text-white shadow-md shadow-accent/15' 
                      : 'text-text-secondary hover:text-text-primary'
                  }`}
                >
                  <BarChart3 className="w-3.5 h-3.5" />
                  <span>{isAr ? 'أعمدة' : 'Bars'}</span>
                </button>
              </div>

              <div className="flex items-center justify-between gap-1.5">
                <span className="text-[10px] font-black text-text-secondary uppercase tracking-wider">
                  {isAr ? 'الفترة الزمنية:' : 'Timeframe:'}
                </span>
                <div className="flex gap-1">
                  {[
                    { key: 'all', label: isAr ? 'الكل' : 'All' },
                    { key: 'quarterly', label: isAr ? 'ربع سنوي' : 'Q' },
                    { key: 'yearly', label: isAr ? 'سنوي' : 'Y' }
                  ].map(tab => (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => setTimeframeFilter(tab.key as any)}
                      className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border transition-all ${
                        timeframeFilter === tab.key 
                          ? 'bg-accent/15 text-accent border-accent' 
                          : 'bg-transparent border-transparent text-text-secondary hover:text-text-primary'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Real vs Demo badge banner */}
            {isUsingDemoGoals && (
              <div className="bg-amber-500/10 border border-amber-500/20 rounded-xl p-3 space-y-2">
                <div className="flex items-start gap-2">
                  <div className="p-1 bg-amber-500/15 rounded-lg text-amber-500 mt-0.5 animate-pulse">
                    <Flag className="w-3.5 h-3.5" />
                  </div>
                  <div className="space-y-0.5">
                    <p className="text-[11px] font-bold text-amber-400">
                      {isAr ? 'أهداف توضيحية مقترحة' : 'Suggested Demo Goals'}
                    </p>
                    <p className="text-[10px] text-text-secondary leading-relaxed">
                      {isAr ? 'لم تقم بإضافة أهداف ربع سنوية أو سنوية حتى الآن.' : 'You haven\'t set any quarterly or annual plans yet.'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setLocation('/plans')}
                  className="w-full py-1.5 bg-amber-500 text-bg-primary hover:bg-amber-400 font-bold text-[10px] uppercase tracking-widest rounded-lg transition-all"
                >
                  {isAr ? 'أنشئ خطتك الأولى الآن 🎯' : 'Create Your Strategy Plan 🎯'}
                </button>
              </div>
            )}

            {filteredGoals.length === 0 ? (
              <div className="py-8 text-center space-y-2">
                <p className="text-xs text-text-secondary">
                  {isAr ? 'لا توجد أهداف متطابقة مع هذا الفلتر.' : 'No goals matching this filter.'}
                </p>
              </div>
            ) : (
              <div className="relative">
                {vizType === 'ring' ? (
                  <div>
                    <div className="flex items-center justify-center">
                      <ResponsiveContainer width="100%" height={220}>
                        <RadialBarChart 
                          cx="50%" 
                          cy="50%" 
                          innerRadius="30%" 
                          outerRadius="100%" 
                          barSize={10} 
                          data={ringData}
                          startAngle={90}
                          endAngle={-270}
                        >
                          <PolarAngleAxis type="number" domain={[0, 100]} angleAxisId={0} tick={false} />
                          <RadialBar
                            minAngle={15}
                            background={{ fill: 'rgba(255, 255, 255, 0.05)' }}
                            clockWise
                            dataKey="value"
                            cornerRadius={5}
                          />
                          <RechartsTooltip content={<CustomTooltip />} />
                        </RadialBarChart>
                      </ResponsiveContainer>
                    </div>

                    {/* Custom Legend */}
                    <div className="grid grid-cols-1 gap-2 mt-2 max-h-[160px] overflow-y-auto pr-1">
                      {ringData.map((data, idx) => (
                        <div key={idx} className="flex items-center justify-between text-xs font-medium bg-bg-secondary/20 p-2 rounded-xl border border-border/10">
                          <div className="flex items-center gap-2 truncate flex-1">
                            <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: data.fill }} />
                            <span className="text-text-primary truncate font-bold text-[11px]" title={data.fullName}>
                              {data.fullName}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 ml-2 shrink-0">
                            <span className="text-[9px] font-bold text-text-secondary bg-bg-secondary px-1.5 py-0.5 rounded uppercase tracking-wider">
                              {data.timeframe}
                            </span>
                            <span className="text-accent font-black text-[11px]">{data.value}%</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div>
                    <div className="flex items-center justify-center">
                      <ResponsiveContainer width="100%" height={220}>
                        <BarChart data={barData} layout="vertical" margin={{ left: -10, right: 10, top: 10, bottom: 5 }}>
                          <XAxis type="number" domain={[0, 100]} tickLine={false} axisLine={false} tick={{ fill: '#94a3b8', fontSize: 9 }} />
                          <YAxis dataKey="name" type="category" tickLine={false} axisLine={false} tick={{ fill: '#94a3b8', fontSize: 9 }} width={80} />
                          <RechartsTooltip content={<CustomTooltip />} />
                          <Bar dataKey="progress" fill="#6366f1" radius={[0, 4, 4, 0]} barSize={12}>
                            {barData.map((entry, index) => (
                              <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>

                    {/* Simple List details */}
                    <div className="space-y-2 mt-2 max-h-[160px] overflow-y-auto pr-1">
                      {barData.map((data, idx) => (
                        <div key={idx} className="flex items-center justify-between text-xs font-medium bg-bg-secondary/20 p-2 rounded-xl border border-border/10">
                          <div className="flex items-center gap-2 truncate flex-1">
                            <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: COLORS[idx % COLORS.length] }} />
                            <span className="text-text-primary truncate font-bold text-[11px]" title={data.fullName}>
                              {data.fullName}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 ml-2 shrink-0">
                            <span className="text-[9px] font-bold text-text-secondary bg-bg-secondary px-1.5 py-0.5 rounded uppercase tracking-wider">
                              {data.timeframe}
                            </span>
                            <span className="text-accent font-black text-[11px]">{data.progress}%</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Preferences form */}
        <form onSubmit={handleSave} className="lg:col-span-2 space-y-6">
          <div className="glass-card p-6 md:p-8 space-y-6">
            <h3 className="text-lg font-bold font-display text-text-primary border-b border-border/10 pb-3 flex items-center gap-2">
              <User className="w-5 h-5 text-accent" />
              <span>{isAr ? 'التفضيلات الشخصية وخطة اليوم' : 'Personal Rhythms & Priorities'}</span>
            </h3>

            {/* Name */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-text-secondary uppercase tracking-widest">
                {isAr ? 'الاسم الشخصي' : 'Display Name'}
              </label>
              <input 
                type="text"
                value={formData.name}
                onChange={(e) => setFormData(p => ({ ...p, name: e.target.value }))}
                required
                className="w-full bg-bg-secondary/50 border border-border/10 rounded-xl py-3 px-4 outline-none focus:ring-2 focus:ring-accent/20 text-text-primary transition-all font-bold"
              />
            </div>

            {/* Wake / Sleep rhythms */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-xs font-bold text-text-secondary uppercase tracking-widest flex items-center gap-1.5">
                  <Sun className="w-4 h-4 text-amber-500" />
                  <span>{isAr ? 'وقت الاستيقاظ المعتاد' : 'Usual Wake Up Time'}</span>
                </label>
                <input 
                  type="time"
                  value={formData.wakeTime}
                  onChange={(e) => setFormData(p => ({ ...p, wakeTime: e.target.value }))}
                  className="w-full bg-bg-secondary/50 border border-border/10 rounded-xl py-3 px-4 outline-none focus:ring-2 focus:ring-accent/20 text-text-primary transition-all font-bold"
                />
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold text-text-secondary uppercase tracking-widest flex items-center gap-1.5">
                  <Moon className="w-4 h-4 text-indigo-400" />
                  <span>{isAr ? 'وقت النوم المعتاد' : 'Usual Sleep Time'}</span>
                </label>
                <input 
                  type="time"
                  value={formData.sleepTime}
                  onChange={(e) => setFormData(p => ({ ...p, sleepTime: e.target.value }))}
                  className="w-full bg-bg-secondary/50 border border-border/10 rounded-xl py-3 px-4 outline-none focus:ring-2 focus:ring-accent/20 text-text-primary transition-all font-bold"
                />
              </div>
            </div>

            {/* Peak Energy Option */}
            <div className="space-y-3">
              <label className="text-xs font-bold text-text-secondary uppercase tracking-widest flex items-center gap-1.5">
                <Zap className="w-4 h-4 text-accent" />
                <span>{isAr ? 'فترات طاقة الإنتاج القصوى' : 'Your Peak Energy Period'}</span>
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {['morning', 'afternoon', 'evening', 'night'].map((peak) => {
                  const labelAr = peak === 'morning' ? 'الصباح' : peak === 'afternoon' ? 'الظهيرة' : peak === 'evening' ? 'المساء' : 'الليل';
                  const isSelected = formData.energyPeak === peak;
                  return (
                    <button
                      key={peak}
                      type="button"
                      onClick={() => setFormData(p => ({ ...p, energyPeak: peak }))}
                      className={`py-3 px-4 rounded-xl border font-bold text-xs capitalize transition-all active:scale-95 ${
                        isSelected 
                          ? 'bg-accent text-white border-accent shadow-lg shadow-accent/25' 
                          : 'bg-bg-secondary/40 border-transparent hover:border-accent/20 text-text-primary'
                      }`}
                    >
                      {isAr ? labelAr : peak}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Life Areas Multichoice */}
            <div className="space-y-3 pt-2">
              <label className="text-xs font-bold text-text-secondary uppercase tracking-widest flex items-center gap-1.5">
                <CoachIdeaIcon size={16} className="text-emerald-500" />
                <span>{isAr ? 'مجالات التركيز والتطبيق' : 'Target Life Areas & Application'}</span>
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {[
                  { key: 'productivity', ar: 'الإنتاجية والتركيز ⚡', en: 'Productivity & Focus ⚡' },
                  { key: 'health', ar: 'الصحة واللياقة البدنية 💪', en: 'Health & Fitness 💪' },
                  { key: 'learning', ar: 'التعلم وتطوير المهارات 📚', en: 'Learning & Skills 📚' },
                  { key: 'spiritual', ar: 'الجانب الروحي والراحة النفسية 🧘', en: 'Spiritual & Wellness 🧘' },
                  { key: 'social', ar: 'العلاقات والجانب الاجتماعي 🤝', en: 'Social & Relationships 🤝' }
                ].map((area) => {
                  const isSelected = formData.lifeAreas.includes(area.key);
                  return (
                    <button
                      key={area.key}
                      type="button"
                      onClick={() => toggleLifeArea(area.key)}
                      className={`p-3.5 rounded-xl border transition-all text-sm font-bold flex items-center justify-between text-right ${
                        isSelected 
                          ? 'bg-accent/15 text-accent border-accent' 
                          : 'bg-bg-secondary/40 border-transparent hover:border-accent/20 text-text-primary'
                      }`}
                    >
                      <span>{isAr ? area.ar : area.en}</span>
                      {isSelected && <Check className="w-4 h-4 text-accent" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex items-center justify-end gap-3 pt-4 border-t border-border/10">
              <button 
                type="button"
                onClick={() => setLocation('/dashboard')}
                className="px-6 py-3 bg-bg-secondary hover:bg-bg-secondary/80 text-text-secondary font-bold text-sm rounded-xl transition-colors cursor-pointer"
              >
                {isAr ? 'إلغاء' : 'Cancel'}
              </button>
              <button 
                type="submit"
                disabled={saving}
                className="px-8 py-3 bg-accent hover:bg-accent/90 text-white font-bold text-sm rounded-xl transition-all shadow-lg shadow-accent/20 flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {saving ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>{isAr ? 'جاري الحفظ...' : 'Saving...'}</span>
                  </>
                ) : (
                  <>
                    <span>{isAr ? 'حفظ التغييرات' : 'Save Preferences'}</span>
                  </>
                )}
              </button>
            </div>

          </div>
        </form>

      </div>

      {/* Preset Avatars Modal */}
      <AnimatePresence>
        {showAvatarModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" onClick={() => setShowAvatarModal(false)}>
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-bg-primary border border-border rounded-3xl w-full max-w-lg p-6 relative shadow-2xl space-y-6"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between pb-3 border-b border-border/10">
                <h3 className="text-lg font-bold font-display text-text-primary">
                  {isAr ? 'اختر الأفاتار المناسب لك' : 'Select Pre-designed Avatar'}
                </h3>
                <button 
                  onClick={() => setShowAvatarModal(false)}
                  className="p-1 text-text-secondary hover:text-text-primary hover:bg-bg-secondary rounded-lg transition-colors"
                >
                  <ArrowLeft className={`w-5 h-5 ${isAr ? '' : 'rotate-180'}`} />
                </button>
              </div>

              <div className="grid grid-cols-4 gap-4">
                {PRESET_AVATARS.map((url, index) => (
                  <button
                    key={index}
                    onClick={() => {
                      setFormData(prev => ({ ...prev, avatarUrl: url }));
                      setShowAvatarModal(false);
                      addNotification(
                        isAr ? "تم اختيار الأفاتار بنجاح!" : "Avatar selected successfully!",
                        "success"
                      );
                    }}
                    className={`aspect-square rounded-2xl overflow-hidden border-2 transition-all hover:scale-105 ${
                      formData.avatarUrl === url ? 'border-accent ring-4 ring-accent/20' : 'border-transparent hover:border-accent/40'
                    }`}
                  >
                    <img src={url} alt={`Avatar ${index + 1}`} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                  </button>
                ))}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
