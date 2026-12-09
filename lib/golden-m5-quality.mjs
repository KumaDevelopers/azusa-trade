/** Gold M5 only: a range fade should not replace a real trend and a limit
 * close to the current price is not automatically a better range entry. */
export function canUseShallowGoldM5Entry(method){
 return !['range-rotation','gold-m5-sweep','liquidity-sweep'].includes(method);
}
export function goldM5QualityIssue({bars,values,index,side,method,htf=[],rangeRoute=false}){
 const f=values[index],b=bars[index],a=values[index-1]?.atr;
 if(!f||!b||!(a>0)||![1,-1].includes(side))return 'Gold M5: struktur belum siap.';
 if(rangeRoute&&htf.some(h=>h.structureSide===-side))return 'Gold M5: struktur HTF baru berlawanan pada setup range.';
 if(method==='range-rotation'&&f.trend===-side)return 'Gold M5: rotasi range melawan tren sumber yang masih aktif.';
 if(method==='gold-m5-micro-retest'&&index>=6&&side*(b.close-bars[index-6].close)<-a&&f.structureSide!==side)return 'Gold M5: koreksi berlawanan masih dominan; tunggu break struktur baru.';
 return null;
}
