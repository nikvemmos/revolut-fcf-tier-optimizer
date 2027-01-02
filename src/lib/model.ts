import type { Billing, Currency, Plan } from '../data/plans.ts';

/** Anything you can do with the cash: earn `rate` on the balance, pay `cost` per year. */
export interface Option {
  id: string;
  name: string;
  rate: number;
  cost: number;
}

export interface Region {
  option: Option;
  from: number;
  /** null means no upper bound. */
  to: number | null;
}

const cents = (x: number): number => Math.round(x * 100) / 100;

export const yearCost = (plan: Plan, billing: Billing): number =>
  billing === 'yearly' ? plan.yearly : cents(plan.monthly * 12);

/** Fund yield minus the plan's fee. Assumes Revolut never charges you below zero. */
export const planRate = (plan: Plan, fundYield: number, currency: Currency = 'EUR'): number =>
  Math.max(0, fundYield - plan.fee[currency]);

export const planOptions = (plans: Plan[], billing: Billing, fundYield: number, currency: Currency = 'EUR'): Option[] =>
  plans.map((p) => ({ id: p.id, name: p.name, rate: planRate(p, fundYield, currency), cost: yearCost(p, billing) }));

export const net = (balance: number, o: Option): number => balance * o.rate - o.cost;

/** Highest net return at a balance. Ties go to the cheaper option. */
export const best = (balance: number, options: Option[]): Option =>
  options.reduce((a, b) => {
    const diff = net(balance, b) - net(balance, a);
    return diff > 1e-9 || (Math.abs(diff) <= 1e-9 && b.cost < a.cost) ? b : a;
  });

/** Balance at which b catches up with a, or null if it never does. */
export const crossover = (a: Option, b: Option): number | null => {
  const slope = b.rate - a.rate;
  return slope > 1e-12 ? (b.cost - a.cost) / slope : null;
};

/** Upper envelope of all net-return lines: which option is best over which range of balances. */
export function regions(options: Option[]): Region[] {
  const out: Region[] = [];
  let current = best(0, options);
  // At a zero balance only cost matters; among equally cheap options the higher rate wins.
  for (const o of options) if (o.cost === current.cost && o.rate > current.rate) current = o;
  let from = 0;
  for (;;) {
    let next: Option | null = null;
    let at = Infinity;
    for (const o of options) {
      const x = crossover(current, o);
      if (x === null) continue;
      if (x < at - 1e-9 || (Math.abs(x - at) <= 1e-9 && next && o.rate > next.rate)) {
        next = o;
        at = x;
      }
    }
    if (!next) break;
    if (at > from) out.push({ option: current, from, to: at });
    current = next;
    from = Math.max(from, at);
  }
  out.push({ option: current, from, to: null });
  return out;
}

export const neverBest = (options: Option[]): Option[] => {
  const winners = new Set(regions(options).map((r) => r.option.id));
  return options.filter((o) => !winners.has(o.id));
};

/** The tempting rule: take the most expensive plan that has passed its own break-even against Standard. */
export const beatsStandardPick = (balance: number, options: Option[]): Option =>
  options.reduce((pick, o) => (o.cost > pick.cost && net(balance, o) > net(balance, options[0]) ? o : pick), options[0]);

/** Money lost per year by choosing `picked` instead of the best option. */
export const regret = (balance: number, picked: Option, options: Option[]): number =>
  net(balance, best(balance, options)) - net(balance, picked);

/**
 * Cheapest way to hold a plan for a whole number of months, then leave.
 * Yearly is not refunded after 14 days. Monthly carries a break fee if you leave early.
 */
export function costForMonths(plan: Plan, months: number): { cost: number; billing: Billing } {
  const fee = months <= plan.breakFeeUntilMonth ? plan.breakFeeMonths : 0;
  const monthly = cents(plan.monthly * (months + fee));
  return monthly < plan.yearly ? { cost: monthly, billing: 'monthly' } : { cost: plan.yearly, billing: 'yearly' };
}

export const optionsForMonths = (plans: Plan[], months: number, fundYield: number): Option[] =>
  plans.map((p) => ({ id: p.id, name: p.name, rate: (planRate(p, fundYield) * months) / 12, cost: costForMonths(p, months).cost }));

/** €STR is quoted on a 360-day year, the fund yield on 365, so convert before comparing. */
export const etfRate = (estr: number, etf: { spread: number; fee: number }): number =>
  ((estr + etf.spread) * 365) / 360 - etf.fee;
