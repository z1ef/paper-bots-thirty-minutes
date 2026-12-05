// Sweep round 13: does buy-and-hold / no-stop have positive EV? And is the fade exit killing runners?
// Usage: node tools/sweep13.ts <kit dir>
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

console.log('--- fade / stop removal ---');
run('base', {});
run('no fade (fadeNetSol -100)', { fadeNetSol: -100 });
run('no runner stop (stop 1.0)', { runStop: 1.0 });
run('no stop no fade', { runStop: 1.0, fadeNetSol: -100 });
run('stop 0.15', { runStop: 0.15 });
run('stop 0.15 no fade', { runStop: 0.15, fadeNetSol: -100 });
console.log('--- buy-and-hold lottery: small stake, many coins, no stop ---');
run('hold 20-85 stake0.1 stop1.0', { runReserveMin: 20, runReserveMax: 85, runStake: 0.1, runStop: 1.0, fadeNetSol: -100, runMaxHold: 100000 });
run('hold 10-85 stake0.05 stop1.0', { runReserveMin: 10, runReserveMax: 85, runStake: 0.05, runStop: 1.0, fadeNetSol: -100, runMaxHold: 100000, runTrail: 1.0 });
run('hold 30-85 stake0.1 stop1.0', { runReserveMin: 30, runReserveMax: 85, runStake: 0.1, runStop: 1.0, fadeNetSol: -100, runMaxHold: 100000 });
run('hold 50-85 stake0.1 stop1.0', { runReserveMin: 50, runReserveMax: 85, runStake: 0.1, runStop: 1.0, fadeNetSol: -100, runMaxHold: 100000 });
console.log('--- trail only (no hard stop, trail locks gains) ---');
run('stop1.0 trail10 arm10', { runStop: 1.0, runTrail: 0.1, runTrailArm: 0.1 });
run('stop1.0 trail20 arm10', { runStop: 1.0, runTrail: 0.2, runTrailArm: 0.1 });
run('stop1.0 trail5 arm5', { runStop: 1.0, runTrail: 0.05, runTrailArm: 0.05 });
