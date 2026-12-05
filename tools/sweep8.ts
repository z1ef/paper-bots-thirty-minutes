// Quick sweep round 8: fade threshold + runner exits, cap-margin fix in place.
import { createStrategy, DEFAULT_CONFIG, type Config } from '../strategy.ts';
import { loadDataset, makeHello, phaseSeed, simulate } from './sim.ts';

const kit = process.argv[2]!;
const ds = loadDataset(kit);
const hello = makeHello(phaseSeed('u-quick-wren-74-4139-two-dollars-one-replay-4c63010b', 'dev', ds.sha256));
const sol = (x: bigint) => (Number(x) / 1e9).toFixed(4);
const D = { scalpDipMin: 0.1, scalpDipMax: 0.3, runStake: 0.5, runStop: 0.06 } as Partial<Config>;

const variants: [string, Partial<Config>][] = [
  ['fade-0.3 (base)', D],
  ['fade-0.4', { ...D, fadeNetSol: -0.4 }],
  ['fade-0.5', { ...D, fadeNetSol: -0.5 }],
  ['fade-0.6', { ...D, fadeNetSol: -0.6 }],
  ['fade-0.8', { ...D, fadeNetSol: -0.8 }],
  ['fade-1.0', { ...D, fadeNetSol: -1.0 }],
  ['fade-0.5 scalp-only', { ...D, fadeNetSol: -0.5, runReserveMin: 1000 }],
  ['fade-0.5 run-maxhold150', { ...D, fadeNetSol: -0.5, runMaxHold: 150 }],
  ['fade-0.5 run-maxhold300', { ...D, fadeNetSol: -0.5, runMaxHold: 300 }],
  ['fade-0.5 run-stop4', { ...D, fadeNetSol: -0.5, runStop: 0.04 }],
  ['fade-0.5 run-trail6-arm5', { ...D, fadeNetSol: -0.5, runTrail: 0.06, runTrailArm: 0.05 }],
  ['fade-0.5 run-stake0.3', { ...D, fadeNetSol: -0.5, runStake: 0.3 }],
  ['fade-0.5 run-stake0.8', { ...D, fadeNetSol: -0.5, runStake: 0.8 }],
  ['fade-0.5 dip8-25', { ...D, fadeNetSol: -0.5, scalpDipMin: 0.08, scalpDipMax: 0.25 }],
  ['fade-0.5 tp6-stop3', { ...D, fadeNetSol: -0.5, scalpTake: 0.06, scalpStop: 0.03 }],
  ['fade-0.5 fadeWindow24', { ...D, fadeNetSol: -0.5, fadeWindow: 24 }],
  ['fade-0.5 fadeWindow6', { ...D, fadeNetSol: -0.5, fadeWindow: 6 }],
];
for (const [name, ov] of variants) {
  const cfg = { ...DEFAULT_CONFIG, ...ov };
  const r = simulate(ds, hello, createStrategy(cfg));
  const wins = r.trips.filter((t) => t.pnl > 0n).length;
  const sorted = [...r.perMint.values()].sort((a, b) => (a > b ? -1 : a < b ? 1 : 0));
  const top3 = sorted.slice(0, 3).reduce((a, b) => a + b, 0n);
  console.log(`${name.padEnd(28)} net ${sol(r.netPnl)}  fills ${r.fills}  coins ${r.mints}  trips ${r.trips.length}  wins ${wins}  dd ${r.maxDrawdown.toFixed(3)}  top3 ${sol(top3)}  rej ${r.rejected}`);
}
