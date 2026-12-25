/* ---------- drums ---------- */
let HATQ=.6;
const DRUMN=['kick','snare','hi-hat','toms','cymbals'];
const KINDS=['kick','snare','hat','hatp','hato','tomh','tomm','tomf','ride','bell','crash','china','splash'];
const GMK={35:['kick',0],36:['kick',0],37:['snare',1],38:['snare',1],39:['snare',1],40:['snare',1],42:['hat',2],44:['hatp',2],46:['hato',2],48:['tomh',3],50:['tomh',3],47:['tomm',3],45:['tomm',3],43:['tomf',3],41:['tomf',3],51:['ride',4],59:['ride',4],53:['bell',4],49:['crash',4],57:['crash',4],52:['china',4],55:['splash',4]};
const OLDK={5:36,0:38,1:42,2:48,3:43,4:49};
const DGAP={expert:{},hard:{0:.48,1:.48,2:.48,3:.48},medium:{0:.95,1:.95,2:.95,3:.95},easy:{0:3.8,1:1.9,2:99,3:1.9}};
function drumReduce(src,dk,beat){
  const G0=DGAP[dk],out=[];
  for(let lane=0;lane<5;lane++){let ev=src.filter(e=>e.lane===lane);
    if(dk==='easy'&&lane===4)ev=ev.filter(e=>e.metric>=4);
    const g=(G0[lane]||0)*beat;if(g>=50*beat)continue;
    const acc=[];ev.sort((a,b)=>(b.metric+b.s*.5)-(a.metric+a.s*.5)||a.t-b.t);
    for(const e of ev){const t=e.t;let lo=0,hi=acc.length;while(lo<hi){const m=(lo+hi)>>1;if(acc[m]<t)lo=m+1;else hi=m}
      const gg=Math.max(g,.06);if((lo>0&&t-acc[lo-1]<gg)||(lo<acc.length&&acc[lo]-t<gg))continue;acc.splice(lo,0,t);
      out.push({t,lanes:[lane],len:0,kind:e.kind})}}
  out.sort((a,b)=>a.t-b.t);
  const notes=out.filter((n,i)=>!out.slice(Math.max(0,i-4),i).some(o=>o.lanes[0]===n.lanes[0]&&n.t-o.t<.04));
  return {notes,lanes:5,diff:dk,beat,drums:true,focus:'drums'};
}
function audioDrumChart(A,dk){
  const grid=[];for(let i=0;i<A.beats.length-1;i++){const a=A.beats[i],b=A.beats[i+1];for(let j=0;j<4;j++)grid.push({t:a+(b-a)*j/4,j,bi:i})}
  const beat=60/(A.bpm<100?A.bpm*2:A.bpm),slot=new Map();let gi=0;
  // hi-hat timekeeping: 8th notes wherever the cymbal band is busy (direct hat detection is unreliable under distorted guitars)
  const hs=Array.from(A.hiE).sort((a,b)=>a-b),hq=hs[Math.floor(hs.length*HATQ)],half=A.bpm<100,ev=A.drums.filter(e=>e.lane!==2);
  for(const g of grid){if(!half&&g.j%2)continue;const f=Math.round((g.t-A.lat)*A.fps);if(f>=0&&f<A.hiE.length&&A.hiE[f]>=hq)ev.push({t:g.t,lane:2,kind:'hat',s:.5})}
  ev.sort((a,b)=>a.t-b.t);
  for(const e of ev){while(gi<grid.length-1&&Math.abs(grid[gi+1].t-e.t)<=Math.abs(grid[gi].t-e.t))gi++;const g=grid[gi];if(!g)continue;
    const key=gi*8+e.lane,cur=slot.get(key);if(!cur||cur.s<e.s)slot.set(key,{t:g.t,lane:e.lane,kind:e.kind,s:e.s,metric:g.j===0?(g.bi%4===0?4:3):g.j===2?2:1})}
  return drumReduce([...slot.values()].filter(e=>e.t>.3&&e.t<A.dur-.1),dk,beat);
}
function tabDrumChart(dk){
  if(TAB.T.fr)return fretDrums(dk);
  const W=TAB.align.warp,nd=(S.nudge||0)/1000,bt=TAB.T.beats.map(t=>W(t)+nd),dif=[];for(let i=1;i<bt.length;i++)dif.push(bt[i]-bt[i-1]);dif.sort((a,b)=>a-b);
  const ch=drumReduce(TAB.T.drums.map(e=>{const g=GMK[e.key??OLDK[e.lane]]||['crash',4];return {...e,kind:g[0],lane:g[1],t:W(e.t)+nd}}).filter(e=>e.t>.2&&e.t<A.dur),dk,dif[dif.length>>1]||.5);ch.beats=bt;ch.focus='tab drums';return ch;
}
function tabChart(dk){
  if(TAB.T.fr)return fretChart(dk);
  const opt=TAB.opts.find(o=>o.id===S.tabPart)||TAB.opts[0],W=TAB.align.warp,nd=(S.nudge||0)/1000;
  const raw=tabSource(TAB.T,opt,dk);let prev=60;
  const bt=TAB.T.beats.map(t=>W(t)+nd),dif=[];for(let i=1;i<bt.length;i++)dif.push(bt[i]-bt[i-1]);dif.sort((a,b)=>a-b);const beat=dif[dif.length>>1]||.5;
  const src=raw.map(n=>{const c=n.p.length?n.p[0]:prev;prev=c;const pcs=new Set(n.p.map(x=>x%12)).size;
    const t=W(n.t)+nd;return {t,c,metric:n.m,pm:n.pm,size:n.p.length<2?1:pcs>=3?3:2,len:n.pm?0:W(n.t+n.d)-W(n.t)}}).filter(n=>n.t>.2&&n.t<A.dur);
  const ch=fromSource(src,dk,beat,{same:.5,big:5,open:'pm',chordy:!!opt.best});ch.focus='tab';ch.beats=bt;return ch;
}

