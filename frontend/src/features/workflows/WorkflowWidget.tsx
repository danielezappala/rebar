import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { getInstanceForEntity, doTransition } from './api';
import { usePermission } from '../../hooks/usePermission';
import type { WorkflowStateConfig } from './types';

const COLOR_MAP: Record<string, string> = {
  gray:   'bg-gray-100 text-gray-700',
  blue:   'bg-blue-100 text-blue-700',
  green:  'bg-green-100 text-green-700',
  red:    'bg-red-100 text-red-700',
  yellow: 'bg-yellow-100 text-yellow-700',
  orange: 'bg-orange-100 text-orange-700',
};

function StateBadge({ state }: { state: WorkflowStateConfig | undefined }) {
  if (!state) return null;
  const cls = COLOR_MAP[state.color] || COLOR_MAP.gray;
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${cls}`}>
      {state.label}
    </span>
  );
}

interface WorkflowWidgetProps {
  entityType: string;
  entityId: number;
  onTransitioned?: () => void;
}

const WorkflowWidget: React.FC<WorkflowWidgetProps> = ({ entityType, entityId, onTransitioned }) => {
  const { t } = useTranslation();
  const canWrite = usePermission('workflows.write');
  const queryClient = useQueryClient();
  const [comment, setComment] = useState('');

  const { data: instance, isLoading } = useQuery({
    queryKey: ['workflow-instance', entityType, entityId],
    queryFn: () => getInstanceForEntity(entityType, entityId),
  });

  const transitionMutation = useMutation({
    mutationFn: ({ transitionId }: { transitionId: number }) =>
      doTransition(instance!.id, transitionId, comment || undefined),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['workflow-instance', entityType, entityId] });
      setComment('');
      onTransitioned?.();
    },
  });

  if (isLoading) return <p className="text-sm text-gray-400">{t('common.loading')}</p>;
  if (!instance) return null;

  const currentStateConfig = instance.definition.states.find(s => s.name === instance.current_state);
  const availableTransitions = instance.definition.transitions
    .filter(tr => tr.from_state === instance.current_state)
    .sort((a, b) => a.sort_order - b.sort_order);

  return (
    <div className="bg-white border border-gray-200 rounded-lg p-4">
      <div className="flex items-center justify-between mb-3">
        <span className="text-xs font-medium text-gray-500 uppercase tracking-wider">
          {t('workflows.current_state')}
        </span>
        <StateBadge state={currentStateConfig} />
      </div>

      {canWrite && availableTransitions.length > 0 && (
        <>
          <input
            type="text"
            value={comment}
            onChange={e => setComment(e.target.value)}
            placeholder={t('workflows.comment_placeholder')}
            className="w-full mb-3 px-3 py-1.5 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <div className="flex flex-wrap gap-2">
            {availableTransitions.map(tr => (
              <button
                key={tr.id}
                onClick={() => transitionMutation.mutate({ transitionId: tr.id })}
                disabled={transitionMutation.isPending}
                className="px-3 py-1.5 text-sm bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50 transition-colors"
              >
                {tr.name}
              </button>
            ))}
          </div>
        </>
      )}

      {instance.completed_at && (
        <p className="mt-3 text-xs text-gray-400">
          {t('workflows.completed_at', { date: new Date(instance.completed_at).toLocaleString() })}
        </p>
      )}
    </div>
  );
};

export { StateBadge, COLOR_MAP };
export default WorkflowWidget;
