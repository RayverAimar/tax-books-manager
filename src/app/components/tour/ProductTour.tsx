import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { MousePointerClick, X } from 'lucide-react';
import { Button } from '@/shared/components/ui/button';
import { cn } from '@/shared/lib/utils';
import type { TourSide, TourStep } from './tour-steps';

interface ProductTourProps {
  steps: readonly TourStep[];
  onClose: () => void;
  onStepChange?: (step: TourStep) => void;
}

interface Rect {
  top: number;
  left: number;
  width: number;
  height: number;
}

interface Layout {
  hole: Rect | null;
  card: { top: number; left: number };
}

const PAD = 6;
const GAP = 12;
const CARD_WIDTH = 320;
const MARGIN = 12;

function findTarget(name: string): HTMLElement | null {
  for (const el of document.querySelectorAll<HTMLElement>(`[data-tour="${name}"]`)) {
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) return el;
  }
  return null;
}

function cardPosition(hole: Rect | null, side: TourSide, height: number): { top: number; left: number } {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  if (!hole) return { top: (vh - height) / 2, left: (vw - CARD_WIDTH) / 2 };
  const fits: Record<TourSide, boolean> = {
    right: hole.left + hole.width + GAP + CARD_WIDTH <= vw - MARGIN,
    left: hole.left - GAP - CARD_WIDTH >= MARGIN,
    bottom: hole.top + hole.height + GAP + height <= vh - MARGIN,
    top: hole.top - GAP - height >= MARGIN
  };
  const chosen = ([side, 'bottom', 'right', 'left', 'top'] as TourSide[]).find((s) => fits[s]) ?? side;
  const horizontal = chosen === 'right' || chosen === 'left';
  const top = horizontal
    ? hole.top + hole.height / 2 - height / 2
    : chosen === 'bottom'
      ? hole.top + hole.height + GAP
      : hole.top - GAP - height;
  const left = horizontal
    ? chosen === 'right'
      ? hole.left + hole.width + GAP
      : hole.left - GAP - CARD_WIDTH
    : hole.left + hole.width / 2 - CARD_WIDTH / 2;
  return {
    top: Math.min(Math.max(top, MARGIN), vh - height - MARGIN),
    left: Math.min(Math.max(left, MARGIN), vw - CARD_WIDTH - MARGIN)
  };
}

