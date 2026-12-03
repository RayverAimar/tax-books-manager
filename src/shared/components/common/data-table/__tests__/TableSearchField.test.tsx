import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, render, screen, fireEvent } from '@testing-library/react';
import { TableSearchField } from '../TableSearchField';

describe('TableSearchField', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('consulta tras 300 ms sin teclear', () => {
    const onChange = vi.fn();
    render(<TableSearchField value="" onChange={onChange} />);
    fireEvent.change(screen.getByLabelText('Buscar en la tabla'), { target: { value: 'abc' } });
    expect(onChange).not.toHaveBeenCalledWith('abc');
    act(() => {
      vi.advanceTimersByTime(350);
    });
    expect(onChange).toHaveBeenCalledWith('abc');
  });

  it('limpiar vacía la búsqueda de inmediato', () => {
    const onChange = vi.fn();
    render(<TableSearchField value="x" onChange={onChange} />);
    fireEvent.click(screen.getByLabelText('Limpiar búsqueda'));
    expect(onChange).toHaveBeenCalledWith('');
  });
});
