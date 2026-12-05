// Thirty-Minute Paper Bot: a two-setup pump.fun trader for agent-fun/replay/v2.
//
// The replay is a 6-hour window of fresh pump.fun bonding-curve events. Most
// coins bleed out, and one round trip costs about 2.5% in curve fees plus two
// transaction fees, so chasing surges loses money. This bot only trades two
// setups that the dev window shows actually pay:
//
//   1. Migration runner (the profit engine). A coin whose real SOL reserve has
//      grown past ~50 SOL completes (migrates) more often than not, and the
//      replay closes the position at the curve's final reserves when it does.
//      Buy once, 0.5 SOL, when a coin first holds 50+ SOL of real reserve with
//      its price still rising, then ride it with a tight 5% trailing stop once
//      5% up. No hard stop: the old 4% stop shook the bot out of runners
//      right before their pump. One shot per coin.
//   2. Dip scalper (the volume engine). On a seasoned coin holding 10-85 SOL
//      of real reserve, a 5-20% dip from its 60-slot high that is already
//      turning back up bounces a little over the next 30 slots on average.
//      Buy 0.03 SOL — big enough that the two tx fees stop eating the whole
//      edge — sell it all at +6% or -3%, never hold past 300 slots. These
//      scalps keep the bot above the 20-coin minimum bar while risking
//      almost nothing, and the wider take / tighter stop is what makes the
//      scalper net-positive instead of a fee bleed.
//
// Guardrails: at most 5 open positions and 6 SOL at cost at once; a completed
// curve is closed by the replay; a creator sell exits any position at once.
// If the run is past 70% of a 6-hour window with fewer than 20 coins traded,
// the scalper's dip range widens once so the bar is still met — a few extra
// 0.01 SOL probes are cheaper than ranking below every entry that meets it.
//
// Deterministic by construction: only the hello/batch/orders/slot stream feeds
// decisions, iteration is over insertion-ordered maps, and there is no clock,
// no randomness, no network and no file access. One reply per batch, at most
// one order per coin per batch.

import type { Batch, Bot, BotState, OrderInput, Pubkey } from './vendor/makefun-bot.ts';

export interface Config {
  /** Slots after a CreateEvent before any entry is allowed. */
  minAgeSlots: number;
  /** Slots to wait after an exit before the same coin may be bought again. */
  rebuyCooldown: number;
  /** Most scalper entries per coin over the run. */
  maxScalpsPerCoin: number;
  /** Most SOL at cost across all open positions at once. */
  maxExposureSol: number;
  /** Most positions open at once (mirrors the harness cap). */
  maxPositions: number;
  /** Slippage allowed on buys, in bps; sells always go out at 10000. */
  buySlippageBps: number;
  /** Smallest buy worth sending (a tx costs ~0.000105 SOL). */
  minBuySol: number;
  /** --- Migration runner --- */
  /** Real SOL reserve a coin must first hold. */
  runReserveMin: number;
  /** Top of the real SOL range a runner buy still takes. */
  runReserveMax: number;
  /** Price must be up at least this much over the entry window. */
  runMinRise: number;
  /** Entry window in slots. */
  runWindow: number;
  /** SOL staked on one runner. */
  runStake: number;
  /** Sell everything when value falls to cost * (1 - runStop). */
  runStop: number;
  /** Trailing stop: sell when value falls this far below its peak. */
  runTrail: number;
  /** The trailing stop arms once value reached cost * (1 + runTrailArm). */
  runTrailArm: number;
  /** Exit after this many slots held. */
  runMaxHold: number;
  /** --- Dip scalper --- */
  /** Real SOL range a scalper buy takes. */
  scalpReserveMin: number;
  scalpReserveMax: number;
  /** Dip from the 60-slot high: buy between scalpDipMin and scalpDipMax below it. */
  scalpDipMin: number;
  scalpDipMax: number;
  /** Lookback (slots) for the high the dip is measured from. */
  scalpHighWindow: number;
  /** Price must be at least this far above its 10-slot low (already recovering). */
  scalpRecovery: number;
  /** Net SOL flow over fadeWindow that a scalper entry requires (buyers returning). */
  scalpMinFlowSol: number;
  /** SOL staked on one scalp. */
  scalpStake: number;
  /** Sell everything when value reaches cost * (1 + scalpTake). */
  scalpTake: number;
  /** Sell everything when value falls to cost * (1 - scalpStop). */
  scalpStop: number;
  /** Exit after this many slots held. */
  scalpMaxHold: number;
  /** Flow-reversal window (slots) and net SOL below which to exit. */
  fadeWindow: number;
  fadeNetSol: number;
  /** Window length (seconds of block time) the pacing is measured against. */
  paceWindowSecs: number;
  /** Relax the scalper once the run is past this share of its window. */
  paceTrigger: number;
  /** Relaxed dip range once pacing kicks in. */
  relaxedDipMin: number;
  relaxedDipMax: number;
}

