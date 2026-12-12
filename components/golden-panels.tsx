"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowDownRight, ArrowUpRight, CheckCircle2, ChevronDown, Clock3, Download, ExternalLink, RefreshCw, ShieldCheck, Sparkles } from "lucide-react";
import { goldBookConflictFrames, goldBookVisible } from "../lib/golden-book-direction.mjs";
import { goldenRealizedMove } from "../lib/golden-result-label.mjs";
import { GOLDEN_LABELS, GOLDEN_STATUS, visibleGoldenSignals, isGoldenOutcome, isOpenGoldenSignal, goldenCutLabel } from "../lib/golden-display.mjs";
import { CRYPTO_COST_MODEL, cryptoRateCosts, looksLikeLegacyCryptoDefault, toCryptoRateModel } from "../lib/golden-crypto-costs.mjs";
import { GOLDEN_VERSION, GOLDEN_FRAMES, summarizeGoldenSignals } from "../lib/golden-engine.mjs";
import { goldenWibDay } from "../lib/golden-daily.mjs";
import { predictionScenarios } from "../lib/fundamentals.mjs";
import type { GoldenCosts, GoldenSignal, ForexTargetProfile, GoldenDayGroup, GoldenDailyReport } from "../lib/golden-types";
import type { Market } from "../lib/types";
import type { useGoldenSignals } from "./use-golden-signals";
import { download } from "./use-persisted";
import { number, stamp } from "./market-panels";

type EngineState = ReturnType<typeof useGoldenSignals>;
const methodNames: Record<string, string> = { "btc-flex-pullback": "BTC: pullback & reclaim", "btc-flex-range": "BTC: rejection batas range", "btc-flex-retest": "BTC: breakout & retest lokal", "btc-flex-swing-pullback": "BTC: pullback swing bertingkat", "gold-recovery-retest-v443": "Gold: break struktur & retest pemulihan", "gold-m5-structure-v430": "Gold M5: retest struktur / pullback", "gold-m5-edge-v430": "Gold M5: rejection batas range", "crypto-v429-continuation": "Crypto: kelanjutan tren & pullback", "crypto-v429-range-rejection": "Crypto: rejection batas range", "crypto-v429-breakout-retest": "Crypto: breakout & retest terkonfirmasi", "crypto-v429-sweep-reclaim": "Crypto: liquidity sweep & reclaim", "gold-m5-compact-retest": "Gold M5: reclaim batas range mikro", "gold-m5-micro-retest": "Gold M5: retest pivot mikro", "gold-directional-retest": "Gold: kelanjutan channel", "gold-channel-correction": "Gold: koreksi channel terkonfirmasi", "forex-trend-reclaim": "Forex: reclaim band EMA", "crypto-vwap-retest": "Crypto: rolling VWAP retest", "crypto-confirmed-breakout-retest": "Crypto: retest breakout volume", "gold-channel-reclaim": "Gold: retest channel kompresi", "gold-swing-pullback": "Gold: pullback swing terkonfirmasi", "gold-swing-range": "Gold: rejection range swing", "forex-session-pullback": "Forex: pullback tren", "forex-range-reclaim": "Forex: reclaim batas range", "crypto-volume-pullback": "Crypto: pullback volume", "crypto-compression-break": "Crypto: compression breakout", "range-rotation": "Rotasi range (pivot berulang)", "trend-resume": "Kelanjutan tren setelah pullback", "range-edge-retest": "Rejection batas range", "structure-retest": "Retest struktur lokal", "impulse-base-retest": "Retest base impuls", "liquidity-sweep": "Sweep & reclaim", "break-retest": "Break & retest", "trend-pullback": "Pullback tren",
  "zone-rejection": "Price action SNR/SND", "smc-sweep": "SMC sweep & BOS", "gold-m5-sweep": "M5 range sweep & reclaim", "gold-m15-sweep": "Liquidity sweep & reclaim", "gold-m30-sweep": "M30 range sweep & reclaim", "gold-h1-sweep": "H1 range sweep & reclaim", "gold-h4-sweep": "H4 range sweep & reclaim", "gold-d1-sweep": "D1 range sweep & reclaim", "gold-w1-sweep": "W1 range sweep & reclaim",
  "gold-swing-trigger": "Gold: konfirmasi swing lintas timeframe", "crypto-swing-trigger": "Crypto: swing dengan konfirmasi volume", "forex-micro-retest": "Forex: retest mikro", "forex-position-retest": "Forex: retest posisi", "forex-horizon-range": "Forex: range timeframe target" };
const statuses = GOLDEN_STATUS as Record<string, string>;
const tfNames: Record<string,string> = {...GOLDEN_LABELS};
const executionName=(tf:string)=>tf==="1m"?"M1":tfNames[tf]||tf;
const value = (input: unknown) => typeof input === "number" && Number.isFinite(input) ? input : null;
const metric = (state: EngineState, name: string) => value(state.report?.metrics?.[name]);
const time = (seconds: number, timezone: string) => stamp(seconds * 1000, timezone);

// The full ledger is retained; recent is a display-only view.
export function recentGoldenSignals<T extends { createdAt: number; status?: string; resolvedAt?: number | null }>(signals: T[], asOf: number) {
  return visibleGoldenSignals(signals, asOf).filter(s => Number.isFinite(s.createdAt) && s.createdAt >= asOf - 7 * 86400 && s.createdAt <= asOf);
}
export function goldenRecentAsOf(state: EngineState) {
  return Math.max(Date.now()/1000, state.report?.evaluatedAt ?? 0, state.replayReport?.evaluatedAt ?? 0);
}

export function useGoldenVisibilityClock() {
  const [now,setNow] = useState(0);
  useEffect(() => { const update=()=>setNow(Date.now()/1000); update(); const timer=setInterval(update,30000); return ()=>clearInterval(timer); },[]);
  return now;
}

