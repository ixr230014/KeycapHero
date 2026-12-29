/* ---------- UI wiring ---------- */
/* ---------- song library: DDR-style wheel. mp3 bytes live in IndexedDB, metadata in localStorage ---------- */
const libDB=()=>new Promise((res,rej)=>{const q=indexedDB.open('kh-lib',1);q.onupgradeneeded=()=>q.result.createObjectStore('songs');q.onsuccess=()=>res(q.result);q.onerror=()=>rej(q.error)});
async function libIDB(mode,f){const db=await libDB();return new Promise((res,rej)=>{const tx=db.transaction('songs',mode),r=f(tx.objectStore('songs'));tx.oncomplete=()=>{db.close();res(r&&r.result)};tx.onerror=tx.onabort=()=>{db.close();rej(tx.error)}})}
let LIB=[];try{LIB=JSON.parse(localStorage.getItem('kh-lib')||'[]')}catch(e){LIB=[]}
const libSave=()=>{try{localStorage.setItem('kh-lib',JSON.stringify(LIB))}catch(e){}};
async function libDedupe(){let changed=false;for(const x of LIB.slice()){if(x.fp)continue;let b=null;try{b=await libIDB('readonly',st=>st.get(x.id))}catch(e){}if(b){x.fp=await libFp(b);changed=true}}
  const by=new Map();for(const x of LIB.slice()){if(!x.fp)continue;const k=by.get(x.fp);if(!k){by.set(x.fp,x);continue}
    const [keep,drop]=(k.plays||0)>=(x.plays||0)?[k,x]:[x,k];keep.fav=keep.fav||drop.fav;keep.plays=(keep.plays||0)+(drop.plays||0);keep.last=Math.max(keep.last||0,drop.last||0);keep.lv={...(drop.lv||{}),...(keep.lv||{})};keep.art=keep.art||drop.art;
    if(drop.name.length<keep.name.length&&!/\(\d+\)$|copy$/i.test(drop.name))keep.name=drop.name;
    S.pl=(S.pl||[]).map(id=>id===drop.id?keep.id:id).filter((id,i,a)=>a.indexOf(id)===i);LIB=LIB.filter(y=>y!==drop);by.set(x.fp,keep);libIDB('readwrite',st=>st.delete(drop.id)).catch(()=>{});changed=true}
  if(changed){libSave();save();libRender()}}
const LV={easy:['E','lvE'],medium:['M','lvM'],hard:['H','lvH'],expert:['X','lvX']};
let LT='all',LSEL=0,PL=null;
const libId=(name,size)=>name+'|'+size;
function libFind(name){return LIB.find(x=>x.name===name)}
async function libFp(bytes){try{const u=new Uint8Array(bytes),n=u.length,h=new Uint8Array(Math.min(n,196608));h.set(u.subarray(0,Math.min(n,131072)));if(n>131072)h.set(u.subarray(Math.max(131072,n-65536),n).subarray(0,h.length-131072),131072);
  const d=new Uint8Array(await crypto.subtle.digest('SHA-256',h));return n+':'+[...d.slice(0,10)].map(x=>x.toString(16).padStart(2,'0')).join('')}catch(e){return null}}
async function libAdd(name,bytes){const fp=await libFp(bytes);let e=(fp&&LIB.find(x=>x.fp===fp))||libFind(name);const id=e?e.id:libId(name,bytes.byteLength);if(!e){e={id,name,added:Date.now(),plays:0,fav:false,lv:{}};LIB.push(e)}else if(e.name!==name&&/\s*(\(\d+\)|-?\s*copy(\s*\(\d+\))?)$/i.test(e.name)&&!/\s*(\(\d+\)|-?\s*copy(\s*\(\d+\))?)$/i.test(name))e.name=name;e.last=Date.now();if(fp)e.fp=fp;
  try{await libIDB('readwrite',st=>st.put(bytes,id))}catch(err){console.warn('library store failed',err)}
  // keep favourites, playlist songs and the 120 most recent
  const keep=new Set([...LIB.filter(x=>x.fav).map(x=>x.id),...(S.pl||[])]);const old=LIB.filter(x=>!keep.has(x.id)).sort((a,b)=>(b.last||0)-(a.last||0)).slice(120);
  for(const x of old){LIB=LIB.filter(y=>y!==x);libIDB('readwrite',st=>st.delete(x.id)).catch(()=>{})}
  libSave();libSel(e.id);libRender();return e}
