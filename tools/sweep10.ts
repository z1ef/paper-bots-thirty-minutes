// Sweep round 10: diagnose per-engine PnL, then test scalper economics and runner breadth.
// Usage: node tools/sweep10.ts <kit dir>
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
  console.log(
    `${name.padEnd(34)} net ${sol(r.netPnl)}  fills ${r.fills}  coins ${r.mints}  trips ${r.trips.length}  wins ${wins}  dd ${r.maxDrawdown.toFixed(3)}  top3 ${sol(top3)} (${r.netPnl > 0n ? (Number(top3) / Number(r.netPnl)).toFixed(2) : 'n/a'})  winCoins ${winCoins}  rej ${r.rejected}`,
  );
};

console.log('--- per-engine baseline ---');
run('base', {});
run('runner-only (scalp off)', { scalpStake: 0 });
run('scalp-only (runner off)', { runReserveMin: 1000 });
console.log('--- scalper economics: bigger stake, wider take ---');
run('scalp stake 0.03', { scalpStake: 0.03 });
run('scalp stake 0.05', { scalpStake: 0.05 });
run('scalp stake 0.05 take6 stop4', { scalpStake: 0.05, scalpTake: 0.06 });
run('scalp stake 0.05 take8 stop4', { scalpStake: 0.05, scalpTake: 0.08 });
run('scalp stake 0.05 take6 stop3', { scalpStake: 0.05, scalpTake: 0.06, scalpStop: 0.03 });
run('scalp stake 0.05 take8 stop3', { scalpStake: 0.05, scalpTake: 0.08, scalpStop: 0.03 });
run('scalp stake 0.03 take6 stop3', { scalpStake: 0.03, scalpTake: 0.06, scalpStop: 0.03 });
console.log('--- runner breadth: wider reserve range, smaller stake ---');
run('run 40-120 stake0.5', { runReserveMin: 40, runReserveMax: 120 });
run('run 40-120 stake0.25', { runReserveMin: 40, runReserveMax: 120, runStake: 0.25 });
run('run 30-150 stake0.25', { runReserveMin: 30, runReserveMax: 150, runStake: 0.25 });
run('run 40-120 stake0.25 rise2', { runReserveMin: 40, runReserveMax: 120, runStake: 0.25, runMinRise: 0.02 });
run('run stake0.25', { runStake: 0.25 });
run('run stake0.2', { runStake: 0.2 });
console.log('--- combined candidates ---');
run('run25+scalp05-t6s3', { runStake: 0.25, scalpStake: 0.05, scalpTake: 0.06, scalpStop: 0.03 });
run('run40-120/25+scalp05-t6s3', { runReserveMin: 40, runReserveMax: 120, runStake: 0.25, scalpStake: 0.05, scalpTake: 0.06, scalpStop: 0.03 });
