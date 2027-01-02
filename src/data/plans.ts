export type Billing = 'monthly' | 'yearly';
export type Currency = 'EUR' | 'USD' | 'GBP';
export type PlanId = 'standard' | 'plus' | 'premium' | 'metal' | 'ultra';

export interface Plan {
  id: PlanId;
  name: string;
  /** Subscription price in EUR (Revolut Greece). */
  monthly: number;
  yearly: number;
  /** Annual Flexible Cash Funds fee by fund currency, as a fraction of the balance. */
  fee: Record<Currency, number>;
  /** Leaving a monthly plan up to and including this month costs `breakFeeMonths` extra payments. */
  breakFeeUntilMonth: number;
  breakFeeMonths: number;
}

/** Prices, fees and exit terms read on revolut.com/en-GR on this date. */
export const checkedOn = '2 Jan 2027';

export const plans: Plan[] = [
  { id: 'standard', name: 'Standard', monthly: 0, yearly: 0, fee: { EUR: 0.009, USD: 0.015, GBP: 0.0125 }, breakFeeUntilMonth: 0, breakFeeMonths: 0 },
  { id: 'plus', name: 'Plus', monthly: 3.49, yearly: 34.99, fee: { EUR: 0.0075, USD: 0.0125, GBP: 0.01 }, breakFeeUntilMonth: 10, breakFeeMonths: 2 },
  { id: 'premium', name: 'Premium', monthly: 10.99, yearly: 110, fee: { EUR: 0.003, USD: 0.0075, GBP: 0.005 }, breakFeeUntilMonth: 10, breakFeeMonths: 2 },
  { id: 'metal', name: 'Metal', monthly: 17.99, yearly: 175, fee: { EUR: 0.0015, USD: 0.005, GBP: 0.0025 }, breakFeeUntilMonth: 10, breakFeeMonths: 2 },
  { id: 'ultra', name: 'Ultra', monthly: 60, yearly: 595, fee: { EUR: 0.0005, USD: 0.0015, GBP: 0.001 }, breakFeeUntilMonth: 6, breakFeeMonths: 1 },
];

/** Net APYs Revolut itself published for 12 May 2026. Used only to test "fund yield minus fee". */
export const officialMay2026: Record<Currency, Record<PlanId, number>> = {
  EUR: { standard: 0.0125, plus: 0.014, premium: 0.0185, metal: 0.02, ultra: 0.021 },
  USD: { standard: 0.0234, plus: 0.0259, premium: 0.0309, metal: 0.0334, ultra: 0.0369 },
  GBP: { standard: 0.0265, plus: 0.029, premium: 0.034, metal: 0.0365, ultra: 0.038 },
};

/**
 * One free-standing alternative: an overnight-rate ETF held at an ordinary broker.
 * Index = €STR + 8.5 bp, all-in fee 0.10% (DWS factsheet, 30 Nov 2026).
 */
export const overnightEtf = { name: 'Overnight-rate ETF', spread: 0.00085, fee: 0.001, tradingCost: 10 };

export const links = {
  pricing: 'https://www.revolut.com/en-GR/our-pricing-plans/',
  terms: 'https://www.revolut.com/en-GR/legal/paid-plans/',
  costs: 'https://cdn.revolut.com/legal/terms/RSEUAB/ex-ante-costs-report-MMF-EEA-v5.0-EN.pdf',
  estr: 'https://data.ecb.europa.eu/data/datasets/EST/EST.B.EU000A2X2A25.WT',
  etf: 'https://etf.dws.com/download/asset/42e11275-ddf0-45d2-8319-ad55635c3a08',
  repo: 'https://github.com/nikvemmos/revolut-fcf-tier-optimizer',
};
