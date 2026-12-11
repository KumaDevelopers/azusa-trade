import test from 'node:test';
import assert from 'node:assert/strict';
import { confirmedStructureRetests, continuationQualityIssue } from '../lib/golden-entry-quality.mjs';

function fixture(side = 1) {
  const bars = Array.from({ length: 100 }, (_, i) => {
    const close = 100 + i * .12;
    return { time: i * 300, end: (i + 1) * 300, open: close - .12, close,
      high: close + .25, low: close - .25, volume: 100, closed: true };
  });
  const shapes = [
    [111.60, 112.25, 111.40, 112.00],
    [112.00, 112.15, 111.45, 111.70],
    [111.70, 112.10, 111.55, 111.85],
    [111.85, 112.90, 111.75, 112.75], // First closed break of 112.15.
    [112.70, 112.78, 112.08, 112.42], // A later held retest, no resumption yet.
    [112.38, 112.95, 112.18, 112.85], // Directional resumption close.
  ];
  for (let j = 0; j < shapes.length; j++) {
    const [open, high, low, close] = shapes[j];
    Object.assign(bars[94 + j], { open, high, low, close });
  }
  const values = bars.map(bar => ({ fast: bar.close - .50, slow: bar.close - 1.2,
    atr: 1, trend: 1, efficiency: .4, structureSide: 0 }));
  if (side === 1) return { bars, values };
  return {
    bars: bars.map(bar => ({ ...bar, open: 240 - bar.open, high: 240 - bar.low,
      low: 240 - bar.high, close: 240 - bar.close })),
    values: values.map(value => ({ ...value, fast: 240 - value.fast, slow: 240 - value.slow, trend: -1 })),
  };
}

for (const side of [1, -1]) {
  const label = side === 1 ? 'BUY' : 'SELL';
  test(`confirmed structure ${label}: a closed break alone is not a retest`, () => {
    const { bars, values } = fixture(side);
    assert.deepEqual(confirmedStructureRetests(bars, values, 97), []);
    assert.deepEqual(confirmedStructureRetests(bars, values, 98), []);
  });

  test(`confirmed structure ${label}: later held retest and resumption publish observed structure`, () => {
    const { bars, values } = fixture(side);
    const [setup] = confirmedStructureRetests(bars, values, 99);
    assert.ok(setup);
    assert.equal(setup.direction, side);
    assert.equal(setup.anchor, bars[97].time);
    assert.equal(setup.priceAction.breakoutClosedAt, bars[97].end);
    assert.equal(setup.priceAction.retestClosedAt, bars[98].end);
    assert.equal(setup.priceAction.confirmationClosedAt, bars[99].end);
    assert.equal(setup.structure, side === 1 ? bars[97].low : bars[97].high);
    assert.ok(side * (bars[99].close - setup.entry) > .1);
    assert.ok(side * (setup.entry - setup.structure) > .1);
  });

  test(`confirmed structure ${label}: future data cannot qualify or change a past decision`, () => {
    const { bars, values } = fixture(side);
    const expected = confirmedStructureRetests(bars, values, 99);
    const firstBreak = confirmedStructureRetests(bars.slice(0, 98), values.slice(0, 98), 97);
    bars.push({ ...bars.at(-1), time: 30000, end: 30300, high: 1e6, low: .01, close: 1e4 });
    values.push({ ...values.at(-1), fast: 1e4, atr: 1e5 });
    assert.deepEqual(confirmedStructureRetests(bars, values, 99), expected);
    assert.deepEqual(confirmedStructureRetests(bars, values, 97), firstBreak);
  });

  test(`confirmed structure ${label}: a failed close or deep penetration invalidates the prior break`, () => {
    for (const failure of ['close', 'wick']) {
      const { bars, values } = fixture(side);
      if (failure === 'close') bars[98].close = side === 1 ? 112.10 : 127.90;
      else if (side === 1) bars[98].low = 111.70;
      else bars[98].high = 128.30;
      assert.deepEqual(confirmedStructureRetests(bars, values, 99), []);
    }
  });

  test(`confirmed structure ${label}: missing/open bars, shock and extended close do not qualify`, () => {
    for (const failure of ['gap', 'open', 'shock', 'extended']) {
      const { bars, values } = fixture(side);
      if (failure === 'gap') bars[98].time += 1;
      if (failure === 'open') bars[98].closed = false;
      if (failure === 'shock') { bars[97].high += 3; bars[97].low -= 3; }
      if (failure === 'extended') values[99].fast = bars[99].close - side * 2.01;
      assert.deepEqual(confirmedStructureRetests(bars, values, 99), [], failure);
    }
  });

  test(`swing continuation ${label}: late EMA extension requires a fresh pullback`, () => {
    const { bars, values } = fixture(side);
    const context = { bars, values, index: 99, side, method: 'gold-swing-structure' };
    assert.equal(continuationQualityIssue(context), null);
    values[99].fast = bars[99].close - side * 2.1;
    assert.match(continuationQualityIssue(context), /pullback baru/);
    assert.match(continuationQualityIssue({ ...context, method: 'gold-swing-trigger' }), /pullback baru/);
    for (const method of ['range-rotation', 'gold-swing-rotation', 'gold-channel-correction', 'gold-d1-sweep']) {
      assert.equal(continuationQualityIssue({ ...context, method }), null);
    }
  });
}
