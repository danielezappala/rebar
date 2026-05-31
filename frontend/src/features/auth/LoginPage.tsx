import React, { useState } from 'react';
import { GoogleLogin } from '@react-oauth/google';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { useAuth } from './AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

const LoginPage: React.FC = () => {
  const { login, refreshUser } = useAuth();
  const navigate = useNavigate();
  const { t } = useTranslation();

  const [mode, setMode] = useState<'google' | 'email'>('google');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleGoogleSuccess = async (credentialResponse: { credential?: string }) => {
    try {
      await login(credentialResponse.credential!);
      navigate('/');
    } catch {
      setError(t('login.error'));
    }
  };

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await axios.post('/api/v1/auth/login/email', { email, password });
      await refreshUser();
      navigate('/');
    } catch (err: unknown) {
      if (axios.isAxiosError(err)) {
        setError(err.response?.data?.detail ?? t('login.error'));
      } else {
        setError(t('login.error'));
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-screen"
      style={{ background: 'var(--page-bg)' }}>
      <div className="p-8 rounded-xl shadow-sm w-full max-w-sm"
        style={{ background: 'var(--surface)', border: '1px solid var(--border)' }}>

        <h1 className="text-xl font-bold mb-1 text-center" style={{ color: 'var(--text)' }}>
          {t('login.title')}
        </h1>
        <p className="text-sm text-center mb-6" style={{ color: 'var(--text-subtle)' }}>
          {t('login.subtitle')}
        </p>

        {/* Tab toggle */}
        <div className="flex rounded-lg p-0.5 mb-6" style={{ background: 'var(--surface-sunken)' }}>
          {(['google', 'email'] as const).map((m) => (
            <button
              key={m}
              className="flex-1 py-1.5 text-sm font-medium rounded-md transition-all"
              style={{
                background: mode === m ? 'var(--surface)' : 'transparent',
                color: mode === m ? 'var(--text)' : 'var(--text-subtle)',
                boxShadow: mode === m ? '0 1px 3px rgba(0,0,0,.08)' : 'none',
              }}
              onClick={() => { setMode(m); setError(''); }}
            >
              {m === 'google' ? 'Google' : t('login.tab_email')}
            </button>
          ))}
        </div>

        {mode === 'google' ? (
          <div className="flex justify-center">
            <GoogleLogin onSuccess={handleGoogleSuccess} onError={() => setError(t('login.error'))} useOneTap />
          </div>
        ) : (
          <form onSubmit={handleEmailLogin} className="space-y-4">
            <div>
              <Label className="text-xs font-medium mb-1">{t('login.email_label')}</Label>
              <Input type="email" value={email} onChange={e => setEmail(e.target.value)} required autoComplete="email" />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <Label className="text-xs font-medium">{t('login.password_label')}</Label>
                <Link to="/forgot-password" className="text-xs" style={{ color: 'var(--brand)' }}>
                  {t('login.forgot_password')}
                </Link>
              </div>
              <Input type="password" value={password} onChange={e => setPassword(e.target.value)} required autoComplete="current-password" />
            </div>
            {error && <p className="text-sm text-red-600">{error}</p>}
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? t('common.loading') : t('login.submit')}
            </Button>
          </form>
        )}
      </div>
    </div>
  );
};

export default LoginPage;
