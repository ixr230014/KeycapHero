/* ---------- AI stem split: SCNet (MIT weights) in the browser, then one chart per part ---------- */
let sepP=null,splitRun=null;
const loadSep=()=>sepP||(sepP=(window.KHSep?Promise.resolve():loadScript('sep.js')).then(()=>window.KHSep).catch(e=>{sepP=null;throw e}));
const SPARTS={auto:'Auto mix',melody:'Guitars (harmony + melody)',vocals:'Vocal topline',bass:'Bass',drums:'Drums',mb:'Guitars + bass'};
// instruments the player can lock: every stem that produced notes
const splitHas=(sp,k)=>!!(sp&&sp.ev&&sp.ev[k]&&sp.ev[k].length),splitPicks=sp=>['auto',...['melody','vocals','bass','drums'].filter(k=>splitHas(sp,k))];
const SPLITV=2,splitKey=m=>'kh-split1:'+(m&&m!=='best'?m+':':'')+song.name,stemKey=(m,b)=>({best:'v1:',fast:'f1:',quick:'q1:'}[m])+song.name+':'+Math.round(b.duration*10);
const splitMs=()=>S.splitM==='auto'||!S.splitM?['best','fast']:[S.splitM];
function splitSaved(){for(const m of splitMs())try{const c=JSON.parse(localStorage.getItem(splitKey(m))||'null');if(c&&c.v===SPLITV)return {...c,m}}catch(e){}return null}
function splitRestore(){setTimeout(loadCancel,0);const c=splitSaved();if(c)A.split=c}
let gpuP=null;const hasGPU=()=>gpuP||(gpuP=(async()=>{try{const a=await navigator.gpu?.requestAdapter();return !!a&&!a.info?.isFallbackAdapter&&a.info?.architecture!=='swiftshader'}catch(e){return false}})());
// quick split without AI: harmonic/percussive medians, centre-panned energy and frequency bands, streamed frame by frame
async function quickStems(buf,prog){
  const SR=22050,off=new OfflineAudioContext(2,Math.ceil(buf.duration*SR),SR),s=off.createBufferSource();s.buffer=buf;s.connect(off.destination);s.start();
  const r=await off.startRendering(),xl=r.getChannelData(0),xr=r.getChannelData(1),len=xl.length;
  let se=0,me=0;for(let i=0;i<len;i+=7){const a=xl[i],b=xr[i];se+=(a-b)**2;me+=(a+b)**2}const mono=se<me*1e-3;
  const N=2048,H=512,B=N/2+1,nF=Math.max(1,Math.floor((len-N)/H)+1),fft=makeFFT(N),win=new Float32Array(N);for(let i=0;i<N;i++)win[i]=.5-.5*Math.cos(2*Math.PI*i/N);
  const K=['drums','bass','vocals','other'],out={};for(const k of K)out[k]=new Float32Array(len);
  const R=9,hr=4,Mr=[],Mi=[],mg=[],cn=[];for(let i=0;i<R;i++){Mr.push(new Float32Array(B));Mi.push(new Float32Array(B));mg.push(new Float32Array(B));cn.push(new Float32Array(B))}
  const ar=new Float32Array(N),ai=new Float32Array(N),br=new Float32Array(N),bi=new Float32Array(N),tmp=new Float32Array(9);
  const stft=f=>{const o=f*H,sl=f%R;for(let i=0;i<N;i++){ar[i]=(xl[o+i]||0)*win[i];br[i]=(xr[o+i]||0)*win[i];ai[i]=0;bi[i]=0}fft(ar,ai);fft(br,bi);
    for(let k=0;k<B;k++){const mr=(ar[k]+br[k])/2,mi=(ai[k]+bi[k])/2;Mr[sl][k]=mr;Mi[sl][k]=mi;mg[sl][k]=Math.hypot(mr,mi);
      const la=Math.hypot(ar[k],ai[k]),ra=Math.hypot(br[k],bi[k]),d=Math.hypot(ar[k]-br[k],ai[k]-bi[k]);cn[sl][k]=mono?.84:Math.max(0,1-d/(la+ra+1e-9))}};
  const med=n=>{for(let i=1;i<n;i++){const v=tmp[i];let j=i-1;while(j>=0&&tmp[j]>v){tmp[j+1]=tmp[j];j--}tmp[j+1]=v}return tmp[n>>1]};
  const fk=k=>k*SR/N,low=new Float32Array(B),voc=new Float32Array(B);
  for(let k=0;k<B;k++){const f=fk(k);low[k]=f<120?1:f>200?0:(200-f)/80;voc[k]=f<180||f>6000?0:f<250?(f-180)/70:f>4500?(6000-f)/1500:1}
  const mk={};for(const k of K)mk[k]=new Float32Array(B);const gr=new Float32Array(N),gi=new Float32Array(N);
  for(let f=0;f<=Math.min(hr,nF-1);f++)stft(f);
  for(let f=0;f<nF;f++){
    if(f+hr<nF&&f>0)stft(f+hr);const sl=f%R,m=mg[sl],c=cn[sl];
    for(let k=0;k<B;k++){let n=0;for(let q=Math.max(0,f-hr);q<=Math.min(nF-1,f+hr);q++)tmp[n++]=mg[q%R][k];const Hm=med(n);
      n=0;for(let q=Math.max(0,k-4);q<=Math.min(B-1,k+4);q++)tmp[n++]=m[q];const Pm=med(n);
      const h2=Hm*Hm,p2=Pm*Pm,mh=h2/(h2+p2+1e-12),c4=c[k]**4;
      mk.drums[k]=1-mh;mk.bass[k]=mh*low[k];mk.vocals[k]=mh*(1-low[k])*voc[k]*c4;mk.other[k]=mh*(1-low[k])*(1-voc[k]*c4)}
    for(const key of K){const w=mk[key],o=out[key],x0=f*H;
      for(let k=0;k<B;k++){gr[k]=Mr[sl][k]*w[k];gi[k]=-Mi[sl][k]*w[k]}for(let k=B;k<N;k++){gr[k]=gr[N-k];gi[k]=-gi[N-k]}
      fft(gr,gi);for(let i=0;i<N;i++)if(x0+i<len)o[x0+i]+=gr[i]/N*win[i]/1.5}
    if(f%250===0){prog(f/nF);await tick()}}
  const q={};for(const k of K){const y=out[k],z=new Int16Array(len);for(let i=0;i<len;i++)z[i]=Math.max(-32767,Math.min(32767,Math.round(y[i]*32767)));q[k]=z}
  return q;
}
// AI split in a worker so the page stays responsive; null when the viewer won't start one
function splitWorker(ch,rate,step,onStage,progress){
  const base=new URL('.',location.href).href,src=`self.onmessage=async e=>{const d=e.data;try{if(!self.ort)importScripts(d.ort);if(d.wp)self.__ORTP=d.wp;if(!self.KHSep)importScripts(d.base+'sep.js');
    const r=await KHSep.run(d.ch,d.rate,{base:d.base,step:d.step,onStage:s=>postMessage({stage:s}),progress:p=>{if(p&&p.totalChunks)postMessage({prog:{chunk:p.chunk,totalChunks:p.totalChunks}})}});
    const tr=[];for(const k in r.stems)r.stems[k].forEach(a=>tr.push(a.buffer));postMessage({done:r},tr)}catch(err){postMessage({error:String(err&&err.message||err)})}}`;
  let w;try{w=new Worker(URL.createObjectURL(new Blob([src],{type:'text/javascript'})))}catch(e){return null}
  const p=new Promise((res,rej)=>{w.onerror=e=>{e.preventDefault&&e.preventDefault();rej(new Error('worker'))};
    w.onmessage=e=>{const d=e.data;try{if(d.stage)onStage(d.stage);else if(d.prog)progress(d.prog);else if(d.done){w.terminate();res(d.done)}else if(d.error){w.terminate();rej(new Error(d.error))}}catch(err){w.terminate();rej(err)}}});
  w.postMessage({ch:ch.map(a=>a.slice()),rate,step,base,wp:window.__ortWP,ort:window.__ortURL||'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.30.0/dist/ort.min.js'});
  return {p,w};
}
let SPLIT_BG=false;
// CPU without WebGPU: run the AI split as several workers in parallel, each on its own slice of the song (padded, centres stitched)
function splitPar(ch,rate,step,onStage,progress,n){const len=ch[0].length,seg=Math.ceil(len/n),pad=Math.round(4*rate),jobs=[],cp={},tot={};let started=false;
  for(let i=0;i<n;i++){const s0=i*seg,e0=Math.min(len,s0+seg);if(s0>=len)break;const a=Math.max(0,s0-pad),b=Math.min(len,e0+pad);
    const wk=splitWorker(ch.map(c=>c.subarray(a,b)),rate,step,st=>{if(!started||!st.startsWith('separate:')){started=started||st.startsWith('separate:');onStage(st)}},p=>{cp[i]=p.chunk;tot[i]=p.totalChunks;const T=Object.values(tot).reduce((x,y)=>x+y,0)*(n/Math.max(1,Object.keys(tot).length)),C=Object.values(cp).reduce((x,y)=>x+y,0);progress({chunk:Math.max(1,Math.round(C)),totalChunks:Math.max(1,Math.round(T))})});
    if(!wk){jobs.forEach(j=>j.w.terminate());return null}jobs.push({...wk,a,s0,e0})}
  const p=Promise.all(jobs.map(j=>j.p)).then(rs=>{const stems={};for(const k of ['drums','bass','other','vocals'])stems[k]=[0,1].map(c=>{const o=new Float32Array(len);rs.forEach((r,i)=>{const j=jobs[i],src=r.stems[k][c];o.set(src.subarray(j.s0-j.a,j.s0-j.a+(j.e0-j.s0)),j.s0)});return o});
    return {stems,backend:rs[0].backend||'wasm',par:jobs.length}}).catch(e=>{jobs.forEach(j=>{try{j.w.terminate()}catch(_){}});throw e});
  return {p,w:{terminate:()=>jobs.forEach(j=>{try{j.w.terminate()}catch(_){}})}}}
