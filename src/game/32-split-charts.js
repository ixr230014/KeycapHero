// beat grid with straight 16ths and 8th-note triplets, so a rap flow keeps its swing
function flowSnap(ev,A,tol){
  const half=A.bpm<100,nb=[];for(let i=0;i<A.beats.length-1;i++){const a=A.beats[i],b=A.beats[i+1];if(half){const m=(a+b)/2;nb.push([a,m,i*2],[m,b,i*2+1])}else nb.push([a,b,i])}
  let bi=0;const out=[],used=new Map();
  for(const e of ev){while(bi<nb.length-1&&nb[bi][1]<=e.t)bi++;const [a,b,ix]=nb[bi],L=b-a,u=(e.t-a)/L;
    const qs=Math.round(u*4),qt=Math.round(u*3),ds=Math.abs(u-qs/4)*L,dt=Math.abs(u-qt/3)*L;let t=e.t,metric=.5,key=null;
    const tri=dt+.012<ds&&qt%3!==0;
    if(!tri&&ds<=Math.max(.035,tol)){t=a+L*qs/4;const q=qs%4;metric=q===0?((ix+(qs===4?1:0))%4===0?4:3):q===2?2:1;key='s'+(ix*4+qs)}
    else if(dt<=Math.max(.035,tol)){t=a+L*qt/3;metric=qt%3===0?3:.9;key='t'+(ix*3+qt)}
    const o={...e,t,metric:metric+Math.min(1.5,(e.pk||.5)),key};
    if(key&&used.has(key)){const j=used.get(key);if(out[j].s<e.s)out[j]=o;continue}if(key)used.set(key,out.length);out.push(o)}
  return out.sort((x,y)=>x.t-y.t);
}
// Easy from the AI split: simplify the Medium chart instead of thinning the raw events, so Easy keeps the song's main rhythm
function easyFrom(med){if(!med||!med.notes)return med;const L=DIFF.easy.lanes,bt=A.beats||[];let rb=60/(A.bpm||120);while(rb<.42)rb*=2;while(rb>.9)rb/=2;
  const near=t=>{let lo=0,hi=bt.length-1;if(hi<0)return 9;while(lo<hi){const m=(lo+hi)>>1;if(bt[m]<t)lo=m+1;else hi=m}let d=Math.abs(bt[lo]-t),k=lo;if(lo&&Math.abs(bt[lo-1]-t)<d){d=Math.abs(bt[lo-1]-t);k=lo-1}return {d,k}};
  const gap=rb*.74,src=med.notes.filter(n=>!n.open),pr=src.map(n=>{const q=near(n.t),on=q.d<.06?(q.k%2===0?3:2.4):Math.abs(q.d-rb/2)<.06?1:0;return on+(n.lanes.length>1?.6:0)+(n.len?.5:0)});
  const order=src.map((_,i)=>i).sort((a,b)=>pr[b]-pr[a]||src[a].t-src[b].t),acc=[],keep=[];
  for(const i of order){const t=src[i].t;let lo=0,hi=acc.length;while(lo<hi){const m=(lo+hi)>>1;if(acc[m]<t)lo=m+1;else hi=m}if((lo>0&&t-acc[lo-1]<gap)||(lo<acc.length&&acc[lo]-t<gap))continue;acc.splice(lo,0,t);keep.push(src[i])}
  keep.sort((a,b)=>a.t-b.t);const ML=med.lanes||5,map=l=>Math.max(0,Math.min(L-1,Math.round(l*(L-1)/Math.max(1,ML-1))));
  const notes=keep.map((n,i)=>{const nx=i<keep.length-1?keep[i+1].t:n.t+99,len=n.len?Math.max(0,Math.min(n.len,nx-n.t-rb*.5)):0;return {t:n.t,lanes:[map(Math.min(...n.lanes))],len:len>=rb*.6?len:0,c:n.c,size:1}});
  return patternize({...med,notes,lanes:L,diff:'easy',beat:med.beat,pat:null},'easy',A)}
