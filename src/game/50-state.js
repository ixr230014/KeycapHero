/* ---------- state ---------- */
let anL=null,anR=null,tL=new Float32Array(1024),tR=new Float32Array(1024);let ctx=null,an=null,gainN=null,song=null,A=null,chart=null,G=null,state='idle';
const fbuf=new Uint8Array(1024),tbuf=new Uint8Array(2048);
const held=new Set(),press=[0,0,0,0,0,0],flash=[0,0,0,0,0,0];let spaceFx=0;
const getCtx=()=>{if(!ctx){ctx=new (window.AudioContext||window.webkitAudioContext)();an=ctx.createAnalyser();an.fftSize=2048;an.smoothingTimeConstant=.72;
  gainN=ctx.createGain();gainN.gain.value=.9*volC(S.vm)*((song&&song.norm)||1);an.connect(gainN).connect(ctx.destination);
  try{const sp=ctx.createChannelSplitter(2);anL=ctx.createAnalyser();anR=ctx.createAnalyser();anL.fftSize=anR.fftSize=1024;an.connect(sp);sp.connect(anL,0);sp.connect(anR,1)}catch(e){anL=anR=null}}return ctx};

const setStatus=(m,p)=>{$('#status').textContent=m;if(p!=null)$('#bar i').style.width=(p*100).toFixed(1)+'%'};
const fmtT=s=>`${Math.floor(s/60)}:${String(Math.floor(s%60)).padStart(2,'0')}`;
const show=id=>{for(const p of ['#setup','#pause','#results','#calibP','#optP','#nkroP','#keysP'])$(p).hidden=p!==id;{const ho=document.getElementById('hOpts');if(ho)ho.hidden=!id||id==='#optP'}if(id==='#results'||id==='#setup'){const tb=document.getElementById('tbar');if(tb)tb.hidden=true}if(id==='#results'){$('#plNextB').hidden=!(PL&&(S.pl||[])[PL.i+1]);const e=song&&libFind(song.name);if(e){e.plays=(e.plays||0)+1;libSave()}}if(id==='#setup')setTimeout(()=>{try{libRender();onArt()}catch(e){}},0)};

let loadN=0;
/* A finished chart needs no audio analysis, so a song starts with a light A (A.light: length and loudness only) when a saved
   Clone Hero chart comes with it or nothing is picked yet. fullA fills in the rest the first time a chart is made from the audio. */
function lightOk(){let c=null;try{c=savedTab()}catch(e){}if(c&&c.T&&c.al)return !!(c.T.fr&&c.al.av6);return !PL&&!splitSaved()}
function lightA(b){
  const fps=22050/256,hop=b.sampleRate/fps,n=Math.max(2,Math.floor(b.length/hop)),x=b.getChannelData(0),y=b.getChannelData(b.numberOfChannels>1?1:0),rms=new Float32Array(n),hiE=new Float32Array(n);
  for(let f=0;f<n;f++){let s=0,h=0,p=null,c=0;for(let i=Math.floor(f*hop),e=Math.min(b.length,Math.floor((f+1)*hop));i<e;i++){const v=(x[i]+y[i])/2;s+=v*v;if(p!=null)h+=(v-p)**2;p=v;c++}rms[f]=Math.sqrt(s/(c||1));hiE[f]=Math.sqrt(h/(c||1))}
  const N=600,ov=new Float32Array(N);let m=1e-6;for(let i=0;i<N;i++){for(let k=Math.floor(i*n/N),e=Math.max(k+1,Math.floor((i+1)*n/N));k<e;k++)ov[i]=Math.max(ov[i],rms[k]||0);m=Math.max(m,ov[i])}for(let i=0;i<N;i++)ov[i]/=m;
  return {light:true,dur:b.duration,fps,rms,hiE,ov,beats:[],bpm:0,lat:0}}
async function deepA(b,name,id){
  let heard=false;const pit=songPitch(b,name,p=>{if(id!==loadN)throw new Error('another song');if(heard)setStatus(`Listening for the notes, ${Math.round(p*100)}%`,p)}).catch(e=>{if(id===loadN)console.warn('pitch detection failed, using the simple detector',e);return null});
  const an=await analyze(b,(p,m)=>{if(id===loadN)setStatus(m,p)});if(id!==loadN)return null;
  heard=true;an.pit=await Promise.race([pit,new Promise(r=>setTimeout(r,60000,null))]);return an}
