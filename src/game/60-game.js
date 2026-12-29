/* ---------- game ---------- */
/* ---------- sound effects (synthesized, straight to the output so they don't feed the visualizer) ---------- */
let sfxBus=null;const sfxOut=()=>{const c=getCtx();if(!sfxBus){sfxBus=c.createGain();sfxBus.gain.value=.5*volC(S.vs);sfxBus.connect(c.destination)}return sfxBus};
let lastFlub=0;
let flubCurve=null;

/* ---------- sound design v2: several produced variants per event, picked at random so they never get stale ---------- */
const SX={nb:null,rv:null,crush:null,dist:null,last:{}};
function sxNoise(c){if(!SX.nb){const n=c.createBuffer(2,c.sampleRate*2,c.sampleRate);for(let ch=0;ch<2;ch++){const d=n.getChannelData(ch);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1}SX.nb=n}return SX.nb}
function sxCurve(k){const n=2048,a=new Float32Array(n);for(let i=0;i<n;i++){const x=i/(n-1)*2-1;a[i]=k==='crush'?Math.round(x*6)/6:Math.tanh(x*k)}return a}
function sxEnv(c,t,a,peak,hold,rel){const g=c.createGain();g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(peak,t+a);g.gain.setValueAtTime(peak,t+a+hold);g.gain.exponentialRampToValueAtTime(.0008,t+a+hold+rel);return g}
function sxOsc(c,type,f,t,dur,dest,det){const o=c.createOscillator();o.type=type;o.frequency.setValueAtTime(f,t);if(det)o.detune.value=det;o.connect(dest);o.start(t);o.stop(t+dur);return o}
function sxNoiseSrc(c,t,dur,dest){const s=c.createBufferSource();s.buffer=sxNoise(c);s.loop=true;s.connect(dest);s.start(t,Math.random());s.stop(t+dur);return s}
function sfxSurge(){}
function sfxSurgeEnd(){}
function sfxMiss(){}
function sfxReady(){try{const c=getCtx(),o=sfxOut(),t=c.currentTime+.005;[1318.5,1760].forEach((f,i)=>{const q=c.createOscillator(),g=c.createGain();q.type='triangle';q.frequency.value=f;const a=t+i*.07;g.gain.setValueAtTime(0,a);g.gain.linearRampToValueAtTime(.12,a+.005);g.gain.exponentialRampToValueAtTime(.001,a+.18);q.connect(g);g.connect(o);q.start(a);q.stop(a+.2)})}catch(e){}}

