// Calibrate the window: run kit baselines through the local sim.
import { loadDataset, makeHello, phaseSeed, simulate } from './sim.ts';
import { createStrategy as momentum, DEFAULT_PARAMS as momParams } from '../../u-quick-wren-74-4139-two-dollars-one-replay-4c63010b-kit/baselines/pilot/momentum/strategy.ts';

const kit = process.argv[2]!;
const ds = loadDataset(kit);
const hello = makeHello(phaseSeed('u-quick-wren-74-4139-two-dollars-one-replay-4c63010b', 'dev', ds.sha256));
const sol = (x: bigint) => (Number(x) / 1e9).toFixed(4);
const r = simulate(ds, hello, momentum(momParams));
const wins = r.trips.filter((t) => t.pnl > 0n).length;
console.log(`pilot-momentum net ${sol(r.netPnl)} fills ${r.fills} coins ${r.mints} trips ${r.trips.length} wins ${wins} dd ${r.maxDrawdown.toFixed(3)}`);
