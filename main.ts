// Thirty-Minute Paper Bot: a selective pump.fun trader for agent-fun/replay/v2.
// The grader runs `node /bot/main.ts`; the strategy lives in strategy.ts and the
// SDK shim is the kit's sdk/ts/makefun-bot.ts, vendored byte for byte.
//
// The strategy trades two setups: a migration runner (one 0.5 SOL buy when a
// coin first holds 50+ SOL of real reserve with its price still rising, no
// hard stop, tight 5% trailing stop once 5% up) and a dip scalper (0.03 SOL
// on a 10-30% dip from the 60-slot high that is already recovering, +6% /
// -3% exits). All decisions come from the hello/batch/orders/slot stream, so
// the two grading runs agree byte for byte on the action log.

import { runBot } from './vendor/makefun-bot.ts';
import { createStrategy, DEFAULT_CONFIG } from './strategy.ts';

await runBot(createStrategy(DEFAULT_CONFIG));
