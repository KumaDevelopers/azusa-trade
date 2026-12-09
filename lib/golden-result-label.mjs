/** Realized gross price move only; not account P/L or net of fees. */
export function goldenResultLabel(signal, market, timezone = "Asia/Jakarta") {
  const side = signal.side === "buy" ? "Buy" : "Sell";
  const tf = ({"5m":"M5","15m":"M15","30m":"M30","1h":"H1","4h":"H4","1d":"D1","1w":"W1"})[signal.timeframe] || signal.timeframe;
  const status = ({tp:"TP",sl:"SL",pending:"PENDING",active:"ACTIVE",expired:"EXP",cancelled:"CANCEL",unresolved:"?"})[signal.status] || signal.status;
  const precision = Number.isInteger(market.precision) ? Math.max(0,Math.min(8,market.precision)) : 2;
  const format = n => Number.isFinite(n) ? n.toFixed(precision) : "-";
  let result = "";
  if (["tp","sl"].includes(signal.status) && Number.isFinite(signal.exit) && Number.isFinite(signal.entry)) {
    const delta = (signal.side === "buy" ? 1 : -1) * (signal.exit - signal.entry);
    const pip = market.id === "XAUUSD" ? .1 : market.category === "Forex" ? (market.quote === "JPY" ? .01 : .0001) : null;
    const amount = pip ? Math.round(delta / pip * 10) / 10 : Number(delta.toFixed(precision));
    result = `${amount > 0 ? "+" : ""}${amount}${pip ? " pips" : " " + (market.quote || "price units")} - `;
  }
  let date = "";
  if (Number.isFinite(signal.createdAt)) {
    const stamp = new Date(signal.createdAt * 1000);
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
        observed=`\nFill teramati ${t.replace(".",":")} (${tfLabel})`;
      } catch { observed="\nFill teramati (OHLC)"; }
    } else observed="\nFill lama: bukti waktu tidak lengkap";
  }
  const provenance = market.id === "XAUUSD" && signal.status === "active" ? (signal.mode === "technical-replay" ? "SIM · " : "LIVE · ") : "";
  return `${result}${provenance}Signal ${side} ${status}\nE: ${format(signal.entry)} | TP: ${format(signal.tp)}\nSL: ${format(signal.sl)} | ${tf}${signal.mode === "technical-replay" ? " | SIM" : ""}${date}${observed}`;
}