let fullRun=null;
function fullA(){
  if(!A||!A.light)return Promise.resolve();if(fullRun&&fullRun.a===A)return fullRun.p;const a=A,id=loadN,run={a};fullRun=run;
  return run.p=deepA(song.buffer,song.name,id).then(an=>{if(!an||id!==loadN)return;delete a.secs;delete a.heavy;Object.assign(a,an,{light:false});if(state==='ready')rechart()})
    .catch(e=>{console.error(e);if(id===loadN)setStatus('This song could not be analyzed: '+(e.message||e),0)}).finally(()=>{if(fullRun===run)fullRun=null})}
async function loadBuffer(buf,name){
  const id=++loadN;if(splitRun&&JOB)JOB.cancel=true;song=null;A=null;chart=null;clearTab();srcAsk(false);$('#paths').hidden=$('#play').hidden=true;$('#go').disabled=true;$('#sum').hidden=true;
  try{
    const c=getCtx();
    setStatus('Decoding audio',0);await tick();
    let art=null;try{if(buf instanceof ArrayBuffer)art=id3Art(buf)}catch(e){}
    const b=buf instanceof AudioBuffer?buf:await c.decodeAudioData(buf);if(id!==loadN)return;
    song={buffer:b,name,norm:loudNorm(b),art:art?URL.createObjectURL(art):null};if(art)artHues(art).then(h=>{if(song&&song.buffer===b){song.artH=h;onArt()}}).catch(()=>{});onArt();document.__songbuf=b;applyVol();
    const t=performance.now(),light=lightOk();
    const an=light?lightA(b):await deepA(b,name,id);if(id!==loadN)return;A=an;
    setStatus(light?'Chart loaded. Press Start or Space.':`Charted in ${((performance.now()-t)/1000).toFixed(1)} s. Press Start or Space.`,1);
    restoreTab();aiRestore();splitRestore();if(!TAB&&(A.split||PL))S.focus='split';rechart();state='ready';
  }catch(err){if(id!==loadN)return;console.error(err);setStatus('This file could not be decoded. Try an mp3, wav or ogg.',0);state='idle'}
}
/* fast repeated single notes become two-key alternation (trills), so rapid runs can be tapped with two fingers */
function trillify(ch){if(ch.trilled)return;ch.trilled=true;const ns=ch.notes,L=ch.lanes||5,bt=60/((A&&A.bpm)||120),thr=Math.min(.27,Math.max(.2,bt*.55));
  const single=n=>n.lanes.length===1,adjOf=l=>l+1<L?l+1:l-1;
  for(const n of ns)if(single(n))n.ol=n.lanes[0];
  // pass 1: repeated notes alternate with a neighbour; a run keeps its phase across small timing wobbles
  for(let i=1;i<ns.length;i++){const a=ns[i-1],n=ns[i];if(!single(a)||!single(n)||n.ol!==a.ol||n.t-a.t>=thr||(a.len&&a.len>n.t-a.t))continue;
    n.lanes=[a.lanes[0]===n.ol?adjOf(n.ol):n.ol]}
  // pass 2: no key may repeat quickly, including where one alternating pair hands over to the next
  for(let i=1;i<ns.length;i++){const a=ns[i-1],n=ns[i];if(!single(a)||!single(n)||n.lanes[0]!==a.lanes[0]||n.t-a.t>=thr||(a.len&&a.len>n.t-a.t))continue;
    const nx=ns[i+1]&&single(ns[i+1])?ns[i+1].lanes[0]:-1,o=n.ol??n.lanes[0];
    const cand=[o,o+1,o-1,a.lanes[0]+1,a.lanes[0]-1].filter(l=>l>=0&&l<L&&l!==a.lanes[0]);const pick=cand.find(l=>l!==nx)??cand[0];if(pick!=null)n.lanes=[pick]}}
