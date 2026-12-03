import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { InvoiceCard } from '../InvoiceCard';

describe('InvoiceCard', () => {
  it('muestra título, descripción y cantidad de registros', () => {
    render(
      <InvoiceCard
        type="sales"
        title="Registro de Ventas"
        description="emitidos"
        recordCount={42000}
        onOpen={vi.fn()}
      />
    );
    expect(screen.getByText('Registro de Ventas')).toBeInTheDocument();
    expect(screen.getByText('emitidos')).toBeInTheDocument();
    expect(screen.getByText('42,000')).toBeInTheDocument();
  });

  it('Abrir llama a onOpen', () => {
    const onOpen = vi.fn();
    render(<InvoiceCard type="purchases" title="X" description="d" recordCount={0} onOpen={onOpen} />);
    fireEvent.click(screen.getByRole('button', { name: /Abrir/ }));
    expect(onOpen).toHaveBeenCalled();
  });
});
