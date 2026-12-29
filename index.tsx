import React, { useEffect, useRef, useState } from 'react';
import ReactDOM from 'react-dom/client';
import { Router, Route, Switch, Redirect, useLocation } from 'wouter';
import { AppContextProvider } from './context/AppContext';
import { ErrorBoundary } from './components/ui/ErrorBoundary';
import { supabase } from './lib/supabase';
import { Dashboard } from './pages/Dashboard';
import { Tasks } from './pages/Tasks';
import { Habits } from './pages/Habits';
import { Notes } from './pages/Notes';
import { Chat } from './pages/Chat';
import { Settings } from './pages/Settings';
import { Plans } from './pages/Plans';
import { Favorites } from './pages/Favorites';
import { Insights } from './pages/Insights';
import { ProjectsPage } from './pages/ProjectsPage';
import { ProfilePage } from './pages/ProfilePage';
import AuthPage from './pages/AuthPage';
import OnboardingPage from './pages/OnboardingPage';
import LandingPage from './pages/LandingPage';
import { TermsPage } from './pages/TermsPage';
import { PrivacyPage } from './pages/PrivacyPage';
import { PomodoroPage } from './pages/PomodoroPage';
import { CalendarPage } from './pages/CalendarPage';
import { AppShell } from './components/layout/AppShell';
import './index.css';

const NotFoundView = ({ hasSession }: { hasSession: boolean }) => {
  const [, setLocation] = useLocation();
  const isAr = document.documentElement.dir !== 'ltr';

  const content = (
    <div className="min-h-[70vh] flex flex-col items-center justify-center px-6 py-16 text-center gap-4">
      <div className="text-6xl font-bold text-accent/80 font-serif">404</div>
      <h1 className="text-2xl font-bold text-text-primary">
        {isAr ? 'الصفحة غير موجودة' : 'Page Not Found'}
      </h1>
      <p className="text-sm text-text-secondary max-w-sm">
        {isAr
          ? 'الرابط الذي حاولت فتحه غير متاح أو تم نقله.'
          : 'The link you tried to open does not exist or has been moved.'}
      </p>
      <button
        type="button"
        onClick={() => setLocation(hasSession ? '/dashboard' : '/home')}
        className="mt-2 px-5 py-2.5 rounded-xl bg-accent text-white text-sm font-semibold hover:opacity-90 transition cursor-pointer"
      >
        {isAr ? 'العودة للرئيسية' : 'Back to Home'}
      </button>
    </div>
  );

  return hasSession ? <AppShell>{content}</AppShell> : <div className="min-h-screen bg-bg-primary">{content}</div>;
};

