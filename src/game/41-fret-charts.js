/* ---------- Clone Hero chart import (.chart, .mid, .sng, .zip, folders) ----------
   A chart becomes the same kind of object as a tab (TAB.T), with T.fr holding the human charts:
   T.fr = {charter, title, artist, parts:{id:{n, d:{expert:[[t, mask, len, metric]]}, sp:[[t0, t1]]}}, dr:{expert:[[t, key, metric]]}, drSp}
   mask bit 0 = open strum, bits 1-5 = the five frets. Times are chart seconds; the align map takes them to the recording. */
const CHX=/\.(chart|midi?|sng|zip)$/i,AUX=/\.(mp3|ogg|opus|wav|m4a|flac)$/i,DKS=['expert','hard','medium','easy'];
const CHPARTS={gtr:'Lead guitar',coop:'Co-op guitar',rhy:'Rhythm guitar',bass:'Bass',keys:'Keys'};
const chText=u=>u[0]===0xFF&&u[1]===0xFE?new TextDecoder('utf-16le').decode(u):u[0]===0xFE&&u[1]===0xFF?new TextDecoder('utf-16be').decode(u):new TextDecoder().decode(u);
// .sng container: metadata pairs plus files, each masked with a 16-byte key
function sngOpen(u){
  const v=new DataView(u.buffer,u.byteOffset,u.byteLength),td=new TextDecoder(),big=p=>Number(v.getBigUint64(p,true));
  if(td.decode(u.subarray(0,6))!=='SNGPKG')throw new Error('Not an .sng file.');
  const mk=u.subarray(10,26),meta={},files={};let p=26;const mEnd=p+8+big(p);let n=big(p+8);p+=16;
  const str=()=>{const l=v.getInt32(p,true),s=td.decode(u.subarray(p+4,p+4+l));p+=4+l;return s};
  while(n--){const k=str();meta[k.toLowerCase()]=str()}
  p=mEnd;n=big(p+8);p+=16;
  while(n--){const l=u[p],nm=td.decode(u.subarray(p+1,p+1+l)).toLowerCase();p+=1+l;const len=big(p),at=big(p+8);p+=16;
    if(at+len>u.length)throw new Error('This .sng file is cut short.');
    files[nm]=()=>{const o=u.slice(at,at+len);for(let i=0;i<len;i++)o[i]^=mk[i&15]^(i&255);return o}}
  return {meta,files}}
