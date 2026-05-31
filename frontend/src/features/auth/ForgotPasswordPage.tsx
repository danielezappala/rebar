import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import axios from 'axios';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

const ForgotPasswordPage: React.FC = () => {
  const { t } = useTranslation();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await axios.post('/api/v1/auth/password/forgot', { email });
    } finally {
      setSent(true);
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-screen"
      style={{ background: 'var(--page-bg)' }}>
      <div className="p-8 rounded-xl shadow-sm w-full max-w-sm"
        style={{ background: 'var(--surface)', border: '1px solid var(--border)' }}>

        <h1 className="text-xl font-bold mb-1" style={{ color: 'var(--text)' }}>
          {t('auth.forgot.title')}
        </h1>
        <p className="text-sm mb-6" style={{ color: 'var(--text-subtle)' }}>
          {t('auth.forgot.subtitle')}
        </p>

        {sent ? (
          <div className="text-center space-y-4">
            <p className="text-sm" style={{ color: 'var(--text)' }}>
              {t('auth.forgot.sent')}
            </p>
            <Link to="/login" className="text-sm" style={{ color: 'var(--brand)' }}>
              {t('auth.forgot.back_to_login')}
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <Label className="text-xs font-medium mb-1">{t('login.email_label')}</Label>
              <Input type="email" value={email} onChange={e => setEmail(e.target.value)} required autoComplete="email" />
            </div>
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? t('common.loading') : t('auth.forgot.submit')}
            </Button>
            <div className="text-center">
              <Link to="/login" className="text-sm" style={{ color: 'var(--text-subtle)' }}>
                ← {t('auth.forgot.back_to_login')}
              </Link>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

export default ForgotPasswordPage;
