import { test } from "node:test";
import assert from "node:assert/strict";
import { goldenResultLabel } from "../lib/golden-result-label.mjs";
const gold = {id:"XAUUSD",category:"Metals",quote:"USD",precision:2};
const signal={side:"buy",timeframe:"1d",status:"tp",entry:3780,tp:3785,sl:3775,exit:3785,mode:"technical-replay"};
test("gold TP uses gross realized pips, fixed original levels, and SIM provenance",()=>{
  assert.equal(goldenResultLabel(signal,gold),"+50 pips - Signal Buy TP\nE: 3780.00 | TP: 3785.00\nSL: 3775.00 | D1 | SIM");
});
test("sell SL includes actual gap exit rather than theoretical SL",()=>{
  assert.match(goldenResultLabel({...signal,side:"sell",status:"sl",tp:3775,sl:3785,exit:3786},gold),/^-60 pips - Signal Sell SL/);
});
test("sell TP and buy SL preserve correct sign",()=>{
  assert.match(goldenResultLabel({...signal,side:"sell",tp:3775,sl:3785,exit:3775},gold),/^\+50 pips - Signal Sell TP/);
  assert.match(goldenResultLabel({...signal,status:"sl",exit:3775},gold),/^-50 pips - Signal Buy SL/);
});
test("pending and missing exit never pretend to be a realized gain",()=>{
  assert.match(goldenResultLabel({...signal,status:"pending"},gold),/^Signal Buy PENDING/);
  assert.match(goldenResultLabel({...signal,exit:null},gold),/^Signal Buy TP/);
});
test("crypto price change uses quote units, not an invented pip conversion",()=>{
  assert.match(goldenResultLabel(signal,{id:"BTCUSDT",category:"Crypto",precision:2,quote:"USDT"}),/^\+5 USDT - Signal Buy TP/);
});
test('chart label displays real publication date, not current time, in selected timezone',()=>{
  const createdAt=Date.parse('2026-12-08T03:35:00Z')/1000;
  assert.match(goldenResultLabel({...signal,createdAt},gold,'Asia/Jakarta'),/08\/12\/2026 10:35 WIB$/);
  assert.match(goldenResultLabel({...signal,createdAt},gold,'UTC'),/08\/12\/2026 03:35$/);
});
test("Gold label uses the WIB exit date for a result that crosses midnight", () => {
  const createdAt = Date.parse("2026-12-09T15:30:00Z") / 1000;
  const resolvedAt = Date.parse("2026-12-09T19:05:00Z") / 1000;
  assert.match(goldenResultLabel({ ...signal, createdAt, resolvedAt, mode: "live" }, gold),
    /D1 \| LIVE\nSelesai 10\/12\/2026 02:05 WIB$/);
  assert.match(goldenResultLabel({ ...signal, createdAt, resolvedAt, status: "pending" }, gold), /09\/12\/2026 22:30 WIB$/);
});

test("Gold CUT PROFIT and CUT LOSS show signed realized pips, using the actual exit", () => {
  const profit = { ...signal, status: "cut", entry: 3646.73, exit: 3652.59, r: .711 };
  const loss = { ...signal, status: "cut", side: "sell", entry: 3650, exit: 3652.34, r: -.4 };
  assert.match(goldenResultLabel(profit, gold), /^\+58\.6 pips - Signal Buy CUT PROFIT/);
  assert.match(goldenResultLabel(loss, gold), /^-23\.4 pips - Signal Sell CUT LOSS/);
  assert.match(goldenResultLabel({ ...loss, exit: null }, gold), /^Signal Sell CUT LOSS/);
});
