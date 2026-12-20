/**
 * Exact arithmetic on the decimal amounts that crypto providers send. Money is never a float:
 * a JSON number is turned into its shortest decimal text, and worked on as whole numbers.
 */

const DECIMAL = /^(\d+)(?:\.(\d+))?$/;

/** The decimal text of an amount, refusing negatives, exponents and anything not finite. */
export function decimalText(value: number | string): string {
  const text = typeof value === 'number' ? numberText(value) : value.trim();
  if (!DECIMAL.test(text)) throw new Error(`Not a decimal amount: ${text}`);
  return text;
}

/** A decimal as a whole number of units of 10^-places, rounded down. */
export function scaled(value: string, places: number): bigint {
  const [, whole, fraction = ''] = DECIMAL.exec(decimalText(value))!;
  return BigInt(whole! + fraction.padEnd(places, '0').slice(0, places));
}

/** `amount` times `rate`, in units of 10^-places, rounded down. */
export function multiply(amount: string, rate: string, places: number): bigint {
  const precision = 18;
  const product = scaled(amount, precision) * scaled(rate, precision);
  return product / 10n ** BigInt(2 * precision - places);
}

function numberText(value: number): string {
  if (!Number.isFinite(value) || value < 0) throw new Error(`Not a decimal amount: ${value}`);
  // Below 1e21 JavaScript writes numbers without an exponent, except for tiny fractions.
  const text = String(value);
  if (!text.includes('e')) return text;
  return value.toFixed(18).replace(/\.?0+$/, '');
}