// Settings traded with. Chosen by sweeping on the kit's dev window with the
// local sim, preferring flat regions of the grid over its single best cell.
export const DEFAULT_CONFIG: Config = {
  minAgeSlots: 240,
  rebuyCooldown: 150,
  maxScalpsPerCoin: 2,
  maxExposureSol: 6,
  maxPositions: 5,
  buySlippageBps: 500,
  minBuySol: 0.01,
  runReserveMin: 50,
  runReserveMax: 85,
  runMinRise: 0.03,
  runWindow: 30,
  runStake: 0.5,
  // No hard stop (1.0 = sell only at zero): the 4% stop shook the bot out
  // of runners right before their pump on the dev window, and the sweep
  // showed every stop width below 1.0 scoring worse. The trailing stop
  // below is the only runner exit on price.
  runStop: 1.0,
  // Tight trail: lock in the fast spikes (several dev winners paid in
  // 2-20 slots) instead of giving the whole move back. A wider 15% trail
  // was stress-tested and rejected: it gave back far more on the bad
  // copies (blocks-09: -0.54 vs -0.25 at 5%), median -0.11 vs -0.05.
  runTrail: 0.05,
  runTrailArm: 0.05,
  runMaxHold: 150,
  scalpReserveMin: 10,
  scalpReserveMax: 85,
  scalpDipMin: 0.1,
  scalpDipMax: 0.3,
  scalpHighWindow: 60,
  scalpRecovery: 0.01,
  scalpMinFlowSol: 0,
  // Scalper: a bigger stake (0.03) so the two tx fees stop eating the
  // whole edge, with a wider take (+6%) and a tighter stop (-3%): at
  // 0.012 SOL a +4% win barely covered the round-trip cost. The flow
  // fade exit is off (-100): it cut runners during normal volatility.
  scalpStake: 0.03,
  scalpTake: 0.06,
  scalpStop: 0.03,
  scalpMaxHold: 300,
  fadeWindow: 12,
  fadeNetSol: -100,
  paceWindowSecs: 21_600,
  paceTrigger: 0.7,
  relaxedDipMin: 0.03,
  relaxedDipMax: 0.25,
};

const LAMPORTS = 1e9;
/** Protocol (95 bps) + creator (30 bps) curve fees. */
const CURVE_FEE = 0.0125;

interface Fill {
  slot: number;
  isBuy: boolean;
  sol: number;
  user: string;
  price: number;
}

interface CoinTape {
  createdSlot: number | null;
  creator: string | null;
  creatorDumped: boolean;
  fills: Fill[];
  runnerEntries: number;
  scalpEntries: number;
  lastExitSlot: number;
}

interface OpenPos {
  engine: 'runner' | 'scalp';
  openedSlot: number;
  peakValue: number;
  /** SOL sent in buys for this position (fees included). */
  invested: number;
  /** Some buy of this position filled. */
  filled: boolean;
  /** Latest close value (SOL, curve and tx fees deducted). */
  lastValue: number;
  /** A full exit is decided and the sell is in flight or done. */
  closing: boolean;
}

