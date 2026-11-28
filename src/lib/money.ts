// Money helpers. All amounts are integer cents; only format at the edges.

const fmt = new Intl.NumberFormat('en-CA', { style: 'currency', currency: 'CAD' });

export function formatCents(cents: number): string {
  return fmt.format(cents / 100);
}

/** Parse "1,234.56", "$1234.5" or "1234" into cents. Returns null if not a number. */
export function parseToCents(input: string | number): number | null {
  if (typeof input === 'number') {
    return Number.isFinite(input) ? Math.round(input * 100) : null;
  }
  const cleaned = input.replace(/[^0-9.-]/g, '');
  if (cleaned === '' || cleaned === '-' || cleaned === '.') return null;
  const value = Number(cleaned);
  return Number.isFinite(value) ? Math.round(value * 100) : null;
}

export function centsToInput(cents: number): string {
  return (cents / 100).toFixed(2);
}

export function sum(values: number[]): number {
  return values.reduce((a, b) => a + b, 0);
}
