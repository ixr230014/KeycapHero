/* ---------- what notes are sounding: Basic Pitch (Apache-2.0) on the whole mix ----------
   Runs beside the analysis, in workers on the CPU, so it needs neither a GPU nor a stem split. Against real tabs the mix
   does as well as the separated guitar or bass. Every guitar chart made from audio takes its pitches from here.
   A.pit={n,o,nF}: 0..255 note and onset strength per frame for MIDI PLO..PLO+PNOTES-1. */
const PGATE=.5,PMIN=.2; // how near a stem note must be, and how strong a start must be next to the song's strong ones
const PLO=28,PNOTES=52,PWIN=43844,PHOP=36164,PFR=142;
function pitWorker(){ // runs inside the worker, on windows of song audio
  self.onmessage=async e=>{const d=e.data;try{
    importScripts(d.ort);ort.env.wasm.wasmPaths=d.wp;ort.env.wasm.wasmBinary=d.wasm;ort.env.wasm.numThreads=1;
    const s=await ort.InferenceSession.create(d.model,{executionProviders:['wasm']}),{x,PWIN,PHOP,PFR,PNOTES,off}=d,W=d.n,n=new Uint8Array(W*PFR*PNOTES),o=new Uint8Array(W*PFR*PNOTES);
    for(let w=0;w<W;w++){const a=new Float32Array(PWIN);a.set(x.subarray(w*PHOP,Math.min(x.length,w*PHOP+PWIN)));
      const r=await s.run({[s.inputNames[0]]:new ort.Tensor('float32',a,[1,PWIN,1])});
      for(const [k,out] of [['StatefulPartitionedCall:1',n],['StatefulPartitionedCall:2',o]]){const v=r[k].data;
        for(let f=0;f<PFR;f++)for(let p=0;p<PNOTES;p++)out[(w*PFR+f)*PNOTES+p]=Math.round(255*Math.max(0,Math.min(1,v[(f+15)*88+p+off])))}
      postMessage({k:1})}
    postMessage({n,o},[n.buffer,o.buffer])}catch(err){postMessage({error:String(err&&err.message||err)})}}}
