// Quick sweep: run several configs against the dev window in one process.
import { createStrategy, DEFAULT_CONFIG, type Config } from '../strategy.ts';
import { loadDataset, makeHello, phaseSeed, simulate } from './sim.ts';

const kit = process.argv[2]!;
const ds = loadDataset(kit);
const hello = makeHello(phaseSeed('u-quick-wren-74-4139-two-dollars-one-replay-4c63010b', 'dev', ds.sha256));
const sol = (x: bigint) => (Number(x) / 1e9).toFixed(4);

const variants: [string, Partial<Config>][] = [
  ['base', {}],
  ['runner-only', { scalpReserveMin: 1000 }],
  ['scalp-only', { runReserveMin: 1000 }],
  ['scalp-tp6-stop3', { scalpTake: 0.06, scalpStop: 0.03 }],
  ['scalp-tp8-stop4', { scalpTake: 0.08, scalpStop: 0.04 }],
  ['scalp-dip8-25', { scalpDipMin: 0.08, scalpDipMax: 0.25 }],
  ['scalp-stake-0.02', { scalpStake: 0.02 }],
  ['run-stake-0.3', { runStake: 0.3 }],
  ['run-stop6-trail8', { runStop: 0.06, runTrail: 0.08 }],
  ['run-rq45', { runReserveMin: 45 }],
  ['run-rq60', { runReserveMin: 60 }],
  ['run-up5', { runMinRise: 0.05 }],
  ['scalp-maxhold-150', { scalpMaxHold: 150 }],
  ['scalp-maxhold-600', { scalpMaxHold: 600 }],
  ['minage-120', { minAgeSlots: 120 }],
  ['minage-600', { minAgeSlots: 600 }],
];
for (const [name, ov] of variants) {
  const cfg = { ...DEFAULT_CONFIG, ...ov };
  const r = simulate(ds, hello, createStrategy(cfg));
  const wins = r.trips.filter((t) => t.pnl > 0n).length;
  const sorted = [...r.perMint.values()].sort((a, b) => (a > b ? -1 : a < b ? 1 : 0));
  const top3 = sorted.slice(0, 3).reduce((a, b) => a + b, 0n);
  console.log(`${name.padEnd(22)} net ${sol(r.netPnl)}  fills ${r.fills}  coins ${r.mints}  trips ${r.trips.length}  wins ${wins}  dd ${r.maxDrawdown.toFixed(3)}  top3 ${sol(top3)}`);
}