async function libAddFiles(fs){getCtx();let first=null;for(const f of fs){if(!/audio|mpeg|\.mp3$|\.ogg$|\.wav$|\.m4a$|\.flac$/i.test(f.type+f.name))continue;const name=f.name.replace(/\.[^.]+$/,''),b=await f.arrayBuffer();
    const e=await libAdd(name,b.slice(0));
    try{const a=id3Art(b);if(a&&e&&!e.art)artThumb(a).then(u=>{if(u){e.art=u;libSave();libRender()}})}catch(err){}
    if(!first)first=[b,e?e.name:name]}
  if(first)loadBuffer(first[0],first[1])}
async function artThumb(blob){const bm=await createImageBitmap(blob),c=document.createElement('canvas');c.width=c.height=112;const x=c.getContext('2d'),k=Math.max(112/bm.width,112/bm.height);x.drawImage(bm,(112-bm.width*k)/2,(112-bm.height*k)/2,bm.width*k,bm.height*k);return c.toDataURL('image/jpeg',.82)}
function libList(){const q=($('#libQ').value||'').toLowerCase();let l=LIB.slice();
  if(LT==='fav')l=l.filter(x=>x.fav);else if(LT==='recent')l=l.sort((a,b)=>(b.last||0)-(a.last||0)).slice(0,20);else if(LT==='pl')l=(S.pl||[]).map(id=>LIB.find(x=>x.id===id)).filter(Boolean);else l.sort((a,b)=>a.name.localeCompare(b.name,undefined,{numeric:true,sensitivity:'base'}));
  return q?l.filter(x=>x.name.toLowerCase().includes(q)):l}
