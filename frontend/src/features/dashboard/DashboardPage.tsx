import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Users, ShieldCheck, Zap, History, CheckCircle, XCircle, Clock, Loader } from 'lucide-react';
import { getDashboard } from './api';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

const StatCard: React.FC<{
  icon: React.ReactNode;
  label: string;
  value: string | number;
  sub?: string;
  color?: string;
}> = ({ icon, label, value, sub, color = 'var(--brand)' }) => (
  <Card>
    <CardContent className="pt-4">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm text-gray-500 mb-1">{label}</p>
          <p className="text-2xl font-bold" style={{ color: 'var(--text)' }}>{value}</p>
          {sub && <p className="text-xs text-gray-400 mt-0.5">{sub}</p>}
        </div>
        <span className="w-9 h-9 rounded-lg grid place-items-center flex-none"
          style={{ background: `color-mix(in oklch, ${color}, transparent 85%)`, color }}>
          {icon}
        </span>
      </div>
    </CardContent>
  </Card>
);

const DashboardPage: React.FC = () => {
  const { t } = useTranslation();
  const { data, isLoading } = useQuery({
    queryKey: ['dashboard'],
    queryFn: getDashboard,
    refetchInterval: 60_000,
  });

  return (
    <div>
      <h1 className="text-[23px] font-extrabold tracking-tight leading-tight mb-1"
        style={{ color: 'var(--text)' }}>
        {t('dashboard.title')}
      </h1>
      <p className="text-[13.5px] mb-6" style={{ color: 'var(--text-subtlest)' }}>
        {t('dashboard.welcome')}
      </p>

      {isLoading && <p className="text-sm text-gray-500">{t('common.loading')}</p>}

      {data && (
        <div className="space-y-6">
          {/* KPI row */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <StatCard
              icon={<Users size={18} />}
              label={t('dashboard.stat.users')}
              value={data.users_active}
              sub={t('dashboard.stat.users_sub', { total: data.users_total })}
            />
            <StatCard
              icon={<ShieldCheck size={18} />}
              label={t('dashboard.stat.roles')}
              value={data.roles_total}
              color="#0055CC"
            />
            <StatCard
              icon={<Zap size={18} />}
              label={t('dashboard.stat.jobs_24h')}
              value={data.jobs.total_24h}
              sub={data.jobs.running > 0 ? t('dashboard.stat.jobs_running', { n: data.jobs.running }) : undefined}
              color="#FF8B00"
            />
            <StatCard
              icon={<History size={18} />}
              label={t('dashboard.stat.audit_24h')}
              value={data.audit_events_24h}
              color="#00875A"
            />
          </div>

          {/* Jobs status */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">{t('dashboard.section.jobs_status')}</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {[
                    { icon: <Clock size={14} />, label: t('jobs.status.pending'), value: data.jobs.pending, color: '#FF8B00' },
                    { icon: <Loader size={14} />, label: t('jobs.status.running'), value: data.jobs.running, color: '#0055CC' },
                    { icon: <CheckCircle size={14} />, label: t('jobs.status.success'), value: data.jobs.success, color: '#00875A' },
                    { icon: <XCircle size={14} />, label: t('jobs.status.failed'), value: data.jobs.failed, color: '#DE350B' },
                  ].map(({ icon, label, value, color }) => (
                    <div key={label} className="flex items-center justify-between text-sm">
                      <span className="flex items-center gap-2" style={{ color }}>
                        {icon} {label}
                      </span>
                      <span className="font-semibold" style={{ color: 'var(--text)' }}>{value}</span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* Recent audit */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">{t('dashboard.section.recent_audit')}</CardTitle>
              </CardHeader>
              <CardContent>
                {data.recent_audit.length === 0 ? (
                  <p className="text-sm text-gray-400">{t('common.no_results')}</p>
                ) : (
                  <ul className="space-y-2.5">
                    {data.recent_audit.map((e) => (
                      <li key={e.id} className="text-sm">
                        <span className="font-medium text-gray-800 truncate block">{e.actor_email}</span>
                        <span className="text-gray-400 text-xs font-mono">{e.action}</span>
                        {e.entity_label && (
                          <span className="text-gray-400 text-xs"> · {e.entity_label}</span>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
};

export default DashboardPage;
