import { createDarkTheme, createLightTheme, FluentProvider } from '@fluentui/react-components';
import type { BrandVariants } from '@fluentui/react-components';
import { useEffect, useMemo, useState } from 'react';
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
} from 'react-router-dom';
import { AuthProvider, useAuth } from './auth/AuthProvider';
import { AppShell } from './components/AppShell';
import { LanguageProvider } from './i18n';
import { CreateAccountPage, LoginPage } from './pages/AuthPages';
import { HrSuitePage } from './pages/HrSuitePage';

function blendColor(color: string, target: string, amount: number): string {
  const sourceValues = color.match(/[a-f\d]{2}/gi)?.map((hex) => parseInt(hex, 16)) ?? [15, 118, 110];
  const targetValues = target.match(/[a-f\d]{2}/gi)?.map((hex) => parseInt(hex, 16)) ?? [255, 255, 255];
  const blended = sourceValues.map((source, index) =>
    Math.round(source + ((targetValues[index] ?? 255) - source) * amount),
  );
  return `#${blended.map((value) => value.toString(16).padStart(2, '0')).join('')}`;
}

const primaryColor = '#0F766E';
const brandRamp = {
  10: blendColor(primaryColor, '#ffffff', 0.95),
  20: blendColor(primaryColor, '#ffffff', 0.88),
  30: blendColor(primaryColor, '#ffffff', 0.78),
  40: blendColor(primaryColor, '#ffffff', 0.68),
  50: blendColor(primaryColor, '#ffffff', 0.56),
  60: blendColor(primaryColor, '#ffffff', 0.44),
  70: blendColor(primaryColor, '#ffffff', 0.3),
  80: blendColor(primaryColor, '#ffffff', 0.14),
  90: blendColor(primaryColor, '#000000', 0.02),
  100: primaryColor,
  110: blendColor(primaryColor, '#000000', 0.12),
  120: blendColor(primaryColor, '#000000', 0.24),
  130: blendColor(primaryColor, '#000000', 0.36),
  140: blendColor(primaryColor, '#000000', 0.48),
  150: blendColor(primaryColor, '#000000', 0.6),
  160: blendColor(primaryColor, '#000000', 0.7),
} satisfies BrandVariants;

const lightTheme = createLightTheme(brandRamp);
const darkTheme = createDarkTheme(brandRamp);

function ProtectedRoutes() {
  const { user, booting } = useAuth();
  const location = useLocation();
  const [themeMode, setThemeMode] = useState<'light' | 'dark' | 'system'>(() => {
    const saved = window.localStorage.getItem('app-theme');
    return saved === 'light' || saved === 'dark' || saved === 'system' ? saved : 'system';
  });
  const [systemDark, setSystemDark] = useState(
    () => window.matchMedia('(prefers-color-scheme: dark)').matches,
  );

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const update = (event: MediaQueryListEvent) => setSystemDark(event.matches);
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    window.localStorage.setItem('app-theme', themeMode);
  }, [themeMode]);

  const darkMode = themeMode === 'dark' || (themeMode === 'system' && systemDark);
  const theme = useMemo(() => darkMode ? darkTheme : lightTheme, [darkMode]);
  const toggleTheme = () => setThemeMode(darkMode ? 'light' : 'dark');

  if (booting) {
    return (
      <div className="boot-screen" role="status">
        <span className="boot-mark">RB</span>
        <span className="boot-spinner" />
      </div>
    );
  }

  return (
    <FluentProvider theme={theme} className={darkMode ? 'fluent-root fluent-dark' : 'fluent-root fluent-light'}>
      <Routes>
        <Route path="/login" element={user ? <Navigate to="/" replace /> : <LoginPage />} />
        <Route path="/create-account" element={<CreateAccountPage />} />
        <Route
          path="*"
          element={
            user ? (
              <AppShell darkMode={darkMode} onToggleTheme={toggleTheme}>
                <Routes>
                  <Route path="/" element={<HrSuitePage />} />
                  <Route path="/hr" element={<HrSuitePage />} />
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </AppShell>
            ) : (
              <Navigate to="/login" state={{ from: location.pathname }} replace />
            )
          }
        />
      </Routes>
    </FluentProvider>
  );
}

export function App() {
  return (
    <LanguageProvider>
      <AuthProvider>
        <BrowserRouter>
          <ProtectedRoutes />
        </BrowserRouter>
      </AuthProvider>
    </LanguageProvider>
  );
}
