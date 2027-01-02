# What to do with Revolut Flexible Cash Funds

**Site:** https://nikvemmos.github.io/revolut-fcf-tier-optimizer/

Revolut pays a higher rate on its Flexible Cash Funds if you're on a more expensive plan. This works out at what balance each plan actually pays for itself, counting only interest and the plan price.

## The answer

For the EUR fund, paying yearly, with prices and fees checked on 2 January 2027:

| Balance | Best plan |
| --- | --- |
| up to €18,333 | Standard |
| €18,333 to €43,333 | Premium |
| €43,333 to €420,000 | Metal |
| €420,000 or more | Ultra |

Plus is never the best choice in EUR. Paying monthly moves the switch points to €21,980, €56,000 and €504,120.

There is a catch, and it matters more than the table: this only compares Revolut with Revolut. Once you also allow an overnight-rate ETF at an ordinary broker, Premium drops out completely. See [below](#the-option-that-isnt-a-revolut-plan).

## Why I looked at this

I wanted to know whether a paid plan is worth it for the interest alone. I ignored the perks and asked only how much is left after paying for the plan.

## Method

Each plan's yearly result is a straight line: `balance × (fund yield − plan fee) − plan price`. The best plan at any balance is the highest line, and the switch points are where the highest line changes.

**"Does it beat Standard?" is the wrong test.** Ultra beats the free plan from €70,000. Buy it on that basis and you are €350 a year worse off than on Metal, which stays ahead until €420,000.

**Where the rate comes from.** The EUR money goes into Fidelity ILF The Euro Fund, Class R Flex Distributing (IE000AZVL3K0). The plan fee is 0.90% on Standard, 0.75% on Plus, 0.30% on Premium, 0.15% on Metal and 0.05% on Ultra, of which 0.03% is passed on to the fund manager.

**Interest rates don't change the answer.** Only the gaps between fees matter. Between 15 September and 30 December 2026 the fund's yield went from 2.43% to 2.81% and no switch point moved. This breaks if the fund yields less than 0.90%, or if Revolut changes its prices or fees.

## How it was checked

- **Rate formula:** Revolut published rates for 12 May 2026 for five plans in three currencies. Taking the fund yield from the Standard rate, the formula reproduces the other 12 exactly.
- **One live reading:** on 16 September 2026 the app showed 1.53% on Standard. The latest fund yield then was 2.43% (dated 15 September), and 2.43 − 0.90 = 1.53. The next day's fund figure was 2.44%, so a match to 0.01 points is as much as this shows.
- **Switch points:** compared with brute force on 2,000 random sets of plans.

`npm test` runs the formula and switch-point checks.

## Where the answer changes

**Dollars and pounds.** The fees are different, so the switch points are too. Plus does win there, between about €14,000 and €15,000 in euro equivalent, by less than €2 a year. For someone who lives in euros, the dollar fund also carries exchange-rate risk that is bigger than any of these differences.

**Leaving early.** A yearly payment isn't refunded after 14 days. A monthly plan can be left for a break fee. If the money stays only six months, Premium needs about €29,300 to pay off. An earlier version of this site said both options lock you in for 12 months, which was wrong.

### The option that isn't a Revolut plan

Comparing every plan only with Standard picks the wrong plan. Comparing Revolut only with Revolut has the same problem one level up.

An ETF tracking €STR + 0.085% for a 0.10% fee needs no subscription. With an assumed €10 a year in trading costs, and the gap between the fund and €STR on each of the 72 days logged:

- Standard is best up to roughly €1,100 to €1,500.
- After that the ETF is ahead until at least about €170,000. At the average gap it is ahead until almost €500,000.
- Premium is not the best option at any balance on any of those days.

This is projected from the ETF's index and fee, not from its actual returns. The two products also differ: the ETF needs a broker, its price moves slightly, it uses a swap, and tax may differ.

## Limits

It ignores plan perks and tax, and assumes a constant balance. A tax on the interest raises every switch point. Prices, fees and exit terms are entered by hand. Fidelity's file only holds the latest day, so a missed run leaves a gap: 4 of 76 days are missing. Flexible Cash Funds are investments, not deposits. This is not financial advice.

## Who did what

The question, the decision to count only what's left after the plan price, and the idea of tracking the real fund yield minus Revolut's cut are mine. So is the format: I threw out an interactive calculator because what I wanted was a plain guide. AI coding agents wrote the code and much of the working and text. The ETF comparison, the early-exit sums and the other-currency tables came out of an AI-assisted review in January 2027.

## Running it

React and Vite, hosted on GitHub Pages. A GitHub Action reads Fidelity's daily price file, stores the history on the `data` branch and rebuilds the site. Needs Node 22 or newer.

```bash
npm install
npm run dev
npm test
```

The model is in [`src/lib/model.ts`](src/lib/model.ts) and the inputs are in [`src/data/plans.ts`](src/data/plans.ts).

## Sources

- [Revolut Greece plan comparison](https://www.revolut.com/en-GR/our-pricing-plans/), [paid plan terms](https://www.revolut.com/en-GR/legal/paid-plans/) (section 12) and [cost disclosure](https://cdn.revolut.com/legal/terms/RSEUAB/ex-ante-costs-report-MMF-EEA-v5.0-EN.pdf)
- [Fidelity daily price file](https://www.fidelity.ie/media/Ireland/Excel/lvnav-eur-daily-price.xlsx)
- [ECB €STR](https://data.ecb.europa.eu/data/datasets/EST/EST.B.EU000A2X2A25.WT)
- [Xtrackers EUR Overnight Rate Swap factsheet](https://etf.dws.com/download/asset/42e11275-ddf0-45d2-8319-ad55635c3a08), 30 November 2026

Nikitas Vemmos
