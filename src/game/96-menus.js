/* pause menu: offset nudge and difficulty change */
{const pl=$('#pLat'),sync=()=>{pl.value=S.lat;$('#pLatO').textContent=' '+(S.lat>0?'+':'')+S.lat+' ms'};
  pl.addEventListener('input',()=>{S.lat=+pl.value;save();sync();syncOpts()});
  const pd=[...document.querySelectorAll('#pDiffs button')];
  const mark=()=>pd.forEach(b=>b.setAttribute('aria-pressed',b.dataset.d===S.diff));
  pd.forEach(b=>b.addEventListener('click',()=>{if(state!=='pause')return;const pr=G&&G.practice?{t:G.pauseT??0,R:G.wantR??G.rate??1,loop:G.loop}:null;setDiff(b.dataset.d);if(ctx.state==='suspended')ctx.resume();
    if(pr){startPractice();if(G&&G.practice){G.loop=pr.loop;G.wantR=pr.R;pracSeek(Math.max(-1,pr.t-1.2*pr.R),pr.R)}}else{PRAC=false;start()}}));
  new MutationObserver(()=>{if(!$('#pause').hidden){sync();mark()}}).observe($('#pause'),{attributes:true,attributeFilter:['hidden']})}
/* latency calibration: tap along to clicks, median offset becomes the latency setting */
let CAL=null;
function calStop(){if(CAL&&CAL.oscs)for(const o of CAL.oscs)try{o.stop()}catch(e){}CAL=null;$('#cGo').disabled=false;$('#cCancel').hidden=true;$('#cBeat').classList.remove('on')}
function calStart(){calStop();$('#cOk').hidden=true;const c=getCtx();c.resume();const bp=.6,t0=c.currentTime+.8,n=16,clicks=[],oscs=[];
  for(let i=0;i<n;i++){const t=t0+i*bp,o=c.createOscillator(),g=c.createGain();o.frequency.value=i%4===0?1760:1320;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.5,t+.002);g.gain.exponentialRampToValueAtTime(.001,t+.06);o.connect(g);g.connect(c.destination);o.start(t);o.stop(t+.08);clicks.push(t);oscs.push(o)}
  CAL={clicks,taps:[],end:t0+n*bp+.3,oscs};$('#cMsg').textContent='Tap on every click.';$('#cGo').disabled=true;$('#cCancel').hidden=false;
  const tick2=()=>{if(!CAL)return;const now=audioClock();const on=CAL.clicks.some(t=>now>=t&&now<t+.09);$('#cBeat').classList.toggle('on',on);
    if(now<CAL.end)requestAnimationFrame(tick2);else calEnd()};requestAnimationFrame(tick2)}
function calTap(ts){if(!CAL)return;const t=audioClock(ts);let b=null;for(const c of CAL.clicks.slice(4))if(!b||Math.abs(c-t)<Math.abs(b-t))b=c;if(b!=null&&Math.abs(t-b)<.25)CAL.taps.push(t-b)}
function calEnd(){const d=CAL.taps.sort((a,b)=>a-b);CAL=null;$('#cGo').disabled=false;$('#cCancel').hidden=true;$('#cBeat').classList.remove('on');
  $('#cGo').textContent='Try again';
  if(d.length<8){$('#cOk').hidden=true;$('#cMsg').textContent=`Only ${d.length} taps landed near the clicks, so nothing was changed. Press Try again and tap every click.`;return}
  const med=d[d.length>>1]*1000,spread=(d[Math.floor(d.length*.8)]-d[Math.floor(d.length*.2)])*1000;S.lat=Math.max(-150,Math.min(300,Math.round(med/5)*5));S.calDone=1;save();syncOpts();
  $('#cOk').innerHTML=`<b>Calibration complete.</b> Audio offset set to <b>${S.lat>0?'+':''}${S.lat} ms</b> and applied automatically.`;$('#cOk').hidden=false;
  $('#cMsg').textContent=`Your taps landed ${med>=0?'+':''}${Math.round(med)} ms from the click (spread ${Math.round(spread)} ms${spread>60?', fairly loose, so another run may read better':''}). Press Continue to play, or Try again for a new reading.`}
