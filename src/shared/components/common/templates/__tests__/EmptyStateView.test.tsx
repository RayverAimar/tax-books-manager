import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Calendar } from 'lucide-react';
import { EmptyStateView } from '../EmptyStateView';

describe('EmptyStateView', () => {
  it('muestra título, descripción y acciones', () => {
    render(
      <EmptyStateView icon={Calendar} title="Selecciona un periodo" description="Usa el selector">
        <button type="button">Importar CSV</button>
      </EmptyStateView>
    );
    expect(screen.getByText('Selecciona un periodo')).toBeInTheDocument();
    expect(screen.getByText('Usa el selector')).toBeInTheDocument();
    expect(screen.getByText('Importar CSV')).toBeInTheDocument();
  });
});