/* ---------- song sections (verse/chorus/solo) and surge phrases ---------- */
function sections(){
  if(!A||A.secs!==undefined)return A&&A.secs;A.secs=null;if(!A.sf)return null;
  const NB=36,sf=A.sf,sfps=A.sfps,nS=sf.length/NB|0,bt=A.beats,bars=[];
  for(let i=0;i+4<bt.length;i+=4){if(bt[i+4]<=0)continue;if(bt[i]>=A.dur-.5)break;bars.push([Math.max(0,bt[i]),Math.min(A.dur,bt[i+4])])}
  const n=bars.length;if(n<16)return null;
  const gm=new Float32Array(NB);let gc=0;for(let f=0;f<nS;f++){for(let k=0;k<NB;k++)gm[k]+=sf[f*NB+k];gc++}for(let k=0;k<NB;k++)gm[k]/=gc;
  const V=[],Ld=[];
  for(const [a,b] of bars){const v=new Float32Array(NB);let c=0;for(let f=Math.floor(a*sfps);f<Math.min(nS,Math.ceil(b*sfps));f++){for(let k=0;k<NB;k++)v[k]+=sf[f*NB+k];c++}
    let l=0;for(let k=0;k<NB;k++){v[k]=c?v[k]/c-gm[k]:0;l+=v[k]}V.push(v);Ld.push(l/NB)}
  const avg=(a,b)=>{const v=new Float32Array(NB);for(let i=a;i<b;i++)for(let k=0;k<NB;k++)v[k]+=V[i][k]/(b-a);return v};
  const cos=(x,y)=>{let s=0,a=0,b=0;for(let k=0;k<NB;k++){s+=x[k]*y[k];a+=x[k]*x[k];b+=y[k]*y[k]}return s/Math.sqrt(a*b||1)};
  const dist=(x,y)=>{let s=0;for(let k=0;k<NB;k++)s+=(x[k]-y[k])**2;return Math.sqrt(s/NB)};
  const nov=new Float32Array(n);
  for(let i=2;i<=n-2;i++){const w=Math.min(4,i,n-i);nov[i]=dist(avg(i-w,i),avg(i,i+w))}
  let m=0,sd=0;for(let i=2;i<n-1;i++)m+=nov[i];m/=n-3;for(let i=2;i<n-1;i++)sd+=(nov[i]-m)**2;sd=Math.sqrt(sd/(n-3))||1;
  const cand=[];for(let i=2;i<n-1;i++){let mx=true;for(let k=-2;k<=2;k++)if(nov[i+k]>nov[i])mx=false;if(mx&&nov[i]>m+.3*sd)cand.push(i)}
  cand.sort((a,b)=>nov[b]-nov[a]);const bd=[];
  for(const i of cand)if(bd.every(j=>Math.abs(i-j)>=6)&&i>=4&&n-i>=4)bd.push(i);
  bd.sort((a,b)=>a-b);const edges=[0,...bd,n];
  const segs=[];for(let s=0;s+1<edges.length;s++){const a=edges[s],b=edges[s+1];let l=0;for(let i=a;i<b;i++)l+=Ld[i];segs.push({a,b,t0:bars[a][0],t1:bars[b-1][1],v:avg(a,b),loud:l/(b-a)})}
  // cluster sections by timbre
  const cl=[];for(const s of segs){let best=-1,bs=.6;cl.forEach((c,ci)=>{const q=cos(s.v,c.v);if(q>bs){bs=q;best=ci}});
    if(best<0){cl.push({v:s.v,m:[s]});s.c=cl.length-1}else{cl[best].m.push(s);s.c=best}}
  const lo=[...segs.map(s=>s.loud)].sort((a,b)=>a-b),med=lo[lo.length>>1],rep=cl.filter(c=>c.m.length>1);
  const cl2=c=>c.m.reduce((a,s)=>a+s.loud,0)/c.m.length;
  const cho=rep.length?rep.reduce((a,c)=>cl2(c)>cl2(a)?c:a):null,ver=rep.filter(c=>c!==cho).sort((a,b)=>b.m.length-a.m.length)[0]||null;
  const half=A.dur/2;
  segs.forEach((s,i)=>{const c=cl[s.c];
    s.name=c===cho?'CHORUS':c===ver?'VERSE':i===0&&s.loud<med?'INTRO':i===segs.length-1&&s.loud<med?'OUTRO':c.m.length===1&&cho&&s.loud>=cl2(cho)-.05&&s.t0>half*.6?'SOLO':c.m.length===1?'BRIDGE':'VERSE'});
  const cnt={},tot={};for(const s of segs)tot[s.name]=(tot[s.name]||0)+1;
  for(const s of segs){cnt[s.name]=(cnt[s.name]||0)+1;s.label=s.name+(tot[s.name]>1?' '+cnt[s.name]:'');delete s.v}
  return A.secs=segs;
}
function markSurge(ch){
  if(ch.spDone)return;ch.spDone=true;const N=ch.notes;if(N.length<12)return;
  const bt=ch.beats||A.beats,beat=ch.beat||60/(A.bpm||120),win=8*beat,secs=sections()||[],gap=Math.max(9,A.dur/14);
  const cnt=(a,b)=>{let c=0;for(const n of N){if(n.t>=b)break;if(n.t>=a)c++}return c};
  const loud=t=>{const f=Math.min(A.rms.length-1,Math.max(0,Math.round(t*A.fps)));return A.rms[f]};
  const starts=[];for(let i=0;i<bt.length;i+=4)if(bt[i]>=0&&bt[i]+win<A.dur)starts.push(bt[i]);
  const cand=starts.map(t=>({t,c:cnt(t,t+win)})).filter(w=>w.c>=3);
  const pick=[],ok=t=>pick.every(p=>Math.abs(p-t)>=gap);
  // hooks: the first two bars of each chorus; solo peaks: densest window in each solo
  for(const s of secs){if(s.name==='CHORUS'){const w=cand.find(w=>w.t>=s.t0-.05&&w.t<s.t1);if(w&&ok(w.t))pick.push(w.t)}
    if(s.name==='SOLO'){const ws=cand.filter(w=>w.t>=s.t0-.05&&w.t+win<=s.t1+.05).sort((a,b)=>b.c-a.c);if(ws[0]&&ok(ws[0].t))pick.push(ws[0].t)}}
  const K=Math.max(3,Math.round(A.dur/22));
  for(const w of cand.map(w=>({...w,s:w.c*(.5+loud(w.t+win/2))})).sort((a,b)=>b.s-a.s)){if(pick.length>=K)break;if(ok(w.t))pick.push(w.t)}
  pick.sort((a,b)=>a-b);
  pick.forEach((t,id)=>{for(const n of N)if(n.t>=t-.02&&n.t<t+win-.02)n.sp=id});
  ch.spN=pick.length;
}
const SURGE_BEATS=8;
function surgeHit(n,miss){if(n.sp==null||!G)return;const ph=G.spP[n.sp]||(G.spP[n.sp]={n:G.notes.filter(x=>x.sp===n.sp).length,hit:0,broke:false});
  if(miss){ph.broke=true;return}ph.hit++;
  if(!ph.broke&&ph.hit===ph.n){const was=G.se;G.se=Math.min(100,G.se+25);G.spFlash=1;if(was<50&&G.se>=50&&!G.son){G.sting={txt:'BOOST READY · SHIFT',life:1};sfxReady()}else if(!G.son)G.sting={txt:'PHRASE COMPLETE',life:.7}}}