export function goldenEmptyReason(state: EngineState, kind: "live" | "sim") {
  const live = kind === "live";
  const label = live ? "LIVE" : "SIM";
  const report = live ? state.report : state.replayReport;
  if (live && state.context.blocked) return `${label} · ${state.context.reason}`;
  if (!report) return `${label} · Pemindaian belum selesai.`;
  const relevantFrames = state.market.id === "XAUUSD" ? ["5m", "15m", "30m", "1h", "4h", "1d", "1w"] : [];
  const missing = relevantFrames.filter(frame => {
    const coverage = report.coverage[frame] as { sufficient?: boolean; status?: string } | undefined;
    return !coverage?.sufficient || coverage.status === "unavailable" || (live && ["5m", "15m", "30m"].includes(frame) && coverage.status !== "ready");
  });
  if (missing.length) return `${label} · Candle belum siap di ${missing.map(frame => tfNames[frame]).join(", ")}.`;
  const diagnostic = Object.values(report.diagnostics ?? {}) as { evaluated: number; patterns: number; published: number; triggerEvaluated?: number; triggerPatterns?: number }[];
  const checked = diagnostic.reduce((total, item) => total + item.evaluated, 0);
  const patterns = diagnostic.reduce((total, item) => total + item.patterns, 0);
  const counts = new Map<string, number>();
  for (const row of report.rejections) {
    const reason = String(row.reason);
    counts.set(reason, (counts.get(reason) ?? 0) + Number(row.count || 0));
  }
  const top = [...counts].sort((a, b) => b[1] - a[1]).slice(0, 3);
  if (top.length) return `${label} · ${checked} candle diperiksa / ${patterns} pola · ${top.map(([reason, count]) => `${reason} (${count}x)`).join(" · ")}`;
  return checked ? `${label} · Belum ada pola yang lolos dalam ${checked} candle yang diperiksa.` : `${label} · Belum ada candle tertutup yang bisa diperiksa.`;
}

export function goldenFrameSummary(state: EngineState, frame: string, kind: "live" | "sim") {
  const report = kind === "live" ? state.report : state.replayReport;
  const d = (report?.diagnostics ?? {}) as Record<string, { evaluated: number; patterns: number; published: number; triggerEvaluated?: number; triggerPatterns?: number }>;
  const row = d[frame];
  const reason = (report?.rejections ?? []).filter(r => String(r.timeframe) === frame).slice().sort((a,b) => Number(b.count) - Number(a.count))[0];
  return `${tfNames[frame] || frame} ${kind.toUpperCase()} · ${row?.evaluated ?? 0} candle · ${row?.patterns ?? 0} pola${row?.triggerEvaluated ? ` · ${row.triggerEvaluated} candle pemicu / ${row.triggerPatterns ?? 0} pola swing` : ""} · ${row?.published ?? 0} terbit pada scan${reason ? ` · ${String(reason.reason)}` : ""}`;
}

export function GoldenStatus({ state, replayForDisplay, onOpen }: { state: EngineState; replayForDisplay: GoldenSignal[]; onOpen: () => void }) {
  const blocked = useMemo(() => goldBookConflictFrames(state.signals, state.replayReport?.signals ?? []), [state.signals, state.replayReport]);
  const active = goldBookVisible(state.signals, blocked).filter(signal => !signal.reverseAtActivation && ["pending", "active"].includes(signal.status)).length;
  return <button className={"golden-status " + (!state.enabled ? "is-off" : state.context.blocked || blocked.length ? "is-waiting" : "is-ready")} onClick={onOpen}>
    <Sparkles size={13}/><strong>Golden Moment</strong><span>{!state.enabled ? "Jeda" : state.loading ? "Memeriksa" : blocked.length ? `${blocked.map(tf=>tfNames[tf]||tf).join(", ")} · tunggu arah` : active ? active + " live" : `${recentGoldenSignals(replayForDisplay, goldenRecentAsOf(state)).length} SIM 7 hari · ${state.context.blocked ? "news ditahan" : "0 live aktif"}`}</span>
  </button>;
}

function outcomeCounts(metrics: Record<string, unknown>) {
  const count = (key: string) => value(metrics[key]) ?? 0;
  const parts = [`${count("takeProfits")} TP`, `${count("stopLosses")} SL`];
  if (count("cutLosses")) parts.push(`${count("cutLosses")} CUT LOSS`);
  if (count("cutProfits")) parts.push(`${count("cutProfits")} CUT PROFIT`);
  if (count("breakEvenExits")) parts.push(`${count("breakEvenExits")} EXIT BE`);
  return parts.join(" · ");
}

