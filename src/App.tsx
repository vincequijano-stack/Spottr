import { useEffect, useState } from 'react';
import { useAllSets, useExercises, usePrograms, useSettings } from './hooks';
import { getWeeklyTrainingDays } from './lib';
import { Landing } from './pages/Landing';
import { LogPage } from './pages/Log';
import { HistoryPage } from './pages/History';
import { AnimalsPage } from './pages/Animals';
import { SettingsPage } from './pages/Settings';
import { ScheduleSetup } from './components/ScheduleSetup';
import { HelpGuideModal } from './components/HelpGuideModal';
import {
  IconChart,
  IconDumbbell,
  IconHelp,
  IconPaw,
  IconSettings,
  SpottrMark,
} from './components/Icons';

export type TrackerTab = 'log' | 'history' | 'animals' | 'settings';
type AppRoute = 'landing' | TrackerTab;

function parseHashRoute(hash: string): AppRoute {
  const clean = hash.replace(/^#/, '').toLowerCase();
  if (clean === 'log' || clean === 'history' || clean === 'animals' || clean === 'settings') {
    return clean;
  }
  return 'landing';
}

interface AppProps {
  storageError?: string | null;
  storagePersisted: boolean | null;
}

const NAV_ITEMS: ReadonlyArray<{
  id: TrackerTab;
  label: string;
  shortLabel: string;
  icon: typeof IconDumbbell;
}> = [
  { id: 'log', label: 'Workout Log', shortLabel: 'Log', icon: IconDumbbell },
  { id: 'history', label: 'Progress & History', shortLabel: 'Progress', icon: IconChart },
  { id: 'animals', label: 'Animal Strength', shortLabel: 'Animals', icon: IconPaw },
  { id: 'settings', label: 'Settings', shortLabel: 'Settings', icon: IconSettings },
];

export function App({ storageError }: AppProps) {
  const [route, setRoute] = useState<AppRoute>(() => parseHashRoute(window.location.hash));
  const [helpOpen, setHelpOpen] = useState(false);

  const { settings, loading: settingsLoading } = useSettings();
  const { exercises, loading: exercisesLoading } = useExercises();
  const { sets, loading: setsLoading } = useAllSets();
  const { programs, loading: programsLoading } = usePrograms();

  const loading = settingsLoading || exercisesLoading || setsLoading || programsLoading;

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', 'dark');
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', '#0E0F0E');
    }
  }, []);

  useEffect(() => {
    const onHashChange = () => {
      setRoute(parseHashRoute(window.location.hash));
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigate = (next: AppRoute) => {
    if (next === 'landing') {
      window.location.hash = 'home';
      setRoute('landing');
    } else {
      window.location.hash = next;
      setRoute(next);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (route === 'landing') {
    return (
      <Landing
        onStartTracking={() => navigate('log')}
        hasExistingData={sets.length > 0}
      />
    );
  }

  if (settingsLoading) {
    return (
      <div className="page-loading" role="status" aria-live="polite" style={{ minHeight: '100vh' }}>
        Loading Spottr...
      </div>
    );
  }

  if (!settings.scheduleConfigured) {
    return (
      <ScheduleSetup
        storageError={storageError}
        onBackHome={() => navigate('landing')}
      />
    );
  }

  const weekly = getWeeklyTrainingDays(sets);
  const currentNav = NAV_ITEMS.find((n) => n.id === route) ?? NAV_ITEMS[0];

  return (
    <div className="workspace-shell">
      <a className="skip-link" href="#tracker-main">
        Skip to main content
      </a>

      {/* Desktop Sticky Sidebar */}
      <aside className="sidebar" aria-label="Tracker navigation">
        <div className="sidebar__top">
          <button
            type="button"
            className="brand-link brand-link--btn"
            onClick={() => navigate('landing')}
            title="Back to Spottr home page"
          >
            <SpottrMark size={28} className="brand-mark--neon" />
            <span className="brand-wordmark">
              SPO<span className="brand-wordmark__accent">TTR</span>
            </span>
          </button>
        </div>

        <nav className="sidebar__nav">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = route === item.id;
            return (
              <a
                key={item.id}
                href={`#${item.id}`}
                className={`sidebar-link ${active ? 'is-active' : ''}`}
                aria-current={active ? 'page' : undefined}
              >
                <Icon size={20} />
                <span>{item.label}</span>
              </a>
            );
          })}
          <button
            type="button"
            className={`sidebar-link sidebar-link--help ${helpOpen ? 'is-active' : ''}`}
            onClick={() => setHelpOpen(true)}
            aria-haspopup="dialog"
            aria-expanded={helpOpen}
          >
            <IconHelp size={20} />
            <span>How to Use</span>
          </button>
        </nav>

        <div className="sidebar__footer">
          <div className="sidebar-weekly">
            <div className="sidebar-weekly__head">
              <span>This Week</span>
              <strong>
                {weekly.daysCompleted}/{settings.weeklyGoal}
              </strong>
            </div>
            <div className="sidebar-weekly__bar" aria-hidden="true">
              <div
                className="sidebar-weekly__fill"
                style={{
                  width: `${Math.min(100, Math.round((weekly.daysCompleted / Math.max(1, settings.weeklyGoal)) * 100))}%`,
                }}
              />
            </div>
          </div>

          <div className="sidebar__bottom-actions">
            <button
              type="button"
              className="btn btn--ghost btn--sm btn--full"
              onClick={() => navigate('landing')}
            >
              Home Page
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="workspace-main">
        {/* Top Utility Bar */}
        <header className="topbar">
          <div className="topbar__left">
            <button
              type="button"
              className="brand-link brand-link--btn topbar__brand-mobile"
              onClick={() => navigate('landing')}
              aria-label="Spottr home page"
            >
              <SpottrMark size={26} className="brand-mark--neon" />
              <span className="brand-wordmark">
                SPO<span className="brand-wordmark__accent">TTR</span>
              </span>
            </button>
            <span className="topbar__crumb">{currentNav.label}</span>
          </div>

          <div className="topbar__right">
            <button
              type="button"
              className="icon-btn icon-btn--subtle topbar__help-mobile"
              onClick={() => setHelpOpen(true)}
              aria-label="How to use Spottr"
              aria-haspopup="dialog"
              aria-expanded={helpOpen}
              title="How to use Spottr"
            >
              <IconHelp size={20} />
            </button>
            <span className="topbar__unit-pill" title="Display weight unit">
              Unit: {settings.unit.toUpperCase()}
            </span>
          </div>
        </header>

        <main id="tracker-main" className="workspace-content">
          {storageError && (
            <div className="banner banner--error" role="alert">
              <strong>Browser storage unavailable:</strong> {storageError}
            </div>
          )}

          {route === 'log' && (
            <LogPage
              exercises={exercises}
              sets={sets}
              programs={programs}
              settings={settings}
              loading={loading}
              onNavigate={navigate}
            />
          )}
          {route === 'history' && (
            <HistoryPage
              exercises={exercises}
              sets={sets}
              programs={programs}
              settings={settings}
              loading={loading}
              onNavigate={navigate}
            />
          )}
          {route === 'animals' && (
            <AnimalsPage
              exercises={exercises}
              sets={sets}
              settings={settings}
              loading={loading}
              onNavigate={navigate}
            />
          )}
          {route === 'settings' && <SettingsPage settings={settings} />}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="mobile-bottom-nav" aria-label="Mobile tracker navigation">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = route === item.id;
          return (
            <a
              key={item.id}
              href={`#${item.id}`}
              className={`bottom-nav-link ${active ? 'is-active' : ''}`}
              aria-current={active ? 'page' : undefined}
            >
              <Icon size={21} />
              <span>{item.shortLabel}</span>
            </a>
          );
        })}
      </nav>

      <HelpGuideModal
        open={helpOpen}
        activeTab={route}
        onClose={() => setHelpOpen(false)}
        onNavigate={(tab) => {
          setHelpOpen(false);
          navigate(tab);
        }}
      />
    </div>
  );
}