// AFFLATUS: live performance meter (afflatus = the breath of inspiration). 0-100, five tiers
const MUT=[['LOOSE',0,'#ff2e4d'],['STEADY',25,'#9aa4ae'],['DIALED',50,'#e8edf2'],['LOCKED IN',75,'#f2c200'],['APEX',92,'#b98cff']],MU_TOP=92;
const muTier=v=>{let k=0;for(let i=0;i<MUT.length;i++)if(v>=MUT[i][1])k=i;return k};
function muAdd(d){if(!G)return;G.mu=Math.max(0,Math.min(100,G.mu+d));muSync()}
// displayed tier with hysteresis: up at the threshold, down only 6 points below it, so hovering at a boundary doesn't flicker
function muSync(){const was=G.muT??0;let now=was;while(now<4&&G.mu>=MUT[now+1][1])now++;while(now>0&&G.mu<MUT[now][1]-6)now--;
  if(now===was)return;G.muT=now;G.muFx=1;const tt=performance.now();
  const msg={txt:now<was?(was===4?'OFF THE APEX':MUT[now][0]):MUT[now][0],col:now<was?'#ff5a72':MUT[now][2],up:now>was,life:1};
  if(G.zc&&tt-(G.zcT||0)<900)Object.assign(G.zc,msg);else G.zc=msg;G.zcT=tt}
