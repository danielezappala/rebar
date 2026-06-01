import React, { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import axios from 'axios';
import { useAuth } from './AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

const AcceptInvitePage: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const { refreshUser } = useAuth();

  const [fullName, setFullName] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (password !== confirm) { setError(t('auth.reset.mismatch')); return; }
    if (password.length < 8) { setError(t('auth.reset.too_short')); return; }
    setLoading(true);
    try {
      await axios.post('/api/v1/invites/accept', { token, full_name: fullName, password });
      await refreshUser();
      navigate('/');
    } catch (err: unknown) {
      if (axios.isAxiosError(err)) {
        setError(err.response?.data?.detail ?? t('common.toast.error'));
      } else {
        setError(t('common.toast.error'));
      }
    } finally {
      setLoading(false);
    }
  };

  if (!token) {
    return (
      <div className="flex items-center justify-center min-h-screen" style={{ background: 'var(--page-bg)' }}>
        <p className="text-red-600">{t('auth.invite.invalid_link')}</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center min-h-screen"
      style={{ background: 'var(--page-bg)' }}>
      <div className="p-8 rounded-xl shadow-sm w-full max-w-sm"
        style={{ background: 'var(--surface)', border: '1px solid var(--border)' }}>

        <h1 className="text-xl font-bold mb-1" style={{ color: 'var(--text)' }}>
          {t('auth.invite.title')}
        </h1>
        <p className="text-sm mb-6" style={{ color: 'var(--text-subtle)' }}>
          {t('auth.invite.subtitle')}
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <Label className="text-xs font-medium mb-1">{t('auth.invite.full_name')}</Label>
            <Input value={fullName} onChange={e => setFullName(e.target.value)} required autoFocus />
          </div>
          <div>
            <Label className="text-xs font-medium mb-1">{t('auth.reset.new_password')}</Label>
            <Input type="password" value={password} onChange={e => setPassword(e.target.value)} required autoComplete="new-password" />
          </div>
          <div>
            <Label className="text-xs font-medium mb-1">{t('auth.reset.confirm_password')}</Label>
            <Input type="password" value={confirm} onChange={e => setConfirm(e.target.value)} required autoComplete="new-password" />
          </div>
          {error && <p className="text-sm text-red-600">{error}</p>}
          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? t('common.loading') : t('auth.invite.submit')}
          </Button>
        </form>
      </div>
    </div>
  );
};

export default AcceptInvitePage;
