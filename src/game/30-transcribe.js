/* ---------- AI note transcription: Spotify Basic Pitch (Apache-2.0), run in the browser ---------- */
let bpP=null,aiRun=null;const BPT=window.__BPT||[.35,.22,8];
const loadBP=()=>bpP||(bpP=(async()=>{if(!window.tf)await loadScript('https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@3.21.0/dist/tf.min.js');if(!window.BasicPitchLib)await loadScript('bp.js');return window.BasicPitchLib})().catch(e=>{bpP=null;throw e}));
async function transcribe(buffer,prog){
  const L=await loadBP(),SR=22050,off=new OfflineAudioContext(1,Math.ceil(buffer.duration*SR),SR),s=off.createBufferSource();
  s.buffer=buffer;s.connect(off.destination);s.start();const x=(await off.startRendering()).getChannelData(0);
  const [mj,wj]=await Promise.all([fetch('model/model.json').then(r=>r.json()),fetch('model/weights.json').then(r=>r.json())]);
  const raw=atob(wj.b64),bin=new Uint8Array(raw.length);for(let i=0;i<raw.length;i++)bin[i]=raw.charCodeAt(i);
  const gm=tf.loadGraphModel(tf.io.fromMemory({modelTopology:mj.modelTopology,weightSpecs:mj.weightsManifest.flatMap(w=>w.weights),weightData:bin.buffer,format:mj.format,generatedBy:mj.generatedBy,convertedBy:mj.convertedBy,signature:mj.signature}));
  const bp=new L.BasicPitch(gm),fr=[],on=[],co=[];
  await bp.evaluateModel(x,(f,o,c)=>{fr.push(...f);on.push(...o);co.push(...c)},p=>prog(p));
  return L.noteFramesToTime(L.outputToNotesPoly(fr,on,BPT[0],BPT[1],BPT[2],true,null,null,true)).map(n=>[Math.round(n.startTimeSeconds*1000),Math.round(n.durationSeconds*1000),n.pitchMidi,Math.round(n.amplitude*100)]);
}
let AMIN=+(window.__AMIN??.4);
const AIPARTS=[{id:'mh',label:'Melody + harmony'},{id:'lead',label:'Lead melody'},{id:'chords',label:'Chords and harmony'},{id:'bass',label:'Bass line'}];
const aiKey=()=>'kh-ai2:'+song.name+(song.stemName?'|stem:'+song.stemName:'');
function aiRestore(){try{const c=JSON.parse(localStorage.getItem(aiKey())||'null');if(c&&c.v===1)A.ai=c.n}catch(e){}}
function runAI(){
  if(aiRun||!song||A.ai)return;const sNow=song;
  setStatus('Stage 1/2 · Loading the note transcription model',0);$('#go').disabled=true;jobStart();
  aiRun=transcribe(song.stem||song.buffer,p=>{jobChk(p);setStatus(`Stage 2/2 · Transcribing notes, ${Math.round(p*100)}%`,p)}).then(n=>{
    aiRun=null;jobEnd();if(song!==sNow)return;A.ai=n;try{localStorage.setItem(aiKey(),JSON.stringify({v:1,n}))}catch(e){}
    setStatus(`Transcribed ${n.length} notes. Press Start or Space.`,1);rechart();
  }).catch(e=>{aiRun=null;jobEnd();const c=/cancelled/.test(e.message);if(!c)console.error(e);setStatus(c?'Transcription cancelled.':'Note transcription failed: '+(e.message||e),0);S.focus='guitar';rechart()});
}
function aiSource(N,part,A){
  const beat=60/(A.bpm<100?A.bpm*2:A.bpm);
  let ns=N.map(([t,d,p,a])=>({t:t/1000,d:d/1000,p,a:a/100}));
  const am=ns.map(n=>n.a).sort((x,y)=>x-y),ag=am[Math.floor(am.length*.3)]||0;
  ns=ns.filter(n=>n.a>=Math.max(ag,AMIN)&&n.d>=.07);
  ns=part==='bass'?ns.filter(n=>n.p<48):ns.filter(n=>n.p>=40);
  ns.sort((x,y)=>x.t-y.t);
  const ev=[];for(const n of ns){const e=ev[ev.length-1];if(e&&n.t-e.t<.045)e.n.push(n);else ev.push({t:n.t,n:[n]})}
  // beat grid for metric weight and gentle snapping
  const half=A.bpm<100,sub=half?8:4,grid=[];for(let i=0;i<A.beats.length-1;i++){const a=A.beats[i],b=A.beats[i+1];for(let j=0;j<sub;j++)grid.push({t:a+(b-a)*j/sub,j,bi:i})}
  let gi=0;const out=[];let prev=null;
  for(const e of ev){
    const ps=[...new Set(e.n.map(n=>n.p))].sort((x,y)=>x-y),amp=Math.max(...e.n.map(n=>n.a)),dur=Math.max(...e.n.map(n=>n.d)),pcs=new Set(ps.map(p=>p%12)).size;
    let c,size;
    if(part==='bass'){c=ps[0];size=1}
    else if(part==='lead'){c=ps[ps.length-1];if(prev!=null&&ps.length>1){const near=ps.reduce((b,p)=>Math.abs(p-prev)<Math.abs(b-prev)?p:b,ps[0]);if(c-near>7&&e.n.find(n=>n.p===c).a<amp*.8)c=near}size=1}
    else if(part==='chords'){if(ps.length<2)continue;c=ps[0];size=pcs>=3?3:2}
    else{c=e.n.reduce((b,n)=>n.a>b.a?n:b,e.n[0]).p;size=ps.length<2?1:pcs>=3?3:2}
    prev=c;
    while(gi<grid.length-1&&Math.abs(grid[gi+1].t-e.t)<=Math.abs(grid[gi].t-e.t))gi++;
    const g=grid[gi];let t=e.t,metric=.5;
    if(g){const rj=half?g.j/2:g.j,rb=half?g.bi*2+(g.j>=4?1:0):g.bi,q=(rj%4);
      metric=q===0?(rb%4===0?4:3):q===2?2:Number.isInteger(rj)?1:.5;const tol=(A.beats[g.bi+1]-A.beats[g.bi])/sub*.5+.01;if(Math.abs(g.t-e.t)<=Math.max(.035,tol))t=g.t;else if(amp<.5)continue}
    out.push({t,c,size,pm:false,len:dur>=beat*.9?dur:0,metric:metric+amp,amp});
  }
  return {src:out,beat};
}
function aiChart(dk){
  const {src,beat}=aiSource(A.ai,S.aiPart,A);
  let s2=src;if(dk==='expert'){const acc=[],keep=[];[...src].sort((a,b)=>b.metric-a.metric).forEach(n=>{if(!acc.some(t=>Math.abs(t-n.t)<beat*.45-.005)){acc.push(n.t);keep.push(n)}});s2=keep.sort((a,b)=>a.t-b.t)}
  const ch=fromSource(s2.filter(n=>n.t>.25&&n.t<A.dur-.1),dk,beat,{same:.5,big:5});ch.focus='ai';return patternize(ch,dk,A);
}

