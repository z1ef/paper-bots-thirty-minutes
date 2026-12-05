// Quick sweep round 9: around fade-0.5/0.6 x runStop 0.03-0.05.
import { createStrategy, DEFAULT_CONFIG, type Config } from '../strategy.ts';
import { loadDataset, makeHello, phaseSeed, simulate } from './sim.ts';

const kit = process.argv[2]!;
const ds = loadDataset(kit);
const hello = makeHello(phaseSeed('u-quick-wren-74-4139-two-dollars-one-replay-4c63010b', 'dev', ds.sha256));
const sol = (x: bigint) => (Number(x) / 1e9).toFixed(4);
const D = { scalpDipMin: 0.1, scalpDipMax: 0.3, runStake: 0.5, runStop: 0.04, fadeNetSol: -0.5 } as Partial<Config>;

const variants: [string, Partial<Config>][] = [
  ['stop4 fade-0.5', D],
  ['stop4 fade-0.6', { ...D, fadeNetSol: -0.6 }],
  ['stop4 fade-0.4', { ...D, fadeNetSol: -0.4 }],
  ['stop3 fade-0.5', { ...D, runStop: 0.03 }],
  ['stop3 fade-0.6', { ...D, runStop: 0.03, fadeNetSol: -0.6 }],
  ['stop5 fade-0.5', { ...D, runStop: 0.05 }],
  ['stop5 fade-0.6', { ...D, runStop: 0.05, fadeNetSol: -0.6 }],
  ['stop4 fade-0.5 maxhold150', { ...D, runMaxHold: 150 }],
  ['stop4 fade-0.6 maxhold150', { ...D, fadeNetSol: -0.6, runMaxHold: 150 }],
  ['stop4 fade-0.5 stake0.3', { ...D, runStake: 0.3 }],
  ['stop4 fade-0.5 stake0.8', { ...D, runStake: 0.8 }],
  ['stop4 fade-0.5 trail8-arm8', { ...D, runTrail: 0.08, runTrailArm: 0.08 }],
  ['stop4 fade-0.5 trail15-arm10', { ...D, runTrail: 0.15, runTrailArm: 0.1 }],
  ['stop4 fade-0.5 dip8-25', { ...D, scalpDipMin: 0.08, scalpDipMax: 0.25 }],
  ['stop4 fade-0.5 dip12-35', { ...D, scalpDipMin: 0.12, scalpDipMax: 0.35 }],
  ['stop4 fade-0.5 minage120', { ...D, minAgeSlots: 120 }],
  ['stop4 fade-0.5 up4', { ...D, runMinRise: 0.04 }],
];
for (const [name, ov] of variants) {
  const cfg = { ...DEFAULT_CONFIG, ...ov };
  const r = simulate(ds, hello, createStrategy(cfg));
  const wins = r.trips.filter((t) => t.pnl > 0n).length;
  const sorted = [...r.perMint.values()].sort((a, b) => (a > b ? -1 : a < b ? 1 : 0));
  const top3 = sorted.slice(0, 3).reduce((a, b) => a + b, 0n);
  console.log(`${name.padEnd(30)} net ${sol(r.netPnl)}  fills ${r.fills}  coins ${r.mints}  trips ${r.trips.length}  wins ${wins}  dd ${r.maxDrawdown.toFixed(3)}  top3 ${sol(top3)}  rej ${r.rejected}`);
}
