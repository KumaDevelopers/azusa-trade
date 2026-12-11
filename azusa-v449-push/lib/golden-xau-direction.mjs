// Direction guard, symmetric for BUY/SELL. Only contiguous closed candles up
// to the decision or activation open are inspected. ATR normalizes volatility.
export function goldLocalPressure(bars, values, index) {
  if (index < 6) return 0;
  const sequence = bars.slice(index - 6, index + 1);
  if (sequence.some((b, i) => !b.closed || (i && b.time !== sequence[i - 1].end))) return 0;
  const atr = values[index - 1]?.atr;
  if (!(atr > 0)) return 0;
  const last = sequence.at(-1), previous = sequence.slice(0, -1);
  const recent = sequence.slice(-4), fast = values[index]?.fast;
  const oldFast = values[index - 3]?.fast;
  for (const side of [1, -1]) {
    const edge = Math.max(...previous.slice(-3).map(b => side === 1 ? b.high : -b.low));
    const breakNow = side * last.close > edge + .04 * atr && side * (last.close - last.open) >= .28 * atr;
    const displacement = side * (last.close - sequence[0].close);
    const votes = recent.slice(1).filter((b, i) => side * (b.close - recent[i].close) > .04 * atr).length;
    const trend = displacement >= .85 * atr && votes >= 2 && side * (last.close - fast) > .08 * atr && side * (fast - oldFast) > .04 * atr;
    // A directional break may be a fresh reversal even when lagging EMAs
    // still point the other way. Never infer a reversal from the wick alone.
    if (breakNow || trend) return side;
  }
  return 0;
}
export function goldDirectionIssue({ signal, all, at, atOrBefore, frameSeconds }) {
  const side = signal.side === 'buy' ? 1 : -1;
  const frame = signal.timeframe;
  const check = ['5m','15m','30m'].includes(frame) ? [...new Set([frame, '5m'])] : [frame];
  for (const tf of check) {
    const data = all[tf];
    if (!data?.available) continue;
    const i = atOrBefore(data.bars, at);
    if (i < 6 || at - data.bars[i].end > frameSeconds[tf]) continue;
    if (goldLocalPressure(data.bars, data.features, i) === -side) return `XAUUSD ${tf.toUpperCase()}: tekanan close/struktur berlawanan dengan ${signal.side.toUpperCase()}; tunggu reclaim atau konfirmasi arah baru.`;
    const wall = goldTargetBarrierIssue(signal, data.bars, data.features, i, tf);
    if (wall) return wall;
  }
  return null;
}

/** Do not project an intraday target through repeatedly defended support or
 * resistance unless a close has cleared the entire cluster. This supplements
 * the source-timeframe target model with nearby execution structure. */
export function goldTargetBarrierIssue(signal, bars, values, index, tf) {
  if (index < 24 || !['5m','15m','30m'].includes(signal.timeframe)) return null;
  const side = signal.side === 'buy' ? 1 : -1;
  const atr = values[index - 1]?.atr;
  if (!(atr > 0)) return null;
  let first = index;
  while (first > index - 24 && bars[first - 1]?.closed && bars[first].time === bars[first - 1].end) first--;
  const edge = b => side === 1 ? b.high : -b.low;
  const close = side * bars[index].close, target = side * signal.tp, entry = side * signal.entry;
  const pivots = [];
  for (let j = first + 1; j <= index - 1; j++) {
    const level = edge(bars[j]);
    if (level >= edge(bars[j-1]) && level > edge(bars[j+1])) pivots.push({j, level});
  }
  for (const a of pivots) for (const b of pivots) {
    if (b.j - a.j < 3 || Math.abs(a.level-b.level) > .40 * atr) continue;
    const far = Math.max(a.level,b.level), near = Math.min(a.level,b.level);
    // A subsequent decisive breakout clears the barrier. A wick or a
    // small close through its near edge does not prove continuation.
    if (bars.slice(b.j + 1,index+1).some(x => side*x.close > far + .15*atr)) continue;
    if (target <= far + .15*atr || entry >= far + .15*atr || close > far + .15*atr || near-close > 2.5*atr) continue;
    return `XAUUSD ${tf.toUpperCase()}: TP melewati zona SNR yang dua kali bertahan; tunggu close breakout yang tegas.`;
  }
  return null;
}