const MUD={critical:1.1,perfect:.8,great:.2,ok:-2.5};
// notes per second around t: dense passages are worth more, and the effects only open up there
function songRef(ns){const w=[];if(!ns.length)return 3;const e=ns[ns.length-1].t;for(let a=ns[0].t;a<e;a+=2){let c=0;for(const n of ns)if(n.t>=a&&n.t<a+4)c++;if(c>1)w.push(c/4)}w.sort((x,y)=>x-y);return Math.max(.6,w.length?w[w.length>>1]:3)}
function localNps(t){if(!G)return 0;let c=0;for(let i=Math.max(0,G.next-30);i<G.notes.length;i++){const n=G.notes[i];if(n.t>t+1.5)break;if(n.t>=t-1.5)c++}return c/3}
const muRel=t=>localNps(t)/(G.ref||3);
function muHit(jj,t){const d=MUD[jj],r=G.ref||3;muAdd(d>0?d*Math.min(3,Math.max(.7,4/r))*Math.max(.5,Math.min(1.25,muRel(t))):d)}
function surgeGo(){if(!G||state!=='play'||G.son||G.se<50)return;G.son=true;sfxSurge();G.sting={txt:'BOOST',life:1};FMX=1;PUNCH=1.5;FX.waves.push({life:1,k:false});G.surges++}
// long intros are skipped: the song starts INTRO seconds before the first note. Under 2 s of saving it plays from the top
const INTRO=3;
function introSkip(ns){const f=ns&&ns.length?ns[0].t-INTRO:0;return f>=2?f:0}
function start(){
  if(!chart)return;stopSong();
  const c=getCtx();c.resume();
  const src=c.createBufferSource();src.buffer=song.buffer;
  const sk=introSkip(chart.notes),t0=c.currentTime+LEAD;src.start(t0,sk);
  if(sk){const fg=c.createGain();fg.gain.setValueAtTime(0,t0);fg.gain.linearRampToValueAtTime(1,t0+.4);src.connect(fg);fg.connect(an)}else src.connect(an);
  const dg=c.createGain();dg.gain.value=0;dg.connect(an);const dsrc=[];for(const k of dropStems()){const s=c.createBufferSource();s.buffer=song.cs[k];s.connect(dg);s.start(t0,sk);dsrc.push(s)}
  const Lm=chart.lanes,mir=false;markSurge(chart);
  G={notes:chart.notes.map((n,ix)=>({...n,ix,lanes:mir?n.lanes.map(l=>Lm-1-l).sort((a,b)=>a-b):n.lanes,st:0})),mines:[],gauge:mkGauge(S.gauge||'clear',chart.notes.length),next:0,t0,off:sk,sk,src,score:0,streak:0,best:0,
     j:{critical:0,perfect:0,great:0,ok:0,miss:0},w:0,offs:[],ms:0,over:0,holds:[],sparks:[],pops:[],lastT:sk-LEAD,stopped:false,dg,dsrc,dOut:false,se:0,son:false,spP:{},surges:0,secI:-1,mu:10,muT:0,muFx:0};
  G.ref=songRef(G.notes);if(DEMO&&!PRAC)demoSetup();try{cpuSetup()}catch(e){console.warn('cpu',e);BAND.p=BAND.p.filter(p=>!p.cpu)}
  src.onended=()=>{if(G&&G.src===src&&!G.stopped&&state==='play')finish()};
  state='play';show(null);document.activeElement?.blur?.();
}
function mkGauge(kind,N){N=Math.max(20,N);
  if(kind==='survival')return {kind,hard:true,v:100,add(j){this.v=Math.min(100,this.v+(j==='miss'?-7:j==='ok'||j==='stray'?-1:.12));if(this.v<=0){this.v=0;return 'fail'}},pass(){return this.v>0}};
  // a miss costs about four perfect notes and an overhit two, scaled to the chart length (a fixed -4 failed long, dense charts even at 97%)
  const g=160/N;return {kind,hard:false,v:22,add(j){this.v=Math.max(2,Math.min(100,this.v+(j==='miss'?-Math.min(4,4*g):j==='stray'?-Math.min(2,2*g):j==='ok'?g*.25:j==='great'?g*.7:g)))},pass(){return kind==='nofail'||this.v>=80}}}
