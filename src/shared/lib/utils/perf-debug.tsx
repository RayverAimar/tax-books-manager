import { Profiler, type ReactNode } from 'react';

/**
 * DEV-only performance instrumentation. From the DevTools console:
 *
 *   __perfDebug.enable()   // start recording
 *   __perfDebug.reset()    // clear the buffer, right before reproducing the action
 *   __perfDebug.flush()    // print summary: long tasks, renders per component, measures
 *   __perfDebug.disable()
 *
 * Captures long tasks (>50ms, PerformanceObserver), renders per component (React Profiler)
 * and named measures (__perfDebug.mark / measureSync). Gated by `import.meta.env.DEV`.
 */

interface LongTaskEntry {
  start: number;
  duration: number;
}

interface MeasureEntry {
  name: string;
  duration: number;
  ts: number;
}

interface RenderAgg {
  count: number;
  totalActual: number;
  totalBase: number;
  maxActual: number;
}

const state = {
  enabled: false,
  observer: null as PerformanceObserver | null,
  longTasks: [] as LongTaskEntry[],
  measures: [] as MeasureEntry[],
  renders: new Map<string, RenderAgg>()
};

export function isEnabled(): boolean {
  return state.enabled;
}

export function enable(): void {
  if (state.enabled) return;
  state.enabled = true;

  try {
    state.observer = new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        if (entry.entryType === 'longtask') {
          state.longTasks.push({ start: entry.startTime, duration: entry.duration });
        }
      }
    });
    state.observer.observe({ entryTypes: ['longtask'] });
  } catch {
    // WebKit does not always support longtask; renders and measures still work.
    console.warn('[perf-debug] PerformanceObserver longtask no disponible — renders/measures sí.');
  }

  console.log('[perf-debug] habilitado. Reproduce la acción y luego __perfDebug.flush().');
}

export function disable(): void {
  if (!state.enabled) return;
  state.observer?.disconnect();
  state.observer = null;
  state.enabled = false;
  console.log('[perf-debug] deshabilitado.');
}

export function reset(): void {
  state.longTasks = [];
  state.measures = [];
  state.renders.clear();
  console.log('[perf-debug] buffer limpio.');
}

export function mark(name: string): void {
  if (!state.enabled) return;
  try {
    performance.mark(name);
  } catch {
    // ignore
  }
}

export function measureSync<T>(name: string, fn: () => T): T {
  if (!state.enabled) return fn();
  const start = performance.now();
  try {
    return fn();
  } finally {
    state.measures.push({ name, duration: performance.now() - start, ts: start });
  }
}

/** `<Profiler onRender>` callback; records only when enabled. */
export function recordRender(
  id: string,
  phase: 'mount' | 'update' | 'nested-update',
  actualDuration: number,
  baseDuration: number
): void {
  if (!state.enabled) return;
  const existing = state.renders.get(id) ?? { count: 0, totalActual: 0, totalBase: 0, maxActual: 0 };
  existing.count++;
  existing.totalActual += actualDuration;
  existing.totalBase += baseDuration;
  if (actualDuration > existing.maxActual) existing.maxActual = actualDuration;
  state.renders.set(id, existing);
  // phase is not accumulated: mixing mount and update in one row keeps the output readable
  void phase;
}

export function flush(): void {
  console.group('[perf-debug] summary');

  console.log('\n• Long tasks (>50ms bloqueando main thread):');
  if (state.longTasks.length === 0) {
    console.log('  (ninguno detectado)');
  } else {
    console.table(
      state.longTasks.map((t) => ({
        'start (ms)': t.start.toFixed(1),
        'duration (ms)': t.duration.toFixed(1)
      }))
    );
    const total = state.longTasks.reduce((s, t) => s + t.duration, 0);
    console.log(`  total bloqueado: ${total.toFixed(1)} ms en ${state.longTasks.length} tareas`);
  }

  console.log('\n• Measures con nombre:');
  if (state.measures.length === 0) {
    console.log('  (ninguno)');
  } else {
    console.table(
      state.measures.map((m) => ({
        name: m.name,
        'duration (ms)': m.duration.toFixed(2),
        'ts (ms)': m.ts.toFixed(1)
      }))
    );
  }

  console.log('\n• Renders por componente (React Profiler):');
  if (state.renders.size === 0) {
    console.log('  (sin datos — ¿reproducir luego de enable+reset?)');
  } else {
    const rows = Array.from(state.renders.entries())
      .map(([id, r]) => ({
        component: id,
        renders: r.count,
        'total actual (ms)': r.totalActual.toFixed(1),
        'avg actual (ms)': (r.totalActual / r.count).toFixed(2),
        'max actual (ms)': r.maxActual.toFixed(1)
      }))
      .sort((a, b) => parseFloat(b['total actual (ms)']) - parseFloat(a['total actual (ms)']));
    console.table(rows);
  }

  console.groupEnd();
}

/** React.Profiler wrapper mounted only in dev; in prod it returns children directly, with zero overhead. */
export function DevProfiler({ id, children }: { id: string; children: ReactNode }) {
  if (!import.meta.env.DEV) return <>{children}</>;
  return (
    <Profiler id={id} onRender={recordRender}>
      {children}
    </Profiler>
  );
}

if (import.meta.env.DEV && typeof window !== 'undefined') {
  (window as unknown as Record<string, unknown>).__perfDebug = {
    enable,
    disable,
    reset,
    flush,
    mark,
    measureSync,
    isEnabled
  };
}
