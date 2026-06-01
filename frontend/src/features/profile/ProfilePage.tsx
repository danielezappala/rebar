import React, { useState, useEffect } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { useAuth } from '../auth/AuthContext';
import api from '../../lib/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

const ProfilePage: React.FC = () => {
  const { t } = useTranslation();
  const { user, refreshUser } = useAuth();

  const [name, setName] = useState(user?.full_name ?? '');
  const [avatarUrl, setAvatarUrl] = useState(user?.avatar_url ?? '');
  const [editProfile, setEditProfile] = useState(false);

  const [currentPwd, setCurrentPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [confirmPwd, setConfirmPwd] = useState('');
  const [showPwdForm, setShowPwdForm] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setName(user?.full_name ?? '');
    setAvatarUrl(user?.avatar_url ?? '');
  }, [user?.full_name, user?.avatar_url]);

  const profileMutation = useMutation({
    mutationFn: (payload: { full_name: string; avatar_url: string }) =>
      api.patch('/users/me', payload),
    onSuccess: async () => {
      await refreshUser();
      setEditProfile(false);
      toast.success(t('common.toast.saved'));
    },
    onError: () => toast.error(t('common.toast.error')),
  });

  const passwordMutation = useMutation({
    mutationFn: (payload: { current_password: string; new_password: string }) =>
      api.post('/users/me/change-password', payload),
    onSuccess: () => {
      setCurrentPwd(''); setNewPwd(''); setConfirmPwd('');
      setShowPwdForm(false);
      toast.success(t('profile.password_changed'));
    },
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { detail?: string } } })
        ?.response?.data?.detail ?? t('common.toast.error');
      toast.error(msg);
    },
  });

  const handlePasswordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (newPwd !== confirmPwd) { toast.error(t('auth.reset.mismatch')); return; }
    if (newPwd.length < 8) { toast.error(t('auth.reset.too_short')); return; }
    passwordMutation.mutate({ current_password: currentPwd, new_password: newPwd });
  };

  if (!user) return null;

  const initials = (user.full_name ?? user.email)[0].toUpperCase();

  return (
    <div className="max-w-2xl">
      <h1 className="text-2xl font-bold mb-6" style={{ color: 'var(--text)' }}>
        {t('profile.title')}
      </h1>

      {/* Avatar + info */}
      <Card className="mb-4">
        <CardContent className="p-6">
          <div className="flex items-center gap-5 mb-6">
            {user.avatar_url ? (
              <img src={user.avatar_url} alt="" className="w-16 h-16 rounded-full object-cover" />
            ) : (
              <div className="w-16 h-16 rounded-full flex items-center justify-center text-white text-2xl font-semibold flex-none"
                style={{ background: 'var(--brand)' }}>
                {initials}
              </div>
            )}
            <div>
              <p className="text-lg font-semibold" style={{ color: 'var(--text)' }}>
                {user.full_name ?? user.email}
              </p>
              <p className="text-sm" style={{ color: 'var(--text-subtle)' }}>{user.email}</p>
              {user.is_superuser && (
                <span className="mt-1 inline-flex items-center px-2 py-0.5 rounded text-xs font-medium"
                  style={{ background: 'var(--brand-subtle-bg)', color: 'var(--brand-subtle-tx)' }}>
                  Superuser
                </span>
              )}
            </div>
          </div>

          {/* Edit profile */}
          {editProfile ? (
            <div className="space-y-3">
              <div>
                <Label className="text-xs font-medium mb-1">{t('profile.field.name')}</Label>
                <Input value={name} onChange={e => setName(e.target.value)} />
              </div>
              <div>
                <Label className="text-xs font-medium mb-1">{t('profile.field.avatar_url')}</Label>
                <Input
                  value={avatarUrl}
                  onChange={e => setAvatarUrl(e.target.value)}
                  placeholder="https://..."
                />
              </div>
              <div className="flex gap-2 pt-1">
                <Button
                  onClick={() => profileMutation.mutate({ full_name: name, avatar_url: avatarUrl })}
                  disabled={profileMutation.isPending || !name.trim()}
                >
                  {profileMutation.isPending ? t('common.loading') : t('common.save')}
                </Button>
                <Button variant="ghost" onClick={() => {
                  setEditProfile(false);
                  setName(user.full_name ?? '');
                  setAvatarUrl(user.avatar_url ?? '');
                }}>
                  {t('common.cancel')}
                </Button>
              </div>
            </div>
          ) : (
            <div>
              <div className="flex items-center justify-between">
                <div>
                  <Label className="text-xs font-medium mb-0.5 block">{t('profile.field.name')}</Label>
                  <span className="text-sm" style={{ color: 'var(--text)' }}>
                    {user.full_name ?? <span style={{ color: 'var(--text-subtlest)' }}>{t('profile.name_not_set')}</span>}
                  </span>
                </div>
                <Button variant="link" size="sm" onClick={() => setEditProfile(true)}>
                  {t('common.edit')}
                </Button>
              </div>
              <div className="mt-4 pt-4" style={{ borderTop: '1px solid var(--border-color)' }}>
                <Label className="text-xs font-medium mb-0.5 block">{t('profile.field.email')}</Label>
                <p className="text-sm" style={{ color: 'var(--text-subtle)' }}>{user.email}</p>
                <p className="text-xs mt-0.5" style={{ color: 'var(--text-subtlest)' }}>
                  {t('profile.email_readonly')}
                </p>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Change password */}
      <Card className="mb-4">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base">{t('profile.section.password')}</CardTitle>
            {!showPwdForm && (
              <Button variant="link" size="sm" onClick={() => setShowPwdForm(true)}>
                {t('profile.change_password')}
              </Button>
            )}
          </div>
        </CardHeader>
        {showPwdForm && (
          <CardContent>
            <form onSubmit={handlePasswordSubmit} className="space-y-3">
              {user && (user as { hashed_password?: string }).hashed_password !== undefined && (
                <div>
                  <Label className="text-xs font-medium mb-1">{t('profile.current_password')}</Label>
                  <Input type="password" value={currentPwd} onChange={e => setCurrentPwd(e.target.value)} autoComplete="current-password" />
                </div>
              )}
              <div>
                <Label className="text-xs font-medium mb-1">{t('auth.reset.new_password')}</Label>
                <Input type="password" value={newPwd} onChange={e => setNewPwd(e.target.value)} required autoComplete="new-password" />
              </div>
              <div>
                <Label className="text-xs font-medium mb-1">{t('auth.reset.confirm_password')}</Label>
                <Input type="password" value={confirmPwd} onChange={e => setConfirmPwd(e.target.value)} required autoComplete="new-password" />
              </div>
              <div className="flex gap-2">
                <Button type="submit" disabled={passwordMutation.isPending}>
                  {passwordMutation.isPending ? t('common.loading') : t('common.save')}
                </Button>
                <Button type="button" variant="ghost" onClick={() => {
                  setShowPwdForm(false);
                  setCurrentPwd(''); setNewPwd(''); setConfirmPwd('');
                }}>
                  {t('common.cancel')}
                </Button>
              </div>
            </form>
          </CardContent>
        )}
      </Card>

      {/* Ruoli */}
      <Card className="mb-4">
        <CardHeader className="pb-3">
          <CardTitle className="text-base">{t('profile.section.roles')}</CardTitle>
        </CardHeader>
        <CardContent>
          {user.roles.length === 0 ? (
            <p className="text-sm" style={{ color: 'var(--text-subtle)' }}>{t('profile.no_roles')}</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {user.roles.map(role => (
                <span key={role} className="px-3 py-1 rounded-full text-sm font-medium"
                  style={{ background: 'var(--surface-sunken)', color: 'var(--text)' }}>
                  {role}
                </span>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Permessi */}
      {user.permissions.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">
              {t('profile.section.permissions')}
              <span className="ml-2 text-sm font-normal" style={{ color: 'var(--text-subtlest)' }}>
                ({user.permissions.length})
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-1.5">
              {[...user.permissions].sort().map(perm => (
                <span key={perm} className="px-2 py-0.5 rounded text-xs font-mono"
                  style={{ background: 'var(--brand-subtle-bg)', color: 'var(--brand-subtle-tx)' }}>
                  {perm}
                </span>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default ProfilePage;