// dropout mix: the original plays as is; the charted part's stem plays inverted through a gain that opens on a miss, cancelling that instrument until you hit again
const playKey=b=>'p1:'+song.name+':'+Math.round(b.duration*10);
async function loadCancel(){if(!song||song.cs)return;const sNow=song;const d=await stemsGet(playKey(song.buffer));if(!d||song!==sNow)return;const cs={};
  for(const k of ['drums','bass','other','vocals']){const L=d[k][0].length,ab=new AudioBuffer({numberOfChannels:2,length:L,sampleRate:d.sr});for(let c=0;c<2;c++){const q=d[k][c],f=new Float32Array(L);for(let i=0;i<L;i++)f[i]=q[i]/32767;ab.copyToChannel(f,c)}cs[k]=ab}
  song.cs=cs}
function dropStems(){if(!song||!song.cs||!chart||effFocus()!=='split'||!A||!A.split||A.split.m==='quick')return [];
  if(chart.drums)return ['drums'];if(chart.focus==='split auto')return [];const part=S.splitPart;
  return part==='vocals'?['vocals']:part==='bass'?['bass']:part==='mb'?['other','bass']:['other']}
// split stems kept in the browser (IndexedDB, mono 22.05 kHz, 16-bit) so charts can be rebuilt without splitting again
const idb=()=>new Promise((res,rej)=>{const q=indexedDB.open('keycap-hero',1);q.onupgradeneeded=()=>q.result.createObjectStore('stems');q.onsuccess=()=>res(q.result);q.onerror=()=>rej(q.error)});
async function idbDo(mode,f){const db=await idb();return new Promise((res,rej)=>{const tx=db.transaction('stems',mode),r=f(tx.objectStore('stems'));tx.oncomplete=()=>{db.close();res(r&&r.result)};tx.onerror=tx.onabort=()=>{db.close();rej(tx.error)}})}
const stemsGet=k=>idbDo('readonly',st=>st.get(k)).catch(()=>null),stemsPut=(k,v)=>idbDo('readwrite',st=>st.put(v,k)).catch(e=>console.warn('stems not stored',e));
async function to22k(buf){const SR=22050,off=new OfflineAudioContext(1,Math.ceil(buf.duration*SR),SR),s=off.createBufferSource();s.buffer=buf;s.connect(off.destination);s.start();return (await off.startRendering()).getChannelData(0)}
// YIN f0 at sample i0 → MIDI number, or null where unvoiced
function yin(x,i0,W,fmin,fmax,SR){
  const tmin=Math.max(2,Math.floor(SR/fmax)),tmax=Math.ceil(SR/fmin);if(i0<0||i0+W+tmax+1>=x.length)return null;
  const d=new Float32Array(tmax+2);let run=0,best=-1;
  for(let t=1;t<=tmax+1;t++){let s=0;for(let j=0;j<W;j++){const v=x[i0+j]-x[i0+j+t];s+=v*v}run+=s;d[t]=run>0?s*t/run:1}
  for(let t=tmin;t<=tmax;t++)if(d[t]<.2&&d[t]<=d[t+1]){best=t;break}
  if(best<0)return null;const a=d[best-1],b=d[best],c=d[best+1],den=a-2*b+c,p=den>0?best+.5*(a-c)/den:best;
  return 69+12*Math.log2(SR/p/440)}
