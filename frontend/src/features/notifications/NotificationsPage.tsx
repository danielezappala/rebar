import React, { useState } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { getNotificationsStatus, sendTestEmail } from './api';
import Badge from '../../components/ui/Badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

const NotificationsPage: React.FC = () => {
  const [emailTo, setEmailTo] = useState('');
  const [lastResult, setLastResult] = useState<string | null>(null);
  const { t } = useTranslation();

  const { data: status, isLoading } = useQuery({
    queryKey: ['notifications-status'],
    queryFn: getNotificationsStatus,
  });

  const testMutation = useMutation({
    mutationFn: () => sendTestEmail(emailTo),
    onSuccess: (res) => {
      setLastResult(t('notifications.test_sent', { to: res.to }));
      setEmailTo('');
    },
    onError: () => {
      setLastResult(t('notifications.test_error'));
    },
  });

  return (
    <div className="max-w-2xl">
      <h1 className="text-2xl font-bold text-gray-900 mb-6">{t('notifications.title')}</h1>

      <Card className="mb-6">
        <CardHeader className="pb-3">
          <CardTitle className="text-base">{t('notifications.status_title')}</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="text-sm text-gray-500">{t('common.loading')}</p>
          ) : status ? (
            <div className="space-y-3 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-gray-500">{t('notifications.status.enabled')}</span>
                <Badge variant={status.emails_enabled ? 'success' : 'destructive'}>
                  {status.emails_enabled ? t('notifications.status.yes') : t('notifications.status.no')}
                </Badge>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-gray-500">{t('notifications.status.host')}</span>
                <span className="font-mono text-gray-800">{status.smtp_host}:{status.smtp_port}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-gray-500">{t('notifications.status.from')}</span>
                <span className="font-mono text-gray-800">{status.smtp_from}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-gray-500">TLS</span>
                <Badge variant={status.smtp_tls ? 'success' : 'default'}>
                  {status.smtp_tls ? 'ON' : 'OFF'}
                </Badge>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-gray-500">{t('notifications.status.auth')}</span>
                <Badge variant={status.smtp_auth ? 'success' : 'default'}>
                  {status.smtp_auth ? t('notifications.status.yes') : t('notifications.status.no')}
                </Badge>
              </div>
            </div>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">{t('notifications.test_title')}</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-gray-500 mb-4">{t('notifications.test_description')}</p>

          <div className="flex gap-3">
            <Input
              type="email"
              value={emailTo}
              onChange={(e) => setEmailTo(e.target.value)}
              placeholder={t('notifications.test_placeholder')}
              className="flex-1"
            />
            <Button
              onClick={() => testMutation.mutate()}
              disabled={!emailTo || testMutation.isPending}
            >
              {testMutation.isPending ? t('notifications.test_sending') : t('notifications.test_send')}
            </Button>
          </div>

          {lastResult && (
            <p className="mt-3 text-sm text-green-600">{lastResult}</p>
          )}
          {testMutation.isError && !lastResult && (
            <p className="mt-3 text-sm text-red-600">{t('notifications.test_error')}</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default NotificationsPage;
