import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/source-serif-4';
import '@fontsource-variable/source-serif-4/wght-italic.css';
import '@fontsource/caveat/600.css';
import { checkedOn, links, overnightEtf, plans, type Billing } from './data/plans.ts';
import data from './data/yield.json';
import {
  best, beatsStandardPick, etfRate, net, neverBest, optionsForMonths, planOptions, planRate, regions, regret, yearCost,
  type Option,
} from './lib/model.ts';
import './styles.css';

const eur0 = new Intl.NumberFormat('en-IE', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
const eur2 = new Intl.NumberFormat('en-IE', { style: 'currency', currency: 'EUR' });
const money = (v: number) => eur0.format(Math.round(v));
const pct = (v: number) => (v * 100).toFixed(2) + '%';
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const date = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
};
const range = (from: number, to: number | null) =>
  from === 0 ? (to === null ? 'any balance' : `up to ${money(to)}`) : to === null ? `${money(from)} or more` : `${money(from)} to ${money(to)}`;

const FUND = data.latest.sevenDay;
const standardFee = plans[0].fee.EUR;
const yearly = planOptions(plans, 'yearly', FUND);

// Fund yield against €STR on the same day, averaged over the log: one day is too noisy, because the
// fund figure is a 7-day average and lags when the ECB moves.
const estrOn = new Map(data.estr.map((p) => [p.date, p.rate]));
const spreads = data.history.flatMap((p) => (estrOn.has(p.date) ? [p.sevenDay - estrOn.get(p.date)!] : []));
const estrNow = data.estr[data.estr.length - 1].rate;
const withEtf = (spread: number): Option[] => [
  ...planOptions(plans, 'yearly', estrNow + spread),
  { id: 'etf', name: overnightEtf.name, rate: etfRate(estrNow, overnightEtf), cost: overnightEtf.tradingCost },
];
const premiumEverWins = spreads.some((s) => regions(withEtf(s)).some((r) => r.option.id === 'premium'));
const switchPointsMoved = data.history.some((p) => regions(planOptions(plans, 'yearly', p.sevenDay))[1]?.from.toFixed(0) !== regions(yearly)[1]?.from.toFixed(0));
const meanSpread = spreads.reduce((a, b) => a + b, 0) / spreads.length;

function GainChart() {
  const W = 600, H = 300, pad = { l: 52, r: 74, t: 14, b: 40 };
  const maxX = 100_000, lo = -200, hi = 600;
  const x = (v: number) => pad.l + (v / maxX) * (W - pad.l - pad.r);
  const y = (v: number) => pad.t + ((hi - v) / (hi - lo)) * (H - pad.t - pad.b);
  const gain = (b: number, o: Option) => net(b, o) - net(b, yearly[0]);
  const lines = yearly.filter((o) => ['standard', 'plus', 'premium', 'metal'].includes(o.id));
  const top = regions(yearly).filter((r) => r.from < maxX);
  return (
    <figure className="fig">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Extra money per year compared with Standard, by balance. Premium leads from 18,333 to 43,333 euros, then Metal. Plus is always below another line.">
        {[-200, 0, 200, 400, 600].map((t) => (
          <g key={t}>
            <line className="fig-grid" x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} />
            <text className="fig-tick" x={pad.l - 6} y={y(t) + 4} textAnchor="end">{t < 0 ? `−€${-t}` : `€${t}`}</text>
          </g>
        ))}
        {[0, 25_000, 50_000, 75_000, 100_000].map((t) => (
          <text key={t} className="fig-tick" x={x(t)} y={H - 20} textAnchor="middle">{t === 0 ? '€0' : `€${t / 1000}k`}</text>
        ))}
        <text className="fig-tick" x={(pad.l + W - pad.r) / 2} y={H - 3} textAnchor="middle">balance</text>
        {lines.map((o) => (
          <g key={o.id}>
            <line className={`gain gain-${o.id}`} x1={x(0)} y1={y(gain(0, o))} x2={x(maxX)} y2={y(gain(maxX, o))} />
            <text className="fig-label" x={x(maxX) + 7} y={y(gain(maxX, o)) + 4}>{o.name}</text>
          </g>
        ))}
        {top.map((r) => {
          const to = Math.min(r.to ?? maxX, maxX);
          return <line key={r.option.id} className="gain-top" x1={x(r.from)} y1={y(gain(r.from, r.option))} x2={x(to)} y2={y(gain(to, r.option))} />;
        })}
        {top.slice(1).map((r) => <circle key={r.option.id} className="fig-dot" cx={x(r.from)} cy={y(gain(r.from, r.option))} r={4.5} />)}
      </svg>
      <figcaption>
        <b>Fig. 1</b> What each plan leaves you with compared with Standard, per year, after its price (paid yearly). The thick
        line is the best you can do. Plus never touches it. Ultra is off the bottom of this range.
      </figcaption>
    </figure>
  );
}

