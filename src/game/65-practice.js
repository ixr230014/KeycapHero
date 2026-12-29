/* ---------- practice: time-stretched speed (pitch kept), loops, scrubbing ---------- */
const STR={};let PRAC=false;
// Signalsmith Stretch (phase-vocoder, MIT, ss.js) rendered offline: much cleaner than WSOLA. WSOLA stays as the fallback
let SSP=null;const loadSS=()=>SSP||(SSP=new Promise((res,rej)=>{if(window.SignalsmithStretch)return res(window.SignalsmithStretch);const s=document.createElement('script');s.src='ss.js';s.onload=()=>window.SignalsmithStretch?res(window.SignalsmithStretch):rej(Error('ss.js'));s.onerror=()=>{SSP=null;rej(Error('ss.js load'))};document.head.appendChild(s)}));
async function ssStretch(b,R){const SS=await loadSS(),sr=b.sampleRate,n=Math.ceil(b.length/R),oc=new OfflineAudioContext(2,n+sr*2,sr);
  const node=await SS(oc);node.connect(oc.destination);await node.addBuffers([b.getChannelData(0),b.getChannelData(b.numberOfChannels>1?1:0)]);
  const L0=(await node.latency())+.1;node.schedule({output:L0,input:0,rate:R,active:true});const r=await oc.startRendering(),off=Math.round(L0*sr);
  const ab=new AudioBuffer({numberOfChannels:2,length:n,sampleRate:sr});for(let c=0;c<2;c++)ab.copyToChannel(r.getChannelData(c).subarray(off,off+n),c);return ab}
async function stretchBuf(b,R){const key=R.toFixed(2);if(R===1)return b;if(STR[key]&&STR[key].src===b)return STR[key].buf;
  if(!window.__noSS)try{const ab=await ssStretch(b,R);STR[key]={src:b,buf:ab,ss:1};return ab}catch(e){console.warn('stretch: falling back to WSOLA',e)}
  const sr=b.sampleRate,nc=Math.min(2,b.numberOfChannels),N=2048,Hs=N/2,Ha=Hs*R,tol=384,D=8,len=b.length,outL=Math.ceil(len/R)+N,ins=[...Array(nc)].map((_,c)=>b.getChannelData(c)),outs=[...Array(nc)].map(()=>new Float32Array(outL));
  const win=new Float32Array(N);for(let i=0;i<N;i++)win[i]=.5-.5*Math.cos(2*Math.PI*i/N);
  const mono=new Float32Array(Math.ceil(len/D));for(let i=0;i<mono.length;i++){let v=0;for(let c=0;c<nc;c++)v+=ins[c][i*D]||0;mono[i]=v}
  let prev=0,frames=Math.floor((len-N)/Ha);
  for(let k=0;k<frames;k++){const nom=Math.round(k*Ha);let best=nom;
    if(k>0){const nat=prev+Hs,lo=Math.max(0,nom-tol),hi=Math.min(len-N,nom+tol);let bv=-1e18;
      for(let p=lo;p<=hi;p+=D){let s2=0;const a=(p/D)|0,b2=(nat/D)|0;for(let i=0;i<N/D;i+=2)s2+=(mono[a+i]||0)*(mono[b2+i]||0);if(s2>bv){bv=s2;best=p}}}
    const o=k*Hs;for(let c=0;c<nc;c++){const x=ins[c],y=outs[c];for(let i=0;i<N;i++)y[o+i]+=(x[best+i]||0)*win[i]}prev=best;
    if(k%400===399)await tick()}
  const ab=new AudioBuffer({numberOfChannels:nc,length:outL,sampleRate:sr});outs.forEach((y,c)=>ab.copyToChannel(y,c));STR[key]={src:b,buf:ab};return ab}
let pracBusy=false;
async function pracSeek(ts,R){if(!G||!G.practice||!song)return;R=R??G.rate??1;const tgt=R;if(R!==1&&!STR[R.toFixed(2)]){pracBusy=true;pracUI('Stretching audio…');}
  const buf=await stretchBuf(song.buffer,R);pracBusy=false;if(!G||!G.practice||tgt!==(G.wantR??tgt))return;
  const c=getCtx();try{G.src.onended=null;G.src.stop()}catch(e){}
  const src=c.createBufferSource();src.buffer=buf;src.connect(an);const pre=Math.max(0,-ts)/R,when=c.currentTime+.06+pre;src.start(when,Math.max(0,ts)/R);
  src.onended=()=>{if(G&&G.src===src&&state==='play')finish()};
  G.src=src;if(ts>=0){G.t0=when;G.off=ts}else{G.t0=when;G.off=0}G.rate=R;G.sk=0;G.lastT=ts;G.holds=[];
  for(const n of G.notes){if(n.t>=ts-.02){if(n.st){n.st=0;n.j=null;n.done=false;n.hold=false}}else if(!n.st)n.st=3}
  G.next=0;while(G.next<G.notes.length&&G.notes[G.next].t<ts-.02)G.next++;pracUI()}
