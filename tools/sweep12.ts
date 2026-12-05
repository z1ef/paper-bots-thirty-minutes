// Sweep round 12: structural runner variants — stop width, rise filter, near-migration range.
// Usage: node tools/sweep12.ts <kit dir>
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
    `${name.padEnd(36)} net ${sol(r.netPnl)}  fills ${r.fills}  coins ${r.mints}  trips ${r.trips.length}  wins ${wins}  dd ${r.maxDrawdown.toFixed(3)}  top3 ${sol(top3)} (${r.netPnl > 0n ? (Number(top3) / Number(r.netPnl)).toFixed(2) : 'n/a'})  winCoins ${winCoins}`,
  );
};

console.log('--- stop width / trail ---');
run('base', {});
run('runStop 0.08', { runStop: 0.08 });
run('runStop 0.10', { runStop: 0.10 });
run('runStop 0.08 trail5 arm5', { runStop: 0.08, runTrail: 0.05, runTrailArm: 0.05 });
run('runStop 0.06 trail5 arm5', { runStop: 0.06, runTrail: 0.05, runTrailArm: 0.05 });
run('runStop 0.08 maxhold60', { runStop: 0.08, runMaxHold: 60 });
run('runStop 0.04 maxhold60', { runMaxHold: 60 });
run('runStop 0.04 maxhold300', { runMaxHold: 300 });
console.log('--- rise filter ---');
run('rise 0.05', { runMinRise: 0.05 });
run('rise 0.06', { runMinRise: 0.06 });
run('rise 0.02', { runMinRise: 0.02 });
run('rise 0.05 stop8', { runMinRise: 0.05, runStop: 0.08 });
console.log('--- near-migration range ---');
run('run 70-85', { runReserveMin: 70, runReserveMax: 85 });
run('run 70-85 stop8 hold60', { runReserveMin: 70, runReserveMax: 85, runStop: 0.08, runMaxHold: 60 });
run('run 60-85', { runReserveMin: 60, runReserveMax: 85 });
run('run 60-85 stop8 hold60', { runReserveMin: 60, runReserveMax: 85, runStop: 0.08, runMaxHold: 60 });
run('run 70-85 rise5', { runReserveMin: 70, runReserveMax: 85, runMinRise: 0.05 });
console.log('--- scalper off + runner variants ---');
run('runner-only stop8', { scalpStake: 0, runStop: 0.08 });
run('runner-only 70-85', { scalpStake: 0, runReserveMin: 70, runReserveMax: 85 });
run('runner-only stop8 70-85', { scalpStake: 0, runStop: 0.08, runReserveMin: 70, runReserveMax: 85 });