// vocals: syllables from the voice-band loudness contour (one note per syllable, not per spectral blip), pitch from YIN over the syllable
async function vocalEvents(buf,beat,prog){
  const SR=22050,x=await to22k(buf),N=512,H=110,fps=SR/H,nF=Math.max(3,Math.floor((x.length-N)/H)),fft=makeFFT(N),re=new Float32Array(N),im=new Float32Array(N),win=new Float32Array(N);
  for(let i=0;i<N;i++)win[i]=.5-.5*Math.cos(2*Math.PI*i/N);
  const k0=Math.round(250*N/SR),k1=Math.round(4000*N/SR),db=new Float32Array(nF);
  for(let f=0;f<nF;f++){const o=f*H;for(let i=0;i<N;i++){re[i]=x[o+i]*win[i];im[i]=0}fft(re,im);let e=0;for(let k=k0;k<=k1;k++)e+=re[k]*re[k]+im[k]*im[k];db[f]=10*Math.log10(e+1e-9);if(f%4000===0){prog(.5*f/nF);await tick()}}
  const sm=new Float32Array(nF);for(let f=0;f<nF;f++)sm[f]=(db[Math.max(0,f-1)]+db[f]+db[Math.min(nF-1,f+1)])/3;
  const srt=Array.from(sm).sort((a,b)=>a-b),p95=srt[Math.floor(nF*.95)],floor=p95-20,gap=Math.round(.08*fps),PROM=3.5;
  const pk=[];let last=-1;
  for(let f=2;f<nF-2;f++){if(!(sm[f]>=sm[f-1]&&sm[f]>sm[f+1]&&sm[f]>floor))continue;
    if(last<0){pk.push(f);last=f;continue}
    let v=Infinity;for(let q=last;q<=f;q++)v=Math.min(v,sm[q]);
    if(f-last<gap||Math.min(sm[f],sm[last])-v<PROM){if(f-last<gap&&sm[f]>sm[last]){pk[pk.length-1]=f;last=f}else if(sm[f]>sm[last]&&Math.min(sm[f],sm[last])-v<PROM){pk[pk.length-1]=f;last=f}continue}
    pk.push(f);last=f}
  const ev=[];let prevC=null;
  for(let j=0;j<pk.length;j++){const p=pk[j],lo=j?pk[j-1]:Math.max(0,p-40);let vi=lo;for(let q=lo;q<=p;q++)if(sm[q]<sm[vi])vi=q;
    let o=p;while(o>vi&&sm[o-1]>sm[p]-6&&p-o<16)o--;
    const nx=j<pk.length-1?pk[j+1]:nF-1;let e=p;while(e<nx&&sm[e]>sm[p]-9)e++;
    const t0=o/fps,t1=e/fps,ps=[];for(let t=t0+.02;t<Math.min(t1,t0+.6);t+=.04){const m=yin(x,Math.round(t*SR),768,70,900,SR);if(m!=null&&isFinite(m))ps.push(m)}
    ps.sort((a,b)=>a-b);let c=ps.length?ps[ps.length>>1]:prevC;if(c==null)c=60;
    const stable=ps.length>=3&&ps[Math.floor(ps.length*.85)]-ps[Math.floor(ps.length*.15)]<1;
    ev.push({t:t0+N/(2*SR),s:sm[p]-p95+20,c,len:stable?t1-t0:Math.min(t1-t0,beat*.5),size:1,pk:Math.pow(10,(sm[p]-p95)/20)});prevC=c;
    if(j%60===0){prog(.5+.5*j/pk.length);await tick()}}
  prog(1);return ev.map(e=>({t:+e.t.toFixed(3),s:+e.s.toFixed(2),c:+e.c.toFixed(2),len:+e.len.toFixed(3),size:1,pk:+e.pk.toFixed(3)}));
}
// one isolated stem → note events {t,s,c,len,size}: onsets gated by the stem's own loudness, pitch by YIN
async function stemEvents(kind,buf,prog){
  if(kind==='vocals')return vocalEvents(buf,60/(A.bpm<100?A.bpm*2:A.bpm),prog);
  const SR=22050,dt0=window.__DTHR;if(kind==='drums')window.__DTHR={k:2.2,s:1.6,h:1,br:.6};
  let As;try{As=await analyze(buf,(p,m)=>prog(p*.8),kind!=='melody')}finally{window.__DTHR=dt0}const x=kind==='melody'?null:await to22k(buf);
  const R=As.rms,fps=As.fps,rs=Array.from(R).sort((a,b)=>a-b),p95=rs[Math.floor(rs.length*.95)]||1e-6;
  const rAt=t=>R[Math.max(0,Math.min(R.length-1,Math.round(t*fps)))];
  if(kind==='drums')return As.drums.filter(e=>rAt(e.t)>.04*p95).map(e=>({t:e.t,lane:e.lane,kind:e.kind,s:e.s}));
  let src;
  if(kind==='melody'){const q=Array.from(As.g.peaks,p=>p.ch).sort((a,b)=>a-b),q2=q[Math.floor(q.length*.75)]??9,q3=q[Math.floor(q.length*.93)]??9;
    src=As.g.peaks.map(p=>({t:p.t,s:p.s,c:p.c,size:p.ch>=q3&&p.ch>.8?3:p.ch>=q2&&p.ch>.5?2:1}))}
  else if(kind==='bass'){ // 808s: loudness rises, plus pitch changes under a held note (slides, retuned hits)
    const lg=Array.from(R,v=>Math.log(v+1e-3*p95)),rise=f=>lg[f+1]-lg[f-1];src=[];
    for(let f=2;f<R.length-4;f++){const r=rise(f);if(r<.3)continue;let mx=true;for(let k=-3;k<=3;k++)if(k&&rise(f+k)>r){mx=false;break}if(mx)src.push({t:f/fps+As.lat,s:r,c:null,size:1})}
    let pv=null,pc=0;for(let f=0;f<R.length;f+=4){if(R[f]<.2*p95){pv=null;continue}const t=f/fps+As.lat,m=yin(x,Math.round(t*SR),1536,28,320,SR);if(m==null){continue}
      if(pv!=null&&Math.abs(m-pv)>=1.5){if(++pc>=2){const t0=t-4/fps;if(!src.some(e=>Math.abs(e.t-t0)<.15))src.push({t:t0,s:.3,c:null,size:1});pv=m;pc=0}}else{pv=m;pc=0}}
    src.sort((a,b)=>a.t-b.t)}
  else src=As.peaks.map(p=>({t:p.t,s:p.s,c:null,size:1}));
  const gate=(kind==='vocals'?.1:kind==='bass'?.14:0)*p95,minGap=kind==='vocals'?.07:kind==='bass'?.09:.06;
  let ev=[];
  for(const e of src){let pk=0;for(let k=0;k<4;k++)pk=Math.max(pk,rAt(e.t+k/fps));if(pk<gate)continue;e.pk=pk;
    const l=ev[ev.length-1];if(l&&e.t-l.t<minGap){if(e.s>l.s)ev[ev.length-1]=e;continue}ev.push(e)}
  // pitch, carrying the last voiced pitch through unvoiced syllables so a monotone flow stays on one fret
  if(kind!=='melody'){let prev=kind==='bass'?36:60;
    for(const e of ev){const f=kind==='bass'?yin(x,Math.round((e.t+.035)*SR),1536,28,320,SR):yin(x,Math.round((e.t+.02)*SR),1024,70,700,SR);
      if(f!=null&&isFinite(f))prev=f;e.c=prev}}
  // how long the note rings: frames above a share of its peak, up to the next onset
  const hold=kind==='bass'?.35:kind==='vocals'?.45:.4;
  ev.forEach((e,i)=>{const nx=i<ev.length-1?ev[i+1].t:As.dur;let t=e.t+.03;while(t<nx&&rAt(t)>=hold*e.pk)t+=1/fps;e.len=Math.max(0,t-e.t)});
  prog(1);
  return ev.map(e=>({t:+e.t.toFixed(3),s:+e.s.toFixed(2),c:+e.c.toFixed(2),len:+e.len.toFixed(3),size:e.size||1,pk:+(e.pk/p95).toFixed(3)}));
}
function runSplit(){
  if(splitRun||!song||A.split)return;const sNow=song,b=song.buffer;
  setStatus('Stage 1/3 · Loading the stem splitter',0);$('#go').disabled=true;jobStart();SPLIT_BG=false;document.body.classList.add('splitting');
  splitRun=(async()=>{
    let m=S.splitM||'auto';if(m==='auto')m='fast';
    let mono=await stemsGet(stemKey(m,b)),be='stored';if(mono)setStatus('Rebuilding part charts from the saved stems',.85);
    if(!mono&&m==='quick'){be='quick';mono=await quickStems(b,p=>{jobChk(.85*p);setStatus(`Stage 2/3 · Quick split, ${Math.round(p*100)}%`,.85*p)});stemsPut(stemKey(m,b),mono)}
    else if(!mono){const ch=[b.getChannelData(0),b.numberOfChannels>1?b.getChannelData(1):b.getChannelData(0)],step=window.__STEP??.9;
    be='';const where=()=>be==='webgpu'?'GPU':'CPU';
    const onStage=s=>{jobChk(0);if(s.startsWith('separate:')){be=s.slice(9);setStatus(`Stage 2/3 · Splitting on the ${where()}, 0%`,0)}else setStatus(s==='model'?'Stage 1/3 · Loading the stem model':'Stage 1/3 · Loading the stem splitter',0)};
    const progress=p=>{if(p&&p.totalChunks){jobChk(.85*(p.chunk-1)/p.totalChunks);setStatus(`Stage 2/3 · Splitting on the ${where()}, ${Math.round(p.chunk/p.totalChunks*100)}%${SPLIT_BG?' · you can play meanwhile':''}`,.85*p.chunk/p.totalChunks)}};
    let r=null;const nPar=window.__par??((await hasGPU())?1:Math.max(1,Math.min(4,Math.floor((navigator.hardwareConcurrency||4)/(self.crossOriginIsolated?4:2))))),wk=window.__noWorker?null:nPar>1?(splitPar(ch,b.sampleRate,step,onStage,progress,nPar)||splitWorker(ch,b.sampleRate,step,onStage,progress)):splitWorker(ch,b.sampleRate,step,onStage,progress);
    if(wk){JOB.worker=wk.w;SPLIT_BG=true;if(state==='ready')$('#go').disabled=false;
      try{r=await wk.p}catch(e){if(/cancelled/.test(e.message))throw e;console.warn('split worker failed, running on the page',e);SPLIT_BG=false;$('#go').disabled=true;r=null}}
    if(!r){const KS=await loadSep();r=await KS.run(ch,b.sampleRate,{base:'',step,onStage,progress})}
    be=r.backend||be;
    if(song!==sNow)return;if(window.__keepStems)window.__stems=r.stems;
    mono={};for(const k of ['drums','bass','other','vocals']){const st=r.stems[k],sb=new AudioBuffer({numberOfChannels:2,length:st[0].length,sampleRate:b.sampleRate});
      sb.copyToChannel(st[0],0);sb.copyToChannel(st[1],1);const y=await to22k(sb),q=new Int16Array(y.length);for(let i=0;i<y.length;i++)q[i]=Math.max(-32767,Math.min(32767,Math.round(y[i]*32767)));mono[k]=q}
    stemsPut(stemKey(m,b),mono);
    {const full={sr:b.sampleRate};for(const k of ['drums','bass','other','vocals'])full[k]=r.stems[k].map(a=>{const q=new Int16Array(a.length);for(let i=0;i<a.length;i++)q[i]=Math.max(-32767,Math.min(32767,Math.round(a[i]*32767)));return q});
     stemsPut(playKey(b),full);song.cs=null;loadCancel()}}
    A.splitM=m;
    if(song!==sNow)return;
    const ev={},ks=['drums','bass','vocals','melody'];
    for(let i=0;i<ks.length;i++){const k=ks[i],q=mono[k==='melody'?'other':k],sb=new AudioBuffer({numberOfChannels:1,length:q.length,sampleRate:22050}),f=new Float32Array(q.length);
      for(let j=0;j<q.length;j++)f[j]=q[j]/32767;sb.copyToChannel(f,0);
      ev[k]=await stemEvents(k,sb,p=>{jobChk(.85+.15*(i+p)/ks.length);setStatus(`Stage 3/3 · Charting the ${SPARTS[k].toLowerCase()} stem`,.85+.15*(i+p)/ks.length)})}
    if(song!==sNow)return;
    const nps=k=>ev[k].filter(e=>!(e.pk<=.2)).length/A.dur,cover=k=>{const w=new Set(ev[k].filter(e=>!(e.pk<=.2)).map(e=>Math.floor(e.t/8)));return w.size/Math.ceil(A.dur/8)};
    const sparse=k=>nps(k)<.6||cover(k)<.35,dens={};for(const k of ks)dens[k]={nps:+nps(k).toFixed(2),cover:+cover(k).toFixed(2)};
    const parts=['vocals',...(sparse('melody')||sparse('bass')?['mb']:['melody','bass'])];
    const sp={v:SPLITV,ev,parts,dens,be,m};A.split=sp;try{localStorage.setItem(splitKey(m),JSON.stringify(sp))}catch(e){}
    return sp})().then(sp=>{splitRun=null;SPLIT_BG=false;document.body.classList.remove('splitting');jobEnd();if(song!==sNow){if(A&&state==='ready')rechart();return}if(!sp)return;const inGame=state==='play'||state==='pause'||state==='done';setStatus(`Split into ${sp.parts.length+1} parts (${{quick:'quick',fast:'AI',best:'AI'}[sp.m]}).${inGame?' The split chart is ready from the menu.':' Press Start or Space.'}`,1);if(!inGame)rechart()})
    .catch(e=>{splitRun=null;SPLIT_BG=false;document.body.classList.remove('splitting');jobEnd();if(song!==sNow){if(A&&state==='ready')rechart();return}const c=/cancelled/.test(e.message);if(!c)console.error(e);setStatus(c?(S.focus==='tab'?'Using the tab, AI split stopped.':'Stem split cancelled.'):'Stem split failed: '+(e.message||e),0);if(S.focus!=='tab')S.focus='guitar';rechart()});
}
