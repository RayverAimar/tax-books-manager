const COUNT = new Intl.NumberFormat('en-US');
const AMOUNT = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const formatCount = (value: number) => COUNT.format(value);
export const formatAmount = (value: number) => AMOUNT.format(value);
export const formatSoles = (value: number) => `S/ ${AMOUNT.format(value)}`;

export const isMac = typeof navigator !== 'undefined' && /Mac/.test(navigator.platform);
export const MOD = isMac ? '⌘' : 'Ctrl+';

const KEY_NAMES: Record<string, string> = { '⌫': 'Retroceso', '↵': 'Enter' };

export function formatShortcut(key: string, { shift = false, alt = false } = {}): string {
  if (isMac) return `${shift ? '⇧' : ''}${alt ? '⌥' : ''}⌘${key}`;
  return ['Ctrl', shift && 'Shift', alt && 'Alt', KEY_NAMES[key] ?? key].filter(Boolean).join('+');
}
