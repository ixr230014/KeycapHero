/* ---------- charting ---------- */
function audioExpert(A,focus){
  const dk='expert',D=DIFF[dk],L=D.lanes,beat=60/A.bpm,grid=[],gtr=focus==='guitar'&&A.g;
  for(let i=0;i<A.beats.length-1;i++){const a=A.beats[i],b=A.beats[i+1];
    for(let j=0;j<D.sub;j++)grid.push({t:a+(b-a)*j/D.sub,j,bi:i})}
  const slot=new Map();let gi=0;
  for(const p of (gtr?A.pit?pitPeaks(A):A.g.peaks:A.peaks)){
    while(gi<grid.length-1&&Math.abs(grid[gi+1].t-p.t)<=Math.abs(grid[gi].t-p.t))gi++;
    const g=grid[gi];if(!g||Math.abs(g.t-p.t)>beat/D.sub*.55)continue;
    const w=g.j===0?(gtr?1.12:1.3):(D.sub>1&&g.j===D.sub/2)?(gtr?1.05:1.12):1;
    const cur=slot.get(gi);if(!cur||cur.w<p.s*w)slot.set(gi,{gi,bi:g.bi,t:g.t,j:g.j,s:p.s,w:p.s*w,c:p.c,ch:p.ch||0});
  }
  const cand=[...slot.values()].filter(n=>n.t>.3&&n.t<A.dur-.15).sort((a,b)=>b.w-a.w);
  const target=Math.round(D.nps*A.dur),taken=new Set(),sel=[],q=gtr?cand.map(n=>n.s).sort((x,y)=>x-y)[Math.floor(cand.length*.75)]||0:0;
  for(const n of cand){if(sel.length>=target)break;if(n.s<q*(gtr&&A.pit?PMIN*1.4:GMIN))continue;let ok=true;
    for(let k=1;k<D.gap;k++)if(taken.has(n.gi-k)||taken.has(n.gi+k)){ok=false;break}
    if(ok){taken.add(n.gi);sel.push(n)}}
  sel.sort((a,b)=>a.t-b.t);
  // lanes: rolling percentile of the lane feature (guitar pitch, or onset spectral centroid for the full mix)
  const Wd=gtr?5:7;let lo=0,hi=0;
  for(let i=0;i<sel.length;i++){
    while(sel[lo].t<sel[i].t-Wd)lo++;while(hi<sel.length-1&&sel[hi+1].t<=sel[i].t+Wd)hi++;
    let below=0,eq=0;for(let k=lo;k<=hi;k++){if(sel[k].c<sel[i].c)below++;else if(sel[k].c===sel[i].c)eq++}
    const pct=(below+.5*eq)/(hi-lo+1);sel[i].lane=Math.min(L-1,Math.floor(pct*L));
  }
  for(let i=1;i<sel.length;i++){const a=sel[i-1],b=sel[i],dc=b.c-a.c;
    if(gtr){ // follow the riff: same pitch same fret, direction of motion kept
      if(Math.abs(dc)<.5)b.lane=a.lane;
      else if(dc>0&&b.lane<=a.lane)b.lane=Math.min(L-1,a.lane+(dc>=5?2:1));
      else if(dc<0&&b.lane>=a.lane)b.lane=Math.max(0,a.lane-(dc<=-5?2:1));
    }else if(b.lane===a.lane&&Math.abs(dc)>1.2)b.lane=Math.max(0,Math.min(L-1,a.lane+(dc>0?1:-1)))}
  // chords: guitar focus picks chord-rich moments (chroma), full mix picks the loudest
  const byS=[...sel].filter(n=>!gtr||n.ch>.5).sort((a,b)=>gtr?b.ch-a.ch:b.s-a.s),n2=Math.round(sel.length*D.chord),n3=Math.round(sel.length*D.chord3);
  const idx=new Map(sel.map((n,i)=>[n,i]));
  sel.forEach(n=>n.lanes=[n.lane]);
  byS.forEach((n,r)=>{
    if(r>=n2||L<3)return;const i=idx.get(n);
    const pg=i?n.t-sel[i-1].t:9,ng=i<sel.length-1?sel[i+1].t-n.t:9;if(Math.min(pg,ng)<beat*D.cg-.01)return;
    if(r<n3||(gtr&&D.chord3&&n.ch>1.6)){const s0=Math.max(0,Math.min(L-3,n.lane-1));n.lanes=[s0,s0+1,s0+2]}
    else{const o=(i%3===0)?2:1;const b2=n.lane+o<L?n.lane+o:n.lane-o;n.lanes=[Math.min(n.lane,b2),Math.max(n.lane,b2)]}
  });
  // sustains where the tone holds across the gap
  const rAt=gtr?(t=>A.g.env[Math.max(0,Math.min(A.g.env.length-1,Math.round((t-A.g.lat)*A.g.fps)))]):(t=>A.rms[Math.max(0,Math.min(A.rms.length-1,Math.round(t*A.fps)))]);
  const cAt=t=>{const f=Math.max(0,Math.min(A.g.env.length-1,Math.round((t-A.g.lat)*A.g.fps)));return A.g.chroma.subarray(f*12,f*12+12)};
  const corr=(a,b)=>{let s=0,x=0,y=0;for(let j=0;j<12;j++){s+=a[j]*b[j];x+=a[j]*a[j];y+=b[j]*b[j]}return s/Math.sqrt(x*y+1e-9)};
  const notes=sel.map((n,i)=>{
    const g=(i<sel.length-1?sel[i+1].t:A.dur)-n.t;let len=0;
    if(g>=D.sus*beat){let pk=0;for(let k=0;k<6;k++)pk=Math.max(pk,rAt(n.t+k*.015));
      let m=0;for(let k=0;k<8;k++)m+=rAt(n.t+g*(.25+.5*k/7));m/=8;
      const hold=pk>0&&m/pk>(gtr?.4:.5)&&(!gtr||corr(cAt(n.t+.06),cAt(n.t+g*.6))>.8);
      if(hold)len=Math.max(beat*.5,g-beat*.5)}
    return {t:n.t,lanes:n.lanes,len,c:n.c,metric:n.j===0?(n.bi%4===0?4:3):n.j===2?2:1};
  });
  return notes;
}
/* ---------- one full part, reduced per difficulty ---------- */
function laneMap(ns,L,same,big,free,phrase){
  if(phrase){ // vocals: inside each phrase, its distinct pitch levels spread over the lanes; any pitch move moves the fret
    for(let a=0,i=1;i<=ns.length;i++){if(i<ns.length&&ns[i].t-ns[i-1].t<=phrase)continue;
      const ph=ns.slice(a,i),lv=ph.map(n=>n.c).sort((x,y)=>x-y),lev=[];for(const v of lv)if(!lev.length||v-lev[lev.length-1]>same)lev.push(v);
      ph.forEach((n,j)=>{let k=0;while(k<lev.length-1&&lev[k+1]<=n.c+1e-9)k++;n.lane=lev.length<2?Math.floor((L-1)/2):Math.round(k*(L-1)/(lev.length-1));
        if(j){const p=ph[j-1],dc=n.c-p.c;if(Math.abs(dc)>same&&n.lane===p.lane)n.lane=Math.max(0,Math.min(L-1,p.lane+(dc>0?1:-1)))}});
      a=i}
    return}
  const Wd=4;let lo=0,hi=0;
  for(let i=0;i<ns.length;i++){
    while(ns[lo].t<ns[i].t-Wd)lo++;while(hi<ns.length-1&&ns[hi+1].t<=ns[i].t+Wd)hi++;
    let below=0,eq=0;for(let k=lo;k<=hi;k++){if(ns[k].c<ns[i].c-1e-6)below++;else if(Math.abs(ns[k].c-ns[i].c)<1e-6)eq++}
    ns[i].lane=Math.min(L-1,Math.floor((below+.5*eq)/(hi-lo+1)*L));
  }
  for(let i=1;i<ns.length;i++){const a=ns[i-1],b=ns[i],dc=b.c-a.c;
    if(Math.abs(dc)<same)b.lane=a.lane;else if(free){if(b.lane===a.lane)b.lane=Math.max(0,Math.min(L-1,a.lane+(dc>0?1:-1)))}
    else if(dc>0&&b.lane<=a.lane)b.lane=Math.min(L-1,a.lane+(dc>=big?2:1));
    else if(dc<0&&b.lane>=a.lane)b.lane=Math.max(0,a.lane-(dc<=-big?2:1));}
}
const GAPB={easy:1.9,medium:.48,hard:.24,expert:0};
// open notes (no fret): palm-muted runs in a tab, or low repeated chugs in guitar audio
function markOpen(src,beat,mode){
  src.forEach(n=>n.open=false);return;
  if(mode==='pm'){for(let i=0;i<src.length;i++){const n=src[i];if(!n.pm)continue;const a=src[i-1],b=src[i+1];
    if((a&&a.pm&&n.t-a.t<=beat*1.05)||(b&&b.pm&&b.t-n.t<=beat*1.05))n.open=true}return}
  const cs=src.map(n=>n.c).sort((a,b)=>a-b),low=cs[Math.floor(cs.length*.3)];
  for(let i=0;i<src.length;){let j=i;while(j+1<src.length&&Math.abs(src[j+1].c-src[i].c)<.5&&src[j+1].t-src[j].t<=beat*.55&&(src[j+1].size||1)===1)j++;
    if(j-i+1>=4&&src[i].c<=low&&(src[i].size||1)===1)for(let k=i;k<=j;k++)src[k].open=true;i=j+1}
}
function fromSource(src,dk,beat,opt){
  const D=DIFF[dk],L=D.lanes,gap=GAPB[dk]*beat,same=opt.same??.5,big=opt.big??5;
  markOpen(src,beat,opt.open);
  src.forEach((n,i)=>{n.pr=n.metric+(i&&Math.abs(n.c-src[i-1].c)>=same?1.5:0)+(n.size>1&&!n.pm?.5:0)+(n.len>beat?.5:0)});
  let keep=[];
  if(!gap){let last=-9;for(const n of src)if(n.t-last>=.045){keep.push(n);last=n.t}}
  else{const acc=[],order=src.map((n,i)=>i).sort((a,b)=>src[b].pr-src[a].pr||src[a].t-src[b].t);
    // chugs (palm-muted or same-pitch runs) are the backbone of heavy riffs: every one is kept at every difficulty
    const chug=new Uint8Array(src.length),cg=beat*.6;
    for(let i=0;i<src.length;){let j=i;while(j+1<src.length&&Math.abs(src[j+1].c-src[i].c)<.5&&src[j+1].t-src[j].t<=cg)j++;if(j-i>=2)for(let q=i;q<=j;q++)chug[q]=1;i=j+1}
    for(let i=0;i<src.length;i++)if(src[i].pm&&((i&&src[i-1].pm&&src[i].t-src[i-1].t<=cg)||(src[i+1]&&src[i+1].pm&&src[i+1].t-src[i].t<=cg)))chug[i]=1;
    let lastC=-9;for(let i=0;i<src.length;i++)if(chug[i]&&src[i].t-lastC>=.045){const t=src[i].t;let lo=0,hi=acc.length;while(lo<hi){const m=(lo+hi)>>1;if(acc[m]<t)lo=m+1;else hi=m}acc.splice(lo,0,t);keep.push(src[i]);lastC=t}else if(chug[i])chug[i]=2;
    for(const i of order){if(chug[i])continue;const t=src[i].t;let lo=0,hi=acc.length;while(lo<hi){const m=(lo+hi)>>1;if(acc[m]<t)lo=m+1;else hi=m}
      if((lo>0&&t-acc[lo-1]<gap)||(lo<acc.length&&acc[lo]-t<gap))continue;acc.splice(lo,0,t);keep.push(src[i])}
    keep.sort((a,b)=>a.t-b.t)}
  keep=keep.map(n=>({...n}));laneMap(keep,L,same,big,opt.free,opt.phrase&&Math.max(opt.phrase,2.2*gap));
  const notes=keep.map((n,i)=>{
    let size=n.pm?1:dk==='expert'?n.size:dk==='hard'?Math.min(2,n.size):dk==='medium'?(n.size>1&&(opt.chordy||n.metric>=3)?2:1):(opt.chordy&&n.size>1&&n.metric>=3?2:1);
    if(L<3)size=1;let lanes=[n.lane];
    if(n.open)return {t:n.t,lanes:[],len:0,open:true};
    if(size===2){const b=n.lane+1<L?n.lane+1:n.lane-1;lanes=[Math.min(n.lane,b),Math.max(n.lane,b)]}
    else if(size>=3){const s0=Math.max(0,Math.min(L-3,n.lane));lanes=[s0,s0+1,s0+2]}
    const nx=i<keep.length-1?keep[i+1].t:n.t+99;let len=n.len>=beat*.75?Math.min(n.len,nx-n.t-beat*.25):0;if(len<beat*.5)len=0;
    return {t:n.t,lanes,len,c:n.c,size}});
  return {notes,lanes:L,diff:dk,beat};
}
function buildChart(A,dk,focus){return patternize(mixChart(A,dk,focus),dk,A)}
function mixChart(A,dk,focus,stem){ // stem: only where this stem has notes close by
  const near=n=>{let i=0,j=stem.length-1;while(i<j){const m=(i+j)>>1;if(stem[m].t<n.t)i=m+1;else j=m}return Math.min(Math.abs(stem[i].t-n.t),i?Math.abs(stem[i-1].t-n.t):9)<PGATE};
  let ex=audioExpert(A,focus);if(stem&&stem.length)ex=ex.filter(near);const beat=60/(A.bpm<100?A.bpm*2:A.bpm),gtr=focus==='guitar'&&A.g;
  const src=ex.map(n=>({t:n.t,c:n.c,metric:n.metric,size:n.lanes.length,pm:false,len:n.len})),ch=fromSource(gtr?pitched(src,A):src,dk,beat,gtr?{same:.5,big:5,open:'chug'}:{same:.3,big:4});
  ch.focus=gtr?'guitar':'mix';ch.pit=!!(gtr&&A.pit);return ch;
}