function gaugeHit(j){if(!G||!G.gauge)return;if(G.gauge.add(j)==='fail'&&state==='play'){G.failT=songTime();finish(true)}}
function stopSong(){if(G&&!G.stopped){G.stopped=true;try{G.src.stop()}catch(e){}for(const s of G.dsrc||[])try{s.stop()}catch(e){}}}
function dropOut(out){if(!G||!G.dsrc||!G.dsrc.length||G.dOut===out)return;G.dOut=out;const g=G.dg.gain,t=ctx.currentTime;g.cancelScheduledValues(t);g.setValueAtTime(g.value,t);g.linearRampToValueAtTime(out?-1:0,t+(out?.03:.06))}
const mbase=()=>Math.min(4,1+Math.floor(G.streak/10)),mult=()=>mbase()*(G&&G.son?2:1);
function fretsMatch(lanes,hs){
  if(!lanes.length)return !hs.length;
  if(!hs.length)return false;
  if(lanes.length===1)return Math.max(...hs)===lanes[0];
  return hs.length===lanes.length&&lanes.every(l=>hs.includes(l));
}
const heldLanes=()=>[...held].filter(l=>l<chart.lanes);
const tapMatch=(lanes,hs,k)=>k==='open'?!lanes.length:lanes.includes(k)&&lanes.every(l=>hs.includes(l))&&(lanes.length===1||hs.filter(l=>!lanes.includes(l)).length===0);
const holdMatch=(lanes,hs)=>S.mode==='tap'?lanes.every(l=>hs.includes(l)):fretsMatch(lanes,hs);
function strum(ts,key){
  const tap=key!=null;if(!tap)spaceFx=1;const t=songTime(ts),hs=heldLanes();let tg=null;
  for(let i=G.next;i<G.notes.length;i++){const n=G.notes[i];if(n.t-t>WIN.ok)break;
    if(!n.st&&Math.abs(n.t-t)<=WIN.ok&&(tap?tapMatch(n.lanes,hs,key):fretsMatch(n.lanes,hs))&&(!tg||Math.abs(n.t-t)<Math.abs(tg.t-t)))tg=n}
  if(!tg){if(tap){if(mineHit(t,key))return;strayTap(t,key);return}G.over++;breakStreak();pop('Overstrum','#8f8073');return}
  judgeHit(tg,t);
}
function judgeHit(tg,t){
  const off=(t-tg.t)*1000,d=Math.abs(off)/1000,jj=d<=WIN.critical?'critical':d<=WIN.perfect?'perfect':d<=WIN.great?'great':'ok';
  tg.st=1;tg.j=jj;G.j[jj]++;G.w+=JW[jj];G.offs.push(off);G.streak++;G.best=Math.max(G.best,G.streak);
  G.score+=BASE[jj]*Math.max(1,tg.lanes.length)*mult();
  const fl=tg.lanes.length?tg.lanes:[...Array(chart.lanes).keys()];
  for(const l of fl){flash[l]=1;burst(l,jj==='critical'||jj==='perfect'?(tg.lanes.length?18:7):11)}
  hitFx(tg.lanes.length?tg.lanes:[0,chart.lanes-1],jj==='critical'?'perfect':jj);
  pop(JL[jj],JCOL[jj],jj==='critical'?'':(off<0?'FAST ':'SLOW +')+Math.round(Math.abs(off)));
  if(G.streak%50===0)G.sting={txt:G.streak+' COMBO',life:1};
  gaugeHit(jj);
  if(tg.len>0){tg.hold=true;G.holds.push(tg)}
  surgeHit(tg);muHit(jj,t);dropOut(false);bandEmit(tg,jj);
}
function drumHit(ts,l){
  const t=songTime(ts);let tg=null;
  for(let i=G.next;i<G.notes.length;i++){const n=G.notes[i];if(n.t-t>WIN.ok)break;
    if(!n.st&&n.lanes[0]===l&&Math.abs(n.t-t)<=WIN.ok&&(!tg||Math.abs(n.t-t)<Math.abs(tg.t-t)))tg=n}
  if(tg){judgeHit(tg,t);return}
  if(mineHit(t,l))return;strayTap(t,l);
}
// a tap that matches no note: breaks the streak and the full combo, drains the gauge a little.
// Not penalised: a key that belongs to a chord still being pressed, or to a note hit a moment ago (chord keys landing a few ms apart)
function strayTap(t,l){
  for(let i=Math.max(0,G.next-6);i<G.notes.length;i++){const n=G.notes[i];if(n.t-t>WIN.ok)break;
    if(n.lanes.includes(l)&&((!n.st&&Math.abs(n.t-t)<=WIN.ok)||(n.st===1&&t-n.t<=WIN.ok+.08)))return}
  if(t<G.sk)return;
  G.over++;G.stray=(G.stray||0)+1;G.hurt=Math.min(1,(G.hurt||0)+.6);breakStreak();sfxMiss();muAdd(-8*Math.max(.55,Math.min(1,(G.ref||3)/4)));pop('OVERHIT','#ff5a72');gaugeHit('stray');
}
function breakStreak(){G.streak=0}
// mines (battle mode attacks from a bandmate): notes you must not hit. Pressing a mine's lane near it costs points and the streak
function mineHit(t,l){if(!G||!G.mines)return false;for(const m of G.mines){if(!m.st&&m.l===l&&Math.abs(m.t-t)<=.075){m.st=1;G.mineHits=(G.mineHits||0)+1;breakStreak();G.score=Math.max(0,G.score-400);muAdd(-10);pop('MINE','#ff4fd8');gaugeHit('stray');return true}}return false}
function update(t){
  if(G.practice&&pracTick(t))return;
  cpuTick(t);if(G.demo)demoTick(t);
  const dt=Math.max(0,Math.min(.1,t-G.lastT));G.lastT=t;
  while(G.next<G.notes.length){const n=G.notes[G.next];
    if(n.st){G.next++;continue}
    if(n.t<t-WIN.ok){n.st=2;n.j='miss';bandEmit(n,'miss');G.j.miss++;G.hurt=1;sfxMiss();muAdd(-12*Math.max(.55,Math.min(1,(G.ref||3)/4)));dropOut(true);surgeHit(n,true);breakStreak();pop('MISS',JCOL.miss);G.next++;gaugeHit('miss');if(state!=='play')return;continue}
    break}
  if(G.holds.length){const hs=heldLanes();
    G.holds=G.holds.filter(n=>{
      if(t>=n.t+n.len){n.hold=false;n.done=true;return false}
      if(!holdMatch(n.lanes,hs)){n.hold=false;n.drop=t;return false}
      G.score+=25*n.lanes.length*mult()*dt/chart.beat;
      for(const l of n.lanes)if(Math.random()<.35)spark(l,1);
      return true})}
  if(t>0&&G.mu>0&&localNps(t)>0){G.mu=Math.max(0,G.mu-dt*(G.mu>=MU_TOP?2.5:1.2)*Math.max(.4,Math.min(1.1,(G.ref||3)/4)));muSync()}
  if(G.son){G.se-=dt*25/(SURGE_BEATS*(chart.beat||60/(A.bpm||120)));if(G.se<=0){G.se=0;G.son=false;sfxSurgeEnd();G.sting={txt:'BOOST ENDED',life:.7}}}
  if(t>A.dur+.6&&state==='play')finish();
}
const LAMPS=['FAILED','CLEAR','HARD CLEAR','FULL COMBO','ALL PERFECT'],LCOL=['#ff2e4d','#9aa4ae','#f2c200','#7ff6ff','#ffffff'];
const recKey=()=>song.name+'|'+chart.diff+(chart.drums?'|drums':'')+'|'+(chart.focus||'')+(S.mode==='tap'?'|tap':'');
function bassHit(){try{const c=getCtx(),o=c.createOscillator(),g=c.createGain(),t=c.currentTime+.32;o.type='sine';o.frequency.setValueAtTime(110,t);o.frequency.exponentialRampToValueAtTime(34,t+.5);
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(1,t+.01);g.gain.exponentialRampToValueAtTime(.001,t+.7);o.connect(g);g.connect(sfxOut());o.start(t);o.stop(t+.75)}catch(e){}}
function secReport(){const ss=sections();if(!ss||!G)return '';const out=[];
  for(const s of ss){const ns=G.notes.filter(n=>n.t>=s.t0-.05&&n.t<s.t1-.05);if(!ns.length||!ns.some(n=>n.st))continue;const a=ns.reduce((q,n)=>q+(n.j?JW[n.j]:0),0)/ns.length;
    out.push(`<span style="display:inline-block;margin:0 12px 4px 0">${s.label} <b style="font-family:'Share Tech Mono',monospace;color:${a>=.95?'#7ff6ff':a<.7?'#ff5a72':'#e8edf2'}">${(a*100).toFixed(1)}</b></span>`)}
  return (G.surges?`<div style="margin-bottom:4px">BOOST ×${G.surges} · ${Object.values(G.spP).filter(p=>!p.broke&&p.hit===p.n).length}/${chart.spN||0} PHRASES</div>`:'')+out.join('')}
