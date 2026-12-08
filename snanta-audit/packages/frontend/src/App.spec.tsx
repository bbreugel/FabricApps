import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { AuditSnapshot } from './lib/audit-data';

const { loadAuditSnapshot } = vi.hoisted(() => ({
  loadAuditSnapshot: vi.fn(),
}));

vi.mock('./lib/audit-data', () => ({ loadAuditSnapshot }));

import App from '@/App';

const snapshot: AuditSnapshot = {
  items: [
    {
      id: 41,
      name: 'PL_Load_BestuurlijkGoedgekeurd',
      type: 'DataPipeline',
      workspace: 'VRBZO-Benito',
      owner: 'MingSmallegange',
      score: 95,
      verdict: 'nice',
      riskByChristmas: 4,
      signals: [
        {
          code: 'undocumented',
          penalty: -5,
          evidence: 'No description',
          verdict: "New colleagues can't tell what this is for.",
        },
      ],
    },
    {
      id: 42,
      name: 'dp_main',
      type: 'DataPipeline',
      workspace: 'VRBZO-Benito',
      owner: 'MingSmallegange',
      score: 31,
      verdict: 'naughty',
      riskByChristmas: 82,
      signals: [
        {
          code: 'failedRun',
          penalty: -30,
          evidence: '4 failed pipeline runs in 7 days',
          verdict: "The overnight load broke four times this week.",
        },
      ],
    },
    {
      id: 43,
      name: 'Sales_Forecast',
      type: 'SemanticModel',
      workspace: 'Sales Operations',
      owner: 'Alex Owner',
      score: 72,
      verdict: 'thinIce',
      riskByChristmas: 35,
      signals: [],
    },
  ],
  fixSteps: [
    {
      signalCode: 'failedRun',
      stepOrder: 1,
      stepText: 'Add a retry and notify the pipeline owner.',
    },
  ],
  promises: [],
};

describe('App', () => {
  beforeEach(() => {
    loadAuditSnapshot.mockResolvedValue(snapshot);
  });

  it('renders the tenant-wide audit results', async () => {
    render(<App />);

    expect(await screen.findByText('PL_Load_BestuurlijkGoedgekeurd')).toBeVisible();
    expect(screen.getByText('dp_main')).toBeVisible();
    expect(screen.getByText('Tenant items’ average')).toBeVisible();
    expect(screen.getByRole('combobox', { name: 'Workspace' })).toHaveValue('');
    expect(screen.getByRole('img', { name: 'Santa Claus waving' })).toBeVisible();
  });

  it('shows Santa without a sleigh on The List page', async () => {
    render(<App />);
    await screen.findByText('dp_main');

    fireEvent.click(screen.getByRole('button', { name: /The List/ }));

    expect(screen.getByRole('img', { name: 'Santa Claus waving' })).toBeVisible();
    expect(screen.queryByRole('img', { name: /Santa riding his sleigh/ })).toBeNull();
  });

  it('opens the full list from the five-item ledger preview', async () => {
    render(<App />);
    await screen.findByText('dp_main');

    fireEvent.click(screen.getByRole('button', { name: 'See all 3 items' }));

    expect(
      screen.getByRole('button', { name: /The List/ })
    ).toHaveAttribute('aria-current', 'page');
    expect(screen.getByText(/3 shown/)).toBeVisible();
  });

  it('filters the list by workspace and keeps an all-workspaces choice', async () => {
    render(<App />);
    await screen.findByText('dp_main');

    fireEvent.click(screen.getByRole('button', { name: /The List/ }));
    fireEvent.change(screen.getByRole('combobox', { name: 'Workspace' }), {
      target: { value: 'Sales Operations' },
    });

    expect(screen.getByText('Sales_Forecast')).toBeVisible();
    expect(screen.queryByText('dp_main')).toBeNull();
    expect(screen.getByText(/1 shown/)).toBeVisible();
    expect(
      screen.getByRole('option', { name: 'All workspaces' })
    ).toBeInTheDocument();
  });

  it('shows all workspace rankings on the Sleigh Report by default', async () => {
    render(<App />);
    await screen.findByText('dp_main');
    fireEvent.click(screen.getByRole('button', { name: /Sleigh Report/ }));

    const watchlist = screen.getByRole('region', {
      name: 'Tenant workspace watchlist',
    });
    expect(watchlist).toHaveTextContent('VRBZO-Benito');
    expect(watchlist).toHaveTextContent('Sales Operations');
  });

  it('opens the evidence-to-verdict card for an audited item', async () => {
    render(<App />);
    await screen.findByText('dp_main');

    fireEvent.click(screen.getByRole('button', { name: /The List/ }));
    fireEvent.click(
      screen.getByRole('button', { name: /dp_main/ })
    );

    expect(await screen.findByText('4 failed pipeline runs in 7 days')).toBeVisible();
    expect(screen.getByText('The overnight load broke four times this week.')).toBeVisible();
    expect(screen.getByText('Add a retry and notify the pipeline owner.')).toBeVisible();
    expect(screen.getByText('Promise creation is paused')).toBeVisible();
  });

  it('shows Santa and his sleigh on the Sleigh Report page', async () => {
    render(<App />);
    await screen.findByText('dp_main');

    fireEvent.click(screen.getByRole('button', { name: /Sleigh Report/ }));

    expect(await screen.findByRole('img', {
      name: /Santa riding his sleigh across a snowy night/,
    })).toBeVisible();
    expect(screen.queryByRole('img', { name: 'Santa Claus waving' })).toBeNull();
  });

  it('shows an actionable error and retries the failed load', async () => {
    loadAuditSnapshot
      .mockRejectedValueOnce(new Error('Sensitive provider details'))
      .mockResolvedValueOnce(snapshot);

    render(<App />);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Check that you are signed in and have access to the audit database'
    );
    expect(screen.queryByText('Sensitive provider details')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await waitFor(() => {
      expect(screen.getByText('dp_main')).toBeVisible();
    });
  });
});