const pitKey=(b,name)=>'pit1:'+name+':'+Math.round(b.duration*10);
async function songPitch(b,name,prog){
  const kept=await stemsGet(pitKey(b,name));if(kept)return kept;
  const cdn='https://cdn.jsdelivr.net/npm/onnxruntime-web@1.30.0/dist/',b64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0)),get=u=>fetch(u).then(r=>{if(!r.ok)throw new Error(u+' '+r.status);return r.json()});
  const [raw,oj,mj]=await Promise.all([to22k(b),get('sep/ort.json'),get('model/pitch.json')]),model=b64(mj.b64);
  const wasm=new Uint8Array(await new Response(new Blob([b64(oj.gz)]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  const x=new Float32Array(raw.length+3840);x.set(raw,3840); // the model's first 15 frames are dropped, so lead in with silence
  const W=Math.ceil(raw.length/PHOP),k=Math.max(1,Math.min(4,W,Math.floor((navigator.hardwareConcurrency||2)/2))),ws=[],url=URL.createObjectURL(new Blob([`(${pitWorker})()`],{type:'text/javascript'}));let done=0;
  try{
    const rs=await Promise.all(Array.from({length:k},(_,i)=>new Promise((res,rej)=>{const w0=Math.floor(W*i/k),w1=Math.floor(W*(i+1)/k),w=new Worker(url);ws.push(w);
      w.onerror=e=>{e.preventDefault&&e.preventDefault();rej(new Error('pitch worker'))};
      w.onmessage=e=>{const d=e.data;if(d.k)prog(++done/W);else if(d.error)rej(new Error(d.error));else res(d)};
      w.postMessage({x:x.slice(w0*PHOP,Math.min(x.length,(w1-1)*PHOP+PWIN)),n:w1-w0,model,wasm,PWIN,PHOP,PFR,PNOTES,off:PLO-21,ort:window.__ortURL||cdn+'ort.min.js',wp:window.__ortWP||cdn})})));
    const nF=W*PFR,out={nF,n:new Uint8Array(nF*PNOTES),o:new Uint8Array(nF*PNOTES)};let at=0;for(const r of rs){out.n.set(r.n,at);out.o.set(r.o,at);at+=r.n.length}
    stemsPut(pitKey(b,name),out);return out
  }finally{ws.forEach(w=>w.terminate());URL.revokeObjectURL(url)}}
const pitF=(P,t)=>{const s=Math.max(0,t)*22050,w=Math.floor(s/PHOP);return Math.min(P.nF-1,w*PFR+Math.min(PFR-1,Math.round((s-w*PHOP)/256)))};
function pitAt(P,t,room,V){ // adds to V how strongly each pitch sounds from t until the next note
  const add=(M,a,b,g)=>{const f0=pitF(P,a),f1=Math.max(f0,pitF(P,b)),k=g/255/(f1-f0+1);for(let f=f0;f<=f1;f++)for(let p=0;p<PNOTES;p++)V[p]+=M[f*PNOTES+p]*k};
  add(P.n,t+.02,t+(room<.13?.11:room<.22?.17:.26),1);add(P.o,t-.03,t+.05,.3);return V}
/* one pitch per note: the root under the loudest sound (octave and fifth above it count towards it), on the path that moves least */
function pitPath(ns,Vs){
  const n=ns.length;if(!n)return;let V=null;const B=[];
  for(let i=0;i<n;i++){const v=Vs[i],row=new Float32Array(PNOTES),bk=new Uint8Array(PNOTES),k=!i||ns[i].t-ns[i-1].t<1?1:.2;
    for(let p=0;p<PNOTES;p++){let e=Math.log(v[p]+(p+12<PNOTES?.5*v[p+12]:0)+(p+7<PNOTES?.3*v[p+7]:0)+.03),bv=0;
      if(V){bv=-1e9;for(let q=0;q<PNOTES;q++){const d=Math.abs(p-q),s=V[q]-(d?k*(.06+.01*Math.min(d,14)):0);if(s>bv){bv=s;bk[p]=q}}}
      row[p]=e+bv}
    V=row;B.push(bk)}
  let p=V.indexOf(Math.max(...V));for(let i=n-1;i>=0;i--){const v=Vs[i],m=Math.max(...v);ns[i].c=PLO+p;
    const pcs=new Set();for(let q=0;q<PNOTES;q++)if(v[q]>=.5*m&&v[q]>.2)pcs.add(q%12);ns[i].size=Math.max(1,Math.min(3,pcs.size));p=B[i][p]}}
function pitched(ns,A){if(A.pit)pitPath(ns,ns.map((n,i)=>pitAt(A.pit,n.t,i+1<ns.length?ns[i+1].t-n.t:1,new Float32Array(PNOTES))));return ns}
function pitPeaks(A){ // note starts: moments where the onset strength over all pitches peaks
  const P=A.pit;if(P.pk)return P.pk;const N=P.nF,e=new Float32Array(N),out=[];
  for(let f=0;f<N;f++){let s=0;for(let p=0;p<PNOTES;p++)s+=P.o[f*PNOTES+p];e[f]=s/255}
  const at=f=>(Math.floor(f/PFR)*PHOP+f%PFR*256)/22050,srt=Float32Array.from(e).sort(),lo=srt[Math.floor(N*.5)];
  for(let f=3;f<N-3;f++){let mx=e[f]>lo;for(let k=-3;k<=3&&mx;k++)if(k&&(e[f+k]>e[f]||(k<0&&e[f+k]===e[f])))mx=false;
    if(!mx)continue;const l=out[out.length-1],t=at(f);if(l&&t-l.t<.05){if(e[f]-lo>l.s){l.t=t;l.s=e[f]-lo}continue}out.push({t,s:e[f]-lo,c:60,ch:0})}
  Object.defineProperty(P,'pk',{value:out,enumerable:false,configurable:true});return out}
