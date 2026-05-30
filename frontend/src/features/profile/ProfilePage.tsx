import React, { useState, useEffect } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../auth/AuthContext';
import api from '../../lib/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

const ProfilePage: React.FC = () => {
  const { t } = useTranslation();
  const { user, refreshUser } = useAuth();
  const [editName, setEditName] = useState(false);
  const [name, setName] = useState(user?.full_name ?? '');
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setName(user?.full_name ?? '');
  }, [user?.full_name]);

  const updateMutation = useMutation({
    mutationFn: (full_name: string) => api.patch('/users/me', { full_name }),
    onSuccess: async () => {
      await refreshUser();
      setEditName(false);
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    },
  });

  if (!user) return null;

  const initials = (user.full_name ?? user.email)[0].toUpperCase();

  return (
    <div className="max-w-2xl">
      <h1 className="text-2xl font-bold text-gray-900 mb-6">{t('profile.title')}</h1>

      {/* Avatar + info */}
      <Card className="mb-4">
        <CardContent className="p-6">
          <div className="flex items-center gap-5 mb-6">
            {user.avatar_url ? (
              <img src={user.avatar_url} alt="" className="w-16 h-16 rounded-full" />
            ) : (
              <div className="w-16 h-16 rounded-full bg-blue-600 flex items-center justify-center text-white text-2xl font-semibold">
                {initials}
              </div>
            )}
            <div>
              <p className="text-lg font-semibold text-gray-900">{user.full_name ?? user.email}</p>
              <p className="text-sm text-gray-500">{user.email}</p>
              {user.is_superuser && (
                <span className="mt-1 inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-purple-100 text-purple-700">
                  Superuser
                </span>
              )}
            </div>
          </div>

          {/* Edit name */}
          <div>
            <Label className="block text-sm font-medium text-gray-700 mb-1">{t('profile.field.name')}</Label>
            {editName ? (
              <div className="flex gap-2">
                <Input
                  type="text"
                  value={name}
                  onChange={e => setName(e.target.value)}
                  className="flex-1"
                  autoFocus
                />
                <Button
                  onClick={() => updateMutation.mutate(name)}
                  disabled={updateMutation.isPending || !name.trim()}
                >
                  {updateMutation.isPending ? t('common.loading') : t('common.save')}
                </Button>
                <Button
                  variant="ghost"
                  onClick={() => { setEditName(false); setName(user.full_name ?? ''); }}
                >
                  {t('common.cancel')}
                </Button>
              </div>
            ) : (
              <div className="flex items-center justify-between">
                <span className="text-sm text-gray-800">{user.full_name ?? <span className="text-gray-400">{t('profile.name_not_set')}</span>}</span>
                <Button variant="link" size="sm" onClick={() => setEditName(true)}>
                  {t('common.edit')}
                </Button>
              </div>
            )}
            {saved && <p className="mt-1 text-xs text-green-600">{t('profile.saved')}</p>}
            {updateMutation.isError && <p className="mt-1 text-xs text-red-600">{t('profile.save_error')}</p>}
          </div>

          <div className="mt-4 pt-4 border-t border-gray-100">
            <Label className="block text-sm font-medium text-gray-700 mb-1">{t('profile.field.email')}</Label>
            <p className="text-sm text-gray-600">{user.email}</p>
            <p className="text-xs text-gray-400 mt-0.5">{t('profile.email_readonly')}</p>
          </div>
        </CardContent>
      </Card>

      {/* Ruoli */}
      <Card className="mb-4">
        <CardHeader className="pb-3">
          <CardTitle className="text-base">{t('profile.section.roles')}</CardTitle>
        </CardHeader>
        <CardContent>
          {user.roles.length === 0 ? (
            <p className="text-sm text-gray-500">{t('profile.no_roles')}</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {user.roles.map(role => (
                <span key={role} className="px-3 py-1 bg-gray-100 text-gray-700 rounded-full text-sm font-medium">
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
              <span className="ml-2 text-sm font-normal text-gray-400">({user.permissions.length})</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-1.5">
              {[...user.permissions].sort().map(perm => (
                <span key={perm} className="px-2 py-0.5 bg-blue-50 text-blue-700 rounded text-xs font-mono">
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