$('#calib').addEventListener('click',()=>{if(state==='play')return;calStop();state=state==='idle'||state==='ready'?state:state;show('#calibP');$('#cMsg').textContent='Press any fret key on every click. 16 clicks; the first 4 are a count-in.';$('#cOk').hidden=true;$('#cGo').textContent='Start'});
$('#cGo').addEventListener('click',calStart);
// fret layouts: one row is easy to read but cheap membrane keyboards often drop keys when a whole row is held
const LAYOUTS={asdfgh:'ASDFGH',awdfty:'AWDFTY',sdfjkl:'SDFJKL'},LCV=['--a','--s','--d','--f','--g','--h'];
const PUNC={Semicolon:';',Comma:',',Period:'.',Slash:'/',Quote:"'",BracketLeft:'[',BracketRight:']',Minus:'-',Equal:'=',Backquote:'`',Backslash:'\\'};
const keyOk=c=>/^(Key[A-Z]|Digit\d|Semicolon|Comma|Period|Slash|Quote|BracketLeft|BracketRight|Backquote|Backslash)$/.test(c);
const keyLbl=c=>PUNC[c]||c.replace(/^Key|^Digit/,'');
const layoutCodes=()=>S.layout==='custom'&&Array.isArray(S.keys)&&S.keys.length===6&&S.keys.every(keyOk)&&new Set(S.keys).size===6?S.keys:[...(LAYOUTS[S.layout]||LAYOUTS.sdfjkl)].map(c=>'Key'+c);
function applyLayout(){const cs=layoutCodes();if(S.layout==='custom'&&cs!==S.keys)S.layout='sdfjkl';LANES.forEach((l,i)=>{l.k=keyLbl(cs[i]);l.code=cs[i]});held.clear();
  $('#keysRow').innerHTML=LANES.map((l,i)=>`<kbd style="--c:var(${LCV[i]})">${l.k}</kbd>`).join('');
  const sel=$('#layout');sel.value=S.layout==='custom'?'custom':LAYOUTS[S.layout]?S.layout:'sdfjkl';if(typeof setMode==='function')setMode('tap')}
$('#layout').addEventListener('change',()=>{const v=$('#layout').value;if(v==='custom'){S.keys=layoutCodes().slice();S.layout='custom';save();applyLayout();keysOpen(false);return}S.layout=v;save();applyLayout()});
/* fret key editor + first-launch prompt. S.keys holds 6 codes when S.layout is 'custom' */
let KP={first:false,sel:-1};
function keysDraw(){const cs=layoutCodes();$('#kpSlots').innerHTML=cs.map((c,i)=>`<button class="kslot${KP.sel===i?' on':''}" data-i="${i}" style="--c:var(${LCV[i]})"><kbd style="--c:var(${LCV[i]})">${KP.sel===i?'?':keyLbl(c)}</kbd><span>Lane ${i+1}</span></button>`).join('');
  $('#kpMsg').textContent=KP.sel>=0?'Press the key for lane '+(KP.sel+1)+'. Esc cancels.':'Click a lane, then press the key you want. Letters, digits and ; , . / \' [ ] are allowed; Space, Shift and Esc are reserved.'}
function keysOpen(first){KP={first:!!first,sel:-1};$('#kpAsk').hidden=!first;$('#kpEdit').hidden=!!first;keysDraw();show('#keysP')}
function keysFinish(){KP.sel=-1;if(KP.first){KP.first=false;S.keysAsked=1;save();firstRunCal();return}show('#optP')}
$('#kpYes').addEventListener('click',()=>{S.layout='sdfjkl';S.keysAsked=1;save();applyLayout();KP.first=false;firstRunCal()});
$('#kpNo').addEventListener('click',()=>{S.keysAsked=1;if(S.layout!=='custom'){S.keys=layoutCodes().slice();S.layout='custom';save();applyLayout()}$('#kpAsk').hidden=true;$('#kpEdit').hidden=false;keysDraw()});
$('#kpSlots').addEventListener('click',e=>{const b=e.target.closest('.kslot');if(!b)return;KP.sel=+b.dataset.i;keysDraw()});
$('#kpDone').addEventListener('click',keysFinish);
$('#kpReset').addEventListener('click',()=>{S.layout='sdfjkl';delete S.keys;save();applyLayout();KP.sel=-1;keysDraw()});
$('#keysB').addEventListener('click',()=>{optFrom='#setup';keysOpen(false)});
addEventListener('keydown',e=>{if($('#keysP').hidden)return;
  if(e.code==='Escape'){e.preventDefault();e.stopImmediatePropagation();if(KP.sel>=0){KP.sel=-1;keysDraw()}else if(!KP.first)keysFinish();return}
  if(KP.sel<0||e.repeat)return;e.preventDefault();e.stopImmediatePropagation();
  if(!keyOk(e.code)){$('#kpMsg').textContent=(e.code==='Space'||/Shift|Escape/.test(e.code)?'That key is reserved. ':'That key is not supported. ')+'Press another key for lane '+(KP.sel+1)+'.';return}
  const cs=layoutCodes().slice(),dup=cs.indexOf(e.code);if(dup>=0&&dup!==KP.sel)[cs[dup],cs[KP.sel]]=[cs[KP.sel],cs[dup]];else cs[KP.sel]=e.code;
  S.keys=cs;S.layout='custom';save();applyLayout();KP.sel=-1;keysDraw()},true);
