import test from "node:test";
import assert from "node:assert/strict";
import { GOLDEN_VERSION, GOLDEN_LABELS, GOLDEN_STATUS, liveGoldenCounterparts, signalVisuals, readGoldenLedger, isLegacyGoldGuard, visibleGoldenSignals } from "../lib/golden-display.mjs";

const signal = { id: "gm3:XAUUSD:5m:900:buy:liquidity-sweep", timeframe: "5m", side: "buy", method: "liquidity-sweep", createdAt: 900, expiresAt: 3000,
  entry: 100, entryLow: 99.8, entryHigh: 100.2, sl: 98, tp: 104, netRR: 1.5, score: 90, status: "sl", r: -1 };
const bars = [{ time: 0, open: 99, high: 101, low: 98, close: 100, closed: true }, { time: 1800, open: 100, high: 105, low: 96, close: 101, closed: true }];

test("M5 records remain visible on higher chart frames with original times and fixed prices", () => {
  const original = structuredClone(signal);
  for (const period of [300, 900, 3600, 86400]) {
    const visual = signalVisuals([signal], { bars, period, selectedId: signal.id });
    assert.equal(visual.labels.length, 1);
    assert.equal(visual.labels[0].x, signal.createdAt * 1000);
    assert.match(visual.labels[0].text, /^Signal BUY SL\nE: 100 \| TP: 104\nSL: 98 \| M5$/);
    assert.deepEqual(visual.lines.map(line => line.y1), [100, 98, 104]);
  }
  assert.deepEqual(signal, original);
});

test("ledger reload retains losses and rejects source or symbol mixing and invalid frozen levels", () => {
  const saved = { version: GOLDEN_VERSION, market: "XAUUSD", source: "biquote MT5", signals: [signal] };
  const identity = { market: "XAUUSD", source: "biquote MT5" };
  assert.equal(readGoldenLedger(saved, identity).signals[0].r, -1);
  assert.equal(readGoldenLedger(saved, { ...identity, source: "Binance Spot" }), null);
  assert.equal(readGoldenLedger(saved, { ...identity, market: "BTCUSDT" }), null);
  assert.equal(readGoldenLedger({ ...saved, signals: [{ ...signal, sl: 101 }] }, identity), null);
  assert.equal(readGoldenLedger({ ...saved, signals: [signal, signal] }, identity), null);
});

test("retired GoldGuard methods are detected without muting unrelated custom Pine", () => {
  assert.equal(isLegacyGoldGuard({ language: "pine", source: "// GoldGuard v2.0\nindicator('custom renamed')" }), true);
  assert.equal(isLegacyGoldGuard({ language: "pine", source: "indicator('My EMA')\nplot(ta.ema(close,20))" }), false);
  assert.equal(isLegacyGoldGuard({ language: "pine", source: "// GOLDEN_MOMENT_V3\nindicator('GoldGuard Golden Moment v3')" }), false);
});

test('technical replay is clearly labelled SIM, not an observed live TP/SL', () => {
  const visual = signalVisuals([{...signal, id: 'gm3-sim:fixture', mode: 'technical-replay'}], {bars, period: 300});
  assert.match(visual.labels[0].text, /^SIM · Signal BUY SL/);
  assert.equal(visual.labels[0].color, '#ef5350');
});

test('WATCH only draws actual rejected proposals, never trade lines or outcome', async () => {
  const { goldenWatchVisuals } = await import('../lib/golden-display.mjs');
  const candidate = {...signal, status:'watch', sourceClosedAt:900, rejectionReasons:['HTF not aligned']};
  const result = goldenWatchVisuals([candidate, {...candidate,id:'new',sourceClosedAt:950}, signal, {...candidate,timeframe:'1h',entry:null}], bars, 1800);
  assert.equal(result.length, 1);
  assert.equal(result[0].text,'WATCH M5');
  assert.match(result[0].tooltip,/BUKAN SINYAL/);
  assert.equal(result[0].x,950000);
  assert.equal(goldenWatchVisuals([],bars,1800).length,0);
});

test('Pine diagnostics expose actual table counts, no inferred values', async () => {
  const { pineGoldenDiagnostics } = await import('../lib/golden-display.mjs');
  assert.equal(pineGoldenDiagnostics({tables:[{cells:[[{text:'Chart / HTF siap'},{text:'169 / 0 (240)'}],[{text:'Plan valid / terbit'},{text:'0 / 0'}]]}]}), 'Chart / HTF siap: 169 / 0 (240) | Plan valid / terbit: 0 / 0');
  assert.equal(pineGoldenDiagnostics({tables:[]}), '');
});