/* ---------- original demo track ---------- */
async function makeDemo(){
  const sr=44100,bpm=126,b=60/bpm,bars=18,dur=bars*4*b+2.5;
  const o=new OfflineAudioContext(2,Math.ceil(dur*sr),sr);
  const out=o.createGain();out.gain.value=.55;out.connect(o.destination);
  const nb=o.createBuffer(1,sr,sr),nd=nb.getChannelData(0);for(let i=0;i<sr;i++)nd[i]=Math.random()*2-1;
  const env=(g,t,a,v,len,r)=>{g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+a);g.gain.setValueAtTime(v*.7,t+Math.max(a,len));g.gain.exponentialRampToValueAtTime(.0008,t+len+r)};
  const kick=t=>{const s=o.createOscillator(),g=o.createGain();s.frequency.setValueAtTime(160,t);s.frequency.exponentialRampToValueAtTime(42,t+.13);
    g.gain.setValueAtTime(1,t);g.gain.exponentialRampToValueAtTime(.001,t+.35);s.connect(g).connect(out);s.start(t);s.stop(t+.4)};
  const noise=(t,len,f,type,v)=>{const s=o.createBufferSource(),bq=o.createBiquadFilter(),g=o.createGain();s.buffer=nb;bq.type=type;bq.frequency.value=f;bq.Q.value=.8;
    g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.001,t+len);s.connect(bq).connect(g).connect(out);s.start(t,Math.random()*.5);s.stop(t+len+.02)};
  const tone=(t,len,fr,type,v,cut)=>{const s=o.createOscillator(),lp=o.createBiquadFilter(),g=o.createGain();s.type=type;s.frequency.value=fr;lp.type='lowpass';lp.frequency.value=cut;
    env(g,t,.006,v,len,.09);s.connect(lp).connect(g).connect(out);s.start(t);s.stop(t+len+.2)};
  const hz=m=>440*Math.pow(2,(m-69)/12),pent=[0,3,5,7,10];
  const deg=d=>57+12*Math.floor(d/5)+pent[((d%5)+5)%5];
  const prog=[0,-4,3,-2];
  const ph=[[[0,0,2],[2,2,2],[4,3,2],[6,4,4],[10,3,2],[12,2,4]],[[0,5,6],[8,4,2],[10,3,2],[12,1,4]],
            [[0,2,1],[1,3,1],[2,4,2],[4,5,2],[6,7,2],[8,6,4],[12,5,4]],[[0,4,2],[3,3,3],[6,2,2],[8,0,8]]];
  const t0=.6;
  for(let bar=0;bar<bars;bar++){
    const tb=t0+bar*4*b,root=33+prog[bar%4],full=bar>=2,last=bar===bars-1;
    for(let q=0;q<4;q++){kick(tb+q*b);if(q%2)noise(tb+q*b,.18,1900,'bandpass',.7)}
    for(let e=0;e<8;e++)noise(tb+e*b/2,.05,8000,'highpass',e%2?.18:.28);
    if(!full)continue;
    for(let e=0;e<8;e++)tone(tb+e*b/2,b/2*.8,hz(root+(e%4===3?12:0)),'sawtooth',.22,700);
    if(last){tone(tb,4*b,hz(69),'square',.14,2400);tone(tb,4*b,hz(76),'square',.1,2400);continue}
    for(const [st,d,l] of ph[bar%4])tone(tb+st*b/4,l*b/4*.92,hz(deg(d)+(bar>=10?12:0)),'square',.13,2600);
  }
  return o.startRendering();
}

