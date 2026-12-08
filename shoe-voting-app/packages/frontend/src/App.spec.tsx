//-----------------------------------------------------------------------
// <copyright company="Microsoft Corporation">
//        Copyright (c) Microsoft Corporation.  All rights reserved.
//        Licensed under the MIT license. See LICENSE file in the project root for full license information.
// </copyright>
//-----------------------------------------------------------------------

import { render, screen, waitFor } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';

const emptyQuery = {
  first: () => emptyQuery,
  after: () => emptyQuery,
  executePaginated: async () => ({
    items: [],
    hasNextPage: false,
  }),
};

vi.mock('@/hooks/auth.context', () => ({
  useAuth: () => ({
    session: { user: { id: 'test-participant' } },
  }),
}));

vi.mock('@/hooks/theme.context', () => ({
  useTheme: () => ({ isDark: false, toggleTheme: vi.fn() }),
}));

vi.mock('@/lib/rayfin-client', () => ({
  getRayfinClient: async () => ({
    data: {
      ShoeDesign: { select: () => emptyQuery },
      ShoeRating: { select: () => emptyQuery },
      DesignSurvey: { select: () => emptyQuery },
    },
  }),
}));

vi.mock('./Welcome.activity', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./Welcome.activity')>();
  return { ...actual, useSourceActivity: () => null };
});

import App from '@/App';

describe('App', () => {
  it('renders without throwing', () => {
    expect(() => render(<App />)).not.toThrow();
  });

  it('shows the attached shoe gallery after data loads', async () => {
    render(<App />);
    expect(
      await screen.findByRole('heading', {
        name: 'Every vote moves the design forward.',
      })
    ).toBeVisible();
    await waitFor(() => {
      expect(screen.getByText('Entry 01 · Teal current')).toBeVisible();
      expect(screen.getByText('Entry 06 · Data pathways')).toBeVisible();
      expect(screen.getByText('Entry 07 · Green and white')).toBeVisible();
      expect(screen.getByText('Entry 08 · Data step')).toBeVisible();
      expect(screen.getByText('Entry 09 · Green mosaic')).toBeVisible();
    });
  });
});
