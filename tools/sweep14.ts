// Sweep round 14: entry filters — flow requirement, fewer repeats, longer cooldown.
// Usage: node tools/sweep14.ts <kit dir>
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
    `${name.padEnd(38)} net ${sol(r.netPnl)}  fills ${r.fills}  coins ${r.mints}  trips ${r.trips.length}  wins ${wins}  dd ${r.maxDrawdown.toFixed(3)}  top3 ${sol(top3)} (${r.netPnl > 0n ? (Number(top3) / Number(r.netPnl)).toFixed(2) : 'n/a'})  winCoins ${winCoins}`,
  );
};

console.log('--- scalper flow filter ---');
run('base', {});
run('scalp flow>0.05', { scalpMinFlowSol: 0.05 });
run('scalp flow>0.1', { scalpMinFlowSol: 0.1 });
run('scalp flow>0.05 take6 stop3', { scalpMinFlowSol: 0.05, scalpTake: 0.06, scalpStop: 0.03 });
run('scalp flow>0.1 take6 stop3', { scalpMinFlowSol: 0.1, scalpTake: 0.06, scalpStop: 0.03 });
console.log('--- repeats / cooldown ---');
run('maxScalps 1', { maxScalpsPerCoin: 1 });
run('maxScalps 3', { maxScalpsPerCoin: 3 });
run('cooldown 300', { rebuyCooldown: 300 });
run('cooldown 600', { rebuyCooldown: 600 });
run('maxScalps1 cooldown300', { maxScalpsPerCoin: 1, rebuyCooldown: 300 });
console.log('--- combined with no-stop-no-fade ---');
run('nsnf', { runStop: 1.0, fadeNetSol: -100 });
run('nsnf flow>0.05', { runStop: 1.0, fadeNetSol: -100, scalpMinFlowSol: 0.05 });
run('nsnf maxScalps1', { runStop: 1.0, fadeNetSol: -100, maxScalpsPerCoin: 1 });
run('nsnf cooldown300', { runStop: 1.0, fadeNetSol: -100, rebuyCooldown: 300 });
run('nsnf flow.05+scalp1', { runStop: 1.0, fadeNetSol: -100, scalpMinFlowSol: 0.05, maxScalpsPerCoin: 1 });
run('nsnf take6 stop3', { runStop: 1.0, fadeNetSol: -100, scalpTake: 0.06, scalpStop: 0.03 });
