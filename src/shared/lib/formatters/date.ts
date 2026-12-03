export const SYSTEM_TIMEZONE = Intl.DateTimeFormat().resolvedOptions().timeZone;

export const DATE_FORMATTER = new Intl.DateTimeFormat('es-PE', {
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  timeZone: SYSTEM_TIMEZONE
});

export function formatDate(date: Date | string | null): string {
  if (date === null) return '';

  // new Date('YYYY-MM-DD') reads UTC and can shift the day, so parse it as a local date.
  if (typeof date === 'string') {
    const match = date.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (match) {
      const [, year, month, day] = match;
      const dateObj = new Date(parseInt(year), parseInt(month) - 1, parseInt(day));
      return DATE_FORMATTER.format(dateObj);
    }
  }

  const dateObj = typeof date === 'string' ? new Date(date) : date;

  return DATE_FORMATTER.format(dateObj);
}

export function getCurrentDate(): Date {
  return new Date();
}

export function getCurrentTimestamp(): string {
  return new Date().toISOString();
}

export function formatDateTime(date: Date | string | null): string {
  if (date === null) return '';

  const dateObj = typeof date === 'string' ? new Date(date) : date;

  const dateTimeFormatter = new Intl.DateTimeFormat('es-PE', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
    timeZone: SYSTEM_TIMEZONE
  });

  return dateTimeFormatter.format(dateObj);
}
