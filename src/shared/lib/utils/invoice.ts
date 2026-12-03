let tempIdCounter = -1;

/** Negative IDs avoid collisions with SQLite AUTOINCREMENT positives. */
export function generateInvoiceId(): number {
  return tempIdCounter--;
}

/** Call when the user switches company or period: the previous unsaved IDs are no longer reachable. */
export function resetInvoiceIdCounter(): void {
  tempIdCounter = -1;
}