function splitChart(dk,spIn,partIn){
  if(dk==='easy'&&S.inst!=='drums')return easyFrom(splitChart('medium',spIn,partIn));
  const sp=spIn||A.split,beat=60/(A.bpm<100?A.bpm*2:A.bpm);
  if(S.inst==='drums'){
    const grid=[];for(let i=0;i<A.beats.length-1;i++){const a=A.beats[i],b=A.beats[i+1];for(let j=0;j<4;j++)grid.push({t:a+(b-a)*j/4,j,bi:i})}
    const slot=new Map();let gi=0;
    for(const e of sp.ev.drums){while(gi<grid.length-1&&Math.abs(grid[gi+1].t-e.t)<=Math.abs(grid[gi].t-e.t))gi++;const g=grid[gi];if(!g||Math.abs(g.t-e.t)>.06)continue;
      const key=gi*8+e.lane,cur=slot.get(key);if(!cur||cur.s<e.s)slot.set(key,{t:g.t,lane:e.lane,kind:e.kind,s:e.s,metric:g.j===0?(g.bi%4===0?4:3):g.j===2?2:1})}
    const ch=drumReduce([...slot.values()].filter(e=>e.t>.3&&e.t<A.dur-.1),dk,beat);ch.focus='split drums';return ch}
  const has=k=>sp.parts.includes(k)||(sp.ev&&sp.ev[k]&&sp.ev[k].length);
  if(!partIn&&(S.splitPart==='auto'||!has(S.splitPart)))return reelChart(sp,dk);
  return patternize(partChart(dk,sp,partIn||(has(S.splitPart)?S.splitPart:sp.parts[0])),dk,A)}
function partChart(dk,sp,part){ // one stem as charted, before patterns
  const beat=60/(A.bpm<100?A.bpm*2:A.bpm);
  let ev=part==='mb'?[...sp.ev.melody.map(e=>({...e})),...sp.ev.bass.map(e=>({...e,c:e.c-24}))].sort((a,b)=>a.t-b.t):sp.ev[part].map(e=>({...e}));
  if(part==='mb'){const o=[];for(const e of ev){const l=o[o.length-1];if(l&&e.t-l.t<.06){if(e.pk>l.pk)o[o.length-1]=e}else o.push(e)}ev=o}
  // guitars: starts and pitches heard in the mix, wherever the stem says they are playing
  if(A.pit&&(part==='melody'||part==='mb')){const ch=mixChart(A,dk,'guitar',ev);ch.focus='split '+part;return ch}
  ev=ev.filter(e=>e.pk>(part==='vocals'?.12:.1));
  const src=flowSnap(ev,A,beat/8).filter(n=>n.t>.25&&n.t<A.dur-.1).map(n=>({t:n.t,c:n.c,size:part==='vocals'||part==='bass'?1:n.size,pm:false,len:n.len>=beat*.9?n.len:0,metric:n.metric}));
  const ch=fromSource(src,dk,beat,part==='vocals'?{same:.25,big:5,phrase:.6}:part==='bass'?{same:.6,big:5}:{same:.5,big:5});ch.focus='split '+part;return ch;
}

/* auto part: per 2-bar window, follow whichever instrument makes the best chart right now (vocal flow in a rap verse,
   the riff in a rock chorus, the 808 when it carries the track, the synth lead in a drop). Viterbi keeps switches rare. */
