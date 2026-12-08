/** Resolve bar_time in pixel space. Fractional logical indices are not supported
 * by Lightweight Charts' index-to-coordinate implementation. Never pass them
 * to that API, and never use a local array index as a chart-wide logical index.
 */
export function chartTimeCoordinate(bars, seconds, coordinateAt, period, barSpacing) {
  if (!bars?.length || !Number.isFinite(seconds) || seconds < bars[0].time) return null;
  const last = bars.at(-1);
  let lo = 0, hi = bars.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >>> 1;
    if (bars[mid].time === seconds) {
      const x = coordinateAt(bars[mid].time);
      return Number.isFinite(x) ? x : null;
    }
    if (bars[mid].time < seconds) lo = mid + 1;
    else hi = mid - 1;
  }
  if (seconds > last.time) {
    if (!(period > 0) || !(barSpacing > 0) || seconds - last.time > period * 256) return null;
    const x = coordinateAt(last.time);
    return Number.isFinite(x) ? x + (seconds - last.time) / period * barSpacing : null;
  }
  const left = bars[hi], right = bars[lo];
  if (!left || !right || right.time <= left.time) return null;
  const a = coordinateAt(left.time), b = coordinateAt(right.time);
  if (!Number.isFinite(a) || !Number.isFinite(b) || b <= a) return null;
  return a + (b - a) * (seconds - left.time) / (right.time - left.time);
}

/** Only reposition the label box, never the time/price anchor or trade levels. */
export function placeGoldenLabel({ x, y, width, height, boxWidth, boxHeight, down, occupied = [] }) {
  if (![x,y,width,height,boxWidth,boxHeight].every(Number.isFinite) || x < 0 || x > width || y < 0 || y > height || width < boxWidth + 8 || height < boxHeight + 8) return null;
  const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
  const anchorTop = down ? y - boxHeight - 6 : y + 6;
  let best = null, bestScore = Infinity;
  const dxs = [0, boxWidth * .6, -boxWidth * .6, boxWidth + 6, -boxWidth - 6];
  const dys = [0, -1, 1, -2, 2, -3, 3, -4, 4, -5, 5, -6, 6];
  for (const dx of dxs) for (const dy of dys) {
    const left = clamp(x + dx - boxWidth / 2, 4, width - boxWidth - 4);
    const top = clamp(anchorTop + dy * (boxHeight + 5), 4, height - boxHeight - 4);
    // Prefer leaving the top-left legend free when practical.
    let score = Math.abs(left + boxWidth / 2 - x) + Math.abs(top - anchorTop);
    if (left < 265 && top < 105) score += 150;
    for (const r of occupied) {
      const ow = Math.max(0, Math.min(left + boxWidth + 3, r.left + r.width + 3) - Math.max(left, r.left));
      const oh = Math.max(0, Math.min(top + boxHeight + 3, r.top + r.height + 3) - Math.max(top, r.top));
      score += ow * oh * 4;
    }
    if (score < bestScore) { bestScore = score; best = { left, top, width: boxWidth, height: boxHeight }; }
  }
  return best;
}
