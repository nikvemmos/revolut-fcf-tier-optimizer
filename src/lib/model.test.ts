import { describe, expect, it } from 'vitest';
import { officialMay2026, overnightEtf, plans, type Currency } from '../data/plans.ts';
// Frozen copy, so a real market move can never fail the tests and block a deploy.
import yieldData from './fixtures/yield-2026-12-30.json';
import {
  beatsStandardPick, best, costForMonths, etfRate, net, neverBest, optionsForMonths, planOptions, regions, regret,
  type Option,
} from './model.ts';

const FUND = 0.0281;
const eur = planOptions(plans, 'yearly', FUND);
const summary = (o: Option[]) => regions(o).map((r) => [r.option.id, r.to === null ? null : Math.round(r.to)]);
const plan = (id: string) => plans.find((p) => p.id === id)!;

describe('the answer in EUR', () => {
  it('yearly billing', () => {
    expect(summary(eur)).toEqual([['standard', 18333], ['premium', 43333], ['metal', 420000], ['ultra', null]]);
    expect(neverBest(eur).map((o) => o.id)).toEqual(['plus']);
  });

  it('monthly billing', () => {
    expect(summary(planOptions(plans, 'monthly', FUND)))
      .toEqual([['standard', 21980], ['premium', 56000], ['metal', 504120], ['ultra', null]]);
  });

  it('worked example at €25,000', () => {
    const at = planOptions(plans, 'yearly', 0.0243).map((o) => Math.round(net(25_000, o) * 100) / 100);
    expect(at).toEqual([382.5, 385.01, 422.5, 395, 0]);
  });

  it('switch points are the same for all 72 fund yields logged to 30 Dec 2026', () => {
    for (const { sevenDay } of yieldData.history) expect(summary(planOptions(plans, 'yearly', sevenDay))).toEqual(summary(eur));
  });

  it('but they do move once the fund yields less than the Standard fee', () => {
    expect(summary(planOptions(plans, 'yearly', 0.005))[0]).toEqual(['standard', 50000]);
  });
});

describe('rate = fund yield − fee', () => {
  it.each(['EUR', 'USD', 'GBP'] as Currency[])('reproduces all five published %s rates from one fund yield', (c) => {
    const gross = officialMay2026[c].standard + plans[0].fee[c];
    for (const p of plans) expect(gross - p.fee[c]).toBeCloseTo(officialMay2026[c][p.id], 8);
  });
});

describe('why "beats Standard" is the wrong test', () => {
  it('costs the most at €70,000', () => {
    const pick = beatsStandardPick(70_001, eur);
    expect(pick.id).toBe('ultra');
    expect(regret(70_001, pick, eur)).toBeCloseTo(350, 1);
  });
});

describe('other currencies', () => {
  it.each(['USD', 'GBP'] as Currency[])('Plus wins a narrow band in %s, worth under €2 a year', (c) => {
    const o = planOptions(plans, 'yearly', 0.0384, c);
    const plus = regions(o).find((r) => r.option.id === 'plus')!;
    expect([Math.round(plus.from), Math.round(plus.to!)]).toEqual([13996, 15002]);
    const withoutPlus = o.filter((x) => x.id !== 'plus');
    let most = 0;
    for (let b = plus.from; b <= plus.to!; b += 1) most = Math.max(most, net(b, o[1]) - net(b, best(b, withoutPlus)));
    expect(most).toBeGreaterThan(1.6);
    expect(most).toBeLessThan(1.7);
  });
});

describe('leaving early', () => {
  it('monthly with a break fee beats yearly for short stays only', () => {
    expect(costForMonths(plan('premium'), 6)).toEqual({ cost: 87.92, billing: 'monthly' });
    expect(costForMonths(plan('premium'), 8)).toEqual({ cost: 109.9, billing: 'monthly' });
    expect(costForMonths(plan('premium'), 9)).toEqual({ cost: 110, billing: 'yearly' });
    expect(costForMonths(plan('ultra'), 7)).toEqual({ cost: 420, billing: 'monthly' });
  });

  it('a six-month stay needs about €29,300 before Premium pays', () => {
    expect(regions(optionsForMonths(plans, 6, FUND))[0].to).toBeCloseTo(29306.67, 1);
  });
});

describe('with an outside option', () => {
  it('Premium never wins at any spread between fund and €STR logged to 30 Dec 2026', () => {
    const estr = new Map(yieldData.estr.map((p) => [p.date, p.rate]));
    for (const { date, sevenDay } of yieldData.history) {
      const e = estr.get(date);
      if (e === undefined) continue;
      const etf: Option = { id: 'etf', name: 'ETF', rate: etfRate(e, overnightEtf), cost: overnightEtf.tradingCost };
      const r = regions([...planOptions(plans, 'yearly', sevenDay), etf]);
      expect(r.map((x) => x.option.id)).not.toContain('premium');
    }
  });
});

describe('envelope', () => {
  it('agrees with brute force on 2,000 random menus', () => {
    let seed = 42;
    const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
    for (let k = 0; k < 2000; k += 1) {
      const menu: Option[] = Array.from({ length: 2 + Math.floor(rnd() * 6) }, (_, i) => ({
        id: String(i), name: String(i), rate: Math.round(rnd() * 400) / 1e4, cost: Math.round(rnd() * 600),
      }));
      const r = regions(menu);
      expect(r[0].from).toBe(0);
      r.forEach((x, i) => {
        if (i) expect(x.from).toBe(r[i - 1].to);
        const mid = x.to === null ? x.from * 2 + 1 : (x.from + x.to) / 2;
        const top = Math.max(...menu.map((o) => net(mid, o)));
        expect(net(mid, x.option)).toBeCloseTo(top, 5);
      });
    }
  });
});
