// Sweep round 11: where does the money come from? Per-mint PnL + trips for top coins.
// Usage: node tools/sweep11.ts <kit dir>
import { createStrategy, DEFAULT_CONFIG, type Config } from '../strategy.ts';
import { loadDataset, makeHello, phaseSeed, simulate } from './sim.ts';

const kit = process.argv[2]!;
const ds = loadDataset(kit);
const hello = makeHello(phaseSeed('u-quick-wren-74-4139-two-dollars-one-replay-4c63010b', 'dev', ds.sha256));
const sol = (x: bigint) => (Number(x) / 1e9).toFixed(4);

const show = (name: string, ov: Partial<Config>) => {
  const cfg = { ...DEFAULT_CONFIG, ...ov };
  const r = simulate(ds, hello, createStrategy(cfg));
  console.log(`=== ${name} net ${sol(r.netPnl)} trips ${r.trips.length} ===`);
  const per = [...r.perMint.entries()].sort((a, b) => (a[1] > b[1] ? -1 : a[1] < b[1] ? 1 : 0));
  for (const [mint, pnl] of per.slice(0, 8)) {
    const trips = r.trips.filter((t) => t.mint === mint);
    const tripStr = trips.map((t) => `${sol(t.pnl)}@${t.open}->${t.close}(${t.close - t.open}s)`).join(', ');
    console.log(`  ${mint.slice(0, 8)} pnl ${sol(pnl)}  trips: ${tripStr}`);
  }
  // trip PnL distribution
  const buckets: Record<string, number> = { '>+0.05': 0, '+0.01..+0.05': 0, '0..+0.01': 0, '-0.01..0': 0, '-0.05..-0.01': 0, '<-0.05': 0 };
  for (const t of r.trips) {
    const v = Number(t.pnl) / 1e9;
    if (v > 0.05) buckets['>+0.05']!++;
    else if (v > 0.01) buckets['+0.01..+0.05']!++;
    else if (v > 0) buckets['0..+0.01']!++;
    else if (v > -0.01) buckets['-0.01..0']!++;
    else if (v > -0.05) buckets['-0.05..-0.01']!++;
    else buckets['<-0.05']!++;
  }
  console.log('  trip buckets:', JSON.stringify(buckets));
};

show('base', {});
show('runner-only', { scalpStake: 0 });
show('scalp-only', { runReserveMin: 1000 });
