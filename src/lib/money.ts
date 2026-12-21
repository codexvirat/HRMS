const formatters = new Map<string, Intl.NumberFormat>();

/** "₹1,234.50" — Indian grouping; pass another ISO currency if the org uses one. */
export function formatMoney(value: number, currency = 'INR'): string {
  let fmt = formatters.get(currency);
  if (!fmt) {
    fmt = new Intl.NumberFormat('en-IN', { style: 'currency', currency });
    formatters.set(currency, fmt);
  }
  return fmt.format(value);
}
