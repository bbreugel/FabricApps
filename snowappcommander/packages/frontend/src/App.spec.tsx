//-----------------------------------------------------------------------
// <copyright company="Microsoft Corporation">
//        Copyright (c) Microsoft Corporation.  All rights reserved.
//        Licensed under the MIT license. See LICENSE file in the project root for full license information.
// </copyright>
//-----------------------------------------------------------------------

import { fireEvent, render } from '@testing-library/react';
import { describe, it, expect } from 'vitest';

import App from '@/App';

describe('App', () => {
  it('shows the three-step live conditions, choices and verdict flow', () => {
    const { getByRole, getByText, queryByText } = render(<App />);

    expect(
      getByRole('heading', { name: 'Should you work from home today?' }),
    ).toBeInTheDocument();
    expect(getByRole('button', { name: /CHECK MY DAY/i })).toBeInTheDocument();
    expect(getByRole('heading', { name: 'Your plans, your call' })).toBeInTheDocument();
    expect(getByRole('heading', { name: 'The verdict' })).toBeInTheDocument();
    expect(getByText('1 · LIVE CONDITIONS')).toBeInTheDocument();
    expect(getByText('Tell me about today')).toBeInTheDocument();
    expect(getByRole('region', { name: "Today's ingredients" })).toBeInTheDocument();
    expect(getByRole('button', { name: 'Home' })).toBeInTheDocument();
    expect(getByRole('button', { name: 'Either' })).toBeInTheDocument();
    expect(getByRole('button', { name: 'Team' })).toBeInTheDocument();
    expect(getByRole('button', { name: 'No reason' })).toBeInTheDocument();
    expect(getByRole('slider', { name: 'Office importance' })).toHaveValue('3');
    expect(getByText(/Traffic from NDW/)).toBeInTheDocument();
    expect(getByRole('heading', { name: 'Home to office' })).toBeInTheDocument();
    expect(getByText(/Illustrative commute, not a mapped route/)).toBeInTheDocument();
    expect(getByRole('button', { name: '10–25 km' })).toBeInTheDocument();
    expect(getByRole('button', { name: '50+ km' })).toBeInTheDocument();
    expect(queryByText(/Tomorrow looking better\?/)).not.toBeInTheDocument();
    expect(queryByText('Home postcode or address')).not.toBeInTheDocument();
    expect(queryByText('Office location')).not.toBeInTheDocument();
    expect(queryByText('Google Maps')).not.toBeInTheDocument();
  });

  it('updates the selectable workday choices and importance slider', () => {
    const { getByRole, getByText } = render(<App />);
    const homeChoice = getByRole('button', { name: 'Home' });
    const officeChoice = getByRole('button', { name: 'Office' });
    const slider = getByRole('slider', { name: 'Office importance' });

    fireEvent.click(homeChoice);
    expect(homeChoice).toHaveAttribute('aria-pressed', 'true');
    expect(officeChoice).toHaveAttribute('aria-pressed', 'false');

    fireEvent.change(slider, { target: { value: '5' } });
    expect(slider).toHaveValue('5');
    expect(getByText('5/5')).toBeInTheDocument();

    const longCommute = getByRole('button', { name: '50+ km' });
    fireEvent.click(longCommute);
    expect(longCommute).toHaveAttribute('aria-pressed', 'true');
  });
});