const App = () => {
  const [session, setSession] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<any>(null);
  const [needsOnboarding, setNeedsOnboarding] = useState(false);
  const [location, setLocation] = useLocation();
  const locationRef = useRef(location);

  useEffect(() => {
    locationRef.current = location;
  }, [location]);

  const fetchProfile = async (userId: string) => {
    try {
      const { data, error } = await supabase
        .from('users')
        .select('*')
        .eq('id', userId)
        .maybeSingle();

      if (!error && data) {
        setProfile(data);
        const { data: lp } = await supabase
          .from('life_profiles')
          .select('id')
          .eq('user_id', userId)
          .maybeSingle();

        setNeedsOnboarding(!lp);
      } else {
        setProfile(null);
        setNeedsOnboarding(false);
      }
    } catch (err) {
      console.error('[App] Failed to fetch profile:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;

    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!active) return;
      setSession(session);
      if (session) {
        fetchProfile(session.user.id);
      } else {
        setNeedsOnboarding(false);
        setLoading(false);
      }
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!active) return;
      setSession(nextSession);
      if (nextSession) {
        fetchProfile(nextSession.user.id);
      } else {
        setProfile(null);
        setNeedsOnboarding(false);
        setLoading(false);
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  // Reactive onboarding guard with up-to-date location dependency (no stale closure)
  useEffect(() => {
    if (loading || !session || !needsOnboarding) return;
    const publicPaths = ['/onboarding', '/auth', '/terms', '/privacy', '/home'];
    if (!publicPaths.includes(locationRef.current)) {
      setLocation('/onboarding');
    }
  }, [loading, session, needsOnboarding, location, setLocation]);

  if (loading) {
    return (
      <div className="min-h-screen bg-bg-primary flex items-center justify-center">
        <div className="w-12 h-12 border-4 border-accent border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <ErrorBoundary>
      <AppContextProvider>
        <Router>
          <Switch>
            <Route path="/auth">
              {session ? <Redirect to="/dashboard" /> : <AuthPage />}
            </Route>

            <Route path="/onboarding">
              {!session ? <Redirect to="/auth" /> : <OnboardingPage />}
            </Route>

            <Route path="/dashboard">
              {!session ? <Redirect to="/auth" /> : <AppShell><Dashboard /></AppShell>}
            </Route>

            <Route path="/tasks">
              {!session ? <Redirect to="/auth" /> : (
                <AppShell>
                  <Tasks currentUser={profile} />
                </AppShell>
              )}
            </Route>

            <Route path="/habits">
              {!session ? <Redirect to="/auth" /> : <AppShell><Habits /></AppShell>}
            </Route>

            <Route path="/notes">
              {!session ? <Redirect to="/auth" /> : (
                <AppShell>
                  <Notes />
                </AppShell>
              )}
            </Route>

            <Route path="/chat">
              {!session ? <Redirect to="/auth" /> : (
                <AppShell hideTopbar>
                  <Chat />
                </AppShell>
              )}
            </Route>

            <Route path="/plans">
              {!session ? <Redirect to="/auth" /> : (
                <AppShell>
                  <Plans />
                </AppShell>
              )}
            </Route>

            <Route path="/calendar">
              {!session ? <Redirect to="/auth" /> : (
                <AppShell>
                  <CalendarPage />
                </AppShell>
              )}
            </Route>

            <Route path="/projects">
              {!session ? <Redirect to="/auth" /> : (
                <AppShell>
                  <ProjectsPage />
                </AppShell>
              )}
            </Route>

            <Route path="/projects/:id">
              {!session ? <Redirect to="/auth" /> : (
                <AppShell>
                  <ProjectsPage />
                </AppShell>
              )}
            </Route>

            <Route path="/projects/:id/:tab">
              {!session ? <Redirect to="/auth" /> : (
                <AppShell>
                  <ProjectsPage />
                </AppShell>
              )}
            </Route>

            <Route path="/favorites">
              {!session ? <Redirect to="/auth" /> : (
                <AppShell>
                  <Favorites />
                </AppShell>
              )}
            </Route>

            <Route path="/insight">
              {!session ? <Redirect to="/auth" /> : (
                <AppShell>
                  <Insights />
                </AppShell>
              )}
            </Route>

            <Route path="/settings">
              {!session ? <Redirect to="/auth" /> : <AppShell><Settings /></AppShell>}
            </Route>

            <Route path="/myprofile">
              {!session ? <Redirect to="/auth" /> : <AppShell><ProfilePage /></AppShell>}
            </Route>

            <Route path="/pomodoro">
              {() => !session ? <Redirect to="/auth" /> : <PomodoroPage params={{ taskId: '' }} />}
            </Route>

            <Route path="/pomodoro/:taskId">
              {params => !session ? <Redirect to="/auth" /> : <PomodoroPage params={params} />}
            </Route>

            <Route path="/terms">
              <TermsPage />
            </Route>

            <Route path="/privacy">
              <PrivacyPage />
            </Route>

            <Route path="/home">
              {session ? <Redirect to="/dashboard" /> : <LandingPage />}
            </Route>

            <Route path="/">
              {session ? <Redirect to="/dashboard" /> : <Redirect to="/home" />}
            </Route>

            <Route>
              <NotFoundView hasSession={Boolean(session)} />
            </Route>
          </Switch>
        </Router>
      </AppContextProvider>
    </ErrorBoundary>
  );
};

const root = ReactDOM.createRoot(document.getElementById('root') as HTMLElement);
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