function GoldenDailyPanel({live,sim,asOf}:{live?:GoldenDailyReport;sim?:GoldenDailyReport;asOf:number}) {
  const today=goldenWibDay(asOf) ?? "";
  const yesterday=goldenWibDay(asOf-86400) ?? "";
  const [chosen,setChosen]=useState<string|null>(null);
  const [frame,setFrame]=useState("all");
  const [basis,setBasis]=useState<"outcomes"|"issued">("outcomes");
  const dates=Array.from(new Set([today,yesterday,...Object.keys(live?.days??{}),...Object.keys(sim?.days??{})])).filter(Boolean).sort().reverse();
  const date=chosen&&dates.includes(chosen)?chosen:today;
  const groups=(r?:GoldenDailyReport,tf=frame):GoldenDayGroup|undefined=>tf==="all"?r?.days[date]:r?.days[date]?.frames[tf];
  const wr=(g?:GoldenDayGroup)=>g?.[basis].winRate == null?"—":number(g[basis].winRate,1)+"%";
  const counts=(g?:GoldenDayGroup)=>g?outcomeCounts(g[basis]):"Tidak ada hasil tercatat";
  return <div className="golden-daily">
    <strong>Performa harian · WIB</strong>
    <div className="golden-daily-controls"><label>Tanggal<select value={date} onChange={e=>setChosen(e.target.value===today?null:e.target.value)}>{dates.map(d=><option key={d} value={d}>{d===today?"Hari ini · ":d===yesterday?"Kemarin · ":""}{d}</option>)}</select></label><label>Timeframe<select value={frame} onChange={e=>setFrame(e.target.value)}><option value="all">Semua TF</option>{GOLDEN_FRAMES.map(tf=><option key={tf} value={tf}>{tfNames[tf]||tf}</option>)}</select></label><label>Hitung berdasarkan<select value={basis} onChange={e=>setBasis(e.target.value as "outcomes"|"issued")}><option value="outcomes">Tanggal selesai</option><option value="issued">Tanggal terbit</option></select></label></div>
    <div className="golden-metrics">{([["LIVE",live],["SIM",sim]] as const).map(([label,report])=>{const g=groups(report),m=g?.[basis];return <div key={label}><small>WR {label} · {date}</small><strong className={m?.winRate==null?"":m.winRate>=70?"golden-day-good":"golden-day-bad"}>{wr(g)}</strong><small>{counts(g)} · {m?.closed??0} selesai</small><small>Net {number(m?.netR??null,2)}R · terbit {g?.issued.totalSignals??0} · fill {g?.fills??0}</small><small>CANCEL {m?.cancelled??0} · EXP {m?.expired??0} · ? {m?.unresolved??0}</small></div>})}</div>
    <p className="golden-validation">{basis==="outcomes"?"Hasil dikelompokkan sesuai tanggal posisi selesai. CUT LOSS masuk loss dan CUT PROFIT masuk win.":"Hasil dari sinyal yang terbit pada tanggal tersebut, diketahui sampai waktu laporan."} Target evaluasi ≥70%; bukan jaminan. Tidak ada posisi selesai = —, semua posisi loss = 0%. LIVE dan SIM tidak digabung.</p>
    <div className="golden-daily-table"><table><thead><tr><th>TF</th><th>LIVE WR</th><th>Win/Loss</th><th>SIM WR</th><th>Win/Loss</th></tr></thead><tbody>{GOLDEN_FRAMES.map(tf=>{const l=groups(live,tf),s=groups(sim,tf);return <tr key={tf}><td>{tfNames[tf]||tf}</td><td>{wr(l)}</td><td>{l?.[basis].wins??0}/{l?.[basis].losses??0}</td><td>{wr(s)}</td><td>{s?.[basis].wins??0}/{s?.[basis].losses??0}</td></tr>})}</tbody></table></div>
    <p className="golden-validation">{((live?.excluded??0)+(sim?.excluded??0))>0 && "Ada catatan dengan waktu di luar cakupan atau tidak valid; lihat diagnostic. "}Update LIVE: {live?time(live.asOf,"Asia/Jakarta"):"belum tersedia"} · SIM: {sim?time(sim.asOf,"Asia/Jakarta"):"belum tersedia"}. Hari tanpa cakupan tidak berarti strategi tidak rugi. LIVE adalah observasi virtual pada browser ini; SIM bukan transaksi nyata.</p>
  </div>;
}