const NK={held:new Set(),max:0};
/* the whole keyboard; your six fret keys are outlined in their lane colours */
const NKROWS=[['Backquote',...'1234567890'.split('').map(d=>'Digit'+d),'Minus','Equal','Backspace'],['Tab',...'QWERTYUIOP'.split('').map(c=>'Key'+c),'BracketLeft','BracketRight','Backslash'],
  ['CapsLock',...'ASDFGHJKL'.split('').map(c=>'Key'+c),'Semicolon','Quote','Enter'],['ShiftLeft',...'ZXCVBNM'.split('').map(c=>'Key'+c),'Comma','Period','Slash','ShiftRight'],
  ['ControlLeft','AltLeft','Space','AltRight','ControlRight','ArrowLeft','ArrowUp','ArrowDown','ArrowRight']];
const NKL={Backspace:'Bksp',Tab:'Tab',CapsLock:'Caps',Enter:'Enter',ShiftLeft:'Shift',ShiftRight:'Shift',ControlLeft:'Ctrl',ControlRight:'Ctrl',AltLeft:'Alt',AltRight:'Alt',Space:'Space',ArrowLeft:'←',ArrowUp:'↑',ArrowDown:'↓',ArrowRight:'→'};
function nkDraw(){const fk=layoutCodes(),on=fk.filter(c=>NK.held.has(c)).length;
  $('#nkFret').innerHTML=`Your fret keys: ${fk.map((c,i)=>`<kbd style="--c:var(${LCV[i]})" class="${NK.held.has(c)?'on':''}">${keyLbl(c)}</kbd>`).join('')} <b class="${on===6?'ok':''}">${on}/6 held</b>`;
  $('#nkRows').innerHTML=NKROWS.map(r=>`<div class="nk">${r.map(c=>{const li=fk.indexOf(c);return `<kbd class="${NK.held.has(c)?'on':''}${li>=0?' fret':''}${c==='Space'?' sp':''}" ${li>=0?`style="--fc:var(${LCV[li]})"`:''}>${NKL[c]||keyLbl(c)}</kbd>`}).join('')}</div>`).join('');
  $('#nkNow').textContent=NK.held.size;$('#nkMax').textContent=NK.max}
$('#nkro').addEventListener('click',()=>{NK.held.clear();NK.max=0;show('#nkroP');nkDraw()});
$('#nkBack').addEventListener('click',()=>{NK.held.clear();show('#optP')});$('#nkReset').addEventListener('click',()=>{NK.held.clear();NK.max=0;nkDraw()});
addEventListener('keydown',e=>{if($('#nkroP').hidden||e.code==='Escape'||/^(Meta|OS)/.test(e.code))return;e.preventDefault();e.stopImmediatePropagation();NK.held.add(e.code);NK.max=Math.max(NK.max,NK.held.size);nkDraw()},true);
addEventListener('keyup',e=>{if($('#nkroP').hidden)return;NK.held.delete(e.code);nkDraw()},true);
addEventListener('blur',()=>{NK.held.clear();if(!$('#nkroP').hidden)nkDraw()});