function finish(failed){
  state='done';stopSong();failed=!!failed;
  const j=G.j,N=G.notes.length||1,acc=G.w/N,miss=j.miss+(failed?G.notes.filter(n=>!n.st).length:0),fc=!failed&&miss===0&&!G.over,ap=fc&&j.great===0&&j.ok===0;
  const gaugeOk=G.gauge?G.gauge.pass():true,clear=!failed&&gaugeOk,rk=failed?'F':rankOf(acc,fc,false);
  const lamp=!clear?0:ap?4:fc?3:G.gauge&&G.gauge.hard?2:1,assist=G.gauge&&G.gauge.kind==='nofail';
  const key=recKey(),prev=S.rec&&S.rec[key]||{score:S.best[key]||0,lamp:-1},sc=Math.floor(G.score),isNew=sc>prev.score;
  if(!G.practice&&!G.demo){S.rec=S.rec||{};S.rec[key]={score:Math.max(sc,prev.score),acc:Math.max(acc,prev.acc||0),rank:isNew?rk:(prev.rank||rk),lamp:Math.max(lamp,prev.lamp??-1)};save()}
  const st=$('#rSting');st.className='stinger'+(clear?ap?' ap':fc?' fc':'':' fail');st.textContent=clear?ap?'ALL PERFECT':fc?'FULL COMBO':'STAGE CLEAR':failed?'STAGE FAILED':'NOT CLEARED';
  const rg=$('#rGrade');rg.className='rank';rg.textContent=rk;void rg.offsetWidth;setTimeout(()=>{rg.classList.add('go',rk[0]);bassHit()},380);
  $('#rName').textContent=song.name;
  $('#rScore').innerHTML=sc.toLocaleString()+(isNew?'<span class="rec">NEW RECORD</span>':'');
  $('#rLine').innerHTML=`${G.demo?'CPU WATCH · ':''}${(acc*100).toFixed(2)}% · MAX COMBO ${G.best} · ${chart.diff.toUpperCase()}${chart.drums?' · DRUMS':''}${S.mode==='tap'&&!chart.drums?' · TAP':''}<span class="lampTag" style="color:${LCOL[lamp]}">${LAMPS[lamp]}</span>${assist?' · NO FAIL':''}`;
  $('#rBest').textContent=prev.score&&!isNew?`Best ${prev.score.toLocaleString()}${prev.rank?' · rank '+prev.rank:''}`:'';
  const mx=Math.max(1,...JK.map(k=>j[k]));
  $('#rJ').innerHTML=JK.map(k=>`<div class="jl"><span style="color:${JCOL[k]}">${JL[k]}</span><div><i style="width:${(j[k]/mx*100).toFixed(1)}%;background:${JCOL[k]}"></i></div><b>${k==='miss'?miss:j[k]}</b></div>`).join('');
  const fast=G.offs.filter(o=>o<-WIN.critical*1000).length,slow=G.offs.filter(o=>o>WIN.critical*1000).length,med=G.offs.length?[...G.offs].sort((a,b)=>a-b)[G.offs.length>>1]:0;
  $('#rFS').innerHTML=`<span class="f">FAST ${fast}</span><span class="s">SLOW ${slow}</span><span>MEDIAN ${med>0?'+':''}${Math.round(med)} ms</span>${G.over?`<span class="s">OVERHIT ${G.over}</span>`:''}`;
  $('#rSec').innerHTML=secReport();
  {const rv=$('#rVs'),cp=BAND.p.filter(p=>p.cpu||BAND.mp);if(cp.length&&!G.practice){const hj=j.critical+j.perfect+j.great+j.ok,rows=[{name:'You',score:sc,acc:hj/Math.max(1,hj+miss),me:1},...cp.map(p=>({name:p.name,score:Math.round(p.score||0),acc:(p.hit+p.miss)?p.hit/(p.hit+p.miss):0,part:p.part}))].sort((a,b)=>b.score-a.score),ord=['1ST','2ND','3RD','4TH'];
    rv.innerHTML=rows.map((r,i)=>`<div class="${r.me?'me':''}"><b>${ord[i]}</b>${r.name} · ${r.score.toLocaleString()} · ${Math.round(r.acc*100)}%${r.part?' <span style="opacity:.6">'+r.part+'</span>':''}</div>`).join('');rv.hidden=false}else{rv.hidden=true;rv.innerHTML=''}}
  show('#results');drawHist();
}
function drawHist(){const c=$('#hist'),w=c.clientWidth||300,h=110,d=devicePixelRatio||1;c.width=w*d;c.height=h*d;const x=c.getContext('2d');x.setTransform(d,0,0,d,0,0);
  const B=27,bins=new Array(B).fill(0);for(const o of G.offs){const b=Math.max(0,Math.min(B-1,Math.floor((o+135)/10)));bins[b]++}const m=Math.max(1,...bins);
  x.fillStyle='#0e1216';x.fillRect(0,0,w,h);x.strokeStyle='rgba(127,246,255,.25)';x.beginPath();x.moveTo(w/2,4);x.lineTo(w/2,h-16);x.stroke();
  for(let i=0;i<B;i++){const ms=i*10-135+5,a=Math.abs(ms);x.fillStyle=a<=22?JCOL.critical:a<=45?JCOL.perfect:a<=90?JCOL.great:JCOL.ok;const bh=(h-24)*bins[i]/m;x.fillRect(i*w/B+1,h-16-bh,w/B-2,bh)}
  x.fillStyle='#9aa4ae';x.font="12px 'Share Tech Mono',monospace";x.textAlign='left';x.fillText('FAST −135',4,h-3);x.textAlign='right';x.fillText('+135 SLOW',w-4,h-3);x.textAlign='center';x.fillText('0',w/2,h-3)}
