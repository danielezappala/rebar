import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { getAuditEvents, type AuditFilters } from './api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card } from '@/components/ui/card';
import {
  Select,
  SelectTrigger,
  SelectContent,
  SelectItem,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from '@/components/ui/table';

const ACTIONS = [
  'users.update', 'users.deactivate', 'users.role_assign', 'users.role_revoke',
  'roles.create', 'roles.update', 'roles.delete', 'roles.permission_assign', 'roles.permission_revoke',
  'jobs.trigger',
];

const ENTITY_TYPES = ['user', 'role', 'job'];

const AuditPage: React.FC = () => {
  const [skip, setSkip] = useState(0);
  const [filters, setFilters] = useState<AuditFilters>({});
  const [pendingFilters, setPendingFilters] = useState<AuditFilters>({});
  const [pendingAction, setPendingAction] = useState('_all');
  const [pendingEntityType, setPendingEntityType] = useState('_all');
  const limit = 20;
  const { t } = useTranslation();

  const { data, isLoading, isError } = useQuery({
    queryKey: ['audit', skip, limit, filters],
    queryFn: () => getAuditEvents(skip, limit, filters),
  });

  const handleApplyFilters = (e: React.FormEvent) => {
    e.preventDefault();
    setFilters(pendingFilters);
    setSkip(0);
  };

  const handleResetFilters = () => {
    setPendingFilters({});
    setPendingAction('_all');
    setPendingEntityType('_all');
    setFilters({});
    setSkip(0);
  };

  const totalPages = data ? Math.ceil(data.total / limit) : 0;
  const currentPage = Math.floor(skip / limit) + 1;
  const hasActiveFilters = Object.values(filters).some(Boolean);

  if (isLoading) return <div className="text-gray-500">{t('common.loading')}</div>;
  if (isError) return <div className="text-red-500">{t('audit.error')}</div>;

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-900">{t('audit.title')}</h1>
        <span className="text-sm text-gray-500">{t('audit.events_count', { count: data?.total ?? 0 })}</span>
      </div>

      <form onSubmit={handleApplyFilters} className="mb-4 flex flex-wrap gap-3 items-end">
        <div>
          <Label className="block text-xs text-gray-500 mb-1">{t('audit.filter.action')}</Label>
          <Select
            value={pendingAction}
            onValueChange={(val) => {
              setPendingAction(val);
              setPendingFilters((f) => ({ ...f, action: val === '_all' ? undefined : val }));
            }}
          >
            <SelectTrigger className="w-auto">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="_all">{t('audit.filter.action_all')}</SelectItem>
              {ACTIONS.map((a) => <SelectItem key={a} value={a}>{a}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>

        <div>
          <Label className="block text-xs text-gray-500 mb-1">{t('audit.filter.entity')}</Label>
          <Select
            value={pendingEntityType}
            onValueChange={(val) => {
              setPendingEntityType(val);
              setPendingFilters((f) => ({ ...f, entity_type: val === '_all' ? undefined : val }));
            }}
          >
            <SelectTrigger className="w-auto">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="_all">{t('audit.filter.entity_all')}</SelectItem>
              {ENTITY_TYPES.map((type) => <SelectItem key={type} value={type}>{type}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>

        <div>
          <Label className="block text-xs text-gray-500 mb-1">{t('audit.filter.date_from')}</Label>
          <Input
            type="date"
            value={pendingFilters.date_from || ''}
            onChange={(e) => setPendingFilters((f) => ({ ...f, date_from: e.target.value || undefined }))}
            className="w-auto"
          />
        </div>

        <div>
          <Label className="block text-xs text-gray-500 mb-1">{t('audit.filter.date_to')}</Label>
          <Input
            type="date"
            value={pendingFilters.date_to || ''}
            onChange={(e) => setPendingFilters((f) => ({ ...f, date_to: e.target.value || undefined }))}
            className="w-auto"
          />
        </div>

        <div className="flex gap-2">
          <Button type="submit">
            {t('audit.filter.apply')}
          </Button>
          {hasActiveFilters && (
            <Button type="button" variant="outline" onClick={handleResetFilters}>
              {t('common.reset')}
            </Button>
          )}
        </div>
      </form>

      <Card className="overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t('audit.col.user')}</TableHead>
              <TableHead>{t('audit.col.action')}</TableHead>
              <TableHead>{t('audit.col.entity')}</TableHead>
              <TableHead>{t('audit.col.date')}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data?.items.length === 0 && (
              <TableRow>
                <TableCell colSpan={4} className="px-6 py-8 text-center text-gray-400 text-sm">
                  {t('audit.no_results')}
                </TableCell>
              </TableRow>
            )}
            {data?.items.map((event) => (
              <TableRow key={event.id} className="hover:bg-gray-50">
                <TableCell>
                  <div className="text-sm font-medium text-gray-900">{event.actor_email}</div>
                  {event.actor_id && (
                    <div className="text-xs text-gray-400">id:{event.actor_id}</div>
                  )}
                </TableCell>
                <TableCell>
                  <code className="text-sm bg-gray-100 text-gray-800 px-1.5 py-0.5 rounded font-mono">
                    {event.action}
                  </code>
                </TableCell>
                <TableCell className="text-sm text-gray-700">
                  <span className="text-gray-400">{event.entity_type}</span>
                  {event.entity_label && (
                    <span className="ml-1 font-medium">{event.entity_label}</span>
                  )}
                  {event.entity_id && (
                    <span className="ml-1 text-gray-400 text-xs">#{event.entity_id}</span>
                  )}
                </TableCell>
                <TableCell className="text-sm text-gray-600">
                  {new Date(event.created_at).toLocaleString('it-IT')}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>

      {totalPages > 1 && (
        <div className="flex items-center justify-between mt-4">
          <p className="text-sm text-gray-500">
            {t('audit.count', { count: data?.total })} · {t('common.page_of', { current: currentPage, total: totalPages })}
          </p>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={skip === 0}
              onClick={() => setSkip(Math.max(0, skip - limit))}
            >
              {t('common.prev')}
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={skip + limit >= (data?.total ?? 0)}
              onClick={() => setSkip(skip + limit)}
            >
              {t('common.next')}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};

export default AuditPage;
