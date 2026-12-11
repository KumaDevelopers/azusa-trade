/** Advisory setup capacity, not an order or portfolio risk manager.
 * One pending per timeframe; a second plan is allowed only for genuinely
 * distinct same-side structures after the first limit has filled. */
export function signalCapacityIssue(existing,proposal,atr){
 const open=existing.filter(s=>s.status==='pending'||s.status==='active');
 if(!open.length)return null;
 if(open.some(s=>s.status==='pending'))return 'Masih ada limit pending pada timeframe ini.';
 if(open.length>=2)return 'Kapasitas dua setup independen pada timeframe ini sudah penuh.';
 if(open.some(s=>s.side!==proposal.side))return 'Posisi timeframe ini masih aktif dengan arah berlawanan.';
 const minDistance=Math.max(atr*.75,proposal.risk*.5,proposal.tick*4);
 if(open.some(s=>s.setupKey===proposal.setupKey||s.sourceClosedAt===proposal.sourceClosedAt||Math.abs(s.entry-proposal.entry)<Math.max(minDistance,Math.abs(s.entry-s.sl)*.5)))return 'Setup terlalu dekat dengan posisi aktif; hindari duplikat risiko.';
 return null;
}