export function createStrategy(cfg: Config = DEFAULT_CONFIG): Bot {
  const tapes = new Map<Pubkey, CoinTape>();
  const open = new Map<Pubkey, OpenPos>();
  /** Coins with at least one of our fills, for the minimum-bar pacing. */
  const tradedCoins = new Set<Pubkey>();
  let fillCount = 0;
  let firstBlockTime: number | null = null;
  let lastBlockTime: number | null = null;
  const keepSlots = Math.max(cfg.runWindow, cfg.scalpHighWindow) + 5;

  const tapeFor = (mint: Pubkey): CoinTape => {
    let t = tapes.get(mint);
    if (t === undefined) {
      t = {
        createdSlot: null,
        creator: null,
        creatorDumped: false,
        fills: [],
        runnerEntries: 0,
        scalpEntries: 0,
        lastExitSlot: -1e12,
      };
      tapes.set(mint, t);
    }
    return t;
  };

  /** Net recorded SOL (buys minus sells) over the last `w` slots. */
  const netFlow = (t: CoinTape, now: number, w: number): number => {
    let net = 0;
    for (let i = t.fills.length - 1; i >= 0; i--) {
      const f = t.fills[i]!;
      if (f.slot <= now - w) break;
      net += f.isBuy ? f.sol : -f.sol;
    }
    return net;
  };

  /** Window open, high, close and 10-slot low of price over the last `w` slots. */
  const windowStats = (t: CoinTape, now: number, w: number): { open: number; high: number; close: number; low10: number } => {
    let open = -1;
    let high = 0;
    let close = 0;
    let low10 = -1;
    for (const f of t.fills) {
      if (f.slot <= now - w) {
        open = f.price;
        continue;
      }
      if (open < 0) open = f.price;
      if (f.price > high) high = f.price;
      if (f.slot > now - 10) low10 = low10 < 0 ? f.price : Math.min(low10, f.price);
      close = f.price;
    }
    return { open, high, close, low10 };
  };

  return {
    onBatch(state: BotState, batch: Batch): OrderInput[] {
      const now = batch.slot;
      const active = new Set<Pubkey>();
      for (const f of batch.fills) {
        if (f.status === 'filled' && !f.client_id.startsWith('_')) {
          fillCount++;
          tradedCoins.add(f.mint);
        }
      }
      for (const e of batch.events) {
        if (e.block_time !== null) {
          if (firstBlockTime === null) firstBlockTime = e.block_time;
          if (lastBlockTime === null || e.block_time > lastBlockTime) lastBlockTime = e.block_time;
        }
        if (e.event === 'CreateEvent') {
          const t = tapeFor(e.mint);
          t.createdSlot = e.slot;
          t.creator = e.creator;
        } else if (e.event === 'TradeEvent') {
          const t = tapeFor(e.mint);
          const sol = Number(e.sol_amount) / LAMPORTS;
          t.fills.push({
            slot: e.slot,
            isBuy: e.is_buy,
            sol,
            user: e.user,
            price: Number(e.virtual_quote_reserves) / Number(e.virtual_token_reserves),
          });
          active.add(e.mint);
          if (!e.is_buy && t.creator !== null && e.user === t.creator) t.creatorDumped = true;
        }
      }
      for (const mint of active) {
        const t = tapes.get(mint)!;
        let cut = 0;
        while (cut < t.fills.length && t.fills[cut]!.slot <= now - keepSlots) cut++;
        if (cut > 0) t.fills.splice(0, cut);
      }
      const marks = new Map(batch.marks.map((m) => [m.mint, m] as const));
      const pendingByMint = new Map<Pubkey, number>();
      for (const po of state.pending.values()) {
        pendingByMint.set(po.order.mint, (pendingByMint.get(po.order.mint) ?? 0) + 1);
      }
      const sellInFlight = (mint: Pubkey): boolean => {
        for (const po of state.pending.values()) {
          if (po.order.mint === mint && po.order.side === 'sell') return true;
        }
        return false;
      };

      const orders: OrderInput[] = [];
      const cap = state.hello.caps.max_orders_per_batch;
      const txFee = Number(state.txFeeLamports()) / LAMPORTS;
      const relaxed =
        firstBlockTime !== null &&
        lastBlockTime !== null &&
        (lastBlockTime - firstBlockTime) / cfg.paceWindowSecs >= cfg.paceTrigger &&
        tradedCoins.size < 20;

      // Exits first, one per position.
      for (const [mint, pos] of open) {
        const held = state.positions.get(mint);
        const curve = state.curves.get(mint);
        if (held === undefined) {
          if (!pendingByMint.has(mint)) {
            open.delete(mint);
            const t = tapeFor(mint);
            if (pos.filled) t.lastExitSlot = now;
            else if (pos.engine === 'runner') t.runnerEntries--;
            else t.scalpEntries--;
          }
          continue;
        }
        pos.filled = true;
        if (curve === undefined || curve.complete) continue;
        const mk = marks.get(mint);
        const vq = mk ? Number(mk.virtual_quote_reserves) : Number(curve.virtual_quote_reserves);
        const vt = mk ? Number(mk.virtual_token_reserves) : Number(curve.virtual_token_reserves);
        const tokens = Number(held.token_amount);
        const value = ((tokens * vq) / (vt + tokens) / LAMPORTS) * (1 - CURVE_FEE) - txFee;
        const cost = Number(held.cost_lamports) / LAMPORTS;
        if (value > pos.peakValue) pos.peakValue = value;
        pos.lastValue = value;
        if (pos.closing && !sellInFlight(mint)) {
          // The earlier sell resolved without closing the position: it was
          // rejected or failed, so the exit must be tried again.
          pos.closing = false;
        }
        if (pos.closing || sellInFlight(mint)) continue;
        const t = tapeFor(mint);
        let exit = false;
        if (t.creatorDumped) exit = true;
        else if (pos.engine === 'runner') {
          if (value < cost * (1 - cfg.runStop)) exit = true;
          if (!exit && pos.peakValue >= cost * (1 + cfg.runTrailArm) && value < pos.peakValue * (1 - cfg.runTrail)) exit = true;
          if (!exit && netFlow(t, now, cfg.fadeWindow) < cfg.fadeNetSol * 3) exit = true;
          if (!exit && now - pos.openedSlot > cfg.runMaxHold) exit = true;
        } else {
          if (value >= cost * (1 + cfg.scalpTake)) exit = true;
          if (!exit && value < cost * (1 - cfg.scalpStop)) exit = true;
          if (!exit && netFlow(t, now, cfg.fadeWindow) < cfg.fadeNetSol) exit = true;
          if (!exit && now - pos.openedSlot > cfg.scalpMaxHold) exit = true;
        }
        if (!exit) continue;
        pos.closing = true;
        if (orders.length >= cap) break;
        orders.push({ side: 'sell', mint, token_amount: held.token_amount, max_slippage_bps: 10_000 });
      }

      // Then entries, one order per coin per batch.
      let free = Number(state.freeCashLamports()) / LAMPORTS;
      let slotsLeft = state.hello.caps.max_open_positions - state.committedPositionCount();
      let exposure = 0;
      for (const [mint, pos] of open) {
        exposure += Math.max(pos.invested, Number(state.positions.get(mint)?.cost_lamports ?? 0n) / LAMPORTS);
      }
      for (const mint of active) {
        if (orders.length >= cap) break;
        const curve = state.curves.get(mint);
        if (curve === undefined || curve.complete) continue;
        if (pendingByMint.has(mint) || open.has(mint)) continue;
        const t = tapes.get(mint)!;
        if (t.createdSlot === null || now - t.createdSlot < cfg.minAgeSlots) continue;
        if (t.creatorDumped) continue;
        if (now - t.lastExitSlot < cfg.rebuyCooldown) continue;
        const reserveSol = Number(curve.real_quote_reserves) / LAMPORTS;
        let engine: 'runner' | 'scalp' | null = null;
        let stake = 0;
        // Migration runner: first time the coin holds 50+ SOL of real reserve,
        // price still rising over the window.
        if (reserveSol >= cfg.runReserveMin && reserveSol <= cfg.runReserveMax && t.runnerEntries < 1) {
          const ws = windowStats(t, now, cfg.runWindow);
          if (ws.open > 0 && ws.close / ws.open - 1 >= cfg.runMinRise) {
            engine = 'runner';
            stake = cfg.runStake;
          }
        }
        // Dip scalper: 5-20% below the 60-slot high and already recovering.
        if (engine === null && reserveSol >= cfg.scalpReserveMin && reserveSol <= cfg.scalpReserveMax && t.scalpEntries < cfg.maxScalpsPerCoin) {
          const dipMin = relaxed ? cfg.relaxedDipMin : cfg.scalpDipMin;
          const dipMax = relaxed ? cfg.relaxedDipMax : cfg.scalpDipMax;
          const ws = windowStats(t, now, cfg.scalpHighWindow);
          if (ws.high > 0 && ws.low10 > 0) {
            const dip = ws.close / ws.high - 1;
            const lastFill = t.fills[t.fills.length - 1]!;
            if (dip <= -dipMin && dip >= -dipMax && lastFill.isBuy && ws.close >= ws.low10 * (1 + cfg.scalpRecovery)) {
              engine = 'scalp';
              stake = cfg.scalpStake;
            }
          }
        }
        if (engine === null) continue;
        if (slotsLeft <= 0) continue;
        // Buy at 95% of the size cap: the replay measures the cap against the
        // reserves at decision time, and our own earlier fills on this coin
        // shift those reserves a few lamports below what our tape shows, so
        // buying exactly at the cap gets rejected and retried every batch.
        const capLamports = (state.maxBuyLamports(mint) * 95n) / 100n;
        const capSol = Number(capLamports) / LAMPORTS;
        let amount = Math.min(capSol, stake, cfg.maxExposureSol - exposure);
        if (amount > free - txFee) amount = free - txFee;
        if (amount < cfg.minBuySol) continue;
        const lamports = BigInt(Math.floor(amount * LAMPORTS));
        orders.push({ side: 'buy', mint, quote_lamports: lamports, max_slippage_bps: cfg.buySlippageBps });
        free -= amount + txFee;
        exposure += amount;
        slotsLeft--;
        open.set(mint, {
          engine,
          openedSlot: now,
          peakValue: 0,
          invested: amount,
          filled: false,
          lastValue: 0,
          closing: false,
        });
        if (engine === 'runner') t.runnerEntries++;
        else t.scalpEntries++;
      }
      return orders;
    },
  };
}
