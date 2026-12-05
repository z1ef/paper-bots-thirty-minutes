// Quick sweep round 3: scalper exits + runner tuning, no flow filter.
import { createStrategy, DEFAULT_CONFIG, type Config } from '../strategy.ts';
import { loadDataset, makeHello, phaseSeed, simulate } from './sim.ts';

const kit = process.argv[2]!;
const ds = loadDataset(kit);
const hello = makeHello(phaseSeed('u-quick-wren-74-4139-two-dollars-one-replay-4c63010b', 'dev', ds.sha256));
const sol = (x: bigint) => (Number(x) / 1e9).toFixed(4);

const variants: [string, Partial<Config>][] = [
  ['base', {}],
  ['tp6-stop2', { scalpTake: 0.06, scalpStop: 0.02 }],
  ['tp8-stop2', { scalpTake: 0.08, scalpStop: 0.02 }],
  ['tp8-stop3', { scalpTake: 0.08, scalpStop: 0.03 }],
  ['tp12-stop3', { scalpTake: 0.12, scalpStop: 0.03 }],
  ['tp6-stop3', { scalpTake: 0.06, scalpStop: 0.03 }],
  ['tp4-stop2', { scalpTake: 0.04, scalpStop: 0.02 }],
  ['tp10-stop4', { scalpTake: 0.1, scalpStop: 0.04 }],
  ['tp8-stop2-hold600', { scalpTake: 0.08, scalpStop: 0.02, scalpMaxHold: 600 }],
  ['tp8-stop3-hold150', { scalpTake: 0.08, scalpStop: 0.03, scalpMaxHold: 150 }],
  ['dip8-25', { scalpDipMin: 0.08, scalpDipMax: 0.25 }],
  ['dip10-30', { scalpDipMin: 0.1, scalpDipMax: 0.3 }],
  ['dip3-15', { scalpDipMin: 0.03, scalpDipMax: 0.15 }],
  ['run-stake-0.4', { runStake: 0.4 }],
  ['run-stake-0.1', { runStake: 0.1 }],
  ['run-stop12', { runStop: 0.12 }],
  ['run-trail15-arm15', { runTrail: 0.15, runTrailArm: 0.15 }],
  ['run-maxhold-600', { runMaxHold: 600 }],
  ['run-maxhold-1200', { runMaxHold: 1200 }],
  ['run-rq40-85', { runReserveMin: 40 }],
  ['run-rq55-85', { runReserveMin: 55 }],
  ['run-up2', { runMinRise: 0.02 }],
  ['scalp-stake-0.01', { scalpStake: 0.01 }],
  ['maxscalps-1', { maxScalpsPerCoin: 1 }],
  ['maxscalps-4', { maxScalpsPerCoin: 4 }],
];
for (const [name, ov] of variants) {
  const cfg = { ...DEFAULT_CONFIG, ...ov };
  const r = simulate(ds, hello, createStrategy(cfg));
  const wins = r.trips.filter((t) => t.pnl > 0n).length;
  const sorted = [...r.perMint.values()].sort((a, b) => (a > b ? -1 : a < b ? 1 : 0));
  const top3 = sorted.slice(0, 3).reduce((a, b) => a + b, 0n);
  console.log(`${name.padEnd(24)} net ${sol(r.netPnl)}  fills ${r.fills}  coins ${r.mints}  trips ${r.trips.length}  wins ${wins}  dd ${r.maxDrawdown.toFixed(3)}  top3 ${sol(top3)}`);
}
