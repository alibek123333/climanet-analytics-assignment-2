import React, { Suspense, lazy, useEffect } from 'react';
import {
  AlertTriangle,
  Bell,
  Cpu,
  Database,
  Globe2,
  LayoutDashboard,
  LineChart,
  LogOut,
  Moon,
  Settings,
  Sun,
} from 'lucide-react';
import { NavigationTab } from '@/shared/types/common';
import { useAppDispatch, useAppSelector } from './hooks';
import { useTheme } from '@/shared/context/ThemeContext';
import { useI18n } from '@/shared/context/I18nContext';
import { useApiConfig } from '@/shared/context/ApiConfigContext';
import { setActiveTab } from '@/features/settings/settingsSlice';
import { logout } from '@/features/auth/authSlice';
import { fetchNotifications } from '@/features/notifications/notificationsSlice';
import { AuthLoginContainer } from '@/features/auth/AuthContainer';

// Route-level code splitting with React.lazy — each feature module is loaded on demand
const DashboardContainer = lazy(() =>
  import('@/features/dashboard/DashboardContainer').then((m) => ({
    default: m.DashboardContainer,
  }))
);
const TelemetryContainer = lazy(() =>
  import('@/features/telemetry/TelemetryContainer').then((m) => ({
    default: m.TelemetryContainer,
  }))
);
const ForecastingContainer = lazy(() =>
  import('@/features/forecasting/ForecastingContainer').then((m) => ({
    default: m.ForecastingContainer,
  }))
);
const ExperimentsContainer = lazy(() =>
  import('@/features/experiments/ExperimentsContainer').then((m) => ({
    default: m.ExperimentsContainer,
  }))
);
const NotificationsContainer = lazy(() =>
  import('@/features/notifications/NotificationsContainer').then((m) => ({
    default: m.NotificationsContainer,
  }))
);
const SettingsContainer = lazy(() =>
  import('@/features/settings/SettingsContainer').then((m) => ({
    default: m.SettingsContainer,
  }))
);

const RouteLoadingFallback: React.FC = () => (
  <div
    className="card"
    style={{
      padding: 28,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      minHeight: 220,
      color: 'var(--text-secondary)',
      fontSize: 13.5,
    }}
  >
    Loading route module chunk...
  </div>
);

const TAB_HEADER_KEYS: Record<NavigationTab, { title: string; subtitle: string }> = {
  dashboard: { title: 'dashboardTitle', subtitle: 'dashboardSubtitle' },
  telemetry: { title: 'telemetryTitle', subtitle: 'telemetrySubtitle' },
  forecasting: { title: 'forecastingTitle', subtitle: 'forecastingSubtitle' },
  experiments: { title: 'experimentsTitle', subtitle: 'experimentsSubtitle' },
  notifications: { title: 'notificationsTitle', subtitle: 'notificationsSubtitle' },
  settings: { title: 'settingsTitle', subtitle: 'settingsSubtitle' },
};

export const App: React.FC = () => {
  const dispatch = useAppDispatch();
  const { theme, toggleTheme } = useTheme();
  const { language, toggleLanguage, t } = useI18n();
  const { config, toggleSimulateError } = useApiConfig();

  const { isAuthenticated, user } = useAppSelector((state) => state.auth);
  const activeTab = useAppSelector((state) => state.settings.activeTab);
  const notificationsStatus = useAppSelector((state) => state.notifications.status);
  const unreadCount = useAppSelector(
    (state) => state.notifications.items.filter((item) => !item.read).length
  );

  useEffect(() => {
    if (isAuthenticated && notificationsStatus === 'idle') {
      void dispatch(fetchNotifications());
    }
  }, [dispatch, isAuthenticated, notificationsStatus]);

  if (!isAuthenticated) {
    return <AuthLoginContainer />;
  }

  const navItems: Array<{
    id: NavigationTab;
    label: string;
    icon: React.ReactNode;
    badge?: number;
  }> = [
    { id: 'dashboard', label: t('navDashboard'), icon: <LayoutDashboard size={17} /> },
    { id: 'telemetry', label: t('navTelemetry'), icon: <Database size={17} /> },
    { id: 'forecasting', label: t('navForecasting'), icon: <LineChart size={17} /> },
    { id: 'experiments', label: t('navExperiments'), icon: <Cpu size={17} /> },
    {
      id: 'notifications',
      label: t('navNotifications'),
      icon: <Bell size={17} />,
      badge: unreadCount > 0 ? unreadCount : undefined,
    },
    { id: 'settings', label: t('navSettings'), icon: <Settings size={17} /> },
  ];

  const headerKeys = TAB_HEADER_KEYS[activeTab];

  return (
    <div className="app-shell">
      <aside className="sidebar" aria-label="Primary Navigation">
        <div className="brand">
          <div className="brand-icon">
            <Globe2 size={21} />
          </div>
          <div>
            <div className="brand-title">{t('appName')}</div>
            <div className="brand-subtitle">{t('appSubtitle')}</div>
          </div>
        </div>

        <nav className="nav-list">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`nav-item ${activeTab === item.id ? 'active' : ''}`}
              onClick={() => dispatch(setActiveTab(item.id))}
            >
              <span className="nav-item-left">
                {item.icon}
                <span>{item.label}</span>
              </span>
              {item.badge !== undefined && <span className="nav-badge">{item.badge}</span>}
            </button>
          ))}
        </nav>

        <div className="sidebar-footer">
          {user && (
            <div style={{ marginBottom: 12, padding: '0 6px' }}>
              <div style={{ fontSize: 13, fontWeight: 600 }}>{user.fullName}</div>
              <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>{user.role}</div>
            </div>
          )}
          <button
            type="button"
            className="btn"
            style={{ width: '100%' }}
            onClick={() => dispatch(logout())}
          >
            <LogOut size={15} />
            {t('signOut')}
          </button>
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <div className="topbar-title-group">
            <h1>{t(headerKeys.title)}</h1>
            <p>{t(headerKeys.subtitle)}</p>
          </div>

          <div className="topbar-actions">
            <button
              type="button"
              className={`btn btn-sm ${config.simulateError ? 'btn-danger' : ''}`}
              onClick={toggleSimulateError}
              title="Toggle simulated HTTP 503 failure for async error state demonstration"
            >
              <AlertTriangle size={14} />
              {config.simulateError ? t('simulateErrorOn') : t('simulateError')}
            </button>

            <button type="button" className="btn btn-sm" onClick={toggleLanguage}>
              {language.toUpperCase()}
            </button>

            <button
              type="button"
              className="btn btn-sm"
              onClick={toggleTheme}
              aria-label="Toggle color theme"
            >
              {theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
            </button>
          </div>
        </header>

        <main className="page-content">
          <Suspense fallback={<RouteLoadingFallback />}>
            {activeTab === 'dashboard' && <DashboardContainer />}
            {activeTab === 'telemetry' && <TelemetryContainer />}
            {activeTab === 'forecasting' && <ForecastingContainer />}
            {activeTab === 'experiments' && <ExperimentsContainer />}
            {activeTab === 'notifications' && <NotificationsContainer />}
            {activeTab === 'settings' && <SettingsContainer />}
          </Suspense>
        </main>
      </div>
    </div>
  );
};
