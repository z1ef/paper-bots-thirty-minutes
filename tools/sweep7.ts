// Quick sweep round 7: re-test the key variants with the cap-margin fix in place.
import { createStrategy, DEFAULT_CONFIG, type Config } from '../strategy.ts';
import { loadDataset, makeHello, phaseSeed, simulate } from './sim.ts';

const kit = process.argv[2]!;
const ds = loadDataset(kit);
const hello = makeHello(phaseSeed('u-quick-wren-74-4139-two-dollars-one-replay-4c63010b', 'dev', ds.sha256));
const sol = (x: bigint) => (Number(x) / 1e9).toFixed(4);
const D = { scalpDipMin: 0.1, scalpDipMax: 0.3 } as Partial<Config>;

const variants: [string, Partial<Config>][] = [
  ['current (dip10-30 stake1.0 stop6)', D],
  ['stake0.2', { ...D, runStake: 0.2, runStop: 0.08 }],
  ['stake0.4', { ...D, runStake: 0.4, runStop: 0.08 }],
  ['stake0.8', { ...D, runStake: 0.8, runStop: 0.08 }],
  ['stake0.5 stop6', { ...D, runStake: 0.5 }],
  ['stake0.8 stop6', { ...D, runStake: 0.8 }],
  ['scalp-only', { ...D, runReserveMin: 1000 }],
  ['runner-only stake0.5', { ...D, scalpReserveMin: 1000, runStake: 0.5 }],
  ['runner-only stake1.0', { ...D, scalpReserveMin: 1000, runStake: 1.0 }],
  ['dip8-25 stake0.5', { scalpDipMin: 0.08, scalpDipMax: 0.25, runStake: 0.5 }],
  ['dip12-35 stake0.5', { scalpDipMin: 0.12, scalpDipMax: 0.35, runStake: 0.5 }],
  ['dip10-30 stake0.5 stop8', { ...D, runStake: 0.5, runStop: 0.08 }],
  ['dip10-30 stake0.5 trail8', { ...D, runStake: 0.5, runTrail: 0.08, runTrailArm: 0.08 }],
  ['dip10-30 stake0.5 up4', { ...D, runStake: 0.5, runMinRise: 0.04 }],
  ['dip10-30 stake0.5 rq45', { ...D, runStake: 0.5, runReserveMin: 45 }],
  ['dip10-30 stake0.5 rq55', { ...D, runStake: 0.5, runReserveMin: 55 }],
  ['dip10-30 stake0.5 maxhold600', { ...D, runStake: 0.5, runMaxHold: 600 }],
  ['dip10-30 stake0.5 fade-0.5', { ...D, runStake: 0.5, fadeNetSol: -0.5 }],
];
for (const [name, ov] of variants) {
  const cfg = { ...DEFAULT_CONFIG, ...ov };
  const r = simulate(ds, hello, createStrategy(cfg));
  const wins = r.trips.filter((t) => t.pnl > 0n).length;
  const sorted = [...r.perMint.values()].sort((a, b) => (a > b ? -1 : a < b ? 1 : 0));
  const top3 = sorted.slice(0, 3).reduce((a, b) => a + b, 0n);
  console.log(`${name.padEnd(32)} net ${sol(r.netPnl)}  fills ${r.fills}  coins ${r.mints}  trips ${r.trips.length}  wins ${wins}  dd ${r.maxDrawdown.toFixed(3)}  top3 ${sol(top3)}  rej ${r.rejected}`);
}
