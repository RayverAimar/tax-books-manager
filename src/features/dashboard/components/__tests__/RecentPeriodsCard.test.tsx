import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { RecentPeriodsCard } from '../RecentPeriodsCard';
import type { AvailablePeriod } from '@/core/domain/entities/period.entity';

const period = (code: string, extra: Partial<AvailablePeriod> = {}): AvailablePeriod => ({
  code,
  label: code,
  year: Number(code.slice(0, 4)),
  month: Number(code.slice(4)),
  hasData: true,
  recordCount: 10,
  ...extra
});

describe('RecentPeriodsCard', () => {
  it('lista los últimos 4 periodos con datos por libro', () => {
    const sales = ['202511', '202510', '202509', '202508', '202507'].map((c) => period(c));
    render(<RecentPeriodsCard periods={{ sales, purchases: [] }} onPeriodClick={vi.fn()} />);
    expect(screen.getByText('Noviembre 2025')).toBeInTheDocument();
    expect(screen.getByText('Agosto 2025')).toBeInTheDocument();
    expect(screen.queryByText('Julio 2025')).not.toBeInTheDocument();
    expect(screen.getByText('Sin periodos con datos')).toBeInTheDocument();
  });

  it('muestra el estado declarado y navega al periodo del libro', () => {
    const onPeriodClick = vi.fn();
    render(
      <RecentPeriodsCard
        periods={{ sales: [], purchases: [period('202510', { declared: true }), period('202509', { hasData: false })] }}
        onPeriodClick={onPeriodClick}
      />
    );
    expect(screen.getByText('Declarado')).toBeInTheDocument();
    expect(screen.queryByText('Septiembre 2025')).not.toBeInTheDocument();
    fireEvent.click(screen.getByText('Octubre 2025'));
    expect(onPeriodClick).toHaveBeenCalledWith('202510', 'purchases');
  });
});