export function GoldenPanel({ state, replayForDisplay, market, timezone, selectedId, onSelect, enabled, onToggle, costs, onCosts, showReplay, onToggleReplay,onForexProfile }: {
  state: EngineState; replayForDisplay: GoldenSignal[]; market: Market; timezone: string; selectedId: string; onSelect: (id: string) => void;
  enabled: boolean; onToggle: () => void; showReplay: boolean; onToggleReplay: () => void; costs: GoldenCosts | null; onCosts: (costs: GoldenCosts) => void; onForexProfile: (profile:ForexTargetProfile)=>void;
}) {
  const [selectedFilter, setFilter] = useState<string | null>(null);
  const [historyMessage, setHistoryMessage] = useState("");
  const blocked = useMemo(() => goldBookConflictFrames(state.signals, state.replayReport?.signals ?? []), [state.signals, state.replayReport]);
  const active = goldBookVisible(state.signals, blocked).filter(signal => !signal.reverseAtActivation && ["pending", "active"].includes(signal.status)).length;
  const filter = selectedFilter ?? (active > 0 ? "open" : "closed");
  const [shown, setShown] = useState(30);
  const clock = useGoldenVisibilityClock();
  const asOf = Math.max(clock, goldenRecentAsOf(state));
  const replay = (state.replayReport?.signals ?? []).filter(signal => !signal.reverseAtActivation);
  const shownReplay = useMemo(() => goldBookVisible(visibleGoldenSignals(replayForDisplay, asOf), blocked), [replayForDisplay, asOf, blocked]);
  const recentReplay = useMemo(() => recentGoldenSignals(shownReplay, asOf), [shownReplay, asOf]);
  const archive = useMemo(() => shownReplay.filter(s => !recentReplay.some(r => r.id === s.id)), [shownReplay, recentReplay]);
  const shownLive = useMemo(() => goldBookVisible(visibleGoldenSignals(state.signals, asOf), blocked), [state.signals, asOf, blocked]);
  // Visual retention never removes an outcome/status from period statistics.
  const replayMetrics = useMemo(() => summarizeGoldenSignals(replay.filter(signal =>
    Number.isFinite(signal.createdAt) && signal.createdAt <= asOf && (filter === "archive" ? signal.createdAt < asOf - 7 * 86400 : signal.createdAt >= asOf - 7 * 86400)), "technical-replay"), [filter, replay, asOf]);
  const replayClosed = value(replayMetrics.closed) ?? 0;
  const replayEmpty = replay.length > replayForDisplay.length
    ? "Setup ganda ditampilkan sebagai LIVE. Riwayat SIM lengkap tersedia di diagnostik."
    : filter === "archive" ? "Belum ada arsip SIM." : "Belum ada SIM dalam tujuh hari terakhir.";
  const simOpen = useMemo(() => shownReplay.filter(isOpenGoldenSignal), [shownReplay]);
  const visible = useMemo(() => {
    if (filter === "sim") return [...recentReplay].reverse();
    if (filter === "archive") return [...archive].reverse();
    if (filter === "all") return [...shownLive].reverse();
    if (filter === "open") return [...shownLive.filter(isOpenGoldenSignal).reverse(), ...[...simOpen].reverse()];
    const byLatestResult = (a: GoldenSignal, b: GoldenSignal) => (b.resolvedAt ?? b.createdAt) - (a.resolvedAt ?? a.createdAt);
    return [...shownLive.filter(isGoldenOutcome).sort(byLatestResult), ...shownReplay.filter(isGoldenOutcome).sort(byLatestResult)];
  }, [shownLive, shownReplay, simOpen, filter, recentReplay, archive]);
  const dollar = state.context.dollarTrend;
  const newsWatch = state.report?.newsWatch;
  const recentCandidates = state.report?.candidates?.length ? state.report.candidates : state.replayReport?.candidates ?? [];
  const dollarLabel = dollar?.direction === 1 ? "Menguat · prioritas SELL XAUUSD" :
    dollar?.direction === -1 ? "Melemah · prioritas BUY XAUUSD" : "Netral";
  const exportLedger = () => download("Golden-Moment-" + market.id + "-ledger.json", JSON.stringify({ version: "golden-v3.0", engineVersion: GOLDEN_VERSION, market: market.id, source: state.source, startedAt: state.ledgerStartedAt,
    exportedAt: Date.now() / 1000, assumptions: costs, report: state.report,
    note: "Observasi forward di browser ini; bukan broker fill. Semua versi penerbitan tetap tercatat. Target 70–80% belum diverifikasi out-of-sample. Data yang terputus dilaporkan sebagai unresolved." }, null, 2), "application/json");
  return <section className="golden-panel">
    <div className="golden-panel-heading"><div><span className="golden-eyebrow">TEKNIKAL + FUNDAMENTAL · v{GOLDEN_VERSION}</span><h3><Sparkles size={18}/>Golden Moment</h3></div><button className="icon-btn" onClick={state.refresh} disabled={!enabled || state.refreshing} title="Periksa data terbaru"><RefreshCw size={15} className={state.refreshing ? "golden-spin" : ""}/></button></div>
    <div className="golden-summary"><span>{market.id} · {market.id === "XAUUSD" ? "M5–W1 · verifikasi limit M1/M5" : market.category === "Crypto" ? "Crypto · regime adaptif M5–W1" : market.category === "Forex" ? "Forex · pullback & range" : "Semua timeframe"}</span><button className={"golden-toggle " + (enabled ? "on" : "")} onClick={onToggle} aria-pressed={enabled}>{enabled ? "Aktif" : "Dijeda"}</button></div>
    {market.category === "Crypto" && <p className="golden-validation">Crypto v4.29 · metode khusus tren, range, breakout/retest, sweep/reclaim. Versi eksperimen; target performa belum terverifikasi. Riwayat LIVE lama tetap tercatat.</p>}
    {!state.supported && <p className="golden-notice">Mesin ini tersedia untuk crypto, logam, dan forex. Data yield / indeks belum digunakan sebagai setup.</p>}
    <div className={"golden-context " + (newsWatch || state.context.blocked ? "waiting" : "ready")}>
      <ShieldCheck size={17}/><div><strong>{!enabled ? "Pemindaian dijeda" : newsWatch ? "NEWS WATCH · Sinyal baru dijeda" : state.loading ? "Memeriksa candle dan kalender" : state.context.blocked ? "Sinyal baru ditahan" : "Konteks siap diperiksa"}</strong>
      {enabled && newsWatch
        ? <p>{newsWatch.title} · jeda sampai {time(newsWatch.until, "Asia/Jakarta")} WIB. {newsWatch.recommendation}</p>
        : <p>{!enabled ? "Riwayat tetap tersimpan. Aktifkan untuk memeriksa setup dan hasil berikutnya." : state.context.reason}</p>}</div>
    </div>
    {market.id === "XAUUSD" && <p className="golden-validation">DXY H1 · {dollar ? `${dollarLabel} · ${number(dollar.changePct, 2)}% dalam 6 jam` : "Data pasar belum tersedia atau kedaluwarsa"}</p>}
    {blocked.length > 0 && <p className="golden-notice">{blocked.map(tf=>tfNames[tf]||tf).join(", ")} · BUY dan SELL bertentangan. Tunggu konfirmasi arah serta bukti harga exit/fill; kedua instruksi ditahan sementara. Catatan asli tetap ada di ledger/diagnostik.</p>}
    {(state.error || state.storageError) && <p className="golden-notice">{state.error || state.storageError}</p>}
    {state.reviewRequired && state.recoveryRaw && <button className="subtle-button golden-more" onClick={() => download("Golden-Ledger-Recovery-" + market.id + ".json", state.recoveryRaw!, "application/json")}><Download size={14}/>Unduh riwayat untuk dipulihkan</button>}
    <GoldenDailyPanel live={state.report?.daily} sim={state.replayReport?.daily} asOf={asOf}/>
    {state.replayCheckpoint && <p className="golden-validation">Riwayat SIM tersimpan di browser sejak {time(state.replayCheckpoint.startedAt,"Asia/Jakarta")} WIB. Cakupan sebelum waktu tersebut bergantung pada candle yang tersedia saat mulai.</p>}
    {state.replayStorageError && <p className="golden-notice">{state.replayStorageError}</p>}
    <details className="golden-validation"><summary>Statistik historis seluruh cakupan (bukan win rate harian)</summary><p>LIVE semua versi · {outcomeCounts(state.report?.metrics ?? {})} · WR {metric(state,"winRate") === null ? "—" : number(metric(state,"winRate"),1)+"%"}.</p><p>SIM · {outcomeCounts(state.replayReport?.metrics ?? {})} · WR {value(state.replayReport?.metrics?.winRate) === null ? "—" : number(value(state.replayReport?.metrics?.winRate),1)+"%"}.</p></details>
    <div className="golden-coverage" aria-label="Kesiapan timeframe">{Object.keys(tfNames).map(frame => {
      const coverage = state.report?.coverage?.[frame] as { bars?: number; cap?: number; status?: string } | undefined;
      const error = state.frames[frame]?.error;
      return <span key={frame} className={!error && coverage?.status === "ready" ? "ready" : "waiting"} title={error || `${coverage?.bars ?? 0}/${market.category === "Crypto" ? 400 : 180} candle · ${coverage?.status ?? "memuat"}`}>{tfNames[frame]}<i/></span>;
    })}</div>
    <div className="golden-list-toolbar"><div className="golden-filters">{[["open", `Aktif (${active + simOpen.length})`], ["closed", "Hasil posisi"], ["all", "Semua LIVE"], ["sim", `SIM 7 hari (${recentReplay.length})`], ["archive", `Arsip (${archive.length})`]].map(([id, title]) => <button key={id} className={filter === id ? "selected" : ""} onClick={() => { setFilter(id); setShown(30); }}>{title}</button>)}</div><button className="icon-btn tiny" title="Unduh ledger lengkap" onClick={exportLedger} disabled={!state.report}><Download size={15}/></button></div>
    <div className="golden-replay-note"><label> Pulihkan hasil LIVE lama (JSON ledger / diagnostik): <input type="file" accept=".json,application/json" disabled={!state.report || state.reviewRequired} onChange={async e=>{
      const file=e.currentTarget.files?.[0]; e.currentTarget.value="";
      if(!file)return;
      try { if(file.size>25*1024*1024) throw new Error("File terlalu besar (maksimal 25 MB)."); setHistoryMessage(state.restoreHistory(JSON.parse(await file.text()))); }
      catch(error){setHistoryMessage(error instanceof Error?error.message:"Gagal membaca arsip.");}
    }}/></label><p>Hanya hasil LIVE selesai yang benar-benar tercatat di file asli. TP/SL/CUT diimpor bersama, hasil terminal yang ada tidak ditimpa. SIM tidak dipromosikan menjadi LIVE.</p>{historyMessage&&<p role="status">{historyMessage}</p>}</div>
    <div className="golden-replay-note"><label><input type="checkbox" checked={showReplay} onChange={onToggleReplay}/> Tampilkan hasil SIM di chart</label><p><strong>{filter === "archive" ? "Arsip SIM · terbit lebih dari 7 hari lalu" : "SIM 7 hari · berdasarkan tanggal terbit"}</strong> · {replayClosed} selesai · WR {value(replayMetrics.winRate) === null ? "—" : number(value(replayMetrics.winRate), 1) + "%"} · {replayClosed ? `${outcomeCounts(replayMetrics)} · Net ${number(value(replayMetrics.netR), 2)}R setelah biaya.` : "Belum ada hasil SIM yang selesai."} {(value(replayMetrics.pending) ?? 0) + (value(replayMetrics.active) ?? 0)} rencana SIM terbuka.</p><p>{market.id === "XAUUSD" ? "Replay teknikal memakai jadwal news yang sudah diketahui, tanpa backfill actual atau DXY historis. Sejak v4.49, posisi SIM yang masih terbuka dapat di-cut atau di-cancel ketika arah LIVE/SIM pada timeframe yang sama bertentangan dan arah dominan terkonfirmasi" : "Replay teknikal tanpa fundamental historis"}; hasil ini terpisah dari LIVE. Resolusi eksekusi mengikuti label tiap signal. Status abu-abu disembunyikan 3 jam sejak terbit; ledger audit tetap lengkap. Hasil dari seluruh cakupan tersedia di tab Hasil posisi.</p></div>
    <div className="golden-signal-list">
      {visible.slice(0, shown).map(signal => <SignalCard key={signal.id} signal={signal} selected={signal.id === selectedId} market={market} timezone={timezone} onClick={() => onSelect(signal.id)}/>)}
      {!visible.length && <div className="golden-empty"><Clock3 size={22}/><strong>{state.loading ? "Memeriksa tujuh timeframe" : filter === "open" ? "Belum ada setup Golden aktif" : "Belum ada hasil pada filter ini"}</strong><p>{!enabled ? "Aktifkan Golden Moment untuk memindai candle." : state.error || (filter === "sim" || filter === "archive" ? replayEmpty : filter === "closed" ? "Belum ada posisi yang selesai pada pair ini." : goldenEmptyReason(state, "live"))}</p></div>}
      {visible.length > shown && <button className="subtle-button golden-more" onClick={() => setShown(count => count + 30)}>Tampilkan {Math.min(30, visible.length - shown)} lainnya<ChevronDown size={14}/></button>}
    </div>
    <details className="golden-details"><summary>{newsWatch ? "Rekomendasi WATCH saat news" : "Kandidat WATCH terbaru"}</summary>
      {[...recentCandidates].sort((a, b) => Number(b.sourceClosedAt) - Number(a.sourceClosedAt)).slice(0, 12).map((row, i) => <div key={String(row.id ?? i)} className="golden-replay-note"><strong>{tfNames[String(row.timeframe)] ?? String(row.timeframe)} · {String(row.side).toUpperCase()} · {methodNames[String(row.method)] ?? String(row.method)} · Konfluensi {number(value(row.score), 0)}/100</strong><p>{Array.isArray(row.rejectionReasons) ? row.rejectionReasons.join(" · ") : "Belum terkonfirmasi"}</p></div>)}
      {!recentCandidates.length && <p>Belum ada kandidat WATCH dari candle yang dipindai.</p>}
    </details>
    <details className="golden-details" open={!state.signals.length}><summary>Diagnostik scan &amp; alasan setup ditahan</summary>
      {market.category === "Crypto" && Object.entries(state.replayReport?.diagnostics ?? {}).map(([tf, raw]) => {const d=raw as typeof raw & {regimes?: Record<string, number>};return d.regimes ? <p key={tf+"-regime"}>{tfNames[tf]} kondisi SIM: {d.regimes.trend} tren · {d.regimes.range} range · {d.regimes.extreme} ekstrem · {d.regimes.missing} data belum lengkap · {d.regimes.noVolume} volume kurang</p> : null;})}
      <p>WATCH di chart adalah kandidat yang ditolak, bukan order atau hasil trade.</p>
      {Object.entries((state.report?.diagnostics ?? {}) as Record<string, { evaluated: number; patterns: number; rejected: number; published: number }>).map(([tf, d]) => <p key={tf + "-live-scan"}>{tfNames[tf]} LIVE: {d.evaluated} candle diperiksa · {d.patterns} pola · {d.rejected} ditolak · {d.published} terbit pada scan terakhir</p>)}
      {Object.entries((state.replayReport?.diagnostics ?? {}) as Record<string, { evaluated: number; patterns: number; rejected: number; published: number }>).map(([tf, d]) => <p key={tf + "-scan"}>{tfNames[tf]} SIM: {d.evaluated} candle diperiksa · {d.patterns} pola · {d.rejected} ditolak · {d.published} terbit</p>)}
      {Object.entries(state.report?.coverage ?? {}).map(([tf, raw]) => { const c = raw as { bars?: number; status?: string; reason?: string }; return <p key={tf}>{executionName(tf)}: {c.bars ?? 0} candle tertutup · {c.status}{c.reason ? ` · ${c.reason}` : ""}</p>; })}
      {(state.replayReport?.rejections ?? []).length > 0 && <p>SIM: {(state.replayReport?.rejections ?? []).slice().sort((a,b) => Number(b.count) - Number(a.count)).slice(0, 4).map(r => `${String(r.reason)} (${String(r.count)})`).join(" · ")}</p>}
      {(state.report?.rejections ?? []).length ? <ul>{(state.report?.rejections ?? []).map((row, i) => <li key={i}><strong>{tfNames[String(row.timeframe)] || String(row.timeframe)}</strong> {String(row.reason ?? "Menunggu konfirmasi")}</li>)}</ul> : <p>Tidak ada alasan penolakan baru pada scan ini (setup bisa belum terbentuk atau sudah tercatat). Tidak ada kuota sinyal harian.</p>}
      {state.report?.warnings?.map((warning, i) => <p key={i}>{warning}</p>)}
    </details>
    {market.category === "Forex" && <details className="golden-details"><summary>Profil target forex</summary>
      <p>Balanced memakai target lokal atau target awal dalam range HTF di M5/M15/M30/H1 dengan minimum 8/12/18/24 pip bersih. Position Retest H1 memakai target lokal bila ruang TP memenuhi minimum pip dan RR. H4–W1 memakai target swing.</p>
      <label>Profil per pair <select value={state.forexTargetProfile} onChange={event => onForexProfile(event.target.value as ForexTargetProfile)}>
        <option value="balanced">Balanced</option><option value="extended">Extended (30+ pip)</option><option value="intraday">Intraday (range HTF extended)</option>
      </select></label>
    </details>}
    <details className="golden-details"><summary>Biaya &amp; metode penghitungan</summary><p>Asumsi dalam satuan harga {market.quote || "USD"}; sesuaikan dengan broker / bursa. Spread dan komisi adalah biaya round-trip. Biaya setiap sinyal dikunci saat terbit.</p>
      {costs && market.category === "Crypto" && <><p>{costs.rateModel === CRYPTO_COST_MODEL ? "Mode persentase otomatis: spread 0,015%, komisi round-trip 0,20%, slippage stop 0,02% dari harga setiap entry. Ini asumsi default, bukan tarif bursa terverifikasi." : looksLikeLegacyCryptoDefault(costs) ? "Biaya nominal tersimpan cocok dengan pola default lama dan mungkin dihitung pada harga BTC/crypto yang berbeda. Konfirmasi perubahan mode jika sesuai tarifmu." : "Mode nominal manual: biaya tersimpan tidak diubah otomatis."}</p>{costs.rateModel === CRYPTO_COST_MODEL ? <button className="subtle-button" onClick={() => { const price=state.frames["5m"]?.bars.at(-1)?.close; const fixed=typeof price === "number" ? cryptoRateCosts(price,10 ** -(market.precision ?? 2)) : null; onCosts(fixed ?? {spread:costs.spread,commission:costs.commission,slippage:costs.slippage}); }}>Ubah ke nominal manual</button> : <button className="subtle-button" onClick={() => onCosts(toCryptoRateModel(costs))}>Gunakan tarif default persentase (asumsi)</button>}</>}
      {costs && costs.rateModel !== CRYPTO_COST_MODEL && <div className="golden-costs">{([["spread", "Spread"], ["commission", "Komisi round-trip"], ["slippage", "Slippage stop"]] as const).map(([key, label]) => <label key={key}>{label}<input type="number" min="0" step="any" inputMode="decimal" value={costs[key]} onChange={event => {
        const next = Number(event.target.value); if (event.target.value !== "" && Number.isFinite(next) && next >= 0) onCosts({ ...costs, [key]: next });
      }}/></label>)}</div>}
      <p>Gold LIVE memakai M1 tertutup jika siap saat penerbitan, selain itu M5. Pending tidak diaktifkan oleh wick sebelum publikasi. Gold SIM M5 memakai M1 bila tersedia, dan swing SIM memakai M5 sejak cakupan M5; candle sumber/pemicu hanya sebelum cakupan itu. Forex/crypto tetap memakai eksekusi LIVE M5. Sistem tidak mengirim order. Jika urutan TP dan SL dalam satu candle tidak diketahui, hasil konservatif digunakan. Fill broker nyata dapat berbeda.</p>
      <p>Drawdown: {number(metric(state, "maxDrawdownR"), 2)}R · Ekspektasi: {number(metric(state, "expectancyR"), 2)}R/trade · Hasil belum lengkap: {metric(state, "unresolved") ?? 0}. R dihitung per trade; posisi bersamaan belum menjadi simulasi ukuran portofolio.</p>
      <p>Input per timeframe: crypto 400; forex / gold 180. Scanner memantau semua tab pasar yang terbuka (maksimal 5) selama halaman dan Golden aktif, termasuk tab yang tidak sedang dipilih. Menutup tab/halaman menghentikan pemantauan pair tersebut. Bukan layanan server 24 jam. Riwayat perangkat lain belum disinkronkan.</p>
    </details>
    {state.updatedAt > 0 && <p className="golden-updated">Diperiksa {time(state.updatedAt, timezone)} · {state.source}</p>}
  </section>;
}