test('expired simulation is shown as EXPIRED, not a loss or win', () => {
  const visual = signalVisuals([{...signal, status:'expired', mode:'technical-replay'}], {bars, period:300});
  assert.match(visual.labels[0].text,/^SIM · Signal BUY EXP\n/);
  assert.equal(visual.labels[0].color, '#94a3b8');
});

test("selected history ends at its recorded resolution on every chart timeframe", () => {
  for (const period of [300, 1800, 3600]) {
    const resolved = { ...signal, resolvedAt: 1500 };
    const visual = signalVisuals([resolved], { bars, period, selectedId: signal.id });
    assert.ok(visual.lines.every(line => line.x1 === 900000 && line.x2 === 1500000 && line.extend === "none"));
    assert.ok(visual.boxes.every(box => box.left === 900000 && box.right === 1500000));
    assert.equal(visual.lines.length, 3);
    assert.equal(visual.boxes.length, 3);
  }
});

test('native replay to actual chart adapter: original snapshots create real markers and fixed lines', async () => {
  const { readFileSync } = await import('node:fs');
  const { evaluateGoldenSignals } = await import('../lib/golden-engine.mjs');
  const { initialGoldenCosts } = await import('../lib/golden-display.mjs');
  const { byId } = await import('../lib/instruments.mjs');
  let labels = 0, published = 0;
  for (const symbol of ['BTCUSDT','ETHUSDT','SOLUSDT','BNBUSDT','XRPUSDT']) {
    const inputs = ['5m','15m','1h','4h','1d'].map(tf => [tf,JSON.parse(readFileSync(new URL(`../public/snapshots/${symbol}-${tf}.json`,import.meta.url),'utf8'))]);
    const frames = Object.fromEntries(inputs.map(([tf,p])=>[tf,p.bars]));
    const asOf = Math.max(...inputs.map(([,p])=>p.updated/1000));
    const costs = initialGoldenCosts(byId[symbol],frames['5m'].filter(b=>b.closed && b.end<=asOf).at(-1).close);
    const report = evaluateGoldenSignals({market:symbol,frames,asOf,mode:'technical-replay',costs});
    published += report.signals.length;
    for (const s of report.signals) {
      const chart = frames[s.timeframe];
      const period = chart[0].end-chart[0].time;
      const v = signalVisuals(report.signals,{bars:chart,period,selectedId:s.id});
      assert.ok(v.labels.some(l=>l.id===s.id && l.text.startsWith('SIM')));
      assert.deepEqual(v.lines.map(l=>l.y1),[s.entry,s.sl,s.tp]);
      labels++;
    }
  }
  assert.ok(published>0);
  assert.equal(labels,published);
});


test('v3.6 status colors, pending vs active, and risk/reward boxes retain frozen levels for both sides', () => {
  for (const side of ['buy', 'sell']) {
    const trade = side === 'buy' ? signal : {...signal, side, sl: 102, tp: 96};
    for (const [status, color, name] of [['pending','#3b82f6','PENDING'], ['active','#f59e0b','ACTIVE'], ['tp','#22c55e','TP'], ['sl','#ef5350','SL']]) {
      const sample = {...trade, status, mode:'technical-replay'};
      const v = signalVisuals([sample], {bars, period:300, selectedId:sample.id});
      assert.equal(v.labels[0].color,color);
      assert.equal(v.labels[0].text, `SIM · Signal ${side.toUpperCase()} ${name}\nE: ${trade.entry} | TP: ${trade.tp}\nSL: ${trade.sl} | M5`);
      assert.deepEqual(v.lines.map(l=>[l.id.split(':').at(-1),l.y1,l.y2]), [['entry',trade.entry,trade.entry],['sl',trade.sl,trade.sl],['tp',trade.tp,trade.tp]]);
      assert.equal(v.boxes.length,3);
      const entry = v.boxes.find(b=>b.id.endsWith(':entry-zone'));
      const profit = v.boxes.find(b=>b.id.endsWith(':profit-zone'));
      const risk = v.boxes.find(b=>b.id.endsWith(':risk-zone'));
      assert.deepEqual([entry.bottom,entry.top,entry.bgcolor],[trade.entryLow,trade.entryHigh,'#ef53501a']);
      assert.deepEqual([profit.bottom,profit.top,profit.bgcolor],[Math.min(trade.entry,trade.tp),Math.max(trade.entry,trade.tp),'#22c55e1f']);
      assert.deepEqual([risk.bottom,risk.top,risk.bgcolor],[Math.min(trade.entry,trade.sl),Math.max(trade.entry,trade.sl),'#ef535022']);
    }
  }
});

 test('grey terminal signals disappear three hours after publication; no TP/SL or pending records lost',()=>{
 const asOf=1000000, boundary=asOf-3*3600;
 const grey=['cancelled','expired','unresolved'].flatMap(status=>[
 {...signal,id:status+'old',status,createdAt:boundary,resolvedAt:boundary+100},
 {...signal,id:status+'new',status,createdAt:boundary+1,resolvedAt:boundary+200}]);
 const keep=['tp','sl','pending','active'].map(status=>({...signal,id:status,status,createdAt:boundary-200,resolvedAt:boundary}));
 const all=[...grey,...keep];const v=visibleGoldenSignals(all,asOf);assert.equal(v.length,7);assert.equal(all.length,10);assert.ok(v.every(s=>!s.id.endsWith('old')));
 const selected={...signal,status:'expired',createdAt:boundary,resolvedAt:boundary+100}; const visual=signalVisuals([selected],{bars,period:300,selectedId:selected.id,asOf});assert.equal(visual.labels.length,0);assert.equal(visual.lines.length,0);
 const pending=signalVisuals([{...signal,status:'pending'}],{bars,period:300,selectedId:signal.id,asOf});assert.equal(pending.labels[0].color,'#3b82f6');assert.equal(pending.lines[0].color,'#3b82f6');
 });

