// Quick sweep round 5: decompose dip10-30 by engine; scale the runner stake.
import { createStrategy, DEFAULT_CONFIG, type Config } from '../strategy.ts';
import { loadDataset, makeHello, phaseSeed, simulate } from './sim.ts';

const kit = process.argv[2]!;
const ds = loadDataset(kit);
const hello = makeHello(phaseSeed('u-quick-wren-74-4139-two-dollars-one-replay-4c63010b', 'dev', ds.sha256));
const sol = (x: bigint) => (Number(x) / 1e9).toFixed(4);
const D = { scalpDipMin: 0.1, scalpDipMax: 0.3 } as Partial<Config>;

const variants: [string, Partial<Config>][] = [
  ['dip10-30', D],
  ['dip10-30 runner-only', { ...D, scalpReserveMin: 1000 }],
  ['dip10-30 scalp-only', { ...D, runReserveMin: 1000 }],
  ['dip10-30 run-stake0.4', { ...D, runStake: 0.4 }],
  ['dip10-30 run-stake0.8', { ...D, runStake: 0.8 }],
  ['dip10-30 run-stake1.2', { ...D, runStake: 1.2 }],
  ['dip10-30 run-stake0.4 trail8', { ...D, runStake: 0.4, runTrail: 0.08, runTrailArm: 0.08 }],
  ['dip10-30 run-stake0.4 stop6', { ...D, runStake: 0.4, runStop: 0.06 }],
  ['dip10-30 run-stake0.4 stop10', { ...D, runStake: 0.4, runStop: 0.1 }],
  ['dip10-30 run-stake0.4 maxhold600', { ...D, runStake: 0.4, runMaxHold: 600 }],
  ['dip10-30 run-stake0.4 rq50-70', { ...D, runStake: 0.4, runReserveMax: 70 }],
  ['dip10-30 run-stake0.4 up4', { ...D, runStake: 0.4, runMinRise: 0.04 }],
  ['dip10-30 run-stake0.4 up2', { ...D, runStake: 0.4, runMinRise: 0.02 }],
];
for (const [name, ov] of variants) {
  const cfg = { ...DEFAULT_CONFIG, ...ov };
  const r = simulate(ds, hello, createStrategy(cfg));
  const wins = r.trips.filter((t) => t.pnl > 0n).length;
  const sorted = [...r.perMint.values()].sort((a, b) => (a > b ? -1 : a < b ? 1 : 0));
  const top3 = sorted.slice(0, 3).reduce((a, b) => a + b, 0n);
  console.log(`${name.padEnd(32)} net ${sol(r.netPnl)}  fills ${r.fills}  coins ${r.mints}  trips ${r.trips.length}  wins ${wins}  dd ${r.maxDrawdown.toFixed(3)}  top3 ${sol(top3)}`);
}
