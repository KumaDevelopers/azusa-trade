import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runAdvancedPine } from '../lib/pine-advanced.mjs';

const source = readFileSync(new URL('../indicators/GoldGuard.pine', import.meta.url), 'utf8');
const now = Date.UTC(2026, 10, 1) / 1000;
// Synthetic fixtures test execution/causality, never profitability.
const bars = (seconds, count) => Array.from({ length: count }, (_, i) => ({
  time: now - (count - i) * seconds, end: now - (count - i - 1) * seconds,
  open: 3000 + i * .4, high: 3001 + i * .4, low: 2999 + i * .4,
  close: 3000.2 + i * .4, volume: 50, closed: true,
}));
const fixture = () => {
  const input = bars(900, 180);
  input[120] = { ...input[120], open: 3044.5, low: 3044, high: 3045.6, close: 3045.5 };
  input[121] = { ...input[121], open: 3046, high: 3047, low: 3043.8, close: 3046.5 };
  return input;
};
const manualSource = source.replace('input.string("Uji teknikal saja", "Mode"', 'input.string("Fundamental manual", "Mode"');
const technicalSource = source.replace('costInput = input.float(-1,', 'costInput = input.float(0.01,');
async function execute(text, input = fixture()) {
  return runAdvancedPine(text, input, {
    market: 'XAUUSD', frame: '15m',
    fetchImpl: async url => {
      assert.match(url, /frame=1h/);
      assert.match(url, /limit=180/);
      return { ok: true, json: async () => ({ bars: bars(3600, 180), stale: false }) };
    },
    seedLoader: () => { throw Error('Golden must not load archive beyond its capped window.'); },
  });
}
const audit = (output, field) => output.raw.plots[field]?.data.map(row => row.value) ?? [];

test('Actual PineTS runtime: unknown manual macro suppresses all trading plans', async () => {
  const result = await execute(manualSource);
  assert.deepEqual(result.warnings, []);
  assert.ok(audit(result, 'GG_ENTRY').every(value => !Number.isFinite(value)));
  assert.equal(result.visuals.shapes.length, 0);
  assert.match(JSON.stringify(result.visuals.tables), /Fundamental belum valid/);
  assert.match(JSON.stringify(result.visuals.tables), /BELUM TERVERIFIKASI/);
});

test('Actual PineTS runtime: confirmed structural plan fills only later and freezes levels', async () => {
  const result = await execute(technicalSource);
  const states = audit(result, 'GG_STATE');
  assert.equal(states[120], 1, 'Signal candle is pending, never filled retrospectively.');
  assert.equal(states[121], 2);
  assert.equal(states[122], 0);
  for (const name of ['GG_ENTRY', 'GG_INITIAL_SL', 'GG_TP']) {
    const values = audit(result, name).filter(Number.isFinite);
    assert.ok(values.length > 0);
    assert.equal(new Set(values).size, 1, name + ' changed after publication.');
  }
  assert.equal(result.visuals.shapes.length, 1);
  assert.ok(result.visuals.labels.some(label => /SIM.*BUY LIMIT/.test(label.text)), "Resolved plans must remain visible.");
  assert.ok(result.visuals.lines.length >= 3, "Resolved plans retain three fixed-price levels.");
  assert.match(JSON.stringify(result.visuals.tables), /UJI TEKNIKAL/);
});

test('Actual PineTS runtime: ambiguous fill-bar TP and SL is a loss, not a win', async () => {
  const input = fixture();
  input[121] = { ...input[121], high: 3049, low: 3041 };
  const result = await execute(technicalSource, input);
  assert.equal(audit(result, 'GG_STATE')[121], 0);
  const panel = result.visuals.tables[0];
  assert.equal(panel.cells[2][1].text, '1 · 0 / 1');
});

test('Actual PineTS runtime: future price changes cannot change an earlier plan', async () => {
  const baseline = await execute(technicalSource);
  const altered = fixture();
  for (let i = 130; i < altered.length; i++) altered[i] = { ...altered[i], open: 3100, high: 3105, low: 3095, close: 3101 };
  const result = await execute(technicalSource, altered);
  for (const field of ['GG_ENTRY', 'GG_INITIAL_SL', 'GG_TP', 'GG_STATE']) {
    assert.deepEqual(audit(result, field).slice(0, 130), audit(baseline, field).slice(0, 130));
  }
});

test('Adapter excludes an explicitly unclosed candle and preserves timestamp alignment', async () => {
  const input = bars(900, 180);
  input.at(-1).closed = false;
  class PineTS {
    constructor(provider, symbol, frame, count) {
      assert.equal(count, 179);
      this.provider = provider;
    }
    async run() {
      const primary = await this.provider.getMarketData('XAUUSD', '15', 180);
      assert.equal(primary.at(-1).openTime, input.at(-2).time * 1000);
      return { plots: { Example: { data: primary.map(bar => ({ time: bar.openTime, value: bar.close })) } } };
    }
  }
  const result = await runAdvancedPine(source, input, { market: 'XAUUSD', frame: '15m' }, { PineTS });
  assert.equal(result.plots[0].values.at(-1), null);
  assert.equal(result.plots[0].values.at(-2), input.at(-2).close);
  assert.equal(result.visuals.barIndexOffset, 0);
});

for (const [symbol, cap] of [['XAUUSD', 180], ['EURUSD', 180], ['BTCUSDT', 400]]) {
  test(`Adapter caps ${symbol} primary and secondary to ${cap}; no archive or backfill`, async () => {
    const input = bars(900, 500);
    let reads = 0;
    class PineTS {
      constructor(provider, actualSymbol, frame, count) {
        assert.equal(count, cap);
        this.provider = provider;
      }
      async run() {
        const primary = await this.provider.getMarketData(symbol, '15', 999);
        assert.equal(primary.length, cap);
        assert.equal(primary[0].openTime, input.at(-cap).time * 1000);
        const secondary = await this.provider.getMarketData(symbol, '60', 999);
        assert.equal(secondary.length, cap);
        return { plots: {} };
      }
    }
    const result = await runAdvancedPine(source, input, {
      market: symbol, frame: '15m',
      fetchImpl: async url => {
        reads++;
        assert.match(url, new RegExp('limit=' + cap));
        assert.doesNotMatch(url, /before=/);
        return { ok: true, json: async () => ({ bars: bars(3600, 500), stale: false }) };
      },
      seedLoader: () => { throw Error('No archive allowed.'); },
    }, { PineTS });
    assert.equal(reads, 1);
    assert.equal(result.visuals.barIndexOffset, 500 - cap);
  });
}
