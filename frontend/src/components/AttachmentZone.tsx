import React, { useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Paperclip, Trash2, Download } from 'lucide-react';
import axios from 'axios';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';

interface Attachment {
  id: number;
  filename: string;
  content_type: string;
  size_bytes: number;
  created_at: string;
}

function fmtSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

interface Props {
  entityType: string;
  entityId: number;
  readOnly?: boolean;
}

export const AttachmentZone: React.FC<Props> = ({ entityType, entityId, readOnly }) => {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const qKey = ['attachments', entityType, entityId];

  const { data, isLoading } = useQuery<Attachment[]>({
    queryKey: qKey,
    queryFn: async () => {
      const { data } = await axios.get(`/api/v1/attachments/${entityType}/${entityId}`);
      return data;
    },
  });

  const uploadMutation = useMutation({
    mutationFn: async (file: File) => {
      const form = new FormData();
      form.append('file', file);
      await axios.post(`/api/v1/attachments/${entityType}/${entityId}`, form, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qKey });
      toast.success(t('attachments.uploaded'));
    },
    onError: () => toast.error(t('common.toast.error')),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => axios.delete(`/api/v1/attachments/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qKey });
      toast.success(t('common.toast.deleted'));
    },
    onError: () => toast.error(t('common.toast.error')),
  });

  const handleDownload = async (id: number, filename: string) => {
    try {
      const { data } = await axios.get<{ url: string }>(`/api/v1/attachments/${id}/download`);
      const a = document.createElement('a');
      a.href = data.url;
      a.download = filename;
      a.click();
    } catch {
      toast.error(t('common.toast.error'));
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) uploadMutation.mutate(file);
    e.target.value = '';
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <span className="text-sm font-medium" style={{ color: 'var(--text-subtle)' }}>
          <Paperclip size={14} className="inline mr-1" />
          {t('attachments.title')} {data ? `(${data.length})` : ''}
        </span>
        {!readOnly && (
          <>
            <Button variant="outline" size="sm" onClick={() => fileRef.current?.click()}
              disabled={uploadMutation.isPending}>
              {uploadMutation.isPending ? t('common.loading') : t('attachments.upload')}
            </Button>
            <input ref={fileRef} type="file" className="hidden" onChange={handleFileChange} />
          </>
        )}
      </div>

      {isLoading && <Skeleton className="h-12 w-full" />}

      {data && data.length === 0 && (
        <p className="text-sm" style={{ color: 'var(--text-subtlest)' }}>{t('attachments.empty')}</p>
      )}

      {data && data.length > 0 && (
        <ul className="space-y-1.5">
          {data.map(a => (
            <li key={a.id} className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm"
              style={{ background: 'var(--surface-sunken)', border: '1px solid var(--border-color)' }}>
              <Paperclip size={13} style={{ color: 'var(--text-subtlest)', flexShrink: 0 }} />
              <span className="flex-1 truncate" style={{ color: 'var(--text)' }}>{a.filename}</span>
              <span className="text-xs shrink-0" style={{ color: 'var(--text-subtlest)' }}>
                {fmtSize(a.size_bytes)}
              </span>
              <button onClick={() => handleDownload(a.id, a.filename)}
                className="p-1 rounded hover:bg-[var(--surface-hover)]"
                title={t('attachments.download')}>
                <Download size={13} style={{ color: 'var(--text-subtle)' }} />
              </button>
              {!readOnly && (
                <button onClick={() => deleteMutation.mutate(a.id)}
                  className="p-1 rounded hover:bg-[var(--surface-hover)]"
                  title={t('common.delete')}>
                  <Trash2 size={13} style={{ color: 'var(--st-red-tx)' }} />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