test("TP and SL remain on the chart when their entry predates the visible candles", () => {
  const chart = bars.slice(1);
  const tp = { ...signal, status: "tp", mode: "technical-replay", resolvedAt: 2100, exit: 104 };
  const sl = { ...signal, id: "live-loss", resolvedAt: 2100, exit: 97.5 };
  const old = { ...signal, id: "outside-chart", resolvedAt: 1500 };
  const visual = signalVisuals([tp, sl, old], { bars: chart, period: 300 });
  assert.deepEqual(visual.labels.map(({ x, y, color }) => ({ x, y, color })), [
    { x: 2099000, y: 104, color: "#22c55e" },
    { x: 2099000, y: 97.5, color: "#ef5350" },
  ]);
});

test("LIVE matches an identical setup across pairs, source timeframes, and differing statuses", () => {
  for (const market of ["BTCUSDT", "XAUUSD", "EURUSD", "USDJPY"]) {
    for (const timeframe of Object.keys(GOLDEN_LABELS)) {
      for (const liveStatus of Object.keys(GOLDEN_STATUS)) {
        for (const simStatus of Object.keys(GOLDEN_STATUS)) {
          const live = Object.freeze({ ...signal, id: "live", market, timeframe, mode: "live",
            status: liveStatus, createdAt: 980, sourceClosedAt: 900 });
          const sim = Object.freeze({ ...live, id: "sim", mode: "technical-replay", status: simStatus, createdAt: 900 });
          const replay = Object.freeze([sim]);
          assert.equal(liveGoldenCounterparts([live], replay).get("sim"), live);
          assert.equal(replay[0].status, simStatus);
          assert.equal(replay[0].createdAt, 900);
        }
      }
    }
  }
});

test("the same source candle does not merge separate trigger decisions or other setups", () => {
  const live = { ...signal, id: "live", market: "XAUUSD", timeframe: "1h", sourceClosedAt: 900,
    triggerClosedAt: 1200, method: "gold-swing-trigger", mode: "live", status: "active" };
  const sim = { ...live, mode: "technical-replay", status: "sl" };
  const replay = [
    { ...sim, id: "match", executionTimeframe: "15m" },
    { ...sim, id: "other-trigger", triggerClosedAt: 1500 },
    { ...sim, id: "other-source", sourceClosedAt: 600, triggerClosedAt: undefined },
    { ...sim, id: "other-market", market: "BTCUSDT" },
    { ...sim, id: "other-timeframe", timeframe: "4h" },
    { ...sim, id: "other-side", side: "sell" },
    { ...sim, id: "other-method", method: "gold-channel-correction" },
  ];
  assert.deepEqual([...liveGoldenCounterparts([live], replay)], [["match", live]]);
});

test("older native IDs match newer records even after visual retention expires", () => {
  const asOf = 10 * 86400;
  const live = { ...signal, status: "expired", resolvedAt: 1800 };
  const sim = { ...signal, id: "gm3-sim:XAUUSD:5m:900:buy:liquidity-sweep", mode: "technical-replay",
    market: "XAUUSD", sourceClosedAt: 900, status: "tp" };
  assert.deepEqual(visibleGoldenSignals([live], asOf), []);
  assert.equal(liveGoldenCounterparts([live], [sim]).get(sim.id), live);
  assert.deepEqual(visibleGoldenSignals([sim], asOf), [sim]);
});
