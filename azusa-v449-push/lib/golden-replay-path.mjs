/** Replace a closed source bar only when every closed M5 interval is present.
 * Never fabricate a fine fill or mix overlapping bars. Append observed M5
 * after the last source close, including the still-forming source interval.
 * Inputs have already been normalized and capped by the engine. */
export function mixedReplayPath(source, fine, step=300){
 if(!source.length||!fine.length||!(step>0))return source;
 const byTime=new Map(fine.filter(b=>b.closed===true&&b.end-b.time===step).map(b=>[b.time,b]));
 const out=[];
 for(const bar of source){
  const count=(bar.end-bar.time)/step;
  if(!Number.isInteger(count)||count<2||count>byTime.size){out.push(bar);continue;}
  const part=[];
  for(let t=bar.time;t<bar.end;t+=step){const b=byTime.get(t);if(!b){part.length=0;break;}part.push(b);}
  if(part.length===count)out.push(...part);else out.push(bar);
 }
 // If the tail has a data gap, leave it unobserved rather than jumping
 // forward and resolving a position based on an incomplete interval.
 let cursor=source.at(-1).end;
 while(byTime.has(cursor)){const b=byTime.get(cursor);out.push(b);cursor=b.end;}
 return out;
}
