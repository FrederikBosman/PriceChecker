import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import type { PackUnit } from '../lib/convert';
import { PackHelper } from './PackHelper';

function Harness({ rate, tax = 0 }: { rate: number | null; tax?: number }) {
  const [unit, setUnit] = useState<PackUnit>('oz');
  return <PackHelper rate={rate} taxPercent={tax} unit={unit} onUnitChange={setUnit} />;
}

describe('PackHelper', () => {
  it('$4.99 for 12 oz → rand total and per kg', async () => {
    const user = userEvent.setup();
    render(<Harness rate={16.5} />);
    await user.click(screen.getByText('Price for a pack'));
    await user.type(screen.getByLabelText('Pack price'), '4.99');
    await user.type(screen.getByLabelText('Pack size'), '12');

    const result = screen.getByTestId('pack-result');
    expect(result).toHaveTextContent('R 82.34 total');
    expect(result).toHaveTextContent('R 242.02 per kg');

    await user.click(screen.getByRole('button', { name: 'count' }));
    expect(result).toHaveTextContent('R 6.86 per item');
  });

  it('includes tax when set', async () => {
    const user = userEvent.setup();
    render(<Harness rate={16.5} tax={8} />);
    await user.click(screen.getByText('Price for a pack'));
    await user.type(screen.getByLabelText('Pack price'), '10');
    await user.type(screen.getByLabelText('Pack size'), '1');
    await user.click(screen.getByRole('button', { name: 'gal' }));
    expect(screen.getByTestId('pack-result')).toHaveTextContent('R 178.20 total · incl. 8% tax');
  });

  it('asks for a rate when there is none', async () => {
    render(<Harness rate={null} />);
    expect(screen.getByTestId('pack-result')).toHaveTextContent('Needs an exchange rate.');
  });
});