function YieldChart() {
  const estr = data.estr;
  const fund = data.history;
  const W = 600, H = 220, pad = { l: 48, r: 10, t: 12, b: 26 };
  const t0 = Date.parse(estr[0].date);
  const t1 = Math.max(Date.parse(estr[estr.length - 1].date), Date.parse(fund[fund.length - 1].date));
  const values = [...estr.map((p) => p.rate), ...fund.map((p) => p.sevenDay)];
  const lo = Math.floor(Math.min(...values) * 400) / 400;
  const hi = Math.ceil(Math.max(...values) * 400) / 400;
  const x = (d: string) => pad.l + ((Date.parse(d) - t0) / (t1 - t0)) * (W - pad.l - pad.r);
  const y = (v: number) => pad.t + ((hi - v) / (hi - lo)) * (H - pad.t - pad.b);
  const ticks = Array.from({ length: Math.round((hi - lo) / 0.0025) + 1 }, (_, i) => lo + i * 0.0025);
  const path = (pts: [string, number][]) => pts.map(([d, v], i) => `${i ? 'L' : 'M'}${x(d).toFixed(1)},${y(v).toFixed(1)}`).join('');
  const months = estr.filter((p, i) => i > 0 && p.date.slice(5, 7) !== estr[i - 1].date.slice(5, 7)).filter((_, i) => i % 3 === 0);
  return (
    <figure className="fig">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Fund 7-day yield, now ${pct(FUND)}, against €STR, now ${pct(estrNow)}.`}>
        {ticks.map((t) => (
          <g key={t}>
            <line className="fig-grid" x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} />
            <text className="fig-tick" x={pad.l - 6} y={y(t) + 4} textAnchor="end">{(t * 100).toFixed(2)}%</text>
          </g>
        ))}
        {months.map((m) => (
          <text key={m.date} className="fig-tick" x={x(m.date)} y={H - 6}>{MONTHS[Number(m.date.slice(5, 7)) - 1]} {m.date.slice(2, 4)}</text>
        ))}
        <path className="fig-estr" d={path(estr.map((p) => [p.date, p.rate]))} />
        <path className="fig-fund" d={path(fund.map((p) => [p.date, p.sevenDay]))} />
      </svg>
      <figcaption>
        <b>Fig. 2</b> The fund's 7-day yield (black, logged since {date(fund[0].date)}) against €STR, the overnight rate published by the ECB (grey).
      </figcaption>
    </figure>
  );
}

function App() {
  const [billing, setBilling] = useState<Billing>('yearly');
  const options = planOptions(plans, billing, FUND);
  const guide = regions(options);
  const skip = neverBest(options);
  const ultraLoss = regret(70_001, beatsStandardPick(70_001, yearly), yearly);
  const six = regions(optionsForMonths(plans, 6, FUND));
  const usd = regions(planOptions(plans, 'yearly', 0.0384, 'USD'));
  const gbp = regions(planOptions(plans, 'yearly', 0.039, 'GBP'));
  const typical = regions(withEtf(meanSpread));
  const widest = regions(withEtf(Math.max(...spreads)));
  const end = (r: typeof typical) => r.find((x) => x.option.id === 'etf')?.to ?? null;

  return (
    <main className="page">
      <header>
        <p className="kicker">By Nikitas Vemmos · Rates last updated <b>{date(data.latest.date)}</b></p>
        <h1>What should I do with my Revolut Flexible Cash Funds?</h1>
        <p className="intro">
          Revolut pays more on your cash the more expensive your plan is. But the plans cost money.
          So at what balance does upgrading actually pay for itself?
        </p>
        <aside className="nfa" role="note">
          <strong>Not financial advice.</strong> This is a personal project, not a recommendation. The rates are estimates, so check the
          real one in the Revolut app. Flexible Cash Funds are investments, not bank deposits, and your capital is at risk.
        </aside>
      </header>

      <section>
        <h2><span className="num">1.</span> The short answer</h2>
        <fieldset className="billing">
          <legend>I'd pay for the plan</legend>
          <label><input type="radio" name="billing" checked={billing === 'yearly'} onChange={() => setBilling('yearly')} /> yearly</label>
          <label><input type="radio" name="billing" checked={billing === 'monthly'} onChange={() => setBilling('monthly')} /> monthly</label>
        </fieldset>
        <div className="answer-wrap">
          <div className="answer-scroll">
            <table className="answer">
              <thead>
                <tr><th scope="col">If you have this much in EUR</th><th scope="col">Best plan</th><th scope="col">Costs</th><th scope="col">You keep per year</th></tr>
              </thead>
              <tbody>
                {guide.map(({ option: o, from, to }) => {
                  const plan = plans.find((p) => p.id === o.id)!;
                  return (
                    <tr key={o.id}>
                      <td className="range">{range(from, to)}</td>
                      <td><mark>{o.name}</mark></td>
                      <td className="n">{o.cost === 0 ? 'free' : billing === 'yearly' ? `${eur2.format(plan.yearly)}/yr` : `${eur2.format(plan.monthly)}/mo`}</td>
                      <td className="n">{from === 0 ? (to === null ? '' : `up to ${money(net(to, o))}`) : to === null ? `${money(net(from, o))} and up` : `${money(net(from, o))} to ${money(net(to, o))}`}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {skip.length > 0 && <p className="scribble" aria-hidden="true">skip {skip.map((p) => p.name).join(' & ')}!</p>}
        </div>
        <p>
          "You keep" is the interest after Revolut's fee, minus the plan price, over a year at today's rate.
          {skip.length > 0 && <> <b>{skip.map((p) => p.name).join(' and ')}</b> is missing because at every balance some other plan leaves you with more.</>}
        </p>
        <p>
          Close to a switch point it hardly matters. Being 10% past €18,333 on the wrong side costs about €11 a year.
        </p>
      </section>

      <section>
        <h2><span className="num">2.</span> "Does it beat Standard?" is the wrong question</h2>
        <p>
          The obvious way to do this is to work out when each plan earns back its price compared with the free one. Metal does that
          at {money(175 / 0.0075)}. But at that balance Premium leaves you with €30 more than Metal.
        </p>
        <p>
          It gets worse higher up. Ultra beats Standard from {money(70_000)}, so by that rule you'd buy it. You would be{' '}
          <mark>{money(ultraLoss)} a year worse off than on Metal</mark>, and Ultra doesn't catch Metal until {money(420_000)}.
          A plan has to beat every alternative, not just the free one.
        </p>
        <GainChart />
      </section>

      <section>
        <h2><span className="num">3.</span> Where the numbers come from</h2>
        <p>
          Your money goes into a Fidelity money market fund<sup><a href="#fn1">1</a></sup>, whose yield Fidelity publishes every working day.
          A yearly fee comes out of it, and that fee is lower on the pricier plans<sup><a href="#fn2">2</a></sup>. So:
        </p>
        <p className="formula">your rate = fund yield − plan fee</p>
        <table className="rates">
          <caption>Latest fund yield: <b>{pct(FUND)}</b> on {date(data.latest.date)}</caption>
          <thead><tr><th scope="col">Plan</th><th scope="col">Fee</th><th scope="col">Your rate</th></tr></thead>
          <tbody>
            {plans.map((p) => (
              <tr key={p.id}><th scope="row">{p.name}</th><td className="n">{pct(p.fee.EUR)}</td><td className="n">{pct(planRate(p, FUND))}</td></tr>
            ))}
          </tbody>
        </table>
        <p>
          Two checks. Revolut published its own rates for 12 May 2026, for five plans in three currencies, and the gaps between plans match
          the fees exactly in all of them. And on 16 September 2026 the app showed 1.53% on Standard, when the latest published fund yield was 2.43%.
        </p>
        <p>
          Since only the gaps between fees matter, <mark>a change in interest rates doesn't change which plan to pick</mark>. The fund went from{' '}
          {pct(data.history[0].sevenDay)} to {pct(FUND)} since {date(data.history[0].date)}{!switchPointsMoved && ' and no switch point moved'}. That stops being true if the fund
          ever yields less than {pct(standardFee)}, or if Revolut changes its prices or fees.
        </p>
        <YieldChart />
      </section>

      <section>
        <h2><span className="num">4.</span> Monthly, yearly, or leaving early</h2>
        <p>
          Over a full year, paying yearly is cheaper: Premium costs {eur2.format(yearCost(plans[2], 'yearly'))} instead of {eur2.format(yearCost(plans[2], 'monthly'))}.
          But a yearly payment isn't refunded after 14 days. A monthly plan can be left early for a break fee, usually two extra
          months<sup><a href="#fn3">3</a></sup>, so for Premium it is the cheaper way in if you'll be gone within eight months.
        </p>
        <p>
          A shorter stay also gives the better rate less time to pay off. If the money will only sit there for six months, Premium needs{' '}
          {money(six[0].to!)} to be worth it, not {money(regions(yearly)[0].to!)}.
        </p>
      </section>

      <section>
        <h2><span className="num">5.</span> Dollars and pounds are different</h2>
        <p>
          Revolut charges different fees on the USD and GBP funds, so the switch points move. These are in euro equivalent, paying yearly.
        </p>
        <div className="answer-scroll">
          <table className="rates wide">
            <thead><tr><th scope="col">Best plan</th><th scope="col">EUR</th><th scope="col">USD</th><th scope="col">GBP</th></tr></thead>
            <tbody>
              {plans.map((p) => (
                <tr key={p.id}>
                  <th scope="row">{p.name}</th>
                  {[regions(yearly), usd, gbp].map((r, i) => {
                    const hit = r.find((x) => x.option.id === p.id);
                    return <td key={i} className="n">{hit ? range(hit.from, hit.to) : 'never'}</td>;
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p>
          So Plus does win somewhere in dollars and pounds, in a band about €1,000 wide, by less than €2 a year. And if you live in euros, the
          dollar fund adds exchange-rate risk: a small move in EUR/USD is worth more than any of these plan differences.
        </p>
      </section>

      <section>
        <h2><span className="num">6.</span> The option that isn't a Revolut plan</h2>
        <p>
          Everything above only compares Revolut with Revolut. That is the same mistake as comparing each plan only with Standard, one level up.
          You can also hold an ETF that tracks the overnight rate at an ordinary broker, with no subscription<sup><a href="#fn4">4</a></sup>.
          Adding it, with an assumed {money(overnightEtf.tradingCost)} a year in trading costs:
        </p>
        <ul className="examples">
          <li>Standard is best up to roughly {money(Math.round(typical[0].to! / 100) * 100)}.</li>
          <li>Then the ETF is ahead until about {end(typical) === null ? 'any balance' : money(Math.round(end(typical)! / 10_000) * 10_000)} at the average gap between
            the fund and the overnight rate, or {money(Math.round(end(widest)! / 10_000) * 10_000)} at the widest gap logged.</li>
          {!premiumEverWins && <li><b>Premium never wins</b>, at any gap logged so far.</li>}
        </ul>
        <p>
          This is a projection from the ETF's index and fee, not its actual returns. It also isn't the same product: you need a brokerage account,
          the price moves slightly, it uses a swap with a bank, and it may be taxed differently. What you pay Revolut for is mostly convenience.
        </p>
      </section>

      <section>
        <h2><span className="num">7.</span> What this ignores</h2>
        <p>
          Only interest counts here. Cards, insurance, lounges, subscriptions and the other perks are left out. If you'd pay for some of
          them anyway, take that off the plan price and the answer changes. Tax is left out too: a tax on the interest pushes every switch point up.
          It assumes your balance stays put for the year. Revolut's page says investor cover stops at €22,000 if its investment firm fails and
          can't return your assets, and that it doesn't cover the fund losing value.
        </p>
      </section>

      <footer className="notes">
        <ol>
          <li id="fn1">{data.shareClass} (ISIN {data.isin}), from Fidelity's <a href={data.source}>daily price file</a>. €STR from the <a href={links.estr}>ECB</a>.</li>
          <li id="fn2">Prices and fees from <a href={links.pricing}>Revolut Greece</a>, checked {checkedOn}. Each fee includes 0.03% that Revolut passes on to the fund manager (<a href={links.costs}>cost disclosure</a>).</li>
          <li id="fn3">One extra month for Ultra, if you leave within six months. Two for the others, within ten. <a href={links.terms}>Paid plan terms</a>, section 12.</li>
          <li id="fn4">{pct(overnightEtf.fee)} a year, tracking €STR plus 0.085%: <a href={links.etf}>Xtrackers EUR Overnight Rate Swap</a>, factsheet of 30 Nov 2026. Used as an example, not a recommendation.</li>
        </ol>
        <p>
          Made by Nikitas Vemmos. Not affiliated with Revolut, Fidelity or DWS. <b>Not financial advice.</b> <a href={links.repo}>Code and method on GitHub</a>.
        </p>
      </footer>
    </main>
  );
}

createRoot(document.getElementById('root')!).render(<App />);
