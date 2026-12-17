import { MINOR_UNITS } from '@betaway/contracts';

const whole = new Intl.NumberFormat('en-NG', {
  style: 'currency',
  currency: 'NGN',
  currencyDisplay: 'narrowSymbol',
  maximumFractionDigits: 0,
});
const exact = new Intl.NumberFormat('en-NG', {
  style: 'currency',
  currency: 'NGN',
  currencyDisplay: 'narrowSymbol',
});

/**
 * Formats an amount in kobo, with kobo only when there are some. Every screen that shows an
 * amount must also say that it is test money.
 */
export function formatMoney(amount: number): string {
  return (amount % MINOR_UNITS === 0 ? whole : exact).format(amount / MINOR_UNITS);
}
