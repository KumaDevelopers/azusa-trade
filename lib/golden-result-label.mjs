import { GOLDEN_LABELS, goldenCutLabel, isGoldenOutcome } from "./golden-display.mjs";

/** Realized price move; CUT is net of recorded spread/commission, exit already includes modeled slippage. */
export function goldenRealizedMove(signal, market) {
  if (!Number.isFinite(signal.exit) || !Number.isFinite(signal.entry)) return null;
  const cost=signal.status === "cut" ? Math.max(0,Number(signal.costs?.spread)||0)+Math.max(0,Number(signal.costs?.commission)||0) : 0;
  const delta=(signal.side === "buy" ? 1 : -1)*(signal.exit-signal.entry)-cost;
  const precision=Number.isInteger(market.precision)?Math.max(0,Math.min(8,market.precision)):2;
  const pip=market.id === "XAUUSD" ? .1 : market.category === "Forex" ? (market.quote === "JPY" ? .01 : .0001) : null;
  const amount=pip ? Math.round(delta/pip*10)/10 : Number(delta.toFixed(precision));
  return `${amount>0?"+":""}${amount}${pip?" pips":" "+(market.quote||"price units")}`;
}

/** Realized gross price move only; not account P/L or net of fees. */
export function goldenResultLabel(signal, market, timezone = "Asia/Jakarta") {
  const side = signal.side === "buy" ? "Buy" : "Sell";
  const tf = GOLDEN_LABELS[signal.timeframe] || signal.timeframe;
  const status = signal.status === "cut" ? goldenCutLabel(signal) : ({tp:"TP",sl:"SL",pending:"PENDING",active:"ACTIVE",expired:"EXP",cancelled:"CANCEL",unresolved:"?"})[signal.status] || signal.status;
  const precision = Number.isInteger(market.precision) ? Math.max(0,Math.min(8,market.precision)) : 2;
  const format = n => Number.isFinite(n) ? n.toFixed(precision) : "-";
  const amount = isGoldenOutcome(signal) ? goldenRealizedMove(signal, market) : null;
  const result = amount === null ? "" : `${amount} - `;
  let date = "";
  const finished = market.id === "XAUUSD" && isGoldenOutcome(signal) && Number.isFinite(signal.resolvedAt);
  const labelAt = finished || signal.status === "cut" ? signal.resolvedAt ?? signal.createdAt : signal.createdAt;
  if (Number.isFinite(labelAt)) {
    const stamp = new Date(labelAt * 1000);
    if (Number.isFinite(stamp.getTime())) {
      try {
        const parts = Object.fromEntries(new Intl.DateTimeFormat("id-ID", {timeZone: timezone, day:"2-digit", month:"2-digit", year:"numeric", hour:"2-digit", minute:"2-digit", hourCycle:"h23"}).formatToParts(stamp).map(p => [p.type, p.value]));
        date = `\n${parts.day}/${parts.month}/${parts.year} ${parts.hour}:${parts.minute}${timezone === "Asia/Jakarta" ? " WIB" : ""}`;
      } catch { date = `\n${stamp.toISOString().slice(0,16).replace("T"," ")} UTC`; }
    }
  }
  // Gold ACTIVE must show when the price crossing was observed, not imply
  // that the limit filled at its publication time or the source candle open.
  let observed = "";
  if (market.id === "XAUUSD" && signal.status === "active") {
    if (Number.isFinite(signal.fillObservedAt)) {
      const evidence=signal.fillEvidence;
      const period=evidence?.periodSeconds;
      const tfLabel=period===60?"M1":period===300?"M5":period?`${period/60}m`:(signal.executionTimeframe||"OHLC").toUpperCase();
      try {
        const t=new Intl.DateTimeFormat("id-ID",{timeZone:timezone,hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).format(new Date(signal.fillObservedAt*1000));
        observed=`\n${signal.activationSource ? "Market virtual" : "Fill teramati"} ${t.replace(".",":")} (${tfLabel})`;
      } catch { observed="\nFill teramati (OHLC)"; }
    } else observed="\nFill lama: bukti waktu tidak lengkap";
  }
  if (signal.status === "cut") {
    const conflict = signal.conflictExit;
    const reason = conflict ? `Lawan ${GOLDEN_LABELS[conflict.timeframe] || conflict.timeframe} ${conflict.side.toUpperCase()}`
      : signal.structureExit ? "Break struktur" : signal.trailingExit ? "Trailing SL" : signal.sessionExit ? "Jeda WIB" : "";
    observed = `\nExit: ${format(signal.exit)}${reason ? " | " + reason : ""}`;
  }
  const provenance = market.id === "XAUUSD" && signal.status === "active" ? (signal.mode === "technical-replay" ? "SIM · " : "LIVE · ") : "";
  const source = signal.mode === "technical-replay" ? " | SIM" : finished && signal.mode === "live" ? " | LIVE" : "";
  if (finished && date) date = "\nSelesai " + date.slice(1);
  return `${result}${provenance}Signal ${side}${signal.activationSource ? " MARKET" : ""} ${status}\nE: ${format(signal.entry)} | TP: ${format(signal.tp)}\n${signal.trailingStop ? "SL trail: " + format(signal.trailingStop.price) : "SL: " + format(signal.sl)} | ${tf}${source}${date}${observed}`;
}
