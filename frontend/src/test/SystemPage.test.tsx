import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { vi } from 'vitest';

vi.mock('../features/system/api', () => ({
  getSystemInfo: vi.fn().mockResolvedValue({
    app_name: 'Scaffolding Gestionale',
    app_version: '0.1.0',
    python_version: '3.12.0',
    environment: 'test',
    db_status: 'ok',
    redis_status: 'ok',
    workers: [{ worker_name: 'celery@test', queues: ['default', 'emails'] }],
    workers_count: 1,
    uptime_seconds: 120,
    uptime_human: '2m',
  }),
}));

import SystemPage from '../features/system/SystemPage';

function wrapper({ children }: { children: React.ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

describe('SystemPage', () => {
  it('renders without crashing', () => {
    render(<SystemPage />, { wrapper });
  });

  it('shows system info after loading', async () => {
    render(<SystemPage />, { wrapper });
    await waitFor(() => {
      expect(screen.getByText('0.1.0')).toBeInTheDocument();
    });
    expect(screen.getByText('test')).toBeInTheDocument();
    expect(screen.getByText('celery@test')).toBeInTheDocument();
  });
});
