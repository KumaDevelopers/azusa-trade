/** Gold source OHLC is only a historical approximation before fine coverage.
 * Once M5 begins, no overlapping source wick may establish a virtual fill.
 * A gap in M5 remains a gap; the execution state machine handles uncertainty. */
export function goldFineReplayPath(source, fine) {
  if (!fine.length) return source;
  const first = fine[0].time;
  return [...source.filter(b=>b.end<=first), ...fine];
}
