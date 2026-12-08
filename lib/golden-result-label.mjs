/** Realized gross price move only; not account P/L or net of fees. */
export function goldenResultLabel(signal, market) {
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
  return `${result}Signal ${side} ${status}\nE: ${format(signal.entry)} | TP: ${format(signal.tp)}\nSL: ${format(signal.sl)} | ${tf}${signal.mode === "technical-replay" ? " | SIM" : ""}`;
}
