import { useEffect, useState } from 'react';

export interface JobStreamState {
  status: string | null;
  started_at: string | null;
  completed_at: string | null;
  done: boolean;
}

const TERMINAL = new Set(['success', 'failed', 'cancelled']);

export function useJobStream(jobId: number, initialStatus: string) {
  const [state, setState] = useState<JobStreamState>({
    status: initialStatus,
    started_at: null,
    completed_at: null,
    done: TERMINAL.has(initialStatus),
  });

  useEffect(() => {
    if (TERMINAL.has(initialStatus)) return;

    const es = new EventSource(`/api/v1/jobs/${jobId}/stream`);

    es.onmessage = (e) => {
      try {
        const data = JSON.parse(e.data) as {
          status: string;
          started_at: string | null;
          completed_at: string | null;
          error?: string;
        };
        if (data.error) { es.close(); return; }
        setState({
          status: data.status,
          started_at: data.started_at,
          completed_at: data.completed_at,
          done: TERMINAL.has(data.status),
        });
        if (TERMINAL.has(data.status)) es.close();
      } catch { /* ignore parse errors */ }
    };

    es.onerror = () => es.close();
    return () => es.close();
  }, [jobId, initialStatus]);

  return state;
}