function SignalCard({ signal, market, selected, timezone, onClick }: { signal: GoldenSignal; market: Market; selected: boolean; timezone: string; onClick: () => void }) {
  const buy = signal.side === "buy";
  const early = signal.status === "cut";
  const statusClass = early && (signal.r ?? 0) < 0 ? "cut-loss" : signal.status;
  const dollarAtEntry = signal.fundamental?.dollarTrend;
  const { zone, sweep, bos, fvg } = signal.priceAction ?? {};
  const levels = [
    zone ? `${zone.kind} ${number(zone.low, market.precision)}–${number(zone.high, market.precision)}` : null,
    sweep != null ? `Sweep ${number(sweep, market.precision)}` : null,
    bos != null ? `BOS ${number(bos, market.precision)}` : null,
    fvg != null ? `Titik tengah FVG ${number(fvg, market.precision)}` : null,
  ].filter(Boolean).join(" · ");
  return <button className={"golden-card " + (selected ? "selected " : "") + signal.side} onClick={onClick} aria-pressed={selected}>
    <div className="golden-card-top"><strong>{buy ? <ArrowUpRight size={16}/> : <ArrowDownRight size={16}/>} {buy ? "BUY" : "SELL"} {signal.activationSource ? "MARKET" : "LIMIT"}<span>{signal.mode === "technical-replay" ? "SIM · " : "LIVE · "}{tfNames[signal.timeframe]}</span></strong><small className={"golden-trade-status status-" + statusClass}>{early ? goldenCutLabel(signal) : signal.status === "active" && signal.activationSource ? "Market virtual aktif" : statuses[signal.status] || signal.status}</small></div>
    <div className="golden-card-title">{methodNames[signal.method] || signal.method}<span title="Skor konfluensi aturan; bukan probabilitas menang">Konfluensi {number(signal.score, 0)}/100</span></div>
    <p className="golden-card-activation">Terbit dengan {signal.version ? `v${signal.version}` : "versi tidak tercatat"} · {time(signal.createdAt, timezone)}</p>
    {signal.mode === "technical-replay" && signal.executionTimeframe && <p className="golden-card-activation">Simulasi OHLC {executionName(signal.executionTimeframe)} (sumber/pemicu)</p>}
    {isGoldenOutcome(signal) && signal.resolvedAt != null && <p className="golden-card-activation">Selesai {time(signal.resolvedAt, timezone)}{signal.outcomeTimeframe && ` · hasil dari OHLC ${tfNames[signal.outcomeTimeframe] || signal.outcomeTimeframe}`}</p>}
    {signal.status === "pending" && signal.validFrom != null && <p className="golden-card-activation">Limit mulai {time(signal.validFrom, timezone)}{signal.executionTimeframe && ` · verifikasi ${executionName(signal.executionTimeframe)}`}</p>}
    {market.id === "XAUUSD" && signal.fillObservedAt != null && <p className="golden-card-activation">{signal.activationSource ? "Market virtual pada" : "Fill virtual teramati"} {time(signal.fillObservedAt, timezone)}{signal.fillEvidence && ` · OHLC ${signal.fillEvidence.periodSeconds/60}m · Low ${number(signal.fillEvidence.low,market.precision)} / High ${number(signal.fillEvidence.high,market.precision)}`} (bukan fill broker)</p>}
    {market.id === "XAUUSD" && signal.status === "active" && signal.fillObservedAt == null && <p className="golden-card-activation">Riwayat lama: waktu fill tidak terverifikasi.</p>}
    <div className="golden-card-levels"><div><small>Entry</small><b>{number(signal.entry, market.precision)}</b></div><div><small>TP</small><b>{number(signal.tp, market.precision)}</b></div><div><small>{signal.trailingStop ? "SL trail" : "SL"}</small><b>{number(signal.trailingStop?.price ?? signal.sl, market.precision)}</b></div></div>
    {signal.trailingStop && <p className="golden-card-activation">SL awal {number(signal.sl, market.precision)} · Langkah trailing {number(signal.trailingStop.step * 100, 0)}% · {time(signal.trailingStop.updatedAt, timezone)}</p>}
    <div className="golden-card-foot">{early ? <><span>Hasil cut bersih</span><span>{goldenRealizedMove(signal, market) ?? "—"}</span></> : <><span>RR net {number(signal.netRR, 2)}</span><span>{typeof signal.r === "number" ? (signal.r >= 0 ? "+" : "") + number(signal.r, 2) + "R" : "Level tetap"}</span></>}</div>
    {early && <p className="golden-card-activation">Harga exit virtual {number(signal.exit, market.precision)}</p>}
    {(early || signal.status === "cancelled" || signal.status === "unresolved") && typeof signal.resolution === "string" && <p className="golden-card-activation">{signal.resolution}</p>}
    {selected && levels && <p className="golden-card-activation">{levels}</p>}
    {selected && dollarAtEntry && <p className="golden-card-activation">DXY saat terbit · {dollarAtEntry.direction > 0 ? "menguat" : dollarAtEntry.direction < 0 ? "melemah" : "netral"} · {number(dollarAtEntry.changePct, 2)}% dalam 6 jam</p>}
    {market.category === "Forex" && value(signal.plannedNetPips) !== null && <p className="golden-card-activation">Rencana TP bersih {number(value(signal.plannedNetPips), 1)} pips{typeof signal.targetTimeframe === "string" ? ` · acuan ${tfNames[signal.targetTimeframe] || signal.targetTimeframe}` : ""}{value(signal.minNetTargetPips) !== null ? ` · minimum ${number(value(signal.minNetTargetPips), 0)} pips` : ""}. Belum merupakan hasil terealisasi.</p>}
    {market.id === "XAUUSD" && signal.timeframe === "5m" && <p className="golden-card-activation">Jarak dari entry · TP {number(Math.abs(signal.tp - signal.entry) / .1, 1)} pip · SL {number(Math.abs(signal.sl - signal.entry) / .1, 1)} pip{typeof signal.targetTimeframe === "string" ? ` · acuan TP ${tfNames[signal.targetTimeframe] || signal.targetTimeframe}` : ""}</p>}
    {selected && <div className="golden-card-detail"><p>Area entry {number(signal.entryLow, market.precision)}–{number(signal.entryHigh, market.precision)}. Order limit tepat di {number(signal.entry, market.precision)}.</p><p>Terbit {time(signal.createdAt, timezone)}<br/>{signal.validFrom != null && <>Aktif mulai {time(signal.validFrom, timezone)}<br/></>}Berlaku sampai {time(signal.expiresAt, timezone)}</p><p>{signal.reasons?.join(" · ")}</p>{typeof signal.targetBasis === "string" && <p>{signal.targetBasis}</p>}<small>Skor adalah penilaian syarat setup, bukan probabilitas menang.</small></div>}
  </button>;
}

