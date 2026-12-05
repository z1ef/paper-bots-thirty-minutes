// Quick sweep round 6: around the positive region (big runner stake + dip10-30).
import { createStrategy, DEFAULT_CONFIG, type Config } from '../strategy.ts';
import { loadDataset, makeHello, phaseSeed, simulate } from './sim.ts';

const kit = process.argv[2]!;
const ds = loadDataset(kit);
const hello = makeHello(phaseSeed('u-quick-wren-74-4139-two-dollars-one-replay-4c63010b', 'dev', ds.sha256));
const sol = (x: bigint) => (Number(x) / 1e9).toFixed(4);
const D = { scalpDipMin: 0.1, scalpDipMax: 0.3 } as Partial<Config>;

const variants: [string, Partial<Config>][] = [
  ['stake0.8', { ...D, runStake: 0.8 }],
  ['stake1.2', { ...D, runStake: 1.2 }],
  ['stake1.0 stop6', { ...D, runStake: 1.0, runStop: 0.06 }],
  ['stake1.2 stop6', { ...D, runStake: 1.2, runStop: 0.06 }],
  ['stake0.8 stop6', { ...D, runStake: 0.8, runStop: 0.06 }],
  ['stake1.2 stop10', { ...D, runStake: 1.2, runStop: 0.1 }],
  ['stake1.2 exp9', { ...D, runStake: 1.2, maxExposureSol: 9 }],
  ['stake1.2 exp12', { ...D, runStake: 1.2, maxExposureSol: 12 }],
  ['stake1.5 exp9', { ...D, runStake: 1.5, maxExposureSol: 9 }],
  ['stake1.2 dip8-25', { scalpDipMin: 0.08, scalpDipMax: 0.25, runStake: 1.2 }],
  ['stake1.2 dip12-35', { scalpDipMin: 0.12, scalpDipMax: 0.35, runStake: 1.2 }],
  ['stake1.2 trail8', { ...D, runStake: 1.2, runTrail: 0.08, runTrailArm: 0.08 }],
  ['stake1.2 maxhold600', { ...D, runStake: 1.2, runMaxHold: 600 }],
  ['stake1.2 stop6 maxhold600', { ...D, runStake: 1.2, runStop: 0.06, runMaxHold: 600 }],
  ['stake1.2 scalp-stake0.01', { ...D, runStake: 1.2, scalpStake: 0.01 }],
  ['stake1.2 scalp-off', { ...D, runStake: 1.2, scalpReserveMin: 1000 }],
];
for (const [name, ov] of variants) {
  const cfg = { ...DEFAULT_CONFIG, ...ov };
  const r = simulate(ds, hello, createStrategy(cfg));
  const wins = r.trips.filter((t) => t.pnl > 0n).length;
  const sorted = [...r.perMint.values()].sort((a, b) => (a > b ? -1 : a < b ? 1 : 0));
  const top3 = sorted.slice(0, 3).reduce((a, b) => a + b, 0n);
  console.log(`${name.padEnd(28)} net ${sol(r.netPnl)}  fills ${r.fills}  coins ${r.mints}  trips ${r.trips.length}  wins ${wins}  dd ${r.maxDrawdown.toFixed(3)}  top3 ${sol(top3)}`);
}