function pracTick(t){const L=G.loop;if(L&&L.b>L.a&&t>=L.b){pracSeek(L.a-1.2*(G.rate||1));return true}return false}
function pracUI(msg){const tb=$('#tbar');if(!G||!G.practice){tb.hidden=true;return}tb.hidden=false;$('#tbSpd').textContent=msg?'…':Math.round((G.wantR??G.rate??1)*100)+'%';
  const d=A.dur||1,L=G.loop,lp=$('#tbLoop');lp.hidden=!(L&&L.b>L.a);if(L&&L.b>L.a){lp.style.left=(L.a/d*100)+'%';lp.style.width=((L.b-L.a)/d*100)+'%'}
  const ss=sections()||[];$('#tbSecs').innerHTML=ss.map(x=>`<i style="left:${(x.t0/d*100).toFixed(2)}%;width:${((x.t1-x.t0)/d*100).toFixed(2)}%">${esc(x.label||x.name||'')}</i>`).join('')}
function pracHead(t){if(!G||!G.practice)return;$('#tbHead').style.left=Math.max(0,Math.min(100,t/(A.dur||1)*100))+'%';$('#tbTime').textContent=`${fmtT(Math.max(0,t))} / ${fmtT(A.dur)}${G.loop&&G.loop.b>G.loop.a?` · loop ${fmtT(G.loop.a)}–${fmtT(G.loop.b)}`:''}`}
function pracNow(){return state==='pause'?G.pauseT:songTime()}
function pracSpeed(d){if(!G||!G.practice)return;const R=Math.round(Math.max(.25,Math.min(1.5,(G.wantR??G.rate??1)+d))*100)/100;G.wantR=R;pracUI();const t=pracNow();if(state==='pause'){G.pendSeek=[t,R];return}clearTimeout(G.spdT);const g0=G;G.spdT=setTimeout(()=>{if(G===g0&&G.practice&&state==='play'&&G.wantR===R)pracSeek(pracNow(),R)},350)}
function pracJump(t){if(!G||!G.practice)return;t=Math.max(-1,Math.min(A.dur-1,t));if(state==='pause'){G.pauseT=t;G.pendSeek=[t,G.wantR??G.rate??1];pracHead(t);return}pracSeek(t)}
function secAt(t){const ss=sections()||[];let k=-1;for(let i=0;i<ss.length;i++)if(t>=ss[i].t0-.05)k=i;return {ss,k}}
function pracCmd(k){if(!G||!G.practice)return;const t=pracNow();
  if(k==='back')pracJump(t-5);else if(k==='fwd')pracJump(t+5);else if(k==='slow')pracSpeed(-.05);else if(k==='fast')pracSpeed(.05);
  else if(k==='pp'){state==='play'?pause():resume()}
  else if(k==='prevS'||k==='nextS'){const {ss,k:i}=secAt(t);if(!ss.length)return;const j=k==='nextS'?Math.min(ss.length-1,i+1):(i>0&&t-ss[i].t0<2?i-1:Math.max(0,i));pracJump(ss[j].t0-1)}
  else if(k==='loopA'){G.loop={a:t,b:G.loop&&G.loop.b>t?G.loop.b:0};pracUI()}
  else if(k==='loopB'){G.loop={a:G.loop?G.loop.a:Math.max(0,t-8),b:t};pracUI();if(G.loop.b>G.loop.a)pracJump(G.loop.a-1.2)}
  else if(k==='loopS'){const {ss,k:i}=secAt(t);if(i<0)return;G.loop={a:ss[i].t0,b:ss[i].t1};pracUI();pracJump(G.loop.a-1.2)}
  else if(k==='loopX'){G.loop=null;pracUI()}}
function startPractice(){DEMO=false;start();if(!G)return;G.practice=true;BAND.p=BAND.p.filter(p=>!p.cpu);G.rate=1;G.wantR=1;G.gauge=mkGauge('nofail',G.notes.length);try{for(const s2 of G.dsrc||[])s2.stop()}catch(e){}G.dsrc=[];pracUI();PRAC=true}
$('#pracB').addEventListener('click',startPractice);
new MutationObserver(()=>{$('#pracB').disabled=$('#demoB').disabled=$('#go').disabled}).observe($('#go'),{attributes:true,attributeFilter:['disabled']});
$('#tbar').addEventListener('click',e=>{const b=e.target.closest('button');if(b){pracCmd(b.dataset.k);b.blur()}});
$('#tbLine').addEventListener('pointerdown',e=>{if(!G||!G.practice)return;const r=$('#tbLine').getBoundingClientRect(),f=(e.clientX-r.left)/r.width,t=f*A.dur;
  if(e.shiftKey){const a=G.loop&&G.loop.a<t?G.loop.a:t;G.loop={a:Math.min(a,t),b:Math.max(a,t)};pracUI()}else pracJump(t)});
addEventListener('keydown',e=>{if(!G||!G.practice||(state!=='play'&&state!=='pause'))return;const m={Minus:'slow',NumpadSubtract:'slow',Equal:'fast',NumpadAdd:'fast',ArrowLeft:'back',ArrowRight:'fwd',Comma:'prevS',Period:'nextS',BracketLeft:'loopA',BracketRight:'loopB',KeyL:'loopS',Backslash:'loopX'}[e.code];
  if(!m||LANES.some(l=>l.code===e.code))return;e.preventDefault();e.stopImmediatePropagation();if(!e.repeat||m==='back'||m==='fwd')pracCmd(m)},true);
function toMenu(){$('#tbar').hidden=true;stopSong();if(ctx&&ctx.state==='suspended')ctx.resume();state=chart?'ready':'idle';G=null;show('#setup');hud();if(A&&chart&&!splitRun&&!aiRun)rechart()}