const wheelHue=x=>{let h=0;for(const c of x.name)h=(h*31+c.charCodeAt(0))%360;return x.hue??h};
const esc=t=>String(t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function libRender(){const w=$('#wheel');if(!w)return;const l=libList();$('#plN').textContent=(S.pl||[]).length;$('#plPlay').disabled=!(S.pl||[]).length;
  if(!l.length){w.innerHTML=`<div class="libHint" style="padding:20px 8px">${LIB.length?'Nothing here yet.':'Your library is empty. Add mp3s on the right; they stay here.'}</div>`;return}
  LSEL=Math.max(0,Math.min(l.length-1,LSEL));
  w.innerHTML=l.map((x,i)=>`<div class="wi${i===LSEL?' sel':''}${song&&song.name===x.name?' cur':''}" data-id="${esc(x.id)}" role="option" aria-selected="${i===LSEL}" style="--d:${i-LSEL};--wh:${wheelHue(x)}">
    <div class="jk" style="${x.art?`background-image:url(${x.art})`:`background:linear-gradient(135deg,hsl(${wheelHue(x)},80%,45%),hsl(${wheelHue(x)+60},80%,20%))`}"></div>
    <div class="wt"><b>${esc(x.name)}</b><span>${x.bpm?Math.round(x.bpm)+' BPM':''}${x.dur?' · '+fmtT(x.dur):''}${x.plays?' · '+x.plays+' plays':''}</span></div>
    <span class="lv">${Object.keys(LV).map(d=>x.lv&&x.lv[d]?`<i class="${LV[d][1]}" title="${d}">${x.lv[d]}</i>`:'').join('')}</span>
    <button class="st${x.fav?' on':''}" data-a="fav" title="Favorite (F)" aria-label="Favorite">★</button><button class="${(S.pl||[]).includes(x.id)?'on':''}" data-a="pl" title="Playlist (P)" aria-label="Add to playlist">＋</button><button data-a="rm" title="Remove from library" aria-label="Remove">×</button></div>`).join('');
  const sel=w.querySelector('.wi.sel');if(sel)wheelCenter(w,sel,false)}
function libSel(id){LT=LT;const l=libList(),i=l.findIndex(x=>x.id===id);if(i>=0)LSEL=i}
function libMove(d){const l=libList();if(!l.length)return;LSEL=(LSEL+d+l.length)%l.length;const ws=[...$('#wheel').children];ws.forEach((el,i)=>{el.style.setProperty('--d',i-LSEL);el.classList.toggle('sel',i===LSEL);el.setAttribute('aria-selected',i===LSEL)});const sel=ws[LSEL];if(sel)wheelCenter($('#wheel'),sel,true);sfxTick()}
function wheelCenter(w,el,smooth){let y=0;for(let n=el;n&&n!==w;n=n.offsetParent)y+=n.offsetTop;if(el.offsetParent!==w)y-=w.offsetTop;const top=y-(w.clientHeight-el.offsetHeight)/2;w.scrollTo({top,behavior:smooth?'smooth':'instant'})}
function sfxTick(){return;try{const c=getCtx(),o=c.createOscillator(),g=c.createGain(),t=c.currentTime;o.type='square';o.frequency.setValueAtTime(1900,t);o.frequency.exponentialRampToValueAtTime(900,t+.04);g.gain.setValueAtTime(.05*volC(S.vs??100),t);g.gain.exponentialRampToValueAtTime(.0001,t+.05);o.connect(g);g.connect(c.destination);o.start(t);o.stop(t+.06)}catch(e){}}
async function libLoad(id,then){const e=LIB.find(x=>x.id===id);if(!e)return;if(song&&song.name===e.name&&A){then&&then();return}
  if(state==='play'||state==='pause')return;getCtx();setStatus('Loading '+e.name,0);let b=null;try{b=await libIDB('readonly',st=>st.get(id))}catch(err){}
  if(!b){setStatus('That song is no longer stored. Add the mp3 again.',0);return}e.last=Date.now();libSave();await loadBuffer(b,e.name);libRender();then&&then()}
function libNote(){if(!song||!A||!chart)return;const e=libFind(song.name);if(!e)return;e.bpm=A.bpm;e.dur=A.dur;if(song.artH)e.hue=Math.round(song.artH[0]*360);
  if(!chart.drums){e.lv=e.lv||{};e.lv[chart.diff||S.diff]=Math.max(1,Math.min(19,Math.round(chart.notes.length/A.dur*2.2)))}libSave();onArt();
  const w=$('#wheel');if(w&&!w.matches(':hover'))libRender()}
function onArt(){const e=song&&libFind(song.name),art=song&&song.art;$('#jkArt').style.backgroundImage=art?`url(${art})`:e&&e.art?`url(${e.art})`:'';
  if(!art&&!(e&&e.art)){const h=e?wheelHue(e):200;$('#jkArt').style.background=`linear-gradient(135deg,hsl(${h},85%,50%),hsl(${h+70},80%,18%))`}else $('#jkArt').style.background='';if(art)$('#jkArt').style.backgroundImage=`url(${art})`,$('#jkArt').style.backgroundSize='cover';
  $('#jkName').textContent=song?song.name:'Pick a song or add mp3s';$('#jkMeta').textContent=song&&A?`${A.bpm?Math.round(A.bpm)+' BPM · ':''}${fmtT(A.dur)}${e&&e.plays?' · '+e.plays+' plays':''}`:'';
  $('#jkLv').innerHTML=e&&e.lv?Object.keys(LV).map(d=>`<span class="${LV[d][1]}${S.diff===d?' on':''}">${d.toUpperCase()} ${e.lv[d]??'?'}</span>`).join(''):'';
  if(e&&art&&!e.art){fetch(art).then(r=>r.blob()).then(artThumb).then(u=>{e.art=u;libSave();libRender()}).catch(()=>{})}}
function plNext(){if(!PL)return false;PL.i++;const id=(S.pl||[])[PL.i];if(!id){PL=null;return false}libLoad(id,plAutoStart);return true}
function plAutoStart(){const t0=performance.now(),go=()=>{if(state==='ready'&&!$('#go').disabled&&!$('#setup').hidden){start();return}if(performance.now()-t0<600000&&PL)setTimeout(go,400)};go()}
$('#wheel').addEventListener('click',e=>{const it=e.target.closest('.wi');if(!it)return;const id=it.dataset.id,x=LIB.find(y=>y.id===id);if(!x)return;const a=e.target.closest('button')?.dataset.a;
  if(a==='fav'){x.fav=!x.fav;libSave();libRender();return}
  if(a==='pl'){S.pl=S.pl||[];S.pl=S.pl.includes(id)?S.pl.filter(y=>y!==id):[...S.pl,id];save();libRender();return}
  if(a==='rm'){LIB=LIB.filter(y=>y!==x);S.pl=(S.pl||[]).filter(y=>y!==id);save();libSave();libIDB('readwrite',st=>st.delete(id)).catch(()=>{});libRender();return}
  const l=libList(),i=l.indexOf(x);if(i===LSEL||!(song&&song.name===x.name)){LSEL=i;libRender();libLoad(id)}});
for(const b of document.querySelectorAll('.libTabs button'))b.addEventListener('click',()=>{LT=b.dataset.t;document.querySelectorAll('.libTabs button').forEach(c=>c.setAttribute('aria-pressed',c===b));LSEL=0;libRender()});
$('#libQ').addEventListener('input',()=>{LSEL=0;libRender()});
$('#plPlay').addEventListener('click',()=>{if(!(S.pl||[]).length)return;PL={i:0};libLoad(S.pl[0],plAutoStart)});
$('#plNextB').addEventListener('click',()=>{stopSong&&stopSong();show('#setup');plNext()});
$('#plClear').addEventListener('click',()=>{S.pl=[];PL=null;save();libRender()});
addEventListener('keydown',e=>{if($('#setup').hidden||state==='play'||state==='pause'||e.target.matches('input:not([type=file]),select,textarea'))return;
  if(e.code==='ArrowUp'||e.code==='ArrowDown'){e.preventDefault();libMove(e.code==='ArrowUp'?-1:1);return}
  if(e.code==='ArrowLeft'||e.code==='ArrowRight'){e.preventDefault();const ds=['easy','medium','hard','expert'],i=ds.indexOf(S.diff),n=ds[Math.max(0,Math.min(3,i+(e.code==='ArrowLeft'?-1:1)))];const bt=document.querySelector(`#diffs button[data-d="${n}"]`);if(bt&&n!==S.diff)bt.click();onArt();return}
  if(e.code==='Enter'&&!(e.target instanceof HTMLButtonElement)){e.preventDefault();const x=libList()[LSEL];if(!x)return;if(song&&song.name===x.name&&state==='ready'&&!$('#go').disabled)start();else libLoad(x.id);return}
  if(e.code==='KeyF'||e.code==='KeyP'){const x=libList()[LSEL];if(!x)return;e.preventDefault();if(e.code==='KeyF')x.fav=!x.fav;else{S.pl=S.pl||[];S.pl=S.pl.includes(x.id)?S.pl.filter(y=>y!==x.id):[...S.pl,x.id];save()}libSave();libRender()}});
libRender();onArt();setTimeout(()=>libDedupe().catch(e=>console.warn('library dedupe',e)),800);
{let acc=0,lt=0;$('#wheel').addEventListener('wheel',e=>{if(!libList().length)return;e.preventDefault();acc+=e.deltaY;const now=performance.now();if(Math.abs(acc)>=40&&now-lt>45){libMove(Math.sign(acc));acc=0;lt=now}},{passive:false})}
{const ts=$('#theme');for(const [k,v] of Object.entries(THEMES)){const o=document.createElement('option');o.value=k;o.textContent=v;ts.append(o)}ts.value=S.theme||'auto';ts.addEventListener('change',()=>{S.theme=ts.value;save();THPV=performance.now()+3000});ts.addEventListener('input',()=>{S.theme=ts.value;THPV=performance.now()+3000});const vb=$('#vibe');vb.value=S.vibe||'auto';vb.addEventListener('change',()=>{S.vibe=vb.value;save()})}
const fileIn=$('#file'),drop=$('#drop');
const readFile=(f,fs)=>{fs=[...(fs||[f])].filter(Boolean);if(fs.some(x=>CHX.test(x.name))){chSongs(fs.map(x=>({f:x,dir:''})));return}
  if(fs&&fs.length>1){libAddFiles([...fs]);return}if(!f)return;const name=f.name.replace(/\.[^.]+$/,'');getCtx();f.arrayBuffer().then(b=>{libAdd(name,b.slice(0));loadBuffer(b,name)})};
fileIn.addEventListener('change',()=>{readFile(fileIn.files[0],fileIn.files);fileIn.value='';fileIn.blur()});
$('#dirIn').addEventListener('change',e=>{const L=dirFiles(e.target.files);e.target.value='';e.target.blur();if(L.length)chSongs(L)});
for(const ev of ['dragenter','dragover'])drop.addEventListener(ev,e=>{e.preventDefault();drop.classList.add('over')});
for(const ev of ['dragleave','drop'])drop.addEventListener(ev,e=>{e.preventDefault();drop.classList.remove('over')});
const readDrop=async dt=>{const fs=[...dt.files],L=await dropWalk(dt);if(L.some(x=>CHX.test(x.f.name)))chSongs(L);else{const a=L.length>fs.length?L.map(x=>x.f).filter(f=>AUX.test(f.name)):fs;readFile(a[0],a)}};
drop.addEventListener('drop',e=>readDrop(e.dataTransfer));
$('#stage').addEventListener('dragover',e=>e.preventDefault());
$('#stage').addEventListener('drop',e=>{e.preventDefault();if(state==='idle'||state==='ready')readDrop(e.dataTransfer)});
window.__demo=(async()=>{getCtx();setStatus('Synthesizing demo track',0);const b=await makeDemo();loadBuffer(b,'Demo track: Switch Matrix')});
$('#go').addEventListener('click',()=>{PRAC=false;DEMO=false;start()});
$('#demoB').addEventListener('click',()=>{PRAC=false;DEMO=true;start()});
$('#resume').addEventListener('click',resume);
$('#restart').addEventListener('click',()=>{if(ctx.state==='suspended')ctx.resume();start()});
$('#quit').addEventListener('click',toMenu);
$('#again').addEventListener('click',()=>PRAC?startPractice():start());
$('#menu').addEventListener('click',toMenu);
const diffBtns=[...document.querySelectorAll('#diffs button')];
const setDiff=d=>{S.diff=d;save();diffBtns.forEach(b=>b.setAttribute('aria-pressed',b.dataset.d===d));rechart()};
diffBtns.forEach(b=>b.addEventListener('click',()=>setDiff(b.dataset.d)));
const modeBtns=[];
const setMode=m=>{m='tap';S.mode=m;save();modeBtns.forEach(b=>b.setAttribute('aria-pressed',b.dataset.m===m));
  $('#hint').textContent='Tap the fret keys as notes hit the line; chords need every key. Shift fires Boost. Esc pauses.';
  if(S.inst==='drums')$('#hint').textContent=`${LANES[0].k} kick, ${LANES[1].k} snare, ${LANES[2].k} hi-hat, ${LANES[3].k} toms, ${LANES[4].k} cymbals. Shift fires Boost. Esc pauses.`};
modeBtns.forEach(b=>b.addEventListener('click',()=>setMode(b.dataset.m)));
function tabOk(){return !!TAB&&(S.inst!=='drums'||!!(TAB.T.drums&&TAB.T.drums.length))}
function effFocus(){if(S.focus==='tab')return tabOk()?'tab':'guitar';if(S.inst==='drums'&&(S.focus==='mix'||S.focus==='ai'))return 'guitar';return S.focus}
function srcLabel(fo){const dr=S.inst==='drums';
  if(fo==='tab'){if(TAB.T.fr)return chLabel();if(dr){const t=TAB.T.tracks.find(x=>x.kind==='drums');return 'Drums from tab'+(t?': '+t.name:'')}const o=TAB.opts.find(o=>o.id===S.tabPart)||TAB.opts[0];if(o.best&&TAB.reelUse){const u=Object.entries(TAB.reelUse),s=u.reduce((a,[,v])=>a+v,0)||1;return 'Tab highlight reel: '+u.sort((a,b)=>b[1]-a[1]).map(([k,v])=>`${k} ${Math.round(v/s*100)}%`).join(', ')}return 'Guitar from tab: '+o.label}
  if(fo==='split'){const sp=A.split||A.qsplit,pt=dr?'drums':splitHas(sp,S.splitPart)?S.splitPart:'auto';
    if(splitRun||!A.split)return dr?'Drums from the full mix while the AI split runs':A.qsplit?`Quick ${SPARTS[pt]} chart while the AI split runs`:'Guitar chart from the full mix while the AI split runs';
    return pt==='auto'?'Auto mix from the AI split: follows the lead line section by section':SPARTS[pt]+' from the AI split, one instrument all song'}
  if(fo==='ai'){const pl=(AIPARTS.find(p=>p.id===S.aiPart)||AIPARTS[0]).label;return aiRun||!A.ai?'Transcribing notes with the AI model…':`${pl} from AI note transcription${song.stemName?' of stem '+song.stemName:''}`}
  return dr?'Drums from audio analysis, approximate. Load a tab for the real drum part.':fo==='mix'?'Full mix from audio analysis':'Guitar from audio analysis'}
function updateControls(){
  const dr=S.inst==='drums',ok=tabOk(),ef=effFocus(),ft=$('#focus [data-f=tab]');
  ft.disabled=!ok;ft.title=!TAB?'Load a tab or chart first':ok?'':'This tab has no drum track';
  $('#focus [data-f=mix]').disabled=dr;$('#focus [data-f=ai]').disabled=dr;$('#focus [data-f=ai]').title=dr?'AI transcription charts pitched parts, not drums':'';$('#aiOpts').hidden=ef!=='ai'||!A;
  document.querySelectorAll('#focus button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.f===ef));
  $('#pathTab').setAttribute('aria-pressed',S.focus==='tab');$('#pathAI').setAttribute('aria-pressed',S.focus==='split');$('#paths').hidden=!A;$('#play').hidden=!A;
  {const so=$('#splitOpts'),sel=$('#splitPart'),sp=A&&(A.split||A.qsplit);so.hidden=!A;$('#splitPartL').hidden=!sp;$('#splitM').value=S.splitM||'auto';$('#splitM').disabled=!!splitRun;
    if(sp){const ps=splitPicks(sp);if(!ps.includes('drums'))ps.push('drums');if(sel.dataset.k!==ps.join()){sel.innerHTML='';for(const k of ps){const e=document.createElement('option');e.value=k;e.textContent=k==='auto'?'Auto mix (switches instruments)':SPARTS[k];sel.append(e)}sel.dataset.k=ps.join()}
      sel.value=dr?'drums':ps.includes(S.splitPart)?S.splitPart:'auto'}}
  $('#tabPart').disabled=dr||ef!=='tab';$('#nudge').disabled=ef!=='tab';
}
function clearTab(){TAB=null;tabHeld=null;$('#tabForce').hidden=true;$('#tabOpts').hidden=true;$('#tabName').textContent='Load a tab or chart';$('#tabMeta').textContent='.gp, .chart, .mid, .sng, .zip or a folder'}
function setTab(T,al,fname){
  TAB={T,align:{...al,warp:mkWarp(al)},opts:T.fr?chOpts(T):tabParts(T),file:fname};const wd=T.fr?'chart':'tab';
  if(!TAB.opts.length){clearTab();$('#tabMeta').textContent='No playable tracks found in this tab.';return}
  if(!TAB.opts.some(o=>o.id===S.tabPart))S.tabPart=TAB.opts[0].id;
  const sel=$('#tabPart');sel.innerHTML='';for(const o of TAB.opts){const e=document.createElement('option');e.value=o.id;e.textContent=o.label;sel.append(e)}sel.value=S.tabPart;
  $('#tabOpts').hidden=false;$('#tabName').textContent=fname;
  if(T.fr&&A.light)chGrid();
  // a chart with only one kind of part picks the instrument
  if(T.fr){const v=!T.drums.length?'guitar':!Object.keys(T.fr.parts).length?'drums':S.inst;if(v!==S.inst){S.inst=v;instBtns.forEach(b=>b.setAttribute('aria-pressed',b.dataset.i===v));setMode(S.mode)}}
  $('#tabMeta').textContent=al.ok==='no'?`Used anyway: this ${wd} does not match the recording, so expect wrong notes and timing`:al.ok==='part'?`Partly synced: about ${Math.round((al.off||0)*100)}% of the song does not line up with this ${wd}`:al.own?'Loaded with its own audio':'Synced to the audio';
  syncOpts();
}
let tabPend=null; // a chart that arrived together with its song, picked up once that song is decoded
const tabStore=(o,nm)=>{try{localStorage.setItem('kh-tab:'+(nm||song.name),JSON.stringify(o));return true}catch(e){return false}};
const savedTab=()=>tabPend&&tabPend.name===song.name?tabPend.c:JSON.parse(localStorage.getItem('kh-tab:'+song.name)||'null');
function restoreTab(){try{const c=savedTab();tabPend=null;if(!c||!c.T||!c.al)return;
  if(!c.al.av6){c.al=tabAlign(c.T,A);tabStore(c)}
  if(c.al.ok==='no'&&!c.force){tabReject({T:c.T,al:c.al,file:c.file,v:c.v});return}
  setTab(c.T,c.al,c.file);if(!TAB)return;S.focus='tab';if(c.v!==2){TAB.stale=true;$('#tabMeta').textContent+=' Saved before drum support: load the tab again to use its drums.'}}catch(e){console.warn('saved tab',e)}}
// a tab that does not fit the recording is held back; the current chart source stays until the player insists
let tabHeld=null;
function tabReject(t){tabHeld=t;$('#tabForce').hidden=false;$('#tabMeta').textContent=`"${t.file}" does not match this recording, so it was not used. Try another version of the ${t.T.fr?'chart':'tab'}, or the AI split.`}
$('#tabForce').addEventListener('click',()=>{const t=tabHeld;if(!t||!song||!A)return;$('#tabForce').hidden=true;tabHeld=null;S.nudge=0;setTab(t.T,t.al,t.file);if(!TAB)return;tabStore({v:t.v||2,T:t.T,al:t.al,file:t.file,force:1});setFocus('tab')});
async function loadTab(f){
  const meta=$('#tabMeta'),sNow=song;if(!f)return;if(!sNow||!A||sNow.tabBusy)return;
  const AA=A,gone=()=>song!==sNow;sNow.tabBusy=true;$('#tabForce').hidden=true;tabHeld=null;
  const ch=!!f.L||CHX.test(f.name),wd=ch?'chart':'tab';
  try{let T;if(ch){meta.textContent='Reading the chart';T=(await chRead(f)).T}
    else{meta.textContent='Loading the tab reader';const at=await loadAT(),by=new Uint8Array(await f.arrayBuffer());if(gone())return;
      meta.textContent='Reading the tab';await tick();T=tabExtract(at,by)}
    meta.textContent=`Matching the ${wd} to the audio, a few seconds`;await tick();await tick();if(gone())return;
    // a chart only needs the note starts of the recording to find its offset; a tab also needs the harmony
    if(AA.light){if(!T.fr)await fullA();else if(!AA.oh){const an=await analyze(sNow.buffer,()=>{},true);if(AA.light&&!AA.oh)Object.assign(AA,an)}if(gone())return;if(!T.fr&&AA.light)throw new Error('The song could not be analyzed.')}
    const al=T.fr?chAlign(T,AA):tabAlign(T,AA);
    if(al.ok==='no'){tabReject({T,al,file:f.name});return}
    S.nudge=0;setTab(T,al,f.name);if(!TAB)return;
    if(!tabStore({v:2,T,al,file:f.name}))meta.textContent+='. Not saved: the browser storage is full';sNow.tabBusy=false;setFocus('tab');if(!splitRun)setStatus(`Charted from the ${wd}. Press Start or Space.`,1);
  }catch(e){console.error(e);if(!gone())meta.textContent=`This ${wd} could not be read. `+(e.message||'')}
  finally{sNow.tabBusy=false}
}
$('#tabFile').addEventListener('change',()=>{loadTab($('#tabFile').files[0]);$('#tabFile').value=''});
$('#tabDir').addEventListener('change',e=>{const L=dirFiles(e.target.files);e.target.value='';if(L.length)loadTab({name:(L[0].dir.split('/')[0]||'folder')+'/',L})});
{const sel=$('#aiPart');for(const o of AIPARTS){const e=document.createElement('option');e.value=o.id;e.textContent=o.label;sel.append(e)}sel.value=S.aiPart;
  sel.addEventListener('change',()=>{S.aiPart=sel.value;save();rechart()});}
$('#stemFile').addEventListener('change',async()=>{const f=$('#stemFile').files[0];$('#stemFile').value='';if(!f||!song)return;
  try{setStatus('Decoding stem',0);const b=await getCtx().decodeAudioData(await f.arrayBuffer());if(Math.abs(b.duration-song.buffer.duration)>2)setStatus('Stem length differs from the song by more than 2 s; charting anyway.',0);
    song.stem=b;song.stemName=f.name.replace(/\.[^.]+$/,'');$('#stemName').textContent=f.name;A.ai=null;aiRestore();S.focus='ai';save();rechart()}catch(e){setStatus('This stem could not be decoded.',0)}});
$('#splitM').addEventListener('change',()=>{S.splitM=$('#splitM').value;save();if(A&&!splitRun){A.split=null;splitRestore();rechart()}});
$('#splitPart').addEventListener('change',()=>{const v=$('#splitPart').value;if(v==='drums'){if(S.inst!=='drums'){setInst('drums',true);return}}else{S.splitPart=v;save();if(S.inst==='drums'){setInst('guitar',true);return}}rechart()});
$('#splitGo').addEventListener('click',()=>setFocus('split'));
$('#tabPart').addEventListener('change',()=>{S.tabPart=$('#tabPart').value;save();rechart()});
const ndg=$('#nudge');ndg.addEventListener('input',()=>{S.nudge=+ndg.value;save();syncOpts();rechart()});
const instBtns=[...document.querySelectorAll('#inst button')];
const setInst=(v,keep)=>{S.inst=v;save();instBtns.forEach(b=>b.setAttribute('aria-pressed',b.dataset.i===v));$('#focus [data-f=guitar]').textContent=v==='drums'?'Drums (audio)':'Guitar (audio)';if(!keep&&TAB&&(v!=='drums'||(TAB.T.drums&&TAB.T.drums.length)))S.focus='tab';setMode(S.mode);rechart()};
instBtns.forEach(b=>b.addEventListener('click',()=>setInst(b.dataset.i)));
const focBtns=[...document.querySelectorAll('#focus button')];
const setFocus=f=>{S.focus=f;if(song&&(f!=='tab'||TAB))song.src=f;save();if(f==='tab'&&splitRun&&JOB)JOB.cancel=true;rechart()};
for(const el of document.querySelectorAll('.path'))el.addEventListener('click',e=>{if(e.target.closest('select,input,label,button,output'))return;if(el.dataset.f==='tab'&&!TAB){$('#tabFile').click();return}setFocus(el.dataset.f)});
for(const el of document.querySelectorAll('.path'))el.addEventListener('keydown',e=>{if(e.target===el&&(e.key==='Enter'||e.key===' ')){e.preventDefault();e.stopPropagation();el.click()}});
let optFrom='#setup';function optClose(){show(optFrom);if(optFrom==='#setup'&&typeof updateControls==='function')updateControls()}
$('#optsB').addEventListener('click',()=>{optFrom='#setup';show('#optP');tripStatus()});
$('#hOpts').addEventListener('click',e=>{e.currentTarget.blur();const cur=['#setup','#results','#pause','#calibP','#nkroP','#keysP'].find(p=>!$(p).hidden);if(!cur)return;if(cur==='#calibP'&&typeof calStop==='function')calStop();optFrom=cur==='#calibP'||cur==='#nkroP'||cur==='#keysP'?'#setup':cur;if(cur==='#pause')syncOpts();show('#optP');tripStatus()});
$('#pOpts').addEventListener('click',()=>{if(state!=='pause')return;optFrom='#pause';syncOpts();show('#optP');tripStatus()});
function tripStatus(){if(!B3o&&!b3Loading&&GQ()>=0)initBG();const s=$('#tripStat');s.textContent=GQ()<0?'Off: Graphics is set to '+(POT()?'Potato':'Low'):B3o?(S.trip==='off'?'Running, kept calm':'Running'):BG_ERR?'Unavailable: '+BG_ERR:'Starting';s.style.color=B3o?'#7ff6ff':'#ff5a72'}

focBtns.forEach(b=>b.addEventListener('click',()=>setFocus(b.dataset.f)));
const sp=$('#speed'),lt=$('#lat');
const syncOpts=()=>{$('#nudgeO').textContent=' '+(S.nudge>0?'+':'')+(S.nudge||0)+' ms';$('#nudge').value=S.nudge||0;$('#speedO').textContent=' '+S.vis+' ms';$('#latO').textContent=' '+S.lat+' ms';sp.value=S.vis;lt.value=S.lat;
  $('#coverO').textContent=' '+(S.cover||0)+'%';$('#cover').value=S.cover||0;$('#gauge').value=S.gauge||'clear';$('#gfx').value=GFX();$('#tripS').value=S.trip||'zone'};
sp.addEventListener('input',()=>{S.vis=+sp.value;save();syncOpts()});
$('#cover').addEventListener('input',()=>{S.cover=+$('#cover').value;save();syncOpts()});
$('#gauge').addEventListener('change',()=>{S.gauge=$('#gauge').value;save()});
if(!S.bv2){S.bandV='compact';S.bv2=1;save()}$('#bandV').value=S.bandV||'compact';$('#bandV').addEventListener('change',e=>{S.bandV=e.target.value;save()});
$('#demoSk').value=S.demoSk||'perfect';$('#demoSk').addEventListener('change',e=>{S.demoSk=e.target.value;save();e.target.blur()});
$('#vsSel').value=String(S.vs||0);$('#vsSk').value=S.vsk||'pro';$('#vsSel').addEventListener('change',e=>{S.vs=+e.target.value;save();e.target.blur()});$('#vsSk').addEventListener('change',e=>{S.vsk=e.target.value;save();e.target.blur()});

$('#tripS').addEventListener('change',()=>{S.trip=$('#tripS').value;save();tripStatus()});
$('#gfx').addEventListener('change',()=>{S.gfx=$('#gfx').value;save();applyGfx();tripStatus()});
lt.addEventListener('input',()=>{S.lat=+lt.value;save();syncOpts()});


setTimeout(()=>applyGfx(),50);// low and potato never compile the shader
for(const [i,k] of [['vm','vm'],['vs','vs'],['pVm','vm'],['pVs','vs']])$('#'+i).addEventListener('input',e=>{S[k]=+e.target.value;save();applyVol()});
for(const i of ['vs','pVs'])$('#'+i).addEventListener('change',()=>sfxReady());
applyVol();