// a new song waits for the player to pick a tab or the AI split; saved tabs, saved splits and playlists go straight through
const srcOpen=()=>!!A&&!!song&&!song.src&&!TAB&&!A.split&&!PL;
function srcAsk(on){$('#srcAsk').hidden=!on;$('#paths').classList.toggle('ask',on)}
function rechart(){
  updateControls();if(!A)return;srcAsk(srcOpen());if(srcOpen()){chart=null;$('#sum').hidden=true;$('#play').hidden=true;$('#go').disabled=true;if(!song.tabBusy)setStatus('Pick how to chart this song: load a tab or chart file, or use the AI split.',1);return}
  const fo=effFocus();
  if(A.light&&fo!=='tab'){chart=null;$('#sum').hidden=true;$('#go').disabled=true;fullA();return}
  if(fo==='split'&&!A.split){chart=S.inst==='drums'?audioDrumChart(A,S.diff):A.qsplit?splitChart(S.diff,A.qsplit):buildChart(A,S.diff,'guitar');runSplit();if(S.inst!=='drums')quickAuto()}
  else if(fo==='split')chart=splitChart(S.diff);
  else if(S.inst==='drums')chart=fo==='tab'?tabDrumChart(S.diff):audioDrumChart(A,S.diff);
  else if(fo==='ai'&&!A.ai){chart=buildChart(A,S.diff,'guitar');runAI()}
  else chart=fo==='tab'?tabChart(S.diff):fo==='ai'?aiChart(S.diff):buildChart(A,S.diff,fo);$('#tabBox').hidden=false;
  if(chart&&!chart.drums)trillify(chart);
  $('#sum').hidden=false;$('#sName').textContent=song.name;$('#sSrc').textContent=srcLabel(fo);
  $('#sBpm').textContent=Math.round(A.bpm);$('#sNotes').textContent=chart.notes.length;
  $('#sLen').textContent=fmtT(A.dur);$('#sNps').textContent=(chart.notes.length/A.dur).toFixed(1);try{libNote()}catch(e){}
  {const r=S.rec&&S.rec[recKey()];$('#sRec').innerHTML=r?`<span>Best <b>${r.score.toLocaleString()}</b></span><span>Rank <b>${r.rank}</b></span><span class="lampTag" style="color:${LCOL[Math.max(0,r.lamp)]};margin:0">${r.lamp>=0?LAMPS[r.lamp]:'NO PLAY'}</span>`:'<span>No play on this chart yet</span>'}
  $('#go').disabled=!!aiRun||(!!splitRun&&!SPLIT_BG);drawOverview();
}
/* drum pieces drawn in perspective: kick head, snare disc, tom shells, hi-hat pair, cymbal types */
function ell(x,y,rx,ry,rot){g2.beginPath();g2.ellipse(x,y,Math.max(.5,rx),Math.max(.5,ry),rot||0,0,6.283)}
function shell(x,y,w,h,ry,c,head){ // cylinder: side band, rim, head
  const sd=mix(c,'#000000',.35);g2.fillStyle='rgba(0,0,0,.35)';ell(x+w*.04,y+h/2+ry*.6,w/2,ry);g2.fill();
  g2.fillStyle=sd;ell(x,y+h/2,w/2,ry);g2.fill();g2.fillRect(x-w/2,y-h/2,w,h);
  g2.fillStyle=c;g2.fillRect(x-w/2,y-h/2,w,h*.7);g2.fillStyle='rgba(255,255,255,.22)';g2.fillRect(x-w/2+w*.08,y-h/2,w*.1,h);
  g2.fillStyle='#c9ccd1';ell(x,y-h/2,w/2,ry);g2.fill();g2.fillStyle=head;ell(x,y-h/2,w/2*.9,ry*.85);g2.fill();
}
function cymbal(x,y,rx,ry,rot,base,edge,bell,flare){
  g2.fillStyle='rgba(0,0,0,.3)';ell(x+rx*.05,y+ry*1.4,rx,ry,rot);g2.fill();
  g2.fillStyle=edge;ell(x,y,rx,ry,rot);g2.fill();g2.fillStyle=base;ell(x,y-ry*.08,rx*.94,ry*.86,rot);g2.fill();
  g2.strokeStyle='rgba(120,80,20,.45)';g2.lineWidth=Math.max(.6,rx*.02);ell(x,y-ry*.08,rx*.66,ry*.6,rot);g2.stroke();ell(x,y-ry*.08,rx*.4,ry*.36,rot);g2.stroke();
  g2.strokeStyle='rgba(255,250,220,.7)';g2.lineWidth=Math.max(1,rx*.04);g2.beginPath();g2.ellipse(x,y-ry*.1,rx*.8,ry*.7,rot,3.6,5.2);g2.stroke();
  if(flare){g2.strokeStyle=edge;g2.lineWidth=Math.max(1.5,rx*.09);g2.beginPath();g2.ellipse(x,y-ry*.35,rx*.98,ry*.8,rot,3.3,6.1);g2.stroke()}
  g2.fillStyle=bell;ell(x,y-ry*.35,rx*.2,ry*.5,rot);g2.fill();g2.fillStyle='rgba(255,255,240,.8)';ell(x-rx*.05,y-ry*.5,rx*.07,ry*.18,rot);g2.fill();
}
function drumNote(x,y,w,kind,l,al){
  const c=LANES[l].c;g2.globalAlpha=al;
  g2.fillStyle=rgba(c,.35);ell(x,y+w*.08,w*.56,w*.2);g2.fill();
  switch(kind){
    case 'kick':{const r=w*.4;g2.fillStyle='rgba(0,0,0,.35)';ell(x+r*.08,y+r*.12,r*1.1,r*1.1);g2.fill();
      g2.fillStyle=mix(c,'#000000',.4);ell(x,y,r*1.1,r*1.1);g2.fill();g2.fillStyle='#d9dce1';ell(x,y,r,r);g2.fill();
      g2.fillStyle='#f4ede4';ell(x,y,r*.88,r*.88);g2.fill();g2.strokeStyle=c;g2.lineWidth=r*.13;ell(x,y,r*.55,r*.55);g2.stroke();
      g2.fillStyle=c;ell(x,y,r*.2,r*.2);g2.fill();g2.fillStyle='#d9dce1';for(let k=0;k<8;k++){const a=k/8*6.283;ell(x+Math.cos(a)*r*1.02,y+Math.sin(a)*r*1.02,r*.07,r*.07);g2.fill()}break}
    case 'snare':shell(x,y,w*.92,w*.12,w*.16,c,'#f6f2ea');g2.strokeStyle='rgba(30,30,30,.5)';g2.lineWidth=1;g2.beginPath();g2.moveTo(x-w*.4,y+w*.04);g2.lineTo(x+w*.4,y+w*.04);g2.stroke();break;
    case 'tomh':shell(x,y,w*.72,w*.28,w*.13,c,'#efe9df');break;
    case 'tomm':shell(x,y,w*.82,w*.32,w*.15,c,'#efe9df');break;
    case 'tomf':shell(x,y,w*.98,w*.42,w*.18,c,'#efe9df');break;
    case 'hat':case 'hatp':case 'hato':{const gap=kind==='hato'?w*.12:kind==='hatp'?0:w*.025,rx=w*.42,ry=w*.1;
      g2.strokeStyle='#9aa0a8';g2.lineWidth=Math.max(1,w*.03);g2.beginPath();g2.moveTo(x,y-w*.28);g2.lineTo(x,y+w*.2);g2.stroke();
      cymbal(x,y+gap/2,rx,ry,0,'#d8a64a','#8c6524','#e9c46a');if(kind!=='hatp')cymbal(x,y-gap/2-ry*.4,rx,ry,0,'#e2b458','#8c6524','#f0cf7a');break}
    case 'ride':cymbal(x,y,w*.58,w*.13,0,'#c99a43','#7d5a20','#e8c066');break;
    case 'bell':cymbal(x,y,w*.58,w*.13,0,'#c99a43','#7d5a20','#fff0b8');g2.fillStyle='rgba(255,240,180,.9)';ell(x,y-w*.06,w*.15,w*.08);g2.fill();break;
    case 'china':cymbal(x,y,w*.55,w*.14,.12,'#a8742e','#5e3f12','#c48d3e',true);break;
    case 'splash':cymbal(x,y,w*.34,w*.09,-.1,'#f0c45c','#9a7228','#ffe08a');break;
    default:cymbal(x,y,w*.52,w*.13,-.14,'#e8b84e','#94681f','#f6d77c');
  }
  g2.globalAlpha=1;
}
function drawOverview(){
  const c=$('#ov'),w=c.clientWidth||500,h=64,d=devicePixelRatio||1;c.width=w*d;c.height=h*d;
  const x=c.getContext('2d');x.setTransform(d,0,0,d,0,0);x.clearRect(0,0,w,h);
  x.fillStyle='#4a3e35';for(let i=0;i<w;i++){const v=A.ov[Math.floor(i*A.ov.length/w)];x.fillRect(i,h/2-v*h*.42,1,v*h*.84+1)}
  const L=chart.lanes,rh=h/L;
  for(const n of chart.notes)if(!n.lanes.length){x.fillStyle='#b07cff';x.fillRect(n.t/A.dur*w,2,1.5,h-4)}
  for(const n of chart.notes)for(const l of n.lanes){x.fillStyle=LANES[l].c;const px=n.t/A.dur*w;
    x.fillRect(px,l*rh+rh*.25,Math.max(1.5,n.len/A.dur*w),rh*.5)}
}

/* ---------- timing ---------- */
function songTime(perf){return (audioClock(perf)-G.t0)*(G.rate||1)+(G.off||0)-S.lat/1000}
function audioClock(perf){
  let t;const c=ctx;
  if(c.getOutputTimestamp){const ts=c.getOutputTimestamp();
    if(ts.performanceTime>0&&ts.contextTime>0)t=ts.contextTime+((perf??performance.now())-ts.performanceTime)/1000}
  // after a pause the output timestamp can be stale: extrapolating it would jump ahead by the pause length and miss every note in view
  const ct=c.currentTime-(c.outputLatency||c.baseLatency||0);
  if(t==null||c.state!=='running'||Math.abs(t-ct)>.15)t=ct;
  return t;
}