export function NewsPredictionPanel({ state, market, timezone }: { state: EngineState; market: Market; timezone: string }) {
  const items = useMemo(() => predictionScenarios(state.snapshot, market, Date.now() / 1000), [state.snapshot, market, state.updatedAt]);
  return <section className="golden-panel news-prediction-panel">
    <div className="golden-panel-heading"><div><span className="golden-eyebrow">USD · CPI / NFP / PPI</span><h3><Sparkles size={18}/>Prediksi news</h3></div><button className="icon-btn" title="Perbarui fundamental" onClick={state.refresh} disabled={!state.enabled || state.refreshing}><RefreshCw size={15}/></button></div>
    {!state.enabled && <p className="golden-notice">Pemindaian dijeda. Angka di bawah adalah snapshot terakhir; aktifkan kembali Golden Moment untuk memperbarui.</p>}
    <p className="golden-description">Bandingkan consensus, proyeksi provider, dan actual. Baca kemungkinan respons {market.id} sebelum menunggu konfirmasi harga.</p>
    <div className={"golden-context " + (state.snapshot?.status === "live" ? "ready" : "waiting")}><ShieldCheck size={17}/><div><strong>{state.snapshot?.status === "live" ? "Data actual & consensus terhubung" : state.snapshot?.status === "calendar_only" ? "Kalender tersedia · angka belum terhubung" : "Menunggu feed fundamental"}</strong><p>{state.snapshot?.reason || "Memeriksa koneksi kalender ekonomi."}</p></div></div>
    <p className="golden-validation">Skenario bersifat kondisional. Proyeksi provider bukan actual, dan tidak diberi persentase akurasi tanpa hasil kalibrasi.</p>
    {!items.length && <div className="golden-empty"><Clock3 size={22}/><strong>Belum ada event yang dapat ditampilkan</strong><p>Jadwal yang belum diterima tidak dianggap sebagai hari tanpa risiko news.</p></div>}
    {items.map((item: { id: string; title: string; scheduledAt: number; timePrecision: string; status: string; forecast: string | null; previous: string | null; projection: string | null; actual: string | null; source: string; sourceUrl?: string | null; providerUrl?: string | null; scenarios: { condition: string; interpretation: string }[] }) => <article className="golden-news-card" key={item.id}>
      <div className="golden-news-heading"><span className="golden-news-currency">USD</span><small>{item.status === "released" ? <><CheckCircle2 size={12}/>Dirilis</> : item.status === "awaiting_release" ? "Menunggu actual" : "Akan datang"}</small></div>
      <h4>{item.title}</h4><time>{time(item.scheduledAt, timezone)}{item.timePrecision !== "exact" ? " · jam estimasi" : ""}</time>
      <dl className="golden-news-values"><div><dt>Previous</dt><dd>{item.previous ?? "—"}</dd></div><div><dt>Consensus</dt><dd>{item.forecast ?? "—"}</dd></div><div><dt>Proyeksi</dt><dd>{item.projection ?? "—"}</dd></div><div><dt>Actual</dt><dd>{item.actual ?? "Belum tersedia"}</dd></div></dl>
      <details className="golden-news-scenarios" open={item.status !== "released"}><summary>Skenario dampak</summary>{item.scenarios.map((scenario, i) => <div key={i}><strong>{scenario.condition}</strong><p>{scenario.interpretation}</p></div>)}</details>
      {(item.sourceUrl || item.providerUrl) && <a href={item.sourceUrl || item.providerUrl || undefined} target="_blank" rel="noreferrer">{item.source}<ExternalLink size={11}/></a>}
    </article>)}
    <div className="golden-policy"><strong>Filter rilis besar</strong><p>30 menit sebelum hingga minimal 20 menit sesudah rilis: tidak ada sinyal baru. Limit yang belum terisi dibatalkan saat blackout. Sesudahnya tetap perlu actual, consensus, serta konfirmasi struktur harga; rilis yang saling bertentangan menahan sinyal.</p></div>
    {state.snapshot?.status !== "live" && <p className="golden-setup-note">Feed biquote gratis belum tersedia; tidak diperlukan API key. Periksa /api/fundamentals untuk status koneksi.</p>}
  </section>;
}
