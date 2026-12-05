// Sweep round 16: diversification combos — tight trail (top3 share < 1) + bigger scalp stake.
// Usage: node tools/sweep16.ts <kit dir>
import { createStrategy, DEFAULT_CONFIG, type Config } from '../strategy.ts';
import { loadDataset, makeHello, phaseSeed, simulate } from './sim.ts';

const kit = process.argv[2]!;
const ds = loadDataset(kit);
const hello = makeHello(phaseSeed('u-quick-wren-74-4139-two-dollars-one-replay-4c63010b', 'dev', ds.sha256));
const sol = (x: bigint) => (Number(x) / 1e9).toFixed(4);
const run = (name: string, ov: Partial<Config>) => {
  const cfg = { ...DEFAULT_CONFIG, ...ov };
  const r = simulate(ds, hello, createStrategy(cfg));
  const wins = r.trips.filter((t) => t.pnl > 0n).length;
  const sorted = [...r.perMint.values()].sort((a, b) => (a > b ? -1 : a < b ? 1 : 0));
  const top3 = sorted.slice(0, 3).reduce((a, b) => a + b, 0n);
  const winCoins = sorted.filter((v) => v > 0n).length;
  const twoX = simulate(ds, hello, createStrategy(cfg), { feeMultiplier: 2n });
  console.log(
    `${name.padEnd(40)} net ${sol(r.netPnl)}  2xfees ${sol(twoX.netPnl)}  fills ${r.fills}  trips ${r.trips.length}  wins ${wins}  dd ${r.maxDrawdown.toFixed(3)}  top3 ${sol(top3)} (${r.netPnl > 0n ? (Number(top3) / Number(r.netPnl)).toFixed(2) : 'n/a'})  winCoins ${winCoins}`,
  );
};

const N = { runStop: 1.0, fadeNetSol: -100, scalpTake: 0.06, scalpStop: 0.03 } as Partial<Config>;
run('nsnf t6s3 trail15 (best net)', { ...N, runTrail: 0.15, runTrailArm: 0.1 });
run('nsnf t6s3 trail5 arm5', { ...N, runTrail: 0.05, runTrailArm: 0.05 });
run('nsnf t6s3 trail5 stake0.03', { ...N, runTrail: 0.05, runTrailArm: 0.05, scalpStake: 0.03 });
run('nsnf t6s3 trail5 stake0.02', { ...N, runTrail: 0.05, runTrailArm: 0.05, scalpStake: 0.02 });
run('nsnf t6s3 trail8 arm8', { ...N, runTrail: 0.08, runTrailArm: 0.08 });
run('nsnf t6s3 trail8 stake0.03', { ...N, runTrail: 0.08, runTrailArm: 0.08, scalpStake: 0.03 });
run('nsnf t6s3 trail10 stake0.03', { ...N, runTrail: 0.1, runTrailArm: 0.1, scalpStake: 0.03 });
run('nsnf t6s3 trail15 stake0.03', { ...N, runTrail: 0.15, runTrailArm: 0.1, scalpStake: 0.03 });
run('nsnf t6s3 trail5 hold60', { ...N, runTrail: 0.05, runTrailArm: 0.05, runMaxHold: 60 });
run('nsnf t6s3 trail5 maxScalps3', { ...N, runTrail: 0.05, runTrailArm: 0.05, maxScalpsPerCoin: 3 });
