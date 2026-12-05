// Quick sweep round 4: combinations of the best directions.
import { createStrategy, DEFAULT_CONFIG, type Config } from '../strategy.ts';
import { loadDataset, makeHello, phaseSeed, simulate } from './sim.ts';

const kit = process.argv[2]!;
const ds = loadDataset(kit);
const hello = makeHello(phaseSeed('u-quick-wren-74-4139-two-dollars-one-replay-4c63010b', 'dev', ds.sha256));
const sol = (x: bigint) => (Number(x) / 1e9).toFixed(4);

const variants: [string, Partial<Config>][] = [
  ['dip10-30', { scalpDipMin: 0.1, scalpDipMax: 0.3 }],
  ['dip10-30+1scalp', { scalpDipMin: 0.1, scalpDipMax: 0.3, maxScalpsPerCoin: 1 }],
  ['dip10-30+1scalp+stake0.01', { scalpDipMin: 0.1, scalpDipMax: 0.3, maxScalpsPerCoin: 1, scalpStake: 0.01 }],
  ['dip10-30+fade-1', { scalpDipMin: 0.1, scalpDipMax: 0.3, fadeNetSol: -1.0 }],
  ['dip10-30+fadeOff', { scalpDipMin: 0.1, scalpDipMax: 0.3, fadeNetSol: -100 }],
  ['dip10-30+1scalp+fade-1', { scalpDipMin: 0.1, scalpDipMax: 0.3, maxScalpsPerCoin: 1, fadeNetSol: -1.0 }],
  ['dip10-30+1scalp+fadeOff', { scalpDipMin: 0.1, scalpDipMax: 0.3, maxScalpsPerCoin: 1, fadeNetSol: -100 }],
  ['dip10-30+1scalp+fadeOff+tp6s3', { scalpDipMin: 0.1, scalpDipMax: 0.3, maxScalpsPerCoin: 1, fadeNetSol: -100, scalpTake: 0.06, scalpStop: 0.03 }],
  ['dip12-35', { scalpDipMin: 0.12, scalpDipMax: 0.35 }],
  ['dip12-35+1scalp+fadeOff', { scalpDipMin: 0.12, scalpDipMax: 0.35, maxScalpsPerCoin: 1, fadeNetSol: -100 }],
  ['dip15-40', { scalpDipMin: 0.15, scalpDipMax: 0.4 }],
  ['dip15-40+1scalp+fadeOff', { scalpDipMin: 0.15, scalpDipMax: 0.4, maxScalpsPerCoin: 1, fadeNetSol: -100 }],
  ['dip10-30+rec2', { scalpDipMin: 0.1, scalpDipMax: 0.3, scalpRecovery: 0.02 }],
  ['dip10-30+rec3', { scalpDipMin: 0.1, scalpDipMax: 0.3, scalpRecovery: 0.03 }],
  ['dip10-30+rec2+1scalp+fadeOff', { scalpDipMin: 0.1, scalpDipMax: 0.3, scalpRecovery: 0.02, maxScalpsPerCoin: 1, fadeNetSol: -100 }],
  ['dip10-30+high120', { scalpDipMin: 0.1, scalpDipMax: 0.3, scalpHighWindow: 120 }],
  ['dip10-30+high120+1scalp+fadeOff', { scalpDipMin: 0.1, scalpDipMax: 0.3, scalpHighWindow: 120, maxScalpsPerCoin: 1, fadeNetSol: -100 }],
];
for (const [name, ov] of variants) {
  const cfg = { ...DEFAULT_CONFIG, ...ov };
  const r = simulate(ds, hello, createStrategy(cfg));
  const wins = r.trips.filter((t) => t.pnl > 0n).length;
  const sorted = [...r.perMint.values()].sort((a, b) => (a > b ? -1 : a < b ? 1 : 0));
  const top3 = sorted.slice(0, 3).reduce((a, b) => a + b, 0n);
  console.log(`${name.padEnd(32)} net ${sol(r.netPnl)}  fills ${r.fills}  coins ${r.mints}  trips ${r.trips.length}  wins ${wins}  dd ${r.maxDrawdown.toFixed(3)}  top3 ${sol(top3)}`);
}
