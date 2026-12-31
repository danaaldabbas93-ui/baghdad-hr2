import {
  Avatar,
  Badge,
  Button,
  Card,
  Divider,
  Tab,
  TabList,
  Text,
  Title3,
  Toolbar,
  ToolbarButton,
} from '@fluentui/react-components';
import {
  ArrowSyncRegular,
  BedRegular,
  BuildingRegular,
  CalendarLtrRegular,
  CalendarRegular,
  ChartMultipleRegular,
  ContactCardRegular,
  DocumentRegular,
  FoodRegular,
  GlobeRegular,
  HomeRegular,
  MoneyRegular,
  PeopleRegular,
  PersonRegular,
  SettingsRegular,
  SignOutRegular,
  WeatherMoonRegular,
  WeatherSunnyRegular,
  WrenchRegular,
  BoxRegular,
} from '@fluentui/react-icons';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useMemo, type ReactNode } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthProvider';
import { useLanguage, type TranslationKey } from '../i18n';
import { PreviewStateSwitcher } from './PreviewStateSwitcher';

interface AppShellProps {
  darkMode: boolean;
  onToggleTheme: () => void;
  children?: ReactNode;
}

const navigation = [
  { path: '/', label: 'dashboard', icon: <HomeRegular /> },
  { path: '/reservations', label: 'reservations', icon: <CalendarLtrRegular /> },
  { path: '/front-desk', label: 'frontDesk', icon: <PersonRegular /> },
  { path: '/rooms', label: 'rooms', icon: <BedRegular /> },
  { path: '/pos', label: 'pos', icon: <FoodRegular /> },
  { path: '/finance', label: 'finance', icon: <MoneyRegular /> },
  { path: '/inventory', label: 'inventory', icon: <BoxRegular /> },
  { path: '/hr', label: 'hr', icon: <PeopleRegular /> },
  { path: '/maintenance', label: 'maintenance', icon: <WrenchRegular /> },
  { path: '/events', label: 'events', icon: <CalendarRegular /> },
  { path: '/revenue', label: 'revenue', icon: <ChartMultipleRegular /> },
  { path: '/guests', label: 'guests', icon: <ContactCardRegular /> },
  { path: '/channels', label: 'channels', icon: <ArrowSyncRegular /> },
  { path: '/reports', label: 'reports', icon: <DocumentRegular /> },
] satisfies { path: string; label: TranslationKey; icon: ReactNode }[];

export function AppShell({ darkMode, onToggleTheme, children }: AppShellProps) {
  const { user, signOut } = useAuth();
  const { language, direction, toggleLanguage, t } = useLanguage();
  const location = useLocation();
  const navigate = useNavigate();
  const reduceMotion = useReducedMotion();
  const selectedPath = navigation.some((item) => item.path === location.pathname)
    ? location.pathname
    : '/';
  const currentPage = navigation.find((item) => item.path === selectedPath) ?? navigation[0]!;
  const navLabels = useMemo(() => navigation.map((item) => ({
    ...item,
    labelText: t(item.label),
  })), [t]);

  return (
    <div className={`app-shell ${darkMode ? 'theme-dark' : 'theme-light'}`} dir={direction}>
      <aside className="app-sidebar">
        <Card className="sidebar-card" appearance="filled">
          <button className="brand-row" type="button" onClick={() => navigate('/')} aria-label={t('appName')}>
            <span className="brand-mark"><BuildingRegular /></span>
            <span className="brand-copy">
              <Text className="brand-name">{t('appName')}</Text>
              <Text className="brand-caption">{t('appSubtitle')}</Text>
            </span>
          </button>
          <div className="property-switcher">
            <span className="property-avatar">AG</span>
            <span className="property-details">
              <Text className="property-label">{t('property')}</Text>
              <Text className="property-name">{t('appName')}</Text>
            </span>
            <Badge appearance="tint" color="success">Live</Badge>
          </div>
          <Divider className="sidebar-divider" />
          <Text className="sidebar-section-title">{t('appSubtitle')}</Text>
          <nav aria-label={t('appSubtitle')}>
            <TabList
              className="main-navigation"
              vertical
              selectedValue={selectedPath}
              onTabSelect={(_, data) => {
                if (typeof data.value === 'string') navigate(data.value);
              }}
            >
              {navLabels.map((item, index) => (
                <div key={item.path}>
                  {index === 6 && <Divider className="nav-divider" />}
                  <Tab value={item.path} icon={item.icon} aria-label={item.labelText}>{item.labelText}</Tab>
                </div>
              ))}
            </TabList>
          </nav>
          <div className="sidebar-bottom">
            <Card className="sidebar-service-card" appearance="outline">
              <span className="service-card-icon"><GlobeRegular /></span>
              <div>
                <Text className="service-card-label">{t('sunlitWindow')}</Text>
                <Text className="service-card-detail">{t('propertyLocation')}</Text>
              </div>
            </Card>
            <Button
              className="sidebar-settings"
              appearance="subtle"
              icon={<SettingsRegular />}
              onClick={() => navigate('/reports')}
            >
              {t('reports')}
            </Button>
          </div>
        </Card>
      </aside>
      <main className="app-main">
        <header className="app-topbar">
          <Toolbar className="top-toolbar" aria-label={t('appName')}>
            <div className="topbar-context">
              <Badge appearance="tint" color="success" icon={<BuildingRegular />}>{t('appName')}</Badge>
              <Text className="topbar-date">{t('businessDate')} · {t('updatedAt')}</Text>
            </div>
            <div className="topbar-actions">
              <ToolbarButton
                aria-label={darkMode ? t('lightMode') : t('darkMode')}
                title={darkMode ? t('lightMode') : t('darkMode')}
                icon={darkMode ? <WeatherSunnyRegular /> : <WeatherMoonRegular />}
                onClick={onToggleTheme}
              />
              <ToolbarButton
                aria-label={t('changeLanguage')}
                title={t('changeLanguage')}
                icon={<GlobeRegular />}
                onClick={toggleLanguage}
              />
              <Divider vertical className="topbar-divider" />
              {user && (
                <div className="profile-control">
                  <Avatar
                    image={{ src: user.avatar }}
                    name={language === 'ar' ? user.name : user.nameEn}
                    size={36}
                  />
                  <div className="profile-copy">
                    <Text className="profile-name">{language === 'ar' ? user.name : user.nameEn}</Text>
                    <Text className="profile-role">{language === 'ar' ? user.role : user.roleEn}</Text>
                  </div>
                  <Button
                    className="logout-button"
                    appearance="subtle"
                    icon={<SignOutRegular />}
                    aria-label={t('logout')}
                    title={t('logout')}
                    onClick={() => void signOut()}
                  />
                </div>
              )}
            </div>
          </Toolbar>
        </header>
        <section className="workspace-content">
          <div className="workspace-heading">
            <div>
              <Title3>{t(currentPage.label)}</Title3>
              <Text className="muted-text">{t('occupiedRooms')}</Text>
            </div>
            <div className="workspace-heading-meta">
              <Badge appearance="tint" color="success">{t('statusOnTarget')}</Badge>
            </div>
          </div>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={location.pathname}
              className="route-surface"
              initial={reduceMotion ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduceMotion ? { opacity: 1 } : { opacity: 0, y: -8 }}
              transition={{ duration: reduceMotion ? 0 : 0.2, ease: [0.4, 0, 0.2, 1] }}
            >
              {children ?? <Outlet />}
            </motion.div>
          </AnimatePresence>
        </section>
      </main>
      <PreviewStateSwitcher />
    </div>
  );
}
