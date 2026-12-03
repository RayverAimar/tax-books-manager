import { useEffect, useRef } from 'react';
import { isMac } from '@/shared/components/shell/format';

interface ShortcutOptions {
  shift?: boolean;
  alt?: boolean;
  enabled?: boolean;
  /** Skipped while typing in a field (e.g. ⌘⌫ deletes the line). */
  ignoreInInputs?: boolean;
}

const isEditable = (target: EventTarget | null) =>
  target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));

/** ⌘/Ctrl + key, matched by `code` so ⌥ does not change the letter. */
export function useShortcut(code: string, handler: () => void, options: ShortcutOptions = {}) {
  const { shift = false, alt = false, enabled = true, ignoreInInputs = false } = options;
  const handlerRef = useRef(handler);
  useEffect(() => {
    handlerRef.current = handler;
  }, [handler]);

  useEffect(() => {
    if (!enabled) return;
    const onKey = (e: KeyboardEvent) => {
      const mod = isMac ? e.metaKey : e.ctrlKey;
      if (!mod || e.shiftKey !== shift || e.altKey !== alt || e.code !== code) return;
      if (ignoreInInputs && isEditable(e.target)) return;
      if (document.querySelector('[role="dialog"], [role="alertdialog"]')) return;
      e.preventDefault();
      handlerRef.current();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [code, shift, alt, enabled, ignoreInInputs]);
}
