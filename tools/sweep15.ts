// Sweep round 15: refine around nsnf + take6/stop3 (best dev so far: +0.2426).
// Usage: node tools/sweep15.ts <kit dir>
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
    `${name.padEnd(38)} net ${sol(r.netPnl)}  2xfees ${sol(twoX.netPnl)}  fills ${r.fills}  coins ${r.mints}  trips ${r.trips.length}  wins ${wins}  dd ${r.maxDrawdown.toFixed(3)}  top3 ${sol(top3)} (${r.netPnl > 0n ? (Number(top3) / Number(r.netPnl)).toFixed(2) : 'n/a'})  winCoins ${winCoins}`,
  );
};

const N = { runStop: 1.0, fadeNetSol: -100 } as Partial<Config>;
console.log('--- nsnf + scalper take/stop grid ---');
run('nsnf t6 s3 (best)', { ...N, scalpTake: 0.06, scalpStop: 0.03 });
run('nsnf t7 s3', { ...N, scalpTake: 0.07, scalpStop: 0.03 });
run('nsnf t8 s3', { ...N, scalpTake: 0.08, scalpStop: 0.03 });
run('nsnf t6 s2.5', { ...N, scalpTake: 0.06, scalpStop: 0.025 });
run('nsnf t6 s2', { ...N, scalpTake: 0.06, scalpStop: 0.02 });
run('nsnf t5 s3', { ...N, scalpTake: 0.05, scalpStop: 0.03 });
run('nsnf t6 s3 stake0.02', { ...N, scalpTake: 0.06, scalpStop: 0.03, scalpStake: 0.02 });
run('nsnf t6 s3 stake0.03', { ...N, scalpTake: 0.06, scalpStop: 0.03, scalpStake: 0.03 });
run('nsnf t6 s3 maxScalps3', { ...N, scalpTake: 0.06, scalpStop: 0.03, maxScalpsPerCoin: 3 });
run('nsnf t6 s3 trail5 arm5', { ...N, scalpTake: 0.06, scalpStop: 0.03, runTrail: 0.05, runTrailArm: 0.05 });
run('nsnf t6 s3 trail15 arm10', { ...N, scalpTake: 0.06, scalpStop: 0.03, runTrail: 0.15, runTrailArm: 0.1 });
run('nsnf t6 s3 hold300', { ...N, scalpTake: 0.06, scalpStop: 0.03, runMaxHold: 300 });
run('nsnf t6 s3 hold60', { ...N, scalpTake: 0.06, scalpStop: 0.03, runMaxHold: 60 });