function reelChart(sp,dk){
  if(dk==='easy'&&S.inst!=='drums')return easyFrom(reelChart(sp,'medium'));
  const parts=[...new Set([...sp.parts.filter(k=>k!=='mb'&&k!=='bass'),...(sp.ev.melody?['melody']:[])])].filter(k=>sp.ev[k]&&sp.ev[k].length);
  if(!parts.length)return buildChart(A,dk,'guitar');
  const chs=parts.map(k=>partChart(dk,sp,k));if(S.inst!=='drums'){chs.push(mixChart(A,dk,'guitar'));parts.push('mix')}
  const L=chs[0].lanes,tgt={easy:1.5,medium:3,hard:4.3,expert:5.8}[dk]||3.5,prior={vocals:1.04,melody:.97,bass:.84,mix:1.02};
  const on=(A.peaks||[]).map(x=>x.t),near=t=>{let lo=0,hi=on.length-1;if(hi<0)return 1;while(lo<hi){const m=(lo+hi)>>1;if(on[m]<t)lo=m+1;else hi=m}return Math.min(Math.abs(on[lo]-t),lo?Math.abs(on[lo-1]-t):9)<=.035};
  const bars=A.beats.filter((_,i)=>i%8===0);if(bars.length<2)return chs[0];const win=[];for(let i=0;i<bars.length;i++)win.push([bars[i],bars[i+1]??A.dur+1]);
  const em=win.map(([a,b])=>chs.map((ch,j)=>{const ns=ch.notes.filter(n=>n.t>=a&&n.t<b);if(!ns.length)return -2;const nps=ns.length/Math.max(.5,b-a),fit=Math.exp(-1.4*((nps-tgt)/tgt)**2);
    const ln=new Set(ns.map(n=>n.lanes.join())).size,vari=Math.min(1,ln/Math.min(L,ns.length)),sus=ns.filter(n=>n.len).length/ns.length,hit=ns.filter(n=>near(n.t)).length/ns.length;return (fit*1.6+vari*.7+sus*.25+hit*1.1)*prior[parts[j]]}));
  const sw=.9,V=[em[0].slice()],B=[];
  for(let i=1;i<em.length;i++){const row=[],bk=[];for(let j=0;j<chs.length;j++){let bv=-1e9,bj=0;for(let k=0;k<chs.length;k++){const v=V[i-1][k]-(k===j?0:sw);if(v>bv){bv=v;bj=k}}row.push(bv+em[i][j]);bk.push(bj)}V.push(row);B.push(bk)}
  let j=0;for(let k=1;k<chs.length;k++)if(V[V.length-1][k]>V[V.length-1][j])j=k;const pick=new Array(em.length);pick[em.length-1]=j;for(let i=em.length-1;i>0;i--){j=B[i-1][j];pick[i-1]=j}
  const out=[];win.forEach(([a,b],i)=>{for(const n of chs[pick[i]].notes)if(n.t>=a&&n.t<b){const l=out[out.length-1];if(l&&n.t-l.t<.08)continue;if(l&&l.len&&l.t+l.len>n.t-.05)l.len=Math.max(0,n.t-.05-l.t);out.push({...n,lanes:[...n.lanes],pit:chs[pick[i]].pit})}});
  const plan=pick.map(k=>parts[k]),use={};for(const k of plan)use[k]=(use[k]||0)+1;
  return patternize({...chs[0],pit:false,notes:out,focus:'split auto',plan,use},dk,A)}
/* while the AI split runs, chart from a fast DSP split (centre/side + HPSS + bands) through the same auto picker */
let qRun=null;
function quickAuto(){if(qRun||!song||!A||A.qsplit)return;const sNow=song,b=song.buffer;
  qRun=(async()=>{try{const c=JSON.parse(localStorage.getItem(splitKey('quick'))||'null');if(c&&c.v===SPLITV){A.qsplit={...c,m:'quick'};return}}catch(e){}
    let mono=await stemsGet(stemKey('quick',b));if(!mono){mono=await quickStems(b,()=>{});stemsPut(stemKey('quick',b),mono)}if(song!==sNow)return;
    const ev={};for(const k of ['vocals','melody','bass']){const q=mono[k==='melody'?'other':k],sb=new AudioBuffer({numberOfChannels:1,length:q.length,sampleRate:22050}),f=new Float32Array(q.length);for(let j=0;j<q.length;j++)f[j]=q[j]/32767;sb.copyToChannel(f,0);ev[k]=await stemEvents(k,sb,()=>{})}
    if(song!==sNow)return;A.qsplit={v:SPLITV,ev,parts:['vocals','melody','bass'],m:'quick'};try{localStorage.setItem(splitKey('quick'),JSON.stringify(A.qsplit))}catch(e){}})()
    .catch(e=>console.warn('quick auto chart failed',e)).finally(()=>{qRun=null;if(song===sNow&&A&&A.qsplit&&!A.split&&!(state==='play'||state==='pause'||state==='done'))rechart()})}