// .zip: entries become file-like objects, inflated only when read
async function zipOpen(f){
  const u=new Uint8Array(await f.arrayBuffer()),v=new DataView(u.buffer),td=new TextDecoder(),out=[],bad=()=>new Error('This .zip file could not be read.');
  let e=u.length-22;while(e>=0&&v.getUint32(e,true)!==0x06054b50)e--;if(e<0)throw bad();
  let n=v.getUint16(e+10,true),p=v.getUint32(e+16,true);if(p===0xFFFFFFFF||n===0xFFFF)throw new Error('This .zip file is too large. Unzip it and choose the folder.');
  while(n--){if(p+46>u.length||v.getUint32(p,true)!==0x02014b50)throw bad();
    const fl=v.getUint16(p+8,true),how=v.getUint16(p+10,true),len=v.getUint32(p+20,true),nl=v.getUint16(p+28,true),at=v.getUint32(p+42,true),full=td.decode(u.subarray(p+46,p+46+nl)).replace(/\\/g,'/');p+=46+nl+v.getUint16(p+30,true)+v.getUint16(p+32,true);
    const cut=full.lastIndexOf('/'),name=full.slice(cut+1);if(!name||/^\._/.test(name)||full.startsWith('__MACOSX/'))continue;
    const arrayBuffer=async()=>{if(fl&1)throw new Error('This .zip file has a password.');if(how!==0&&how!==8)throw new Error('This .zip file uses an unusual compression. Unzip it and choose the folder.');
      const a=at+30+v.getUint16(at+26,true)+v.getUint16(at+28,true),d=u.slice(a,a+len);return how?new Response(new Blob([d]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer():d.buffer};
    out.push({f:{name,type:'',arrayBuffer,text:async()=>td.decode(await arrayBuffer())},dir:f.name+'/'+full.slice(0,Math.max(0,cut))})}
  return out}
async function chExpand(L,bad){const out=[];for(const x of L){if(!/\.zip$/i.test(x.f.name)){out.push(x);continue}try{out.push(...await zipOpen(x.f))}catch(e){if(!bad)throw e;console.error(e);bad.push(x.f.name+': '+e.message)}}return out}
// files chosen with a folder picker keep their folder
const dirFiles=fs=>[...fs].map(f=>({f,dir:(f.webkitRelativePath||'').split('/').slice(0,-1).join('/')}));
const chIni=L=>{const i=L.find(y=>/^song\.ini$/i.test(y.f.name));return i?i.f.text().then(iniRead):null};
function iniRead(s){const m={};for(const l of s.split(/\r?\n/)){const q=l.match(/^\s*([^=;[]+?)\s*=\s*(.*?)\s*$/);if(q)m[q[1].toLowerCase()]=q[2]}return m}
// both readers return {res, tempos:[[tick,bpm]], sigs:[[tick,num,den]], meta, tr:{part:{dk:[[tick,code,len]]}}, sp:{part:[[tick,len]]}, snap}
function chartRead(txt){
  const R={res:192,tempos:[],sigs:[],meta:{},tr:{},sp:{},snap:0,secs:[]},INS={Single:'gtr',DoubleGuitar:'coop',DoubleRhythm:'rhy',DoubleBass:'bass',Keyboard:'keys',Drums:'drums'};let sec='';
  for(const raw of txt.replace(/^\uFEFF/,'').split(/\r?\n/)){const l=raw.trim();let m;if((m=l.match(/^\[(.+)\]$/))){sec=m[1];continue}
    if(sec==='Song'){if((m=l.match(/^(\w+)\s*=\s*"?(.*?)"?$/)))R.meta[m[1].toLowerCase()]=m[2];continue}
    if(sec==='Events'){if((m=l.match(/^(\d+)\s*=\s*E\s+"?\[?(?:section|prc)[ _](.+?)\]?"?$/)))R.secs.push([+m[1],m[2]]);continue}
    if(!(m=l.match(/^(\d+)\s*=\s*(\w+)\s+(\d+)(?:\s+(\d+))?/)))continue;const k=+m[1],a=+m[3],b=+(m[4]||0);
    if(sec==='SyncTrack'){if(m[2]==='B')R.tempos.push([k,a/1000]);else if(m[2]==='TS')R.sigs.push([k,a,m[4]?2**b:4]);continue}
    const q=sec.match(/^(Expert|Hard|Medium|Easy)(\w+)$/),pt=q&&INS[q[2]];if(!pt)continue;const dk=q[1].toLowerCase();
    if(m[2]==='N')((R.tr[pt]=R.tr[pt]||{})[dk]=R.tr[pt][dk]||[]).push([k,a,b]);
    else if(m[2]==='S'&&a===2){const s=R.sp[pt]=R.sp[pt]||[];if(!s.some(x=>x[0]===k))s.push([k,b])}}
  R.res=+R.meta.resolution||192;return R}
function midRead(u){
  const v=new DataView(u.buffer,u.byteOffset,u.byteLength),td=new TextDecoder(),id=p=>td.decode(u.subarray(p,p+4));if(id(0)!=='MThd')throw new Error('Not a MIDI file.');
  const R={res:v.getUint16(12)||480,tempos:[],sigs:[],meta:{},tr:{},sp:{},snap:0,secs:[]},NM={'PART GUITAR':'gtr','T1 GEMS':'gtr','PART GUITAR COOP':'coop','PART RHYTHM':'rhy','PART BASS':'bass','PART KEYS':'keys','PART DRUMS':'drums','PART DRUM':'drums'};
  R.snap=Math.round(R.res/48);let p=8+v.getUint32(4);
  while(p+8<=u.length){const isT=id(p)==='MTrk',end=Math.min(u.length,p+8+v.getUint32(p+4));p+=8;if(!isT){p=end;continue}
    let k=0,st=0,name='',opens=false;const on={},ns=[],sx=[],sxOn={},vl=()=>{let x=0,b;do{b=u[p++];x=x*128+(b&127)}while(b&128&&p<end);return x};
    while(p<end){k+=vl();if(u[p]&128)st=u[p++];
      if(st===255){const ty=u[p++],l=vl(),d=u.subarray(p,p+l);p+=l;if(ty===81)R.tempos.push([k,6e7/((d[0]<<16)|(d[1]<<8)|d[2])]);else if(ty===88)R.sigs.push([k,d[0],2**d[1]]);else if(ty===3)name=td.decode(d).trim();else{const s=td.decode(d),q=name==='EVENTS'&&s.match(/^\[?(?:section|prc)[ _](.+?)\]?$/);if(q)R.secs.push([k,q[1]]);else if(/ENHANCED_OPENS/.test(s))opens=true}continue}
      if(st===240||st===247){const l=vl(),d=u.subarray(p,p+l);p+=l;if(d[0]===80&&d[1]===83&&d[3]===0&&d[5]===1){if(d[6])sxOn[d[4]]=k;else if(sxOn[d[4]]!=null){sx.push([d[4],sxOn[d[4]],k]);delete sxOn[d[4]]}}continue}
      const h=st&240;if(h===192||h===208){p++;continue}const a=u[p++],b=u[p++];
      if(h===144&&b){if(on[a]==null)on[a]=k}else if((h===128||h===144)&&on[a]!=null){ns.push([on[a],a,k-on[a]]);delete on[a]}}
    p=end;const pt=NM[name.toUpperCase()];if(!pt||R.tr[pt])continue;ns.sort((a,b)=>a[0]-b[0]);
    const rng=q=>ns.filter(n=>n[1]===q).map(n=>[n[0],n[2]]),tr={};let sp=rng(116);if(!sp.length&&pt!=='drums'){const s=rng(103);if(s.length>1)sp=s}R.sp[pt]=sp;
    const toms=[110,111,112].map(rng),pro=toms.some(t=>t.length),inR=(t,q)=>t.some(([a,l])=>q>=a&&q<a+Math.max(1,l));
    DKS.forEach((dk,i)=>{const B=96-12*i,o=[];for(const [t,a,l] of ns){const c=a-B;if(pt==='drums'){if(c<0||c>5)continue;o.push([t,c,0]);if(pro&&c>=2&&c<=4&&!inR(toms[c-2],t))o.push([t,64+c,0])}
        else{if(c<(opens?-1:0)||c>4)continue;const op=c<0||sx.some(s=>s[0]===3-i&&t>=s[1]&&t<s[2]);o.push([t,op?7:c,l<=R.res/3+1?0:l])}}
      if(o.length)tr[dk]=o});
    if(Object.keys(tr).length)R.tr[pt]=tr;if(pro&&pt==='drums')R.pro=true}
  return R}
// ticks to seconds, frets to masks, drum pads to the kit pieces the game draws
function chBuild(R,ini){
  const res=R.res,tp=R.tempos.filter(x=>x[1]>0).sort((a,b)=>a[0]-b[0]);if(!tp.length||tp[0][0]>0)tp.unshift([0,tp.length?tp[0][1]:120]);
  let acc=0;const tm=tp.map((x,i)=>{if(i)acc+=(x[0]-tp[i-1][0])/res*60/tp[i-1][1];return [x[0],x[1],acc]});
  const seek=(L,k)=>{let lo=0,hi=L.length-1;while(lo<hi){const m=(lo+hi+1)>>1;if(L[m][0]<=k)lo=m;else hi=m-1}return L[lo]};
  const r4=x=>Math.round(x*1e4)/1e4,sec=k=>{const x=seek(tm,k);return r4(x[2]+(k-x[0])/res*60/x[1])};
  const sg=R.sigs.filter(x=>x[1]>0).sort((a,b)=>a[0]-b[0]);if(!sg.length||sg[0][0]>0)sg.unshift([0,4,4]);
  const met=k=>{const s=seek(sg,k),q=(k-s[0])%(res*4*s[1]/s[2]);return q===0?4:q%res===0?3:q%(res/2)===0?2:q%(res/4)===0?1:.5};
  const m=R.meta,meta=k=>(ini&&ini[k])||m[k]||'',fr={charter:meta('charter').replace(/<[^>]*>/g,''),title:meta('name'),artist:meta('artist'),parts:{},dr:{}};
  const off=(ini&&ini.delay!=null&&ini.delay!==''?+ini.delay/1000:+m.offset)||0,spS=L=>(L||[]).map(([k,l])=>[sec(k),sec(k+Math.max(1,l))]);let last=0;
  for(const id in CHPARTS){const tr=R.tr[id];if(!tr)continue;const d={};
    for(const dk in tr){const o=[];let c=null;for(const [k,a,l] of tr[dk].filter(x=>x[1]<=4||x[1]===7).sort((a,b)=>a[0]-b[0])){
        if(!c||k-c.k>R.snap){c={k,mask:0,l:0};o.push(c)}c.mask|=a===7?1:2<<a;c.l=Math.max(c.l,l)}
      if(o.length){d[dk]=o.map(n=>[sec(n.k),n.mask,n.l?r4(sec(n.k+n.l)-sec(n.k)):0,met(n.k)]);last=Math.max(last,o[o.length-1].k)}}
    if(Object.keys(d).length)fr.parts[id]={n:CHPARTS[id],d,sp:spS(R.sp[id])}}
  const dt=R.tr.drums||{},all=Object.values(dt).flat(),pro=R.pro||all.some(x=>x[1]>=66&&x[1]<=68),five=!pro&&all.some(x=>x[1]===5);
  for(const dk in dt){const cy=new Set(dt[dk].filter(x=>x[1]>=66&&x[1]<=68).map(x=>x[0]+':'+(x[1]-64))),o=[];
    for(const [k,a] of [...dt[dk]].sort((x,y)=>x[0]-y[0])){if(a>5)continue;const cym=cy.has(k+':'+a);
      o.push([sec(k),a===0?36:a===1?38:a===2?(pro&&!cym?48:42):a===3?(cym?51:47):a===4?(pro&&!cym?43:49):43,met(k)]);last=Math.max(last,k)}
    if(o.length)fr.dr[dk]=o}
  fr.drSp=spS(R.sp.drums);
  const top=DKS.find(d=>fr.dr[d]);if(!top&&!Object.keys(fr.parts).length)throw new Error('It has no five-fret or drum part.');
  const beats=[];for(let k=0;k<=last+4*res;k+=res)beats.push(sec(k));
  const secs=R.secs.sort((a,b)=>a[0]-b[0]).map(([k,s])=>[sec(k),s.replace(/_/g,' ').trim().toUpperCase().slice(0,18)]);
  return {fr,off,secs,aud:(m.musicstream||'').split(/[\\/]/).pop().toLowerCase(),title:fr.title,artist:fr.artist,tracks:[],beats,bars:[],drums:top?fr.dr[top].map(([t,key,metric])=>({t,key,s:1,metric})):[]}}
const chParse=(name,u,ini)=>chBuild(/\.chart$/i.test(name)?chartRead(chText(u)):midRead(u),ini);
// one chart file, .zip or folder ({name, L}) -> T, plus whatever came along inside an .sng
async function chRead(f){
  if(/\.zip$/i.test(f.name)||f.L){const L=f.L||await zipOpen(f),x=L.find(y=>/^notes\.(chart|mid)$/i.test(y.f.name))||L.find(y=>CHX.test(y.f.name)&&!/\.zip$/i.test(y.f.name));if(!x)throw new Error('There is no chart inside.');
    return /\.sng$/i.test(x.f.name)?chRead(x.f):{T:chParse(x.f.name,new Uint8Array(await x.f.arrayBuffer()),await chIni(L.filter(y=>y.dir===x.dir)))}}
  const u=new Uint8Array(await f.arrayBuffer());if(!/\.sng$/i.test(f.name))return {T:chParse(f.name,u,null)};
  const {meta,files}=sngOpen(u),nm=files['notes.chart']?'notes.chart':'notes.mid';if(!files[nm])throw new Error('There is no chart inside this .sng file.');
  return {T:chParse(nm,files[nm](),meta),files}}
const chOpts=T=>{const o=Object.entries(T.fr.parts).map(([id,p])=>({id:'ch-'+id,label:p.n}));return o.length?o:[{id:'ch-drums',label:'Drums'}]};
const chPart=()=>TAB.T.fr.parts[String(S.tabPart).slice(3)]||Object.values(TAB.T.fr.parts)[0];
// the charted difficulty when there is one, else the next harder one to reduce from, else the hardest below
const chFrom=(d,dk)=>d[dk]?dk:DKS.slice(0,DKS.indexOf(dk)).reverse().find(k=>d[k])||DKS.find(k=>d[k]);
function chLabel(){const fr=TAB.T.fr,dr=S.inst==='drums'||!chPart(),d=dr?fr.dr:chPart().d,k=chFrom(d,S.diff),by=fr.charter?', charted by '+fr.charter:'';
  return `Clone Hero chart: ${dr?'Drums':chPart().n}${by}${k===S.diff?'':`. No ${S.diff} chart in the file, so this one is made from ${k}`}`}
const chBeats=()=>{const W=TAB.align.warp,nd=(S.nudge||0)/1000,bt=TAB.T.beats.map(t=>W(t)+nd),d=bt.slice(1).map((t,i)=>t-bt[i]).sort((a,b)=>a-b);return {at:t=>W(t)+nd,has:t=>!(TAB.align.cut||[]).some(c=>t>=c[0]&&t<c[1]),bt,beat:d[d.length>>1]||.5}};
// with no audio analysis, the song's beat grid and section names come from the chart
function chGrid(){const {at,bt,beat}=chBeats(),L=(TAB.T.secs||[]).map(([t,s])=>[Math.max(0,at(t)),s]).filter((x,i,q)=>x[0]<A.dur-1&&!(q[i+1]&&q[i+1][0]<=x[0]));A.beats=bt;A.bpm=60/beat;delete A.secs;
  if(L.length>1)A.secs=L.map(([t,s],i)=>({t0:t,t1:i+1<L.length?L[i+1][0]:A.dur,label:s,name:/CHORUS/.test(s)?'CHORUS':/SOLO/.test(s)?'SOLO':s}))}
// the chart's own star power phrases become the Boost phrases
function chPhrases(ch,sp,at){let id=0;for(const [a,b] of sp||[]){const ns=ch.notes.filter(n=>n.t>=at(a)-.002&&n.t<at(b)-.002);if(!ns.length)continue;for(const n of ns)n.sp=id;id++}
  if(id>=3){ch.spDone=true;ch.spN=id}else for(const n of ch.notes)delete n.sp}
function fretChart(dk){
  const pt=chPart();if(!pt)return fretDrums(dk);
  const {at,has,bt,beat}=chBeats(),k=chFrom(pt.d,dk),src=pt.d[k].filter(n=>has(n[0])),op=src.some(n=>n[1]&1);
  // open strums get the leftmost key and the frets sit to its right: nothing is dropped. Charts without them use five lanes
  let L=op?6:k==='easy'&&!src.some(n=>n[1]&32)?4:5;
  let ns=src.map(([t,m,l,metric])=>{const lanes=[];for(let b=op?0:1;b<6;b++)if(m&(1<<b))lanes.push(op?b:b-1);const t0=at(t);return {t:t0,lanes,len:l?at(t+l)-t0:0,metric}}).filter(n=>n.t>.2&&n.t<A.dur-.05);
  if(DKS.indexOf(k)<DKS.indexOf(dk)){({ns,L}=chReduce(ns,L,dk,beat))}
  // one set of keys at a time: a sustain ends just before the next note
  ns.forEach((n,i)=>{const nx=ns[i+1];if(nx)n.len=Math.min(n.len,nx.t-n.t-Math.min(.12,beat*.2));if(n.len<.12)n.len=0;delete n.metric});
  const ch={notes:ns,lanes:L,diff:dk,beat,beats:bt,focus:'chart '+String(S.tabPart).slice(3)};chPhrases(ch,pt.sp,at);return ch}
// fewer notes, strongest beats first; shapes keep their place on the board so repeated bars stay repeated
const CHGAP={hard:[.24,.11],medium:[.48,.24],easy:[.98,.48]};
function chReduce(ns,L,dk,beat){
  const gap=Math.max(CHGAP[dk][0]*beat,CHGAP[dk][1]),acc=[],keep=[],pr=n=>n.metric+(n.lanes.length>1?.4:0)+(n.len>beat?.5:0);
  for(const n of [...ns].sort((a,b)=>pr(b)-pr(a)||a.t-b.t)){let lo=0,hi=acc.length;while(lo<hi){const m=(lo+hi)>>1;if(acc[m]<n.t)lo=m+1;else hi=m}
    if((lo&&n.t-acc[lo-1]<gap-.004)||(lo<acc.length&&acc[lo]-n.t<gap-.004))continue;acc.splice(lo,0,n.t);keep.push(n)}
  keep.sort((a,b)=>a.t-b.t);const M=dk==='hard'?L:Math.min(L,DIFF[dk].lanes),mp=l=>Math.round(l*(M-1)/(L-1));
  return {L:M,ns:keep.map(n=>{let l=n.lanes;if(dk==='easy')l=[mp(l[0])];else if(dk==='medium'){const a=mp(l[0]);l=l.length>1&&n.metric>=3?(a+1<M?[a,a+1]:[a-1,a]):[a]}else if(l.length>2)l=[l[0],l[1]];return {...n,lanes:l}})}}
function fretDrums(dk){
  const fr=TAB.T.fr,{at,has,bt,beat}=chBeats(),k=chFrom(fr.dr,dk),own=DKS.indexOf(k)>=DKS.indexOf(dk);
  const ch=drumReduce(fr.dr[k].filter(n=>has(n[0])).map(([t,key,metric])=>({t:at(t),key,kind:GMK[key][0],lane:GMK[key][1],s:1,metric})).filter(e=>e.t>.2&&e.t<A.dur),own?'expert':dk,beat);
  ch.diff=dk;ch.beats=bt;ch.focus='chart drums';chPhrases(ch,fr.drSp,at);return ch}
// a chart that ships with its audio needs no matching, only the offset it states
const chTrust=T=>({a:T.off,s:1,pw:[[-1e9,0]],ok:'yes',own:1,av6:1});
// A chart against the player's own mp3. Charts are made on the recording itself, so the true map is one offset (plus a constant speed
// difference at most) that holds for minutes; an edit of the song shows up as one clean jump. Search every offset for every 2 s of chart,
// then take the path that stays put and jumps only when that pays off.
function chAlign(T,A){
  const uniq=L=>L.sort((x,y)=>x-y).filter((t,i,q)=>!i||t-q[i-1]>.01),dr=k=>uniq(T.drums.filter(e=>k.includes(e.key)).map(e=>e.t));
  let pts=T.drums.map(e=>e.t);for(const p of Object.values(T.fr.parts))for(const n of p.d[DKS.find(d=>p.d[d])])pts.push(n[0]);pts=uniq(pts);
  const fps=A.fps,lat=A.lat||0,n=A.oh.length,step=2,nA=Math.ceil((pts[pts.length-1]+.01)/step),lo=-60,nD=Math.round(120*fps);
  const norm=E=>{let m=0,v=0;for(const x of E)m+=x;m/=n;for(const x of E)v+=(x-m)**2;const sd=Math.sqrt(v/n)||1;return Float32Array.from(E,x=>Math.min(4,(x-m)/sd))};
  const imp=kind=>{const E=new Float32Array(n);for(const e of A.drums||[]){if(e.kind!==kind)continue;const f=Math.round((e.t-lat)*fps),w=Math.min(3,e.s||1);for(let k=-3;k<=3;k++)if(f+k>=0&&f+k<n)E[f+k]=Math.max(E[f+k],w*(1-Math.abs(k)/4))}return norm(E)};
  const src=[[pts,norm(A.oh)],[dr([36]),imp('kick')],[dr([38]),imp('snare')]].filter(([P])=>P.length>=20);if(!src.length||nA<4)throw new Error('Too few notes to match.');
  const win=src.map(([P])=>{const w=Array.from({length:nA},()=>[]);for(const t of P)w[Math.floor(t/step)].push(t);return w});
  // evidence for window i when its middle sits o seconds later in the recording than in the chart
  const mid=i=>(i+.5)*step,ev=(i,s,o)=>{const c=mid(i);let v=0;for(let q=0;q<src.length;q++){const P=win[q][i],E=src[q][1];if(!P.length)continue;let a=0;for(const t of P){const x=(c+o+s*(t-c))*fps,k=Math.floor(x);a+=k<0||k>=n-1?-.3:E[k]+(E[k+1]-E[k])*(x-k)}v+=a/Math.sqrt(P.length)}return v};
  const M=Array.from({length:nA},(_,i)=>{const r=new Float32Array(nD);for(let j=0;j<nD;j++)r[j]=ev(i,1,lo+j/fps);return r});
  // one straight line through the whole song: every offset at every speed difference up to 2%
  const sh=(d,i)=>Math.round(d*mid(i)*fps),line=d=>{const r=new Float32Array(nD);for(let i=0;i<nA;i++){const k=sh(d,i),m=M[i],a=Math.max(0,-k),b=Math.min(nD,nD-k);for(let j=a;j<b;j++)r[j]+=m[j+k]}for(let j=0;j<nD;j++)r[j]*=near[j];return r};
  // nearly always the lead-ins differ by a few seconds at most, so between two offsets that fit alike the smaller one wins
  const near=Float32Array.from({length:nD},(_,j)=>1-.012*Math.min(10,Math.abs(lo+j/fps)));
  let L=null;const T0=x=>{let j=0;for(let k=1;k<nD;k++)if(x[k]>x[j])j=k;return j};
  for(let q=-100;q<=100;q++){const d=q*2e-4,r=line(d),j=T0(r);if(!L||r[j]>L.v*(q===0?.995:1))L={d,j,v:r[j]}}
  for(const q of [-1.2e-4,-6e-5,6e-5,1.2e-4]){const d=L.d+q,r=line(d),j=T0(r);if(r[j]>L.v*1.005)L={d,j,v:r[j]}}
  // same speed, but allow clean jumps where the recording is an edit
  const J=28*L.v/nA,at=(i,j)=>{const k=j+sh(L.d,i);return k<0||k>=nD?-1:M[i][k]};
  let cur=Float32Array.from({length:nD},(_,j)=>at(0,j)+(near[j]-1)*L.v);const bk=[];
  for(let i=1;i<nA;i++){const m=T0(cur),nx=new Float32Array(nD),b=new Int32Array(nD);for(let j=0;j<nD;j++){const go=cur[m]-J>cur[j];nx[j]=(go?cur[m]-J:cur[j])+at(i,j);b[j]=go?m:j}cur=nx;bk.push(b)}
  let j=T0(cur);const path=new Array(nA);path[nA-1]=j;for(let i=nA-1;i>0;i--)path[i-1]=j=bk[i-1][j];
  const seg=[];path.forEach((j,i)=>{const l=seg[seg.length-1];if(l&&j===l.j)l.b=i;else seg.push({a:i,b:i,j})});
  // exact speed and offsets, measured over whole stretches
  const sum=(g,d,o)=>{let v=0;for(let i=g.a;i<=g.b;i++)v+=ev(i,1+d,o+d*mid(i));return v},big=seg.reduce((x,g)=>g.b-g.a>x.b-x.a?g:x),fine=(g,d,c,w,h)=>{let v=-1e9,o=c;for(let e=-w;e<=w+1e-6;e+=h){const x=sum(g,d,c+e);if(x>v){v=x;o=c+e}}return {v,o}};
  let d=L.d;if(d){let bv=-1e9;const c=lo+big.j/fps;for(let q=-6;q<=6;q++){const x=fine(big,L.d+q*2e-5,c,.03,.006);if(x.v>bv){bv=x.v;d=L.d+q*2e-5}}}
  // how far does an offset stand out from every other offset for the same stretch? 1 = no better than the runner-up
  const rate=g=>{const x=fine(g,d,lo+g.j/fps,.03,.003);g.o=x.o;g.n=g.b-g.a+1;let m=0,c=0,m2=-1e9;const w=Math.round(.15*fps);
    for(let j=0;j<nD;j++){const t=lo+j/fps+g.a*step;if(Math.abs(j-g.j)<=w||t<-1||t>A.dur-g.n*step/2)continue;let v=0;for(let i=g.a;i<=g.b;i++)v+=at(i,j);m+=v;c++;if(v>m2)m2=v}
    g.r=c>5*fps?(x.v-m/c)/Math.max(1e-6,m2-m/c):0;return g};
  seg.forEach(rate);let use=seg;
  // copies of a recording rarely run at another speed, while a wrong song's tempo can be bent to fit: the bigger the bend, the more proof it takes
  const sure=1.1+Math.min(.4,Math.abs(d)*20);
  if(seg.length>4||seg.some(g=>g.r<sure||g.n<12))use=[rate({a:0,b:nA-1,j:L.j})];
  const al={a:lat,s:1+d,pw:[[-1e9,use[0].o]],av6:1};
  // at each jump find the exact spot; when the recording leaves a section out, the chart notes of that section are left out too
  const E0=src[0][1],hit=(t,o)=>{const x=((1+d)*t+o)*fps,k=Math.floor(x);return k<0||k>=n-1?-.3:E0[k]+(E0[k+1]-E0[k])*(x-k)};
  for(let i=1;i<use.length;i++){const o1=use[i-1].o,o2=use[i].o,D=Math.max(0,o1-o2),B=use[i].a*step,P=src[0][0].filter(t=>t>B-D-6&&t<B+D+6),h1=P.map(t=>hit(t,o1)),h2=P.map(t=>hit(t,o2));let bv=-1e9,bp=B;
    for(let q=B-D-4;q<=B+4;q+=.05){let v=0;P.forEach((t,k)=>{v+=t<q?h1[k]:t>=q+D-.02?h2[k]:0});if(v>bv){bv=v;bp=q}}
    al.pw.push([bp+D-.03,o2]);if(D)(al.cut=al.cut||[]).push([bp-.01,bp+D-.03])}
  // share of the song, in 24 s blocks, where the notes find little in the recording
  const bl=[];for(let i=0;i+6<=nA;i+=12){let v=0,c=0;for(let k=i;k<Math.min(nA,i+12);k++){v+=ev(k,1+d,use.find(g=>k<=g.b).o+d*mid(k));c++}bl.push(v/c)}
  const ref=[...bl].sort((x,y)=>x-y)[Math.floor(bl.length*.75)]||0,r=Math.min(...use.map(g=>g.r));al.r=+r.toFixed(2);al.off=+(bl.filter(v=>v<.25*ref).length/Math.max(1,bl.length)).toFixed(2);
  al.ok=r<sure||al.off>.5?'no':al.off>.2?'part':'yes';return al}
/* ---------- Clone Hero songs into the library: an .sng, or a folder with a chart, its audio and a cover ---------- */
// dropped items with their folder; entries must be taken before the first await
async function dropWalk(dt){
  const en=[...(dt.items||[])].map(i=>i.webkitGetAsEntry&&i.webkitGetAsEntry()).filter(Boolean),fs=[...dt.files];if(!en.some(e=>e.isDirectory))return fs.map(f=>({f,dir:''}));
  const out=[],walk=async(e,dir)=>{if(e.isFile){out.push({f:await new Promise((a,b)=>e.file(a,b)),dir});return}
    const rd=e.createReader();for(;;){const l=await new Promise((a,b)=>rd.readEntries(a,b));if(!l.length)break;for(const x of l)await walk(x,e.fullPath)}};
  for(const e of en)try{await walk(e,'')}catch(err){console.warn('folder read',err)}return out}
function wavOf(b){const n=b.length,c=b.numberOfChannels,o=new DataView(new ArrayBuffer(44+n*c*2)),w=(p,s)=>{for(let i=0;i<s.length;i++)o.setUint8(p+i,s.charCodeAt(i))};
  w(0,'RIFF');o.setUint32(4,36+n*c*2,true);w(8,'WAVEfmt ');o.setUint32(16,16,true);o.setUint16(20,1,true);o.setUint16(22,c,true);o.setUint32(24,b.sampleRate,true);o.setUint32(28,b.sampleRate*c*2,true);o.setUint16(32,c*2,true);o.setUint16(34,16,true);w(36,'data');o.setUint32(40,n*c*2,true);
  const ch=[...Array(c)].map((_,k)=>b.getChannelData(k)),s=new Int16Array(o.buffer,44);for(let i=0;i<n;i++)for(let k=0;k<c;k++)s[i*c+k]=Math.max(-1,Math.min(1,ch[k][i]))*32767;return o.buffer}
const STEMRX=/^(song|guitar|rhythm|bass|keys|drums(_\d)?|vocals(_\d)?)\.\w+$/i;
// Clone Hero songs may ship one file per instrument: play them as one mix
async function chMix(au){ // au: [{n, get}] -> bytes
  const has=r=>au.some(x=>r.test(x.n));au=au.filter(x=>!(/^drums\./i.test(x.n)&&has(/^drums_\d/i))&&!(/^vocals\./i.test(x.n)&&has(/^vocals_\d/i)));
  if(au.length===1)return au[0].get();const bs=[];for(const x of au)bs.push(await getCtx().decodeAudioData(await x.get()));
  const n=Math.max(...bs.map(b=>b.length)),o=getCtx().createBuffer(2,n,bs[0].sampleRate);let pk=1;
  for(let k=0;k<2;k++){const d=o.getChannelData(k);for(const b of bs){const s=b.getChannelData(Math.min(k,b.numberOfChannels-1));for(let i=0;i<s.length;i++)d[i]+=s[i]}for(let i=0;i<n;i++)pk=Math.max(pk,Math.abs(d[i]))}
  if(pk>1)for(let k=0;k<2;k++){const d=o.getChannelData(k);for(let i=0;i<n;i++)d[i]/=pk}return wavOf(o)}
async function chSongs(L){
  if(state==='play'||state==='pause')return;getCtx();const bad=[];if(L.some(x=>/\.zip$/i.test(x.f.name)))setStatus('Opening the .zip',0);L=await chExpand(L,bad);const buf=u=>u.buffer.slice(u.byteOffset,u.byteOffset+u.byteLength),used=new Set(),dirs=new Set(),jobs=[];
  for(const x of L.filter(x=>CHX.test(x.f.name))){
    // a folder can hold the same chart as .chart and .mid: take one
    const sng=/\.sng$/i.test(x.f.name);if(!sng&&dirs.has(x.dir))continue;
    try{setStatus('Reading '+x.f.name,0);await tick();let T,au,art,sure=true;
      if(sng){const r=await chRead(x.f);T=r.T;const an=Object.keys(r.files).filter(n=>AUX.test(n)),st=an.filter(n=>STEMRX.test(n));au=(st.length?st:an.filter(n=>!/^(preview|crowd)/.test(n)).slice(0,1)).map(n=>({n,get:async()=>buf(r.files[n]())}));const c=Object.keys(r.files).find(n=>/^album\.(jpe?g|png)$/.test(n));if(c)art=new Blob([r.files[c]()])}
      else{dirs.add(x.dir);const sib=L.filter(y=>y.dir===x.dir);T=chParse(x.f.name,new Uint8Array(await x.f.arrayBuffer()),await chIni(sib));
        let a=sib.filter(y=>STEMRX.test(y.f.name)&&AUX.test(y.f.name));if(!a.length){a=sib.filter(y=>AUX.test(y.f.name)&&y.f.name.toLowerCase()===T.aud);if(!a.length){a=sib.filter(y=>AUX.test(y.f.name)&&!/^(preview|crowd)/i.test(y.f.name)).slice(0,1);sure=false}}
        a.forEach(y=>used.add(y.f));au=a.map(y=>({n:y.f.name,get:()=>y.f.arrayBuffer()}));const c=sib.find(y=>/^album\.(jpe?g|png)$/i.test(y.f.name));if(c)art=new Blob([await c.f.arrayBuffer()])}
      jobs.push({x,T,au,art,sure})}catch(e){console.error(e);bad.push(x.f.name+': '+e.message)}}
  if(!jobs.length&&!bad.length&&!L.some(x=>AUX.test(x.f.name)))bad.push('No songs or charts found there.');
  let first=null;
  for(const j of jobs){
    if(!j.au.length){ // a chart alone belongs to the song that is open
      if(jobs.length===1&&song&&A)return loadTab(j.x.f);bad.push(j.x.f.name+' has no audio with it. Open the song first, then load the chart.');continue}
    try{setStatus('Adding '+(j.T.title||j.x.f.name),0);const b=await chMix(j.au),nm=j.sure?[j.T.artist,j.T.title].filter(Boolean).join(' - ')||j.x.f.name.replace(/\.[^.]+$/,''):j.au[0].n.replace(/\.[^.]+$/,''),e=await libAdd(nm,b.slice(0));
      const c={v:2,T:j.T,al:chTrust(j.T),file:j.x.f.name};if(j.sure&&!tabStore(c,e.name))bad.push(j.x.f.name+': browser storage is full, so its chart will not be remembered.');
      if(j.art&&!e.art)artThumb(j.art).then(u=>{e.art=u;libSave();libRender()}).catch(()=>{});if(!first)first={b,name:e.name,c,j}}catch(e){console.error(e);bad.push(j.x.f.name+': its audio could not be decoded.')}}
  const rest=L.filter(x=>AUX.test(x.f.name)&&!used.has(x.f)&&!dirs.has(x.dir)).map(x=>x.f);if(rest.length&&!first)return libAddFiles(rest);
  if(first){if(first.j.sure)tabPend={name:first.name,c:first.c};await loadBuffer(first.b,first.name);if(song&&song.name===first.name&&!first.j.sure)await loadTab(first.j.x.f)}
  if(bad.length)setStatus(bad.join(' '),first?1:0)}