function pause(){if(state!=='play')return;G.pauseT=songTime();ctx.suspend();state='pause';show('#pause')}
let cdCtx=null;function cdClick(when,hi){try{cdCtx=cdCtx||new (window.AudioContext||window.webkitAudioContext)();const c=cdCtx,o=c.createOscillator(),g=c.createGain(),t=c.currentTime+when;o.type='square';o.frequency.value=hi?1760:1175;
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.18*volC(S.vs),t+.003);g.gain.exponentialRampToValueAtTime(.001,t+.09);o.connect(g);g.connect(c.destination);o.start(t);o.stop(t+.1)}catch(e){}}
function resume(){if(state!=='pause'||G.resuming)return;G.resuming=true;show(null);document.activeElement?.blur?.();
  // count back in on the song's own tempo: 3, 2, 1, then play on the next beat
  let b=60/((A&&A.bpm)||120);while(b<.42)b*=2;while(b>.9)b/=2;const n=3;G.cd={t0:performance.now(),b,n};for(let i=0;i<=n;i++)cdClick(i*b,i===n);
  const g0=G;setTimeout(()=>{if(G!==g0)return;G.cd=null;if(state!=='pause'){G.resuming=false;return}ctx.resume().then(()=>{G.resuming=false;if(state==='pause')state='play';if(G.pendSeek){const [a,b]=G.pendSeek;G.pendSeek=null;pracSeek(a,b)}})},n*b*1000)}
