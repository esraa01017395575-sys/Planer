import React, { useState } from 'react';
import { useLocation, Link } from 'wouter';
import {
  Mail,
  Lock,
  Loader2,
  User,
  Phone,
  Eye,
  EyeOff,
  Check,
  AlertCircle,
  CheckCircle2,
  ArrowLeft,
  ArrowRight,
  Globe,
  Sun,
  Moon,
  Flower2,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { supabase } from '../lib/supabase';
import { useAppContext, MOOD_PRESETS_META } from '../context/AppContext';

type AuthMode = 'login' | 'signup' | 'forgot';

const GoogleMark = () => (
  <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" aria-hidden="true">
    <path
      fill="#4285F4"
      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
    />
    <path
      fill="#34A853"
      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
    />
    <path
      fill="#FBBC05"
      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
    />
    <path
      fill="#EA4335"
      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
    />
  </svg>
);

export default function AuthPage() {
  const { language, setLanguage, mode, toggleMode, moodPreset, addNotification } = useAppContext();
  const isAr = language === 'ar';
  const isDark = mode === 'dark';
  const isJournal = moodPreset === 'mood-2';
  const isGarden = moodPreset === 'mood-1';
  const BackArrow = isAr ? ArrowRight : ArrowLeft;
  const activeMeta = MOOD_PRESETS_META.find((m) => m.id === moodPreset) || MOOD_PRESETS_META[0];
  const accentHex = isDark ? activeMeta.darkAccent : activeMeta.lightAccent;
  const bgHex = isDark ? activeMeta.darkBg : activeMeta.lightBg;

  const [, setLocation] = useLocation();
  const [authMode, setAuthMode] = useState<AuthMode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [agreeTerms, setAgreeTerms] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const switchMode = (next: AuthMode) => {
    setAuthMode(next);
    setErrorMsg(null);
    setSuccessMsg(null);
  };

  const translateAuthError = (raw: string): string => {
    const msg = raw.toLowerCase();
    if (msg.includes('invalid login credentials')) {
      return isAr ? 'البريد الإلكتروني أو كلمة المرور غير صحيحة.' : 'Incorrect email or password.';
    }
    if (msg.includes('user already registered')) {
      return isAr ? 'هذا البريد الإلكتروني مسجل بالفعل. جرّب تسجيل الدخول.' : 'This email is already registered. Try signing in.';
    }
    if (msg.includes('email not confirmed')) {
      return isAr ? 'يرجى تأكيد بريدك الإلكتروني أولًا من الرسالة التي أرسلناها لك.' : 'Please verify your email address before signing in.';
    }
    if (msg.includes('rate limit')) {
      return isAr ? 'عدد محاولات كبير جدًا، انتظر قليلًا ثم حاول مجددًا.' : 'Too many attempts. Please wait a moment and try again.';
    }
    if (msg.includes('password should be at least')) {
      return isAr ? 'كلمة المرور يجب أن لا تقل عن 6 أحرف.' : 'Password must be at least 6 characters.';
    }
    return isAr ? 'حدث خطأ أثناء العملية، يرجى المحاولة مجددًا.' : raw || 'Something went wrong. Please try again.';
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setErrorMsg(isAr ? 'يرجى إدخال بريد إلكتروني صحيح.' : 'Please enter a valid email address.');
      return;
    }

    if (authMode === 'forgot') {
      setLoading(true);
      try {
        const { error } = await supabase.auth.resetPasswordForEmail(trimmedEmail, {
          redirectTo: `${window.location.origin}/auth`,
        });
        if (error) throw error;
        const text = isAr
          ? 'أرسلنا رابط إعادة تعيين كلمة المرور إلى بريدك الإلكتروني.'
          : 'We sent a password reset link to your email address.';
        setSuccessMsg(text);
        addNotification(text, 'success');
      } catch (err: any) {
        setErrorMsg(translateAuthError(err?.message || ''));
      } finally {
        setLoading(false);
      }
      return;
    }

    if (password.length < 6) {
      setErrorMsg(
        isAr ? 'كلمة المرور يجب أن لا تقل عن 6 أحرف.' : 'Password must be at least 6 characters.',
      );
      return;
    }

    if (authMode === 'signup') {
      if (!fullName.trim()) {
        setErrorMsg(isAr ? 'يرجى كتابة اسمك الكامل.' : 'Please enter your full name.');
        return;
      }
      if (password !== confirmPassword) {
        setErrorMsg(isAr ? 'كلمتا المرور غير متطابقتين.' : 'Passwords do not match.');
        return;
      }
      if (!agreeTerms) {
        setErrorMsg(
          isAr ? 'يرجى الموافقة على الشروط وسياسة الخصوصية.' : 'Please agree to the Terms and Privacy Policy.',
        );
        return;
      }
    }

    setLoading(true);
    try {
      if (authMode === 'login') {
        const { error } = await supabase.auth.signInWithPassword({
          email: trimmedEmail,
          password,
        });
        if (error) throw error;
        addNotification(isAr ? 'تم تسجيل الدخول بنجاح' : 'Welcome back!', 'success');
        setLocation('/dashboard');
      } else {
        const { data, error } = await supabase.auth.signUp({
          email: trimmedEmail,
          password,
          options: {
            data: {
              full_name: fullName.trim(),
              phone: phone.trim() || null,
            },
          },
        });
        if (error) throw error;

        if (data?.session) {
          addNotification(isAr ? 'تم إنشاء حسابك بنجاح!' : 'Account created!', 'success');
          setLocation('/dashboard');
        } else {
          const text = isAr
            ? 'تم إنشاء حسابك بنجاح. يرجى فحص بريدك الإلكتروني لتأكيد الحساب.'
            : 'Account created! Please check your email to confirm your address.';
          setSuccessMsg(text);
          addNotification(text, 'success');
        }
      }
    } catch (err: any) {
      setErrorMsg(translateAuthError(err?.message || ''));
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setErrorMsg(null);
    setGoogleLoading(true);
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${window.location.origin}/dashboard`,
        },
      });
      if (error) throw error;
    } catch (err: any) {
      setErrorMsg(
        isAr ? 'تعذر تسجيل الدخول عبر جوجل حاليًا.' : err?.message || 'Google sign-in failed.',
      );
      setGoogleLoading(false);
    }
  };

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      className="min-h-screen bg-bg-primary text-text-primary flex flex-col transition-colors duration-300"
    >
      {/* Top minimal utility bar */}
      <header className="w-full max-w-6xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-4">
        <Link
          href="/home"
          className="inline-flex items-center gap-2 text-xs font-semibold text-text-secondary hover:text-text-primary transition-colors"
        >
          <BackArrow className="w-4 h-4" />
          <span>{isAr ? 'العودة للرئيسية' : 'Back to home'}</span>
        </Link>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setLanguage(isAr ? 'en' : 'ar')}
            className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-text-secondary hover:text-text-primary hover:bg-bg-secondary transition-colors flex items-center gap-1.5 cursor-pointer"
          >
            <Globe className="w-3.5 h-3.5" />
            <span>{isAr ? 'EN' : 'عربي'}</span>
          </button>
          <button
            type="button"
            onClick={toggleMode}
            className="p-2 rounded-lg text-text-secondary hover:text-text-primary hover:bg-bg-secondary transition-colors cursor-pointer"
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* Main Centered Split Auth Card */}
      <main className="flex-1 flex items-center justify-center p-4 sm:p-8 pb-12">
        <div
          className={`w-full max-w-4xl bg-bg-card border border-border overflow-hidden grid grid-cols-1 md:grid-cols-12 shadow-[var(--mood-shadow)] ${
            isJournal ? 'rounded-[32px]' : 'rounded-3xl'
          }`}
        >
          {/* Visual Editorial Panel (adapts cleanly to Classic / Mood 1 / Mood 2) */}
          <aside
            className="hidden md:flex md:col-span-5 p-9 flex-col justify-between relative overflow-hidden border-b md:border-b-0 md:border-e border-border/70"
            style={{
              backgroundColor: isJournal ? (isDark ? '#24181b' : '#fbf1f2') : bgHex,
              backgroundImage: isJournal
                ? `radial-gradient(${isDark ? 'rgba(228,147,158,0.2)' : 'rgba(229,176,184,0.58)'} 2px, transparent 2.2px)`
                : undefined,
              backgroundSize: isJournal ? '28px 28px' : undefined,
            }}
          >
            {/* Brand */}
            <div className="relative z-10 flex items-center gap-2.5">
              <span className="w-9 h-9 rounded-2xl bg-accent text-white flex items-center justify-center shadow-sm">
                <Flower2 className="w-4.5 h-4.5" />
              </span>
              <span className="font-display font-bold text-base text-text-primary">AI Coach Pro</span>
            </div>

            {/* Mood-specific quiet visual */}
            {isGarden && (
              <svg
                viewBox="0 0 360 200"
                className="absolute bottom-0 left-0 right-0 w-full h-44 pointer-events-none"
                preserveAspectRatio="xMidYMid slice"
                aria-hidden="true"
              >
                <circle cx="265" cy="56" r="24" fill={accentHex} fillOpacity="0.22" />
                <path d="M0,130 Q90,90 190,126 T360,112 L360,200 L0,200 Z" fill={accentHex} fillOpacity="0.22" />
                <path d="M0,158 Q110,124 230,156 T360,142 L360,200 L0,200 Z" fill={accentHex} fillOpacity="0.38" />
              </svg>
            )}

            {isJournal && (
              <div className="relative z-10 my-8 flex items-center justify-center gap-3">
                {[78, 56, 90].map((pct, i) => (
                  <div
                    key={i}
                    className="w-16 h-16 rounded-2xl bg-bg-card border border-border flex items-center justify-center shadow-sm"
                  >
                    <svg width="42" height="42" className="-rotate-90">
                      <circle cx="21" cy="21" r="16" fill="none" stroke={accentHex} strokeOpacity="0.2" strokeWidth="4" />
                      <circle
                        cx="21"
                        cy="21"
                        r="16"
                        fill="none"
                        stroke={i === 1 ? '#6e9a6b' : i === 2 ? '#5a8cd1' : accentHex}
                        strokeWidth="4"
                        strokeLinecap="round"
                        strokeDasharray={100}
                        strokeDashoffset={100 - pct}
                      />
                    </svg>
                  </div>
                ))}
              </div>
            )}

            <div className="relative z-10 space-y-3">
              <h2
                className={`text-2xl text-text-primary leading-snug ${
                  isJournal ? 'journal-serif font-semibold' : isGarden ? 'mood-serif font-medium' : 'font-display font-bold'
                }`}
              >
                {isAr
                  ? 'كل يوم هادئ يبدأ بخطة بسيطة واضحة.'
                  : 'A calmer day begins with a clear, gentle plan.'}
              </h2>
              <p className="text-xs text-text-secondary leading-relaxed">
                {isAr
                  ? 'عاداتك، مهامك، تقويمك، وجلسات التركيز متزامنة معك في كل مكان.'
                  : 'Your habits, tasks, calendar, library, and focus sessions synced across every device.'}
              </p>
            </div>
          </aside>

          {/* Form Panel */}
          <section className="md:col-span-7 p-6 sm:p-10 flex flex-col justify-center">
            <div className="max-w-md w-full mx-auto">
              {/* Mobile brand */}
              <div className="flex md:hidden items-center gap-2 mb-6">
                <span className="w-8 h-8 rounded-xl bg-accent text-white flex items-center justify-center">
                  <Flower2 className="w-4 h-4" />
                </span>
                <span className="font-display font-bold text-sm text-text-primary">AI Coach Pro</span>
              </div>

              <div className="mb-6">
                <h1
                  className={`text-2xl sm:text-3xl text-text-primary ${
                    isJournal ? 'journal-serif font-semibold' : isGarden ? 'mood-serif font-medium' : 'font-display font-bold'
                  }`}
                >
                  {authMode === 'login'
                    ? isAr ? 'مرحبًا بعودتك' : 'Welcome back'
                    : authMode === 'signup'
                      ? isAr ? 'إنشاء حساب جديد' : 'Create your account'
                      : isAr ? 'استعادة كلمة المرور' : 'Reset password'}
                </h1>
                <p className="text-sm text-text-secondary mt-1">
                  {authMode === 'login'
                    ? isAr ? 'سجّل دخولك لمتابعة مهامك وعاداتك.' : 'Sign in to continue to your workspace.'
                    : authMode === 'signup'
                      ? isAr ? 'ابدأ تنظيم يومك في دقائق معدودة.' : 'Start organizing your days in under a minute.'
                      : isAr ? 'أدخل بريدك وسنرسل لك رابط الاستعادة.' : 'Enter your email and we will send a reset link.'}
                </p>
              </div>

              {/* Google OAuth (only on Login & Signup) */}
              {authMode !== 'forgot' && (
                <>
                  <button
                    type="button"
                    onClick={handleGoogleLogin}
                    disabled={googleLoading || loading}
                    className="w-full py-2.5 px-4 rounded-xl bg-bg-secondary hover:bg-bg-secondary/80 border border-border text-text-primary font-semibold text-sm flex items-center justify-center gap-2.5 transition-all cursor-pointer disabled:opacity-60"
                  >
                    {googleLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <GoogleMark />}
                    <span>
                      {authMode === 'login'
                        ? isAr ? 'المتابعة باستخدام Google' : 'Continue with Google'
                        : isAr ? 'التسجيل باستخدام Google' : 'Sign up with Google'}
                    </span>
                  </button>

                  <div className="relative flex items-center my-5">
                    <div className="flex-1 border-t border-border" />
                    <span className="px-3 text-[11px] font-medium text-text-secondary">
                      {isAr ? 'أو بالبريد الإلكتروني' : 'or continue with email'}
                    </span>
                    <div className="flex-1 border-t border-border" />
                  </div>
                </>
              )}

              {/* Inline Feedback Banners */}
              <AnimatePresence mode="wait">
                {errorMsg && (
                  <motion.div
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    role="alert"
                    className="mb-4 p-3 rounded-xl bg-red-500/10 border border-red-500/25 text-red-600 dark:text-red-400 text-xs font-medium flex items-start gap-2"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{errorMsg}</span>
                  </motion.div>
                )}
                {successMsg && (
                  <motion.div
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    className="mb-4 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-700 dark:text-emerald-400 text-xs font-medium flex items-start gap-2"
                  >
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{successMsg}</span>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Auth Form */}
              <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                {authMode === 'signup' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div className="space-y-1.5">
                      <label htmlFor="auth-name" className="text-xs font-semibold text-text-primary">
                        {isAr ? 'الاسم الكامل' : 'Full name'}
                      </label>
                      <div className="relative">
                        <User className={`w-4 h-4 text-text-secondary absolute top-1/2 -translate-y-1/2 ${isAr ? 'right-3.5' : 'left-3.5'}`} />
                        <input
                          id="auth-name"
                          type="text"
                          autoComplete="name"
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          placeholder={isAr ? 'مثال: سارة أحمد' : 'e.g. Maya Hassan'}
                          className={`w-full py-2.5 ${isAr ? 'pr-10 pl-3' : 'pl-10 pr-3'} rounded-xl bg-bg-secondary/70 border border-border text-sm text-text-primary outline-none focus:border-accent transition-colors`}
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label htmlFor="auth-phone" className="text-xs font-semibold text-text-primary">
                        {isAr ? 'الهاتف (اختياري)' : 'Phone (optional)'}
                      </label>
                      <div className="relative">
                        <Phone className={`w-4 h-4 text-text-secondary absolute top-1/2 -translate-y-1/2 ${isAr ? 'right-3.5' : 'left-3.5'}`} />
                        <input
                          id="auth-phone"
                          type="tel"
                          autoComplete="tel"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="+20 10..."
                          dir="ltr"
                          className={`w-full py-2.5 ${isAr ? 'pr-10 pl-3 text-right' : 'pl-10 pr-3'} rounded-xl bg-bg-secondary/70 border border-border text-sm text-text-primary outline-none focus:border-accent transition-colors`}
                        />
                      </div>
                    </div>
                  </div>
                )}

                <div className="space-y-1.5">
                  <label htmlFor="auth-email" className="text-xs font-semibold text-text-primary">
                    {isAr ? 'البريد الإلكتروني' : 'Email address'}
                  </label>
                  <div className="relative">
                    <Mail className={`w-4 h-4 text-text-secondary absolute top-1/2 -translate-y-1/2 ${isAr ? 'right-3.5' : 'left-3.5'}`} />
                    <input
                      id="auth-email"
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@example.com"
                      dir="ltr"
                      className={`w-full py-2.5 ${isAr ? 'pr-10 pl-3 text-right' : 'pl-10 pr-3'} rounded-xl bg-bg-secondary/70 border border-border text-sm text-text-primary outline-none focus:border-accent transition-colors`}
                    />
                  </div>
                </div>

                {authMode !== 'forgot' && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label htmlFor="auth-password" className="text-xs font-semibold text-text-primary">
                        {isAr ? 'كلمة المرور' : 'Password'}
                      </label>
                      {authMode === 'login' && (
                        <button
                          type="button"
                          onClick={() => switchMode('forgot')}
                          className="text-[11px] font-semibold text-accent hover:underline cursor-pointer"
                        >
                          {isAr ? 'نسيت كلمة المرور؟' : 'Forgot password?'}
                        </button>
                      )}
                    </div>
                    <div className="relative">
                      <Lock className={`w-4 h-4 text-text-secondary absolute top-1/2 -translate-y-1/2 ${isAr ? 'right-3.5' : 'left-3.5'}`} />
                      <input
                        id="auth-password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete={authMode === 'login' ? 'current-password' : 'new-password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder={isAr ? '••••••••' : 'At least 6 characters'}
                        className={`w-full py-2.5 ${isAr ? 'pr-10 pl-10' : 'pl-10 pr-10'} rounded-xl bg-bg-secondary/70 border border-border text-sm text-text-primary outline-none focus:border-accent transition-colors`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className={`absolute top-1/2 -translate-y-1/2 ${isAr ? 'left-3' : 'right-3'} text-text-secondary hover:text-text-primary cursor-pointer p-0.5`}
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                )}

                {authMode === 'signup' && (
                  <>
                    <div className="space-y-1.5">
                      <label htmlFor="auth-confirm" className="text-xs font-semibold text-text-primary">
                        {isAr ? 'تأكيد كلمة المرور' : 'Confirm password'}
                      </label>
                      <div className="relative">
                        <Lock className={`w-4 h-4 text-text-secondary absolute top-1/2 -translate-y-1/2 ${isAr ? 'right-3.5' : 'left-3.5'}`} />
                        <input
                          id="auth-confirm"
                          type={showConfirm ? 'text' : 'password'}
                          autoComplete="new-password"
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          placeholder="••••••••"
                          className={`w-full py-2.5 ${isAr ? 'pr-10 pl-10' : 'pl-10 pr-10'} rounded-xl bg-bg-secondary/70 border border-border text-sm text-text-primary outline-none focus:border-accent transition-colors`}
                        />
                        <button
                          type="button"
                          onClick={() => setShowConfirm((v) => !v)}
                          aria-label={showConfirm ? 'Hide password' : 'Show password'}
                          className={`absolute top-1/2 -translate-y-1/2 ${isAr ? 'left-3' : 'right-3'} text-text-secondary hover:text-text-primary cursor-pointer p-0.5`}
                        >
                          {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    <label className="flex items-start gap-2.5 cursor-pointer pt-1">
                      <span
                        className={`mt-0.5 w-4 h-4 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                          agreeTerms ? 'bg-accent border-accent text-white' : 'border-border bg-bg-secondary'
                        }`}
                      >
                        <input
                          type="checkbox"
                          className="sr-only"
                          checked={agreeTerms}
                          onChange={(e) => setAgreeTerms(e.target.checked)}
                        />
                        {agreeTerms && <Check className="w-3 h-3" strokeWidth={3} />}
                      </span>
                      <span className="text-xs text-text-secondary leading-snug">
                        {isAr ? (
                          <>
                            أوافق على{' '}
                            <Link href="/terms" className="text-text-primary underline hover:text-accent">
                              الشروط والأحكام
                            </Link>{' '}
                            و
                            <Link href="/privacy" className="text-text-primary underline hover:text-accent">
                              سياسة الخصوصية
                            </Link>
                          </>
                        ) : (
                          <>
                            I agree to the{' '}
                            <Link href="/terms" className="text-text-primary underline hover:text-accent">
                              Terms of Service
                            </Link>{' '}
                            and{' '}
                            <Link href="/privacy" className="text-text-primary underline hover:text-accent">
                              Privacy Policy
                            </Link>
                          </>
                        )}
                      </span>
                    </label>
                  </>
                )}

                <button
                  type="submit"
                  disabled={loading || googleLoading}
                  className="w-full mt-2 py-3 rounded-xl bg-accent text-white font-semibold text-sm shadow-sm hover:opacity-92 transition-all flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
                >
                  {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>
                    {authMode === 'login'
                      ? isAr ? 'تسجيل الدخول' : 'Sign In'
                      : authMode === 'signup'
                        ? isAr ? 'إنشاء الحساب' : 'Create Account'
                        : isAr ? 'إرسال رابط الاستعادة' : 'Send Reset Link'}
                  </span>
                </button>
              </form>

              {/* Mode Switch Footer */}
              <div className="mt-6 text-center text-xs text-text-secondary">
                {authMode === 'login' ? (
                  <>
                    {isAr ? 'ليس لديك حساب؟ ' : "Don't have an account? "}
                    <button
                      type="button"
                      onClick={() => switchMode('signup')}
                      className="font-semibold text-accent hover:underline cursor-pointer"
                    >
                      {isAr ? 'سجّل الآن' : 'Sign up'}
                    </button>
                  </>
                ) : (
                  <>
                    {isAr ? 'لديك حساب بالفعل؟ ' : 'Already have an account? '}
                    <button
                      type="button"
                      onClick={() => switchMode('login')}
                      className="font-semibold text-accent hover:underline cursor-pointer"
                    >
                      {isAr ? 'تسجيل الدخول' : 'Sign in'}
                    </button>
                  </>
                )}
              </div>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
