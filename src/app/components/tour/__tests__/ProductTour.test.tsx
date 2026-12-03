import { describe, it, expect, vi, afterEach } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { ProductTour } from '../ProductTour';
import type { TourStep } from '../tour-steps';

const targets: HTMLElement[] = [];

function addTarget(name: string) {
  const el = document.createElement('button');
  el.dataset.tour = name;
  el.getBoundingClientRect = () => ({ top: 10, left: 10, width: 80, height: 24 }) as DOMRect;
  document.body.appendChild(el);
  targets.push(el);
  return el;
}

afterEach(() => {
  vi.useRealTimers();
  targets.splice(0).forEach((el) => el.remove());
});

describe('ProductTour', () => {
  it('descarta desde el inicio los pasos cuyo elemento no está en la página', () => {
    const onClose = vi.fn();
    const steps: TourStep[] = [
      { title: 'Bienvenida', body: 'Primer paso' },
      { target: 'missing', title: 'Sin destino', body: 'No existe' },
      { title: 'Final', body: 'Último paso' }
    ];
    render(<ProductTour steps={steps} onClose={onClose} />);
    expect(screen.getByText('1 de 2')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Siguiente' }));
    expect(screen.getByRole('dialog', { name: 'Final' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Listo' }));
    expect(onClose).toHaveBeenCalled();
  });

  it('un paso de clic solo avanza cuando el usuario hace clic en lo resaltado', () => {
    vi.useFakeTimers();
    const target = addTarget('key-columns');
    const steps: TourStep[] = [
      { target: 'key-columns', advanceOn: 'click', title: 'Columnas', body: 'Haz clic' },
      { title: 'Después', body: 'Siguiente paso' }
    ];
    render(<ProductTour steps={steps} onClose={vi.fn()} />);
    expect(screen.queryByRole('button', { name: 'Siguiente' })).not.toBeInTheDocument();

    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(screen.getByRole('dialog', { name: 'Columnas' })).toBeInTheDocument();

    fireEvent.click(target);
    act(() => {
      vi.advanceTimersByTime(500);
    });
    expect(screen.getByRole('dialog', { name: 'Después' })).toBeInTheDocument();
  });

  it('Escape cierra el tutorial', () => {
    const onClose = vi.fn();
    render(<ProductTour steps={[{ title: 'Uno', body: 'Paso' }]} onClose={onClose} />);
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalled();
  });
});