$('#cDone').addEventListener('click',()=>{calStop();show(CALAUTO?'#setup':'#optP');CALAUTO=false});
$('#cCancel').addEventListener('click',()=>{calStop();$('#cMsg').textContent='Calibration cancelled. Your offset was not changed.'});
$('#optBack').addEventListener('click',optClose);
addEventListener('keydown',e=>{if(e.code==='Escape'&&!$('#optP').hidden){e.preventDefault();e.stopImmediatePropagation();optClose()}},true);
addEventListener('keydown',e=>{if(e.code==='Escape'&&!$('#calibP').hidden){e.preventDefault();e.stopImmediatePropagation();calStop();show(CALAUTO?'#setup':'#optP');CALAUTO=false}},true);
addEventListener('keydown',e=>{if(!$('#calibP').hidden&&CAL&&!e.repeat&&(e.code==='Space'||LANES.some(l=>l.code===e.code))){e.preventDefault();e.stopImmediatePropagation();calTap(e.timeStamp)}},true);
/* long jobs: stage names, time left, cancel */
let JOB=null;
function jobStart(){JOB={t0:performance.now(),cancel:false};$('#jobRow').hidden=false;$('#eta').textContent=''}
function jobEnd(){if(JOB&&JOB.worker)try{JOB.worker.terminate()}catch(e){}JOB=null;$('#jobRow').hidden=true}
function jobChk(p){if(!JOB)return;if(JOB.cancel)throw new Error('cancelled');if(p>.03&&p<1){const el=(performance.now()-JOB.t0)/1000,left=el*(1-p)/p;$('#eta').textContent=left>90?`about ${Math.round(left/60)} min left`:`about ${Math.max(5,Math.round(left/5)*5)} s left`}}
$('#cancelJob').addEventListener('click',()=>{if(JOB){JOB.cancel=true;$('#eta').textContent='Cancelling…'}});
/* first launch: ask about the fret keys, then offer latency calibration once. Browsers need a click to start audio, so the panel opens and Start does the rest. Stored in localStorage with the other settings. */
let CALAUTO=false;
const calFresh=()=>!(S.calDone||S.calSeen||S.lat||Object.keys(S.best||{}).length);
function firstRun(){if(state==='play')return;if(!S.keysAsked&&calFresh())keysOpen(true);else firstRunCal()}
function firstRunCal(){if(state==='play'||!calFresh()){show('#setup');return}S.calSeen=1;save();CALAUTO=true;show('#calibP');
  $('#cMsg').textContent='First launch: calibrate input latency. Press Start, then tap any fret key on every click (16 clicks, the first 4 are a count-in). Continue skips; Options has it later.';$('#cOk').hidden=true;$('#cGo').textContent='Start'}
const boot=d=>{if(d&&d.S)Object.assign(S,d.S);applyLayout();diffBtns.forEach(b=>b.setAttribute('aria-pressed',b.dataset.d===S.diff));setMode(S.mode==='tap'?'tap':'strum');setInst(S.inst==='drums'?'drums':'guitar');updateControls();syncOpts();requestAnimationFrame(loop);firstRun()};
window.claude?.hot?.snapshot?.(()=>({S}));
window.claude?.hot?.ready?window.claude.hot.ready(boot):boot(window.claude?.hot?.data??{});
window.__kh={get song(){return song},tabReel:(...a)=>tabReel(...a),tabSource:(...a)=>tabSource(...a),fromSource:(...a)=>fromSource(...a),get TABo(){return TAB},splitPar:(...a)=>splitPar(...a),splitWorker:(...a)=>splitWorker(...a),quickAuto:()=>quickAuto(),reelChart:(sp,d)=>reelChart(sp,d),qDone:()=>!qRun,sfx:{miss:()=>sfxMiss(),on:()=>sfxSurge(),off:()=>sfxSurgeEnd()},sections,markSurge,surgeGo,finish:f=>finish(f),get G(){return G},get chart(){return chart},get A(){return A},get state(){return state},buildChart,held,strum,drumHit,aiChart,splitChart,stemEvents,flowSnap,runSplit,transcribe,aiSource,setMode,analyze,audioDrumChart,tabDrumChart,makeDemo,tabExtract,tabAlign,tabChart,fromSource,get TAB(){return TAB},songTime:()=>songTime(),
  band:{set(list){BAND.mp=!!(list&&list.length);BAND.p=(list||[]).map(q=>{const c=q.chart||{},ns=(c.notes||[]).map(n=>Array.isArray(n)?{t:n[0],lanes:n[1]||[],len:n[2]||0}:{t:n.t,lanes:n.lanes||[],len:n.len||0});return {id:q.id,name:q.name,part:q.part||'',lanes:c.lanes||q.lanes||5,notes:ns,fl:[0,0,0,0,0,0],mf:0,streak:0,score:0,mult:1,hit:0,miss:0,nx:0}})},
    judge(id,ix,j,st){const p=BAND.p.find(q=>q.id===id);if(!p)return;const n=p.notes[ix];if(n&&!n.j){n.j=j;if(j==='miss'){p.miss++;p.mf=1}else{p.hit++;for(const l of n.lanes)p.fl[l%6]=1}}if(st)this.stat(id,st)},
    stat(id,st){const p=BAND.p.find(q=>q.id===id);if(!p||!st)return;for(const k of ['streak','score','mult','boost','gone','name','part'])if(st[k]!==undefined)p[k]=st[k]},
    clear(){BAND.p=[];BAND.mp=false},get list(){return BAND.p},
    mine(){return chart&&G?{lanes:chart.lanes,drums:!!chart.drums,notes:G.notes.map(n=>[Math.round(n.t*1000)/1000,n.lanes,n.len?Math.round(n.len*1000)/1000:0])}:null},
    set onJudge(f){BAND.onJudge=f},get onJudge(){return BAND.onJudge}}};