/** Guided tour over the current page: spotlights one element per step. */
export function ProductTour({ steps, onClose, onStepChange }: ProductTourProps) {
  // Steps whose element is missing (empty book, narrow window) are dropped up front, so the count never jumps.
  const [available] = useState(() => steps.filter((s) => !s.target || findTarget(s.target)));
  const [index, setIndex] = useState(0);
  const [layout, setLayout] = useState<Layout | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  const step = available[index];
  const isLast = index === available.length - 1;
  const interactive = Boolean(step?.advanceOn);

  const go = useCallback(
    (delta: 1 | -1) => {
      const next = index + delta;
      if (next < 0) return;
      if (next >= available.length) onClose();
      else setIndex(next);
    },
    [index, available.length, onClose]
  );

  const measure = useCallback(
    (scroll: boolean) => {
      if (!step || !cardRef.current) return;
      const el = step.target ? findTarget(step.target) : null;
      if (el && scroll) el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      const r = el?.getBoundingClientRect();
      const hole = r
        ? { top: r.top - PAD, left: r.left - PAD, width: r.width + PAD * 2, height: r.height + PAD * 2 }
        : null;
      setLayout({ hole, card: cardPosition(hole, step.side ?? 'bottom', cardRef.current.offsetHeight) });
    },
    [step]
  );

  // Before paint, so the card never shows at the previous step's position.
  useLayoutEffect(() => measure(true), [measure]);

  // Follow the element if the page moves under it (data finishing to load, panels sliding, resize).
  useEffect(() => {
    const onChange = () => measure(false);
    const observer = new ResizeObserver(onChange);
    observer.observe(document.body);
    const el = step?.target ? findTarget(step.target) : null;
    if (el) observer.observe(el);
    window.addEventListener('scroll', onChange, true);
    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', onChange, true);
    };
  }, [measure, step]);

  useEffect(() => {
    nextRef.current?.focus({ preventScroll: true });
    if (step) onStepChange?.(step);
  }, [step, onStepChange]);

  // A click step moves on after the user's own click, once its effect (e.g. a scroll) has played.
  useEffect(() => {
    if (step?.advanceOn !== 'click' || !step.target) return;
    const el = findTarget(step.target);
    if (!el) return;
    let timer = 0;
    const onClick = () => {
      timer = window.setTimeout(() => go(1), 450);
    };
    el.addEventListener('click', onClick);
    return () => {
      el.removeEventListener('click', onClick);
      window.clearTimeout(timer);
    };
  }, [step, go]);

  useEffect(() => {
    if (available.length === 0) onClose();
  }, [available.length, onClose]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowRight' && !interactive) go(1);
      else if (e.key === 'ArrowLeft') go(-1);
      else return;
      e.preventDefault();
      e.stopPropagation();
    };
    // Capture phase so the app's own shortcuts don't fire underneath the tour.
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [go, onClose, interactive]);

  if (!step) return null;
  const hole = layout?.hole;
  const titleId = `tour-title-${index}`;

  return createPortal(
    <div
      className="pointer-events-none fixed inset-0 z-[100] duration-150 animate-in fade-in-0 motion-reduce:animate-none"
    >
      {hole ? (
        <>
          <div
            aria-hidden
            className="absolute rounded-[10px] ring-2 ring-primary transition-[top,left,width,height] duration-200
              ease-[cubic-bezier(0.2,0,0,1)] motion-reduce:transition-none"
            style={{ ...hole, boxShadow: '0 0 0 9999px rgb(10 10 14 / 0.45)' }}
          />
          {/* Clicks outside the spotlight are blocked; inside it only interactive steps let them through. */}
          <div aria-hidden className="pointer-events-auto absolute inset-x-0 top-0" style={{ height: hole.top }} />
          <div
            aria-hidden
            className="pointer-events-auto absolute inset-x-0 bottom-0"
            style={{ top: hole.top + hole.height }}
          />
          <div
            aria-hidden
            className="pointer-events-auto absolute left-0"
            style={{ top: hole.top, height: hole.height, width: hole.left }}
          />
          <div
            aria-hidden
            className="pointer-events-auto absolute right-0"
            style={{ top: hole.top, height: hole.height, left: hole.left + hole.width }}
          />
          {!interactive && <div aria-hidden className="pointer-events-auto absolute" style={hole} />}
        </>
      ) : (
        <div aria-hidden className="pointer-events-auto absolute inset-0 bg-[rgb(10_10_14/0.45)]" />
      )}
      <div
        key={index}
        ref={cardRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={cn(
          'pointer-events-auto absolute rounded-sheet border bg-popover p-4 text-popover-foreground shadow-float',
          'duration-150 animate-in fade-in-0 zoom-in-[0.98] motion-reduce:animate-none',
          !layout && 'invisible'
        )}
        style={{ ...layout?.card, width: CARD_WIDTH }}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar tutorial"
          className="absolute right-2.5 top-2.5 rounded-item p-1 text-muted-foreground hover:bg-muted
            hover:text-foreground"
        >
          <X className="h-3.5 w-3.5" />
        </button>
        {available.length > 1 && (
          <p className="text-2xs font-medium text-muted-foreground">
            {index + 1} de {available.length}
          </p>
        )}
        <h2 id={titleId} className="mt-1 pr-6 text-base font-semibold leading-snug">
          {step.title}
        </h2>
        <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{step.body}</p>
        <div className="mt-4 flex items-center justify-end gap-2">
          {interactive && (
            <span className="mr-auto flex items-center gap-1.5 text-xs font-medium text-primary">
              <MousePointerClick className="h-3.5 w-3.5" />
              Haz clic en lo resaltado
            </span>
          )}
          {index === 0 ? (
            <Button variant="ghost" size="sm" onClick={onClose}>
              Saltar
            </Button>
          ) : (
            <Button variant="outline" size="sm" onClick={() => go(-1)}>
              Atrás
            </Button>
          )}
          {!interactive && (
            <Button ref={nextRef} size="sm" onClick={() => go(1)}>
              {isLast ? 'Listo' : 'Siguiente'}
            </Button>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
