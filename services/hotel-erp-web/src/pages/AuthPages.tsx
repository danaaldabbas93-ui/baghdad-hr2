import {
  Button,
  Card,
  CardHeader,
  Field,
  Input,
  Text,
  Title1,
} from '@fluentui/react-components';
import {
  ArrowLeftRegular,
  ArrowRightRegular,
  BuildingRegular,
  LockClosedRegular,
  ShieldCheckmarkRegular,
} from '@fluentui/react-icons';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthProvider';
import { useLanguage } from '../i18n';

function LanguageButton() {
  const { language, toggleLanguage, t } = useLanguage();
  return (
    <Button appearance="subtle" onClick={toggleLanguage} aria-label={t('changeLanguage')}>
      {language === 'ar' ? 'English' : 'العربية'}
    </Button>
  );
}

export function LoginPage() {
  const { signIn } = useAuth();
  const { language, t } = useLanguage();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const formData = new FormData(event.currentTarget);
    try {
      await signIn(String(formData.get('email') ?? ''), String(formData.get('password') ?? ''));
      navigate('/', { replace: true });
    } catch (reason: unknown) {
      setError(reason instanceof Error ? reason.message : t('errorTitle'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-layout" dir={language === 'ar' ? 'rtl' : 'ltr'}>
      <section className="auth-brand-panel">
        <img
          className="auth-photo"
          src="https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=1600&q=85"
          alt={t('appName')}
        />
        <div className="auth-photo-overlay" />
        <div className="auth-brand-copy">
          <div className="brand-mark auth-mark">AG</div>
          <Text className="auth-property-name">{t('appName')}</Text>
          <Text className="auth-brand-caption">{t('appSubtitle')}</Text>
          <div className="auth-photo-caption">
            <ShieldCheckmarkRegular />
            <Text>{t('sunlitWindow')}</Text>
          </div>
        </div>
      </section>
      <section className="auth-form-side">
        <header className="auth-header">
          <Link className="auth-back-link" to="/">
            <BuildingRegular />
            {t('appName')}
          </Link>
          <LanguageButton />
        </header>
        <Card className="auth-card" appearance="outline">
          <CardHeader
            image={<div className="auth-icon"><LockClosedRegular /></div>}
            header={<Text className="auth-eyebrow">{t('loginEyebrow')}</Text>}
          />
          <Title1>{t('loginTitle')}</Title1>
          <Text className="auth-description">{t('loginDescription')}</Text>
          {error && <p className="form-error" role="alert">{error}</p>}
          <form className="auth-fields" onSubmit={handleSubmit}>
            <Field label={t('email')} required validationState="warning" validationMessage={t('formHint')}>
              <Input name="email" type="email" autoComplete="email" required />
            </Field>
            <Field label={t('password')} required>
              <Input name="password" type="password" autoComplete="current-password" required />
            </Field>
            <Button appearance="primary" type="submit" size="large" disabled={busy}>
              {busy ? t('loading') : t('login')}
            </Button>
          </form>
          <Text className="demo-hint">{t('demoHint')}</Text>
          <div className="auth-divider"><span>{t('orContinue')}</span></div>
          <Button className="create-account-button" appearance="secondary" onClick={() => navigate('/create-account')}>
            {t('createAccount')}
          </Button>
          <Text className="auth-legal">{t('propertyLocation')} · {t('languages')}</Text>
        </Card>
      </section>
    </main>
  );
}

export function CreateAccountPage() {
  const { createAccount } = useAuth();
  const { language, t } = useLanguage();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState(false);
  const backIcon = language === 'ar' ? <ArrowRightRegular /> : <ArrowLeftRegular />;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const formData = new FormData(event.currentTarget);
    const input = {
      name: String(formData.get('name') ?? '').trim(),
      propertyName: String(formData.get('propertyName') ?? '').trim(),
      email: String(formData.get('email') ?? '').trim(),
      password: String(formData.get('password') ?? ''),
    };
    if (input.password.length < 8) {
      setError(t('passwordTooShort'));
      setBusy(false);
      return;
    }
    try {
      await createAccount(input);
      setCreated(true);
      window.setTimeout(() => navigate('/', { replace: true }), 500);
    } catch (reason: unknown) {
      setError(reason instanceof Error ? reason.message : t('errorTitle'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-layout" dir={language === 'ar' ? 'rtl' : 'ltr'}>
      <section className="auth-brand-panel">
        <img
          className="auth-photo"
          src="https://images.unsplash.com/photo-1571896349842-33c89424de2d?auto=format&fit=crop&w=1600&q=85"
          alt={t('appName')}
        />
        <div className="auth-photo-overlay" />
        <div className="auth-brand-copy">
          <div className="brand-mark auth-mark">AG</div>
          <Text className="auth-property-name">{t('appName')}</Text>
          <Text className="auth-brand-caption">{t('appSubtitle')}</Text>
          <div className="auth-photo-caption"><ShieldCheckmarkRegular /><Text>{t('signupDescription')}</Text></div>
        </div>
      </section>
      <section className="auth-form-side">
        <header className="auth-header">
          <Button appearance="subtle" icon={backIcon} onClick={() => navigate('/login')}>
            {t('backToLogin')}
          </Button>
          <LanguageButton />
        </header>
        <Card className="auth-card create-account-card" appearance="outline">
          <CardHeader
            image={<div className="auth-icon"><BuildingRegular /></div>}
            header={<Text className="auth-eyebrow">{t('createAccount')}</Text>}
          />
          <Title1>{t('signupTitle')}</Title1>
          <Text className="auth-description">{t('signupDescription')}</Text>
          {error && <p className="form-error" role="alert">{error}</p>}
          {created && <p className="form-success" role="status">{t('signupSuccess')}</p>}
          <form className="auth-fields" onSubmit={handleSubmit}>
            <Field label={t('fullName')} required>
              <Input name="name" autoComplete="name" required />
            </Field>
            <Field label={t('hotelName')} required validationState="warning" validationMessage={t('formHint')}>
              <Input name="propertyName" autoComplete="organization" required />
            </Field>
            <Field label={t('email')} required>
              <Input name="email" type="email" autoComplete="email" required />
            </Field>
            <Field label={t('password')} required hint={t('passwordTooShort')}>
              <Input name="password" type="password" autoComplete="new-password" minLength={8} required />
            </Field>
            <Button appearance="primary" type="submit" size="large" disabled={busy || created}>
              {busy ? t('loading') : t('createWorkspace')}
            </Button>
          </form>
          <div className="auth-return">
            <Text>{t('alreadyRegistered')}</Text>
            <Button appearance="subtle" onClick={() => navigate('/login')}>{t('backToLogin')}</Button>
          </div>
        </Card>
      </section>
    </main>
  );
}
