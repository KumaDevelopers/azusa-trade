/** Closed-bar range structure, evaluated anew at each source close.
 * The anchor is a confirmed pivot, not a synthetic historical order.
 */
export const RANGE_ROTATION = 'range-rotation';
const signedLow=(c,side)=>side===1?c.low:-c.high;
const signedHigh=(c,side)=>side===1?c.high:-c.low;
export function rangeRotationSetups(bars,values,index) {
  if(index<54)return [];
  const b=bars[index],atr=values[index-1]?.atr;
  if(!(atr>0))return [];
  const recent=bars.slice(index-5,index+1);
  if(recent.some((c,j)=>j&&c.time!==recent[j-1].end))return [];
  if(recent.slice(-3).some((c,j)=>c.high-c.low>values[index-3+j].atr*2.8))return [];
  const out=[];
  for(const side of [1,-1]) {
    const close=side*b.close;
    for(const count of [16,24]) {
      const history=bars.slice(index-count+1,index+1);
      if(history.length!==count||history.some((c,j)=>j&&c.time!==history[j-1].end))continue;
      const floor=Math.min(...history.map(c=>signedLow(c,side)));
      const ceiling=Math.max(...history.map(c=>signedHigh(c,side)));
      const width=ceiling-floor;
      const travel=history.slice(1).reduce((s,c,j)=>s+Math.abs(c.close-history[j].close),0);
      const efficiency=travel?Math.abs(history.at(-1).close-history[0].close)/travel:0;
      if(width<atr*2.5||width>atr*7||efficiency>.38||close<floor+atr*.40||close>floor+width*.52)continue;
      const pivots=[];
      for(let j=1;j<history.length-1;j++){
        const point=signedLow(history[j],side);
        if(point<=signedLow(history[j-1],side)&&point<signedLow(history[j+1],side)&&point<=floor+atr*.6&&side*history[j+1].close>=point+atr*.22)pivots.push({j,point});
      }
      const latest=pivots.at(-1);
      if(!latest||latest.j<history.length-6||!pivots.some(p=>latest.j-p.j>=3))continue;
      if(history.slice(latest.j+1).some(c=>signedLow(c,side)<floor-atr*.05))continue;
      // Confirm that opposite side of range has also turned away from the ceiling.
      const opposite=history.slice(0,-2).some((c,j)=>j>0&&j<history.length-3&&signedHigh(c,side)>=ceiling-atr*.4&&signedHigh(c,side)>=signedHigh(history[j-1],side)&&signedHigh(c,side)>signedHigh(history[j+1],side));
      if(!opposite||close<latest.point+atr*.35)continue;
      const entry=Math.min(close-atr*.18, latest.point+atr*.12);
      if(entry<floor+atr*.10||close-entry>atr*1.6)continue;
      out.push({method:RANGE_ROTATION,direction:side,entry:side*entry,structure:side*floor,anchor:history[latest.j].time,patternQuality:10,rangeRoof:side*ceiling,rangeFloor:side*floor,reasons:['Range lokal terukur dengan pivot berulang','Pantulan terkonfirmasi sebelum close terbaru','Limit retracement dengan SL di luar batas']});
      break;
    }
  }
  return out;
}
