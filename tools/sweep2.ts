// Quick sweep round 2: scalper filters and asymmetric exits.
import { createStrategy, DEFAULT_CONFIG, type Config } from '../strategy.ts';
import { loadDataset, makeHello, phaseSeed, simulate } from './sim.ts';

const kit = process.argv[2]!;
const ds = loadDataset(kit);
const hello = makeHello(phaseSeed('u-quick-wren-74-4139-two-dollars-one-replay-4c63010b', 'dev', ds.sha256));
const sol = (x: bigint) => (Number(x) / 1e9).toFixed(4);

const variants: [string, Partial<Config>][] = [
  ['base', {}],
  ['flow0.05', { scalpMinFlowSol: 0.05 }],
  ['flow0.2', { scalpMinFlowSol: 0.2 }],
  ['flow0.5', { scalpMinFlowSol: 0.5 }],
  ['tp6-stop2', { scalpTake: 0.06, scalpStop: 0.02 }],
  ['tp8-stop2', { scalpTake: 0.08, scalpStop: 0.02 }],
  ['tp8-stop3', { scalpTake: 0.08, scalpStop: 0.03 }],
  ['tp12-stop3', { scalpTake: 0.12, scalpStop: 0.03 }],
  ['tp12-stop2-hold600', { scalpTake: 0.12, scalpStop: 0.02, scalpMaxHold: 600 }],
  ['flow0.2-tp8-stop3', { scalpMinFlowSol: 0.2, scalpTake: 0.08, scalpStop: 0.03 }],
  ['flow0.2-tp12-stop3', { scalpMinFlowSol: 0.2, scalpTake: 0.12, scalpStop: 0.03 }],
  ['flow0.2-dip8-25', { scalpMinFlowSol: 0.2, scalpDipMin: 0.08, scalpDipMax: 0.25 }],
  ['flow0.5-tp8-stop3', { scalpMinFlowSol: 0.5, scalpTake: 0.08, scalpStop: 0.03 }],
  ['flow0.2-maxhold600', { scalpMinFlowSol: 0.2, scalpMaxHold: 600 }],
  ['flow0.2-maxhold150', { scalpMinFlowSol: 0.2, scalpMaxHold: 150 }],
];
for (const [name, ov] of variants) {
  const cfg = { ...DEFAULT_CONFIG, ...ov };
  const r = simulate(ds, hello, createStrategy(cfg));
  const wins = r.trips.filter((t) => t.pnl > 0n).length;
  const sorted = [...r.perMint.values()].sort((a, b) => (a > b ? -1 : a < b ? 1 : 0));
  const top3 = sorted.slice(0, 3).reduce((a, b) => a + b, 0n);
  console.log(`${name.padEnd(24)} net ${sol(r.netPnl)}  fills ${r.fills}  coins ${r.mints}  trips ${r.trips.length}  wins ${wins}  dd ${r.maxDrawdown.toFixed(3)}  top3 ${sol(top3)}`);
}
