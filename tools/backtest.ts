// Offline backtest of strategy.ts on the kit's dev window with the local engine port (tools/sim.ts).
//
//   node tools/backtest.ts <kit dir> ['{"runStake":0.4}'] [--trips]
//
// Prints net PnL, fills, coins, drawdown and reject reasons; --trips lists every round trip.

import { createStrategy, DEFAULT_CONFIG, type Config } from '../strategy.ts';
import { loadDataset, makeHello, phaseSeed, simulate } from './sim.ts';

const kit = process.argv[2];
if (kit === undefined) {
  console.error('usage: node tools/backtest.ts <kit dir> [config json] [--trips]');
  process.exit(2);
}
const overrides = process.argv[3] !== undefined && process.argv[3].startsWith('{') ? (JSON.parse(process.argv[3]) as Partial<Config>) : {};
const ds = loadDataset(kit);
const hello = makeHello(phaseSeed('u-quick-wren-74-4139-two-dollars-one-replay-4c63010b', 'dev', ds.sha256));
const config = { ...DEFAULT_CONFIG, ...overrides };
const r = simulate(ds, hello, createStrategy(config));
const sol = (x: bigint) => (Number(x) / 1e9).toFixed(6);
console.log(`net ${sol(r.netPnl)} SOL  fills ${r.fills}  coins ${r.mints}  trips ${r.trips.length}  wins ${r.trips.filter((t) => t.pnl > 0n).length}  dd ${r.maxDrawdown.toFixed(4)}  rejected ${r.rejected} ${JSON.stringify(r.rejectReasons)}  failed ${r.failed}`);
const noFail = simulate(ds, hello, createStrategy(config), { failKey: null });
const twoX = simulate(ds, hello, createStrategy(config), { feeMultiplier: 2n });
console.log(`without failed txs ${sol(noFail.netPnl)}  at 2x fees ${sol(twoX.netPnl)}`);
if (process.argv.includes('--trips')) {
  for (const t of r.trips) console.log(t.mint, t.open, t.close - t.open, sol(t.pnl));
}
// Concentration: share of net PnL from the 3 best coins.
const sorted = [...r.perMint.values()].sort((a, b) => (a > b ? -1 : a < b ? 1 : 0));
const top3 = sorted.slice(0, 3).reduce((a, b) => a + b, 0n);
console.log(`top3 share ${r.netPnl > 0n ? (Number(top3) / Number(r.netPnl)).toFixed(3) : 'n/a'}  top3 ${sol(top3)} SOL`);
