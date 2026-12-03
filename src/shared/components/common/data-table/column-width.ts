import type { InvoiceField } from './invoice-fields';

const FONT_STACK = "-apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Segoe UI Variable Text', 'Segoe UI', system-ui";
const HEADER_FONT = `600 11px ${FONT_STACK}`;
const CELL_FONT = `13px ${FONT_STACK}`;
const TOTAL_FONT = `600 13px ${FONT_STACK}`;
const CELL_PADDING = 18;
const SORT_ICON = 18;
const TABULAR_SLACK = 6;
const MAX_WIDTH = 260;

let context: CanvasRenderingContext2D | null | undefined;

function measure(text: string, font: string): number {
  if (context === undefined) {
    context = typeof document === 'undefined' ? null : document.createElement('canvas').getContext('2d');
  }
  if (!context) return text.length * (font === HEADER_FONT ? 6.6 : 7.6);
  context.font = font;
  return context.measureText(text).width;
}

// The title wraps to two lines; the width is that of the longest line of the best split.
function headerWidth(label: string): number {
  const words = label.split(' ');
  if (words.length === 1) return measure(label, HEADER_FONT);
  let best = Infinity;
  for (let cut = 1; cut < words.length; cut++) {
    const first = measure(words.slice(0, cut).join(' '), HEADER_FONT);
    const second = measure(words.slice(cut).join(' '), HEADER_FONT);
    best = Math.min(best, Math.max(first, second));
  }
  return best;
}

export function fitColumnWidth(field: InvoiceField, widestContent: string): number {
  const header = headerWidth(field.label) + SORT_ICON;
  // Amounts also carry the footer total, bold with tabular figures (slightly wider).
  const content =
    field.dataType === 'float' ? measure(widestContent, TOTAL_FONT) + TABULAR_SLACK : measure(widestContent, CELL_FONT);
  return Math.min(MAX_WIDTH, Math.ceil(Math.max(header, content) + CELL_PADDING));
}

export function widestContentOf(field: InvoiceField, samples: Record<string, string>): string {
  if (field.field in samples) return samples[field.field];
  switch (field.dataType) {
    case 'date':
      return '00/00/0000';
    case 'float':
      return '999,999,999.99';
    case 'integer':
      return '999999';
    default:
      return 'XXXXXXXXXX';
  }
}
