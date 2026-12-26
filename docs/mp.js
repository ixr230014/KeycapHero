/* Keycap Hero: play together (peer to peer).
   Players' apps connect directly over WebRTC; a public Nostr relay only introduces them (room code).
   The host's app holds the song and its charts: it streams the mp3 to friends (memory only) and
   builds each friend's chart for the part and difficulty they pick. Hits are judged locally;
   only the start time and scores cross the network. */
window.__khMP=K=>{
'use strict';
const APP='keycap-hero/band-v1',MAXP=4,LIVE_HZ=5,MAXB=256*1024*1024;
const q=new URLSearchParams(location.search);
const BOT=q.get('bot')?{i:+(q.get('bi')||0),code:q.get('bot'),name:q.get('bn')||'Bot',diff:q.get('bd')||'medium',skill:Math.max(.3,Math.min(1,+(q.get('bs')||.85)))}:null;
if(BOT)try{localStorage.setItem('kh-settings',JSON.stringify({gfx:'low',focus:'guitar',sv:4,mode:'tap',diff:BOT.diff,vm:0,vs:0,keysAsked:true,calSeen:true,calDone:true}))}catch(e){}
/* desktop shell bridge (offline relay + bots): Electron preload (khApp), or the lite launcher (__khLite: local server + bot iframes) */
const botFrames=[];
const APPB=window.khApp||(window.__khLite&&!q.get('bot')?{
  offline:async()=>(await fetch('/api/relay')).json(),
  startBots:async({code,url,n,skill})=>{APPB.stopBots();const diffs=['hard','medium','expert'],names=['Bot Vex','Bot Kilo','Bot Rune'];
    for(let i=0;i<Math.max(1,Math.min(3,n|0));i++){const f=document.createElement('iframe');
      const qs=new URLSearchParams({relay:url,bot:code,bn:names[i],bd:diffs[i],bs:String(skill),bi:String(i)});
      /* other origin (localhost vs 127.0.0.1): own process and storage; tiny but on screen so timers and frames are not throttled */
      f.src='http://localhost:'+location.port+'/index.html?'+qs;f.allow='autoplay';f.title='bot';f.className='mpBotF';
      f.style.cssText=`position:fixed;right:${i*3}px;bottom:0;width:8px;height:8px;border:0;opacity:.01;pointer-events:none;z-index:1`;
      document.body.append(f);botFrames.push(f)}return true},
  stopBots:async()=>{for(const f of botFrames.splice(0))f.remove();return true}}:null);
const RELAYS=q.get('relay')?q.get('relay').split(','):null;   // tests point this at a local relay
const now=()=>performance.timeOrigin+performance.now();
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const DIFFS=['easy','medium','hard','expert'];
const genCode=()=>{const a='ABCDEFGHJKLMNPQRSTUVWXYZ';let s='';const r=crypto.getRandomValues(new Uint8Array(4));for(const x of r)s+=a[x%a.length];return s};

const MP=window.MP={active:false,host:false,guest:false,inSong:false,room:null,code:'',myChart:null,live:{},res:{},off:0,rtt:0,round:0,lastStartWall:0};
let room=null,me=null,lobby=null,acts={},liveT=0,escT=0,songRound=-1,reqSeq=0,leaving=false;

/* ---------- UI ---------- */
const css=`
#mpP h2{margin:0 0 4px}#mpP .code{user-select:all;-webkit-user-select:all;cursor:text;font:800 44px/1 'Barlow Condensed',sans-serif;letter-spacing:.12em;color:var(--d)}
#mpP input[type=text]{font:inherit;font-size:16px;min-height:44px;padding:0 12px;border-radius:12px;border:1px solid var(--line);background:var(--panel2);color:var(--ink);width:100%}
#mpP .pl{display:grid;grid-template-columns:minmax(0,1.3fr) minmax(0,1.4fr) minmax(0,.9fr) minmax(0,.9fr);gap:6px 10px;align-items:center;margin:10px 0;font-size:14px}
#mpP .pl .h{color:var(--mute);font-size:12px}#mpP .st{font-size:12px;padding:2px 8px;border-radius:99px;background:var(--panel2);justify-self:start}
#mpP .st.ready{background:#1f4d3a;color:#bff5d8}#mpP .st.loading{background:#4a3b12;color:#f9e3a0}#mpP .st.err{background:#4d1f24;color:#ffc6cc}
#mpP select{font:inherit;font-size:15px;min-height:40px;border-radius:10px;background:var(--panel2);color:var(--ink);border:1px solid var(--line);padding:0 6px;width:100%}
#mpP .note{font-size:13px;color:var(--mute)}#mpP .grid2{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:8px}
#mpBar{display:flex;gap:10px;align-items:center;justify-content:space-between;flex-wrap:wrap;background:#1d2b26;border:1px solid #2f5a49;border-radius:12px;padding:8px 12px;margin:0 0 12px;font-size:14px}
#mpBar[hidden]{display:none}#mpBar button{min-height:36px}
#mpLive{position:absolute;right:12px;top:12px;width:min(260px,32vw);background:rgba(10,12,14,.78);border:1px solid #2a3138;border-radius:8px;padding:8px 10px;font:13px/1.35 'Share Tech Mono',monospace;color:#e8edf2;pointer-events:none;z-index:5}
#mpLive[hidden]{display:none}#mpLive .r{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:2px 8px;padding:4px 0;border-top:1px solid #222a31}#mpLive .r:first-child{border-top:0}
#mpLive .n{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-family:Rubik,sans-serif;font-weight:600}#mpLive .s{text-align:right}#mpLive .m{grid-column:1/-1;color:#9aa4ae;font-size:11.5px}
#mpLive .me .n{color:var(--d)}#mpLive .out{opacity:.5}
#mpToast{position:absolute;left:50%;bottom:24px;transform:translateX(-50%);background:rgba(10,12,14,.9);border:1px solid #2a3138;border-radius:8px;padding:8px 14px;font-size:14px;z-index:6}
#mpToast[hidden]{display:none}
#mpInc{margin:10px 0;padding:10px 12px;border:1px solid #2f6b57;background:#16302a;border-radius:10px;font-size:14px}#mpInc[hidden]{display:none}
#mpVote{position:absolute;left:50%;top:14px;transform:translateX(-50%);background:rgba(10,12,14,.92);border:1px solid #3b4652;border-radius:10px;padding:8px 14px;font-size:14px;z-index:7;text-align:center;min-width:260px}
#mpVote[hidden],#mpEsc[hidden]{display:none}#mpVote b{color:var(--d)}#mpVote .k{font:12px 'Share Tech Mono',monospace;color:#9aa4ae}
#mpEsc{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;background:rgba(6,8,10,.55);z-index:8}
#mpEsc .box{background:var(--panel,#15191d);border:1px solid #2a3138;border-radius:14px;padding:16px 18px;max-width:420px}#mpEsc .row{flex-wrap:wrap}
#mpPz{margin:-4px 0 10px;font-size:14px;color:#cfd6dd}#mpPz b{color:var(--d)}
#mpDet{margin-top:10px;border:1px solid #2a3138;border-radius:10px;padding:10px 12px;font-size:13.5px}#mpDet[hidden]{display:none}
#mpDet .jl{display:grid;grid-template-columns:90px minmax(0,1fr) 48px;gap:8px;align-items:center;margin:2px 0}#mpDet .jl div{height:8px;background:#1b2126;border-radius:4px;overflow:hidden}#mpDet .jl i{display:block;height:100%}
#mpDet .hg{display:flex;align-items:flex-end;gap:2px;height:46px;margin:8px 0 2px}#mpDet .hg i{flex:1;background:#7ff6ff;opacity:.8;min-height:1px}
#mpDet .sec span{display:inline-block;margin:0 12px 3px 0}#mpDet .fs span{margin-right:12px}
#mpRes .r.pick{cursor:pointer;border-radius:6px}#mpRes .r.pick:hover,#mpRes .r.sel{background:#1b2329}
#mpRes{margin-top:10px;border-top:1px solid #2a3138;padding-top:8px}#mpRes .r{display:grid;grid-template-columns:minmax(0,1.4fr) minmax(0,1.2fr) auto auto;gap:8px;padding:3px 0;font-size:14px}#mpRes b{font-family:'Share Tech Mono',monospace}`;
document.head.insertAdjacentHTML('beforeend','<style>'+css+'</style>');
const stage=document.getElementById('stage');
stage.insertAdjacentHTML('beforeend',`
<section id="mpP" class="panel" hidden>
  <h2>Play together</h2>
  <div id="mpOff">
    <p class="note">Up to ${MAXP} players. Everyone connects directly; no port forwarding. Only the host needs the song.</p>
    <label for="mpName" style="display:flex;flex-direction:column;gap:4px">Your name<input type="text" id="mpName" maxlength="16" autocomplete="nickname"></label>
    <div class="row"><button id="mpHost" class="primary">Host a band</button></div>
    <div class="grid2"><input type="text" id="mpCodeIn" maxlength="4" placeholder="Room code" aria-label="Room code" style="text-transform:uppercase"><button id="mpJoin">Join</button></div>
    <div class="note" id="mpMsg" style="margin-top:8px"></div>
    <div id="mpOffline" hidden style="margin-top:14px;border-top:1px solid var(--line);padding-top:12px">
      <div class="note">Practice offline: bot players join through the same multiplayer path (local matchmaking, peer to peer links, song sharing, synced start, scoreboard). No internet needed.</div>
      <div class="grid2" style="margin-top:8px"><label class="note">Bots<select id="mpBotN"><option value="1">1 bot</option><option value="2">2 bots</option><option value="3" selected>3 bots</option></select></label>
        <label class="note">Bot skill<select id="mpBotS"><option value=".6">Sloppy</option><option value=".85" selected>Solid</option><option value=".97">Sharp</option></select></label></div>
      <div class="row"><button id="mpBots">Practice with bots (offline)</button></div>
    </div>
    <div class="row"><button id="mpClose">Back</button></div>
  </div>
  <div id="mpOn" hidden>
    <div style="display:flex;justify-content:space-between;align-items:flex-end;gap:12px;flex-wrap:wrap"><div><div class="note">Room code</div><div class="code" id="mpCode"></div></div><button id="mpCopy">Copy code</button></div>
    <div class="note" id="mpSong" style="margin-top:10px"></div>
    <div id="mpInc" class="inc" hidden></div>
    <div class="pl" id="mpList"></div>
    <div class="grid2"><label class="note">Your part<select id="mpPart"></select></label><label class="note">Difficulty<select id="mpDiff">${DIFFS.map(d=>`<option value="${d}">${d[0].toUpperCase()+d.slice(1)}</option>`).join('')}</select></label></div>
    <div class="grid2"><label class="note">Mode<select id="mpMode"><option value="band">Band: everyone plays the whole song</option><option value="trade">Co-op trade-off: take turns by phrase</option><option value="battle">Battle: highest score wins, send attacks</option></select></label><div class="note" id="mpModeN" style="align-self:end"></div></div>
    <div class="row" id="mpHostRow"><button id="mpShare">Share current song</button><button id="mpPick">Pick or prepare a song</button></div>
    <div class="row"><button id="mpStart" class="primary" disabled>Start</button><button id="mpLeave">Leave</button></div>
    <div class="note" id="mpMsg2"></div>
  </div>
</section>
<div id="mpLive" hidden></div><div id="mpToast" hidden></div><div id="mpVote" hidden></div>
<div id="mpEsc" hidden><div class="box"><h2 style="margin:0 0 6px">Band song</h2><p class="note" style="margin:0 0 10px">Pausing or restarting needs everyone to agree.</p>
  <div class="row"><button id="mpVP" class="primary">Vote pause (P)</button><button id="mpVR">Vote restart (R)</button><button id="mpVL">Leave song (L)</button><button id="mpVX">Keep playing (Esc)</button></div></div></div>`);
document.querySelector('#pause h2').insertAdjacentHTML('afterend','<div id="mpPz" hidden></div>');
const $=s=>document.querySelector(s);
const setup=$('#setup');
setup.querySelector('h1').insertAdjacentHTML('afterend',`<div id="mpBar" hidden><span id="mpBarT"></span><button id="mpBack">Back to band lobby</button></div><div class="row" id="mpEntry" style="margin-top:0"><button id="mpOpen">Play together</button></div>`);
$('#results .row').insertAdjacentHTML('beforebegin','<div id="mpRes" hidden></div>');
$('#mpName').value=localStorage.getItem('kh-mp-name')||'';

const panels=['#setup','#pause','#results','#calibP','#optP','#nkroP'];
function openLobby(){for(const p of panels)$(p).hidden=true;$('#mpP').hidden=false;render()}
function closeLobby(){$('#mpP').hidden=true;$('#setup').hidden=false;render()}
let toastT=0;function toast(t,ms=2200){const e=$('#mpToast');e.textContent=t;e.hidden=false;clearTimeout(toastT);toastT=setTimeout(()=>e.hidden=true,ms)}
const msg=t=>{$('#mpMsg').textContent=t;$('#mpMsg2').textContent=t};

$('#mpOpen').onclick=()=>{K.getCtx();openLobby()};
$('#mpBack').onclick=openLobby;$('#mpClose').onclick=closeLobby;
$('#mpPick').onclick=()=>{closeLobby()};
function copyCode(){const old=()=>{const r=document.createRange(),s=getSelection();r.selectNodeContents($('#mpCode'));s.removeAllRanges();s.addRange(r);
    let ok=false;try{ok=document.execCommand('copy')}catch(e){}toast(ok?'Code copied':'Press Ctrl+C to copy the code')};
  if(navigator.clipboard?.writeText)navigator.clipboard.writeText(MP.code).then(()=>toast('Code copied'),old);else old()}
$('#mpCopy').onclick=copyCode;
$('#mpCodeIn').addEventListener('paste',e=>{const t=e.clipboardData?.getData('text')||'',c=(t.match(/\b[A-Za-z]{4}\b(?!.*\b[A-Za-z]{4}\b)/s)||[])[0];if(c){e.preventDefault();$('#mpCodeIn').value=c.toUpperCase()}});
$('#mpHost').onclick=()=>connect(genCode(),true);
$('#mpJoin').onclick=()=>{const c=$('#mpCodeIn').value.trim().toUpperCase();if(!/^[A-Z]{4}$/.test(c)){msg('Type the 4-letter room code.');return}connect(c,false)};
$('#mpCodeIn').addEventListener('keydown',e=>{if(e.key==='Enter')$('#mpJoin').click()});
$('#mpLeave').onclick=()=>leave();
$('#mpPart').onchange=()=>{setMe({part:$('#mpPart').value});requestChart()};
$('#mpDiff').onchange=()=>{setMe({diff:$('#mpDiff').value});requestChart()};
$('#mpShare').onclick=()=>shareSong();
$('#mpStart').onclick=()=>hostStart();
const MODEN={band:'Same song, everyone plays all of it. Standings and reports at the end.',trade:'One shared song: the chart is cut into 4-bar phrases that rotate between players. Combined score.',battle:'Every 30-note streak earns an attack (max 2). Press Shift to send it to the leader: mines, flip, fog, rush or doubles.'};
$('#mpMode').onchange=async()=>{if(!MP.host)return;const L=lobby.get();await lobby.set({...L,mode:$('#mpMode').value});render()};

/* ---------- connection ---------- */
function myName(){const n=($('#mpName').value||'').trim().slice(0,16)||'Player';localStorage.setItem('kh-mp-name',n);return n}
async function connect(code,asHost,relays){
  if(room)return;K.getCtx()?.resume?.();
  if(!window.Trystero){msg('Networking library failed to load.');return}
  msg(asHost?'Opening a room…':'Looking for room '+code+'…');
  const cfg={appId:APP,identity:'none',maxUsers:MAXP,maxReceiveBytes:MAXB,password:'kh-'+code};
  if(relays||RELAYS)cfg.relayConfig={urls:relays||RELAYS};MP.offline=!!relays;
  try{room=Trystero.joinRoom(cfg,'band-'+code)}catch(e){console.error(e);msg('Could not open the network: '+e.message);return}
  MP.room=room;MP.code=code;MP.active=true;MP.host=asHost;MP.guest=!asHost;leaving=false;songRound=-1;reqSeq++;
  room.onError(e=>{console.warn('[mp]',e.code,e.message);if(e.code==='room-full')msg('That room is full.');else if(e.code==='peer-connect-failed')msg('Could not connect directly to a player. Their network may block peer to peer links.')});
  const self=await room.getSelf();MP.selfUser=self.userId;MP.selfPeer=self.peerId;
  const init={name:myName(),part:'',diff:K.S.diff||'medium',status:asHost?'host':'joined',host:asHost};
  me=room.makeUserState('p',init);await me.set(init);
  lobby=room.makeState('lobby',null);
  acts.song=room.makeAction('song');acts.sinfo=room.makeAction('sinfo');acts.sacc=room.makeAction('sacc');acts.schk=room.makeAction('schk');
  acts.chart=room.makeAction('chart',{kind:'request'});
  acts.clk=room.makeAction('clk',{kind:'request'});
  acts.live=room.makeAction('live');
  acts.res=room.makeAction('res');
  acts.hw=room.makeAction('hw');acts.jd=room.makeAction('jd');acts.vote=room.makeAction('vote');acts.atk=room.makeAction('atk');
  me.onChange(()=>{render();if(MP.host)autoAssign()});
  lobby.onChange(v=>onLobby(v),{replay:true});
  acts.chart.onRequest((d)=>MP.host?hostChart(d):JSON.stringify({err:'not host'}));
  acts.clk.onRequest(()=>now());
  acts.live.onMessage((d,{userId})=>{MP.live[userId]=d;drawLive();bandStat(userId,d)});
  acts.hw.onMessage((d,{userId})=>{if(!MP.inSong||!d||d.r!==songRound)return;MP.hw[userId]=d.chart;bandSet();
    for(const x of (MP.hwq[userId]||[]))bandJudge(userId,x);delete MP.hwq[userId]});
  acts.jd.onMessage((d,{userId})=>{if(!MP.inSong||!d||d.r!==songRound)return;if(!MP.hw[userId]){(MP.hwq[userId]=MP.hwq[userId]||[]).push(d);return}bandJudge(userId,d)});
  acts.res.onMessage((d,{userId})=>{MP.res[userId]=d;drawRes()});
  acts.vote.onMessage((d,{userId})=>voteIn(d,userId));
  acts.atk.onMessage((d,{userId})=>{if(MP.inSong&&d&&d.to===MP.selfUser&&d.r===songRound)atkApply(d.kind,userId)});
  acts.song.onReceive(({byteLength})=>byteLength<=MAXB);
  acts.song.onReceiveProgress((p,{metadata})=>{if(!MP.host){if(me?.get()?.status!=='loading')setMe({status:'loading'});msg(`Receiving ${metadata?.name||'song'} ${Math.round(p*100)}%`)}});
  acts.song.onMessage((bytes,{metadata})=>{if(!MP.host)guestSong(bytes,metadata||{})});
  acts.sinfo.onMessage((d,{userId})=>{if(!MP.host)incOffer(d,userId)});
  acts.sacc.onMessage((d,{userId})=>{if(MP.host&&d&&MP.outRaw&&d.round===MP.outRaw.round)txRun(userId,d.from|0)});
  acts.schk.onReceive(({byteLength})=>byteLength<=CHUNK*2);
  acts.schk.onMessage((buf,{metadata})=>{if(!MP.host)incChunk(buf,metadata||{})});
  room.onUserJoin(({userId})=>{render();if(MP.host&&lobby.get()?.song){setTimeout(()=>sendSongTo(userId),300)}});
  room.onUserLeave(({userId})=>{delete MP.live[userId];render();drawLive();BAND()&&MP.hw[userId]&&BAND().stat(userId,{gone:true});
    const L=lobby.get();if(!MP.host&&L&&L.hostUser===userId){toast('The host left the band.',4000);leave(true)}});
  if(asHost)await lobby.set({hostUser:self.userId,hostPeer:self.peerId,phase:'lobby',song:null,parts:[],round:0,startAt:0});
  setTimeout(()=>{if(MP.active&&!asHost&&!lobby.get())msg('Still looking for room '+code+'. Check the code, or ask the host to keep the game open.')},12000);
  render();openLobby();
}
async function leave(silent){
  if(leaving)return;leaving=true;
  if(MP.inSong){K.stopSong();MP.inSong=false;$('#pause').hidden=true}
  if(K.G){K.G=null;K.state='ready'} // the frame loop must not draw a song whose chart is gone
  bandClear();modeStop();MP.inc=null;quiet(false);for(const k in TX)delete TX[k];MP.votes={};$('#mpVote').hidden=true;$('#mpEsc').hidden=true;
  try{await room?.leave()}catch(e){}
  if(MP.offline&&APPB)APPB.stopBots().catch(()=>{});MP.offline=false;
  room=null;me=null;lobby=null;acts={};Object.assign(MP,{room:null,active:false,host:false,guest:false,inSong:false,myChart:null,live:{},res:{},code:''});
  $('#mpLive').hidden=true;$('#mpRes').hidden=true;$('#results .row').hidden=false;
  if(!silent)msg('');closeLobby();
  if(K.A&&K.song)K.rechart();
}
function setMe(p){if(!me)return;me.set(Object.assign({},me.get(),p))}
const players=()=>me?me.getAll():{};
const hostUser=()=>lobby?.get()?.hostUser;

/* ---------- clock sync (NTP style, keep the fastest exchange) ---------- */
async function syncClock(){
  const L=lobby.get();if(!L||MP.host)return;let best=null;
  for(let i=0;i<8;i++){const t0=now();let th;try{th=await acts.clk.request(null,{target:L.hostPeer,timeoutMs:3000})}catch(e){continue}const t3=now();
    const rtt=t3-t0,off=th-(t0+t3)/2;if(!best||rtt<best.rtt)best={rtt,off};await new Promise(r=>setTimeout(r,60))}
  if(best){MP.off=best.off;MP.rtt=best.rtt}return best;
}

/* ---------- parts the host can chart ---------- */
function hostParts(){
  const P=[];if(!K.A)return P;
  if(K.A.split&&!K.splitRun&&K.reelChart)P.push({id:'split:auto',label:K.SPARTS.auto||'Auto mix',set:{focus:'split',inst:'guitar',splitPart:'auto'}});
  else if(K.A.qsplit&&K.reelChart)P.push({id:'split:auto',label:(K.SPARTS.auto||'Auto mix')+' (quick split)',set:{focus:'split',inst:'guitar',splitPart:'auto'}});
  /* split parts: Auto mix, then each instrument that has notes */
  if(K.A.split&&!K.splitRun){for(const k of ['melody','vocals','bass'])if(K.A.split.ev&&K.A.split.ev[k]&&K.A.split.ev[k].length)P.push({id:'split:'+k,label:K.SPARTS[k],set:{focus:'split',inst:'guitar',splitPart:k}});
    P.push({id:'split:drums',label:'Drums',set:{focus:'split',inst:'drums'}})}
  if(K.TAB){for(const o of K.TAB.opts)P.push({id:'tab:'+o.id,label:'Tab: '+o.label,set:{focus:'tab',inst:'guitar',tabPart:o.id}});
    if(K.TAB.T.drums&&K.TAB.T.drums.length)P.push({id:'tab:drums',label:'Tab: Drums',set:{focus:'tab',inst:'drums'}})}
  if(!K.A.split&&!K.TAB){P.push({id:'audio:guitar',label:'Guitar (from audio)',set:{focus:'guitar',inst:'guitar'}});P.push({id:'audio:mix',label:'Full mix (from audio)',set:{focus:'mix',inst:'guitar'}});P.push({id:'audio:drums',label:'Drums (from audio)',set:{focus:'guitar',inst:'drums'}})}
  return P;
}
function chartFor(id,dk){
  const P=MP.parts||hostParts(),d=P.find(p=>p.id===id)||P[0];if(!d)throw new Error('No parts');
  const keep={inst:K.S.inst,focus:K.S.focus,splitPart:K.S.splitPart,tabPart:K.S.tabPart};Object.assign(K.S,d.set);
  try{const fo=K.effFocus();let ch;
    if(fo==='split'){if(!K.A.split){if(K.A.qsplit&&K.reelChart&&K.S.splitPart==='auto'&&K.S.inst!=='drums')ch=K.reelChart(K.A.qsplit,dk);else throw new Error('Split not ready')}else ch=K.splitChart(dk)}
    else if(K.S.inst==='drums')ch=fo==='tab'?K.tabDrumChart(dk):K.audioDrumChart(K.A,dk);
    else ch=fo==='tab'?K.tabChart(dk):K.buildChart(K.A,dk,fo);
    if(ch.drums){if(K.minGap)K.minGap(ch)}else if(K.trillify)K.trillify(ch);
    ch=JSON.parse(JSON.stringify(ch));ch.part=d.id;ch.partLabel=d.label;return ch}
  finally{Object.assign(K.S,keep)}
}
function hostChart(d){
  try{if(!d||!DIFFS.includes(d.diff))throw new Error('bad request');const L=lobby.get();if(!L?.song)throw new Error('No song shared yet');
    return JSON.stringify(chartFor(String(d.part),d.diff))}catch(e){return JSON.stringify({err:e.message})}
}
function autoAssign(){
  const L=lobby?.get();if(!L||!L.parts?.length)return;const mine=me.get();
  if(BOT&&!mine.part){setMe({part:L.parts[(BOT.i+1)%L.parts.length].id});return}
  if(!mine.part||!L.parts.some(p=>p.id===mine.part)){const taken=new Set(Object.values(players()).map(p=>p.part));const free=L.parts.find(p=>!taken.has(p.id))||L.parts[0];setMe({part:free.id})}
}

/* ---------- song sharing ---------- */
/* Clone Hero folders with one file per instrument are mixed to a WAV (40 MB and up), and FLAC is not much smaller:
   those travel as Opus in an Ogg file. Mp3, Ogg and Opus songs are sent untouched. */
const oggCrc=(()=>{const T=new Uint32Array(256);for(let i=0;i<256;i++){let r=i<<24;for(let k=0;k<8;k++)r=r&0x80000000?(r<<1)^0x04c11db7:r<<1;T[i]=r>>>0}
  return u=>{let c=0;for(let i=0;i<u.length;i++)c=((c<<8)^T[(c>>>24)^u[i]])>>>0;return c}})();
function oggOpus(pk,head,total){ // pk: 20 ms packets
  const te=new TextEncoder(),skip=head[10]|head[11]<<8,out=[];let seq=0;
  const page=(ps,gran,flag)=>{const lace=[];for(const p of ps){let n=p.length;while(n>=255){lace.push(255);n-=255}lace.push(n)}
    const len=ps.reduce((a,p)=>a+p.length,0),u=new Uint8Array(27+lace.length+len),v=new DataView(u.buffer);
    u.set(te.encode('OggS'));u[5]=flag;v.setBigUint64(6,BigInt(gran),true);v.setUint32(14,0x4b48,true);v.setUint32(18,seq++,true);u[26]=lace.length;u.set(lace,27);
    let o=27+lace.length;for(const p of ps){u.set(p,o);o+=p.length}v.setUint32(22,oggCrc(u),true);out.push(u)};
  const tags=new Uint8Array(20);tags.set(te.encode('OpusTags'));tags[8]=4;tags.set(te.encode('khmp'),12);
  page([head],0,2);page([tags],0,0);
  let cur=[],seg=0;
  for(let i=0;i<pk.length;i++){cur.push(pk[i]);seg+=(pk[i].length/255|0)+1;const last=i===pk.length-1;
    if(last||cur.length===50||seg+(pk[i+1].length/255|0)+1>255){page(cur,last?Math.min((i+1)*960,total+skip):(i+1)*960,last?4:0);cur=[];seg=0}}
  return new Blob(out).arrayBuffer()}
async function opusOf(b){
  const cfg={codec:'opus',sampleRate:48000,numberOfChannels:2,bitrate:160000};
  if(!window.AudioEncoder||!(await AudioEncoder.isConfigSupported(cfg)).supported)return null;
  const n=Math.round(b.duration*48000),oc=new OfflineAudioContext(2,n,48000),src=oc.createBufferSource();src.buffer=b;src.connect(oc.destination);src.start();
  const r=await oc.startRendering(),L=r.getChannelData(0),R=r.getChannelData(1),pk=[];let head=null,err=null;
  const enc=new AudioEncoder({error:e=>{err=e},output:(c,m)=>{const d=m?.decoderConfig?.description;if(d&&!head)head=new Uint8Array(ArrayBuffer.isView(d)?d.buffer.slice(d.byteOffset,d.byteOffset+d.byteLength):d.slice(0));const u=new Uint8Array(c.byteLength);c.copyTo(u);pk.push(u)}});
  enc.configure(cfg);
  const F=48000,end=n+960; // silence at the end flushes the encoder delay
  for(let p=0;p<end&&!err;p+=F){const m=Math.min(F,end-p),d=new Float32Array(m*2);d.set(L.subarray(p,p+m),0);d.set(R.subarray(p,p+m),m);
    const a=new AudioData({format:'f32-planar',sampleRate:48000,numberOfFrames:m,numberOfChannels:2,timestamp:Math.round(p/.048),data:d});enc.encode(a);a.close();
    while(enc.encodeQueueSize>4&&!err)await new Promise(r=>setTimeout(r,2))}
  if(!err)await enc.flush();if(enc.state!=='closed')enc.close();if(err)throw err;
  if(!head||String.fromCharCode(...head.subarray(0,8))!=='OpusHead')return null;
  return oggOpus(pk,head,n)}
let packed={raw:null,p:null};
function songPack(){ // the bytes that go to friends; made once per song
  const raw=MP.songRaw;if(!raw)return Promise.resolve(null);if(packed.raw===raw)return packed.p;
  const id=String.fromCharCode(...new Uint8Array(raw,0,Math.min(4,raw.byteLength))),big=raw.byteLength>8e6&&(id==='RIFF'||id==='fLaC'),b=K.song.buffer;
  packed={raw,p:big?opusOf(b).catch(e=>{console.warn('[mp] song not compressed',e);return null}).then(o=>o||raw):Promise.resolve(raw)};return packed.p}
async function shareSong(){
  if(!MP.host)return;if(!K.song||!K.A){msg('Load a song on the main menu first.');return}
  if((K.splitRun&&!K.A.qsplit)||K.aiRun){msg('Wait for the split to finish, then share.');return}
  const raw=MP.songRaw;if(!raw){msg('This song can\'t be shared. Load it from an mp3 file.');return}
  if(packed.raw!==raw)msg('Preparing the song to send…');
  const bytes=await songPack();if(!MP.active||MP.songRaw!==raw)return;
  if(bytes.byteLength>MAXB){msg('This song is too large to send.');return}
  MP.parts=hostParts().map(p=>({id:p.id,label:p.label,set:p.set}));
  const L=lobby.get();const round=(L.round||0)+1;MP.round=round;MP.res={};
  await lobby.set({...L,phase:'lobby',round,song:{name:K.song.name,size:bytes.byteLength,dur:K.A.dur},parts:MP.parts.map(({id,label})=>({id,label})),startAt:0});
  setMe({status:'ready'});autoAssign();
  msg('Sending the song to the band…');
  const to=Object.keys(players()).filter(u=>u!==MP.selfUser),ok=await Promise.all(to.map(sendSongTo));
  if(MP.active&&MP.round===round&&ok.every(Boolean))msg(to.length?'Song sent. Start when everyone is ready.':'Song shared. Friends get it when they join.');
}
/* ---------- song transfer: offer -> friend accepts -> pieces of 256 KB; a stall resumes from the first missing piece ---------- */
const CHUNK=256*1024,TX={};
const whoU=u=>players()[u]?.name||'a player';
async function sendSongTo(uid){
  const L=lobby.get(),name=K.song?.name;if(!L?.song||name!==L.song.name)return false;const raw=await songPack();if(!raw||!MP.active)return false;
  MP.outRaw={round:L.round,raw,name};
  try{await acts.sinfo.send({round:L.round,name,size:raw.byteLength,n:Math.ceil(raw.byteLength/CHUNK)},{target:uid})}catch(e){console.warn('[mp] offer failed',e);return false}
  msg(`Waiting for ${whoU(uid)} to accept the song…`);return true}
async function txRun(uid,from){
  const O=MP.outRaw;if(!O)return;const tok={};TX[uid]=tok;const n=Math.ceil(O.raw.byteLength/CHUNK);let i=Math.max(0,from|0),fails=0,lastPct=-1;
  while(i<n){if(TX[uid]!==tok||!MP.active||!players()[uid]||lobby.get()?.round!==O.round)return;
    try{await acts.schk.send(O.raw.slice(i*CHUNK,Math.min(O.raw.byteLength,(i+1)*CHUNK)),{target:uid,metadata:{round:O.round,i,n}});i++;fails=0;
      const pc=Math.floor(i/n*10)*10;if(pc!==lastPct){lastPct=pc;msg(`Sending the song to ${whoU(uid)}: ${pc}%`)}}
    catch(e){fails++;console.warn('[mp] piece',i,'failed',fails,e);
      if(fails>8){msg(`Sending the song to ${whoU(uid)} keeps stalling (${e.message}). Their connection or computer may be too busy; press Re-share to try again.`);return}
      msg(`Sending to ${whoU(uid)} stalled at ${Math.round(i/n*100)}%. Resuming…`);await new Promise(r=>setTimeout(r,1000*Math.min(fails,4)))}}
  if(TX[uid]===tok){delete TX[uid];msg(`Song sent to ${whoU(uid)}.`)}}
/* friend side: accept card, quiet mode while pieces arrive, watchdog asks the host to resume from the first missing piece */
function incOffer(d,from){if(!d||d.round===songRound||!(d.n>0)||d.size>MAXB)return;MP.inc={...d,from,got:new Array(d.n),cnt:0,acc:false,t:now()};
  if(K.state!=='play')openLobby();toast('Incoming song from the host: accept it in the band lobby.',4000);incDraw();if(BOT)setTimeout(incAccept,300)}
function incAccept(){const I=MP.inc;if(!I||I.acc)return;I.acc=true;I.t=now();quiet(true);setMe({status:'loading'});
  acts.sacc.send({round:I.round,from:0},{target:lobby.get()?.hostPeer});incDraw();window.focus()}
function incChunk(buf,m){const I=MP.inc;if(!I||!I.acc||m.round!==I.round||!(m.i>=0&&m.i<I.n))return;
  if(MP._drop&&MP._drop.has(m.i)){MP._drop.delete(m.i);return} // tests: simulate a lost piece
  if(!I.got[m.i]){I.got[m.i]=buf instanceof ArrayBuffer?buf:buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.byteLength);I.cnt++}I.t=now();
  if(I.cnt%4===0||I.cnt===I.n)incDraw();
  if(I.cnt===I.n){const u=new Uint8Array(I.size);let o=0;for(const c of I.got){u.set(new Uint8Array(c),o);o+=c.byteLength}MP.inc=null;incDraw();quiet(false);guestSong(u.buffer,{name:I.name,round:I.round})}}
setInterval(()=>{const I=MP.inc;if(!I||!I.acc||!MP.active)return;if(now()-I.t>8000){const miss=I.got.findIndex(x=>!x);I.t=now();
  msg(`The song stalled at ${Math.round(I.cnt/I.n*100)}%. Asking the host to resume…`);try{acts.sacc.send({round:I.round,from:miss<0?0:miss},{target:lobby.get()?.hostPeer})}catch(e){}}},2000);
function incDraw(){const el=$('#mpInc');if(!el)return;const I=MP.inc;if(!I){el.hidden=true;return}el.hidden=false;
  const mb=(I.size/1048576).toFixed(1);
  el.innerHTML=I.acc?`Receiving <b>${esc(I.name)}</b> (${mb} MB): <b>${Math.round(I.cnt/I.n*100)}%</b>. Keep this tab in front until it finishes.`
    :`<div>Incoming song: <b>${esc(I.name)}</b> (${mb} MB)</div><div class="row" style="margin-top:6px"><button id="mpIncOk" class="primary">Accept song</button></div>`;
  const b=$('#mpIncOk');if(b)b.onclick=incAccept}
/* quiet mode: lighter graphics while a song arrives so the page keeps reading the network */
let quietG=null;function quiet(on){try{if(on&&quietG==null){quietG=K.S.gfx||'';K.S.gfx='low'}else if(!on&&quietG!=null){K.S.gfx=quietG||undefined;quietG=null}}catch(e){}}

async function guestSong(bytes,meta){
  if(meta.round===songRound)return;songRound=meta.round;MP.myChart=null;
  setMe({status:'loading'});msg('Got the song. Getting it ready…');
  if(K.G&&!MP.inSong){K.G=null;K.state='ready'}
  const buf=bytes instanceof ArrayBuffer?bytes:bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength);
  await K.loadBuffer(buf,String(meta.name||'Band song').slice(0,80));
  if(songRound!==meta.round||!MP.active)return; // a newer song arrived meanwhile
  if(!K.A){setMe({status:'error'});msg('This song could not be decoded here.');return}
  autoAssign();await syncClock();await requestChart();
}
async function requestChart(){
  if(!MP.active||MP.host||!K.A||!K.song)return;const L=lobby.get(),mine=me.get();if(!L?.song||!mine.part)return;
  const seq=++reqSeq;setMe({status:'loading'});
  try{const r=JSON.parse(await acts.chart.request({part:mine.part,diff:mine.diff},{target:L.hostPeer,timeoutMs:20000}));
    if(seq!==reqSeq)return;if(r.err)throw new Error(r.err);MP.myChart=r;K.chart=r;K.S.diff=r.diff;setMe({status:'ready'});msg('Ready. Waiting for the host to start.')}
  catch(e){if(seq!==reqSeq)return;setMe({status:'error'});msg('Could not get your chart: '+e.message)}
}

/* ---------- start, play, results ---------- */
function allReady(){const ps=Object.values(players());return ps.length>=1&&ps.every(p=>p.status==='ready'||p.status==='done'||p.status==='host')}
async function hostStart(){
  if(!MP.host)return;const L=lobby.get();if(!L?.song){msg('Share a song first.');return}
  if(!allReady()){msg('Waiting for everyone to be ready.');return}
  try{MP.myChart=chartFor(me.get().part,me.get().diff)}catch(e){msg('Could not chart your part: '+e.message);return}
  MP.res={};const ps0=players(),order=Object.keys(ps0).filter(u=>u===MP.selfUser||['ready','done','host','playing'].includes(ps0[u]?.status)).sort((a,b)=>a===MP.selfUser?-1:b===MP.selfUser?1:a<b?-1:1);
  await lobby.set({...L,phase:'play',startAt:now()+4000,mode:L.mode||'band',order,phr:L.mode==='trade'?phrases():null,rs:(L.rs||0),pz:null,rz:null});onLobby(lobby.get());
}
function onLobby(L){
  if(!L){render();return}
  if(L.parts?.length)autoAssign();
  if(!MP.host&&L.song&&$('#mpSong'))render();
  if(MP.inSong&&L.rs!=null&&MP.rsSeen!=null&&L.rs!==MP.rsSeen){restartLocal()}
  if(L.phase==='play'&&L.startAt&&!MP.inSong&&L.startAt+((L.song?.dur||0)*1000)>now()-0){beginSong(L)}
  if(MP.inSong)pzCheck(L);
  render();
}
function beginSong(L){
  const mine=me.get();if(!MP.myChart||(!MP.host&&!['ready','done'].includes(mine.status)&&!(MP.restarting&&mine.status==='playing')))return;MP.restarting=false;
  const local=L.startAt-(MP.host?0:MP.off),delay=(local-now())/1000;
  if(delay<-1){toast('Missed the start of this song.');return}
  K.chart=L.mode==='trade'?tradeChart(MP.myChart,L):MP.myChart;MP.inSong=true;MP.res={};MP.live={};escT=0;MP.mode=L.mode||'band';MP.rsSeen=L.rs||0;MP.pzSeen=L.pz?.id||null;MP.rzSeen=L.rz?.id||null;MP.votes={};MP.myVotes={};MP.atk=0;MP.atkS=0;MP.atkR=0;voteDraw();
  $('#mpP').hidden=true;for(const p of panels)$(p).hidden=true;
  setMe({status:'playing'});
  const c=K.getCtx();c.resume();MP.lastStartWall=local;
  K.start(c.currentTime+delay);
  if(K.G)MP.audioStartWall=now()+(K.G.t0-K.ctx.currentTime)*1000;
  songRound=L.round;bandStart();modeStart(L);
  $('#mpLive').hidden=false;drawLive();
}
MP.gate=at=>{
  if(!MP.active)return false;
  if(typeof at==='number')return false;            // our own synced start
  if(MP.inSong)return true;                        // no restarts mid band song
  if(MP.host)confirmSong();else{openLobby();toast('The host picks the song and starts it.')}return true;
};
/* in a room the song menu's Start button reads "Confirm song": it shares the picked song with the band and returns to the lobby */
async function confirmSong(){const L=lobby?.get();openLobby();
  if(!K.song||!K.A){msg('Load a song first.');return}
  if(L?.song&&L.song.name===K.song.name){toast('Song confirmed. Press Start in the lobby when everyone is ready.');return}
  toast('Song confirmed. Sending it to the band…');await shareSong()}
const GOL={};function goLabel(){for(const [id,t] of [['#go','Confirm song'],['#pracB',''],['#demoB','']]){const b=$(id);if(!b)continue;if(!(id in GOL))GOL[id]={t:b.textContent,d:b.style.display};
  if(MP.active){if(t)b.textContent=MP.host?t:'Back to band lobby';else b.style.display='none';if(!MP.host&&id==='#go')b.disabled=false}else{b.textContent=GOL[id].t;b.style.display=GOL[id].d}}}
setInterval(goLabel,500);
MP.rechart=()=>{
  if(!MP.guest)return false;
  if(MP.myChart)K.chart=MP.myChart;
  $('#paths').hidden=true;$('#play').hidden=true;
  if(K.song){$('#sum').hidden=false;$('#sName').textContent=K.song.name;$('#sSrc').textContent=MP.myChart?('Band part: '+MP.myChart.partLabel+' · '+MP.myChart.diff):'Waiting for your chart from the host';
    if(MP.myChart){$('#sBpm').textContent=Math.round(K.A.bpm);$('#sNotes').textContent=MP.myChart.notes.length;$('#sLen').textContent=K.fmtT(K.A.dur);$('#sNps').textContent=(MP.myChart.notes.length/K.A.dur).toFixed(1)}}
  return true;
};
MP.onFinish=r=>{
  if(!MP.inSong)return;MP.inSong=false;bandFlush();bandClear();
  modeStop();const d={...r,name:me.get().name,part:MP.myChart?.partLabel||'',diff:MP.myChart?.diff||'',rep:report()};
  MP.res[MP.selfUser]=d;acts.res.send(d);setMe({status:'done'});sendLive(true);
  $('#mpLive').hidden=true;$('#mpRes').hidden=false;$('#results .row').hidden=true;drawRes();
  if(BOT)setTimeout(backToLobby,2500);
};
function drawRes(){
  const el=$('#mpRes');if(el.hidden)return;
  const rows=Object.entries(players()).map(([u,p])=>({u,p,r:MP.res[u]}));
  rows.sort((a,b)=>(b.r?.score||0)-(a.r?.score||0));
  const total=rows.reduce((s,x)=>s+(x.r?.score||0),0),done=rows.filter(x=>x.r),mode=MP.mode||'band';
  let head=`BAND TOTAL <b>${total.toLocaleString()}</b>`;
  if(mode==='trade'){const h=done.reduce((s,x)=>{const j=x.r.rep&&x.r.rep.j;return s+(j?(j.critical||0)+(j.perfect||0)+(j.great||0)+(j.ok||0):0)},0),n=done.reduce((s,x)=>s+(x.r.rep?x.r.rep.n:0),0);head=`CO-OP TOTAL <b>${total.toLocaleString()}</b> · band hit rate <b>${n?(h/n*100).toFixed(1):'0.0'}%</b>`}
  if(mode==='battle'&&done.length===rows.length&&rows.length>1)head=`WINNER <b>${esc(rows[0].p.name)}</b> · ${rows[0].r.score.toLocaleString()}`;
  if(!MP.resSel||!MP.res[MP.resSel])MP.resSel=MP.res[MP.selfUser]?MP.selfUser:done[0]?.u;
  const ord=['1ST','2ND','3RD','4TH'];
  el.innerHTML=`<div class="rMeta">${head}</div>`+rows.map(({u,p,r},i)=>`<div class="r${r?' pick':''}${u===MP.resSel?' sel':''}" data-u="${esc(u)}" ${r?'role="button" tabindex="0" title="Show this player\'s report"':''}><span>${mode==='battle'&&r?ord[i]+' ':''}${esc(p.name)}${u===MP.selfUser?' (you)':''}</span><span>${esc(r?r.part+' · '+r.diff:'still playing')}</span><b>${r?(r.acc*100).toFixed(1)+'%':''}</b><b>${r?r.score.toLocaleString():''}</b></div>`).join('')+
    `<div class="note" style="margin-top:4px">Click a player to see their report.</div><div id="mpDet" hidden></div><div class="row"><button id="mpToLobby" class="primary">Back to band lobby</button></div>`;
  for(const d of el.querySelectorAll('.r.pick')){const go=()=>{MP.resSel=d.dataset.u;drawRes()};d.onclick=go;d.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();go()}}}
  $('#mpToLobby').onclick=backToLobby;drawDet();
}
function sendLive(force){
  if(!MP.active||!acts.live)return;const t=now();if(!force&&t-liveT<1000/LIVE_HZ)return;liveT=t;
  if(!K.G)return;const N=K.G.notes.length||1,judged=K.G.notes.reduce((s,n)=>s+(n.st?1:0),0);
  const d={score:Math.floor(K.G.score),streak:K.G.streak,acc:judged?K.G.w/judged:0,prog:judged/N,zone:Math.round(K.G.mu||0),out:K.state==='done'&&!MP.inSong};
  MP.live[MP.selfUser]=d;acts.live.send(d);drawLive();
}
function drawLive(){
  const el=$('#mpLive');if(el.hidden)return;const ps=players();
  const rows=Object.entries(ps).map(([u,p])=>({u,p,l:MP.live[u]||{}})).sort((a,b)=>(b.l.score||0)-(a.l.score||0));
  el.innerHTML=rows.map(({u,p,l})=>{const part=(MP.parts||lobby?.get()?.parts||[]).find(x=>x.id===p.part);
    return `<div class="r${u===MP.selfUser?' me':''}${p.status==='done'?' out':''}"><span class="n">${esc(p.name)}</span><span class="s">${(l.score||0).toLocaleString()}</span><span class="m">${esc(part?part.label:'')} · ${esc(p.diff)} · ${l.streak||0} streak · ${((l.acc||0)*100).toFixed(1)}%</span></div>`}).join('');
}
setInterval(()=>{if(MP.inSong&&K.state==='play')sendLive(false)},1000/LIVE_HZ);

/* ---------- bandmate highways (Rock Band style): each player broadcasts their chart at song start,
   then batched judgements; the game draws peers' highways beside ours (window.__kh.band) ---------- */
const BAND=()=>window.__kh&&window.__kh.band||null;
MP.hw={};MP.hwq={};let jq=[],jst=null,jT=0,bandT=0;
function partOf(p){const part=(lobby?.get()?.parts||[]).find(x=>x.id===p.part);return (part?part.label:'Part')+' · '+(p.diff||'')}
function bandStart(){
  const B=BAND();MP.hw={};MP.hwq={};jq=[];jst=null;if(!B)return;
  try{B.clear()}catch(e){}
  B.onJudge=(ix,j,lanes,st)=>{jq.push([ix,j]);jst=st;atkEarn(st)};
  try{acts.hw.send({r:songRound,chart:B.mine()})}catch(e){console.warn('[mp] highway send failed',e)}
  /* late joiners of the song start (or a lost packet): resend once after 2 s */
  setTimeout(()=>{if(MP.inSong)try{acts.hw.send({r:songRound,chart:B.mine()})}catch(e){}},2000);
}
function bandFlush(){if(!jq.length||!acts.jd)return;try{acts.jd.send({r:songRound,j:jq,st:jst})}catch(e){}jq=[]}
setInterval(()=>{if(MP.inSong)bandFlush()},80);
function bandSet(){clearTimeout(bandT);bandT=setTimeout(()=>{const B=BAND();if(!B||!MP.inSong)return;const ps=players();
  $('#mpLive').hidden=true;/* peer highways show name, score and streak themselves */
  B.set(Object.entries(MP.hw).filter(([u])=>u!==MP.selfUser).map(([u,chart])=>({id:u,name:ps[u]?.name||'Player',part:ps[u]?partOf(ps[u]):'',chart})))},150)}
function bandJudge(u,d){const B=BAND();if(!B)return;for(const [ix,j] of d.j||[])B.judge(u,ix,j);if(d.st)B.stat(u,d.st)}
function bandStat(u,d){const B=BAND();if(!B||!MP.inSong||!MP.hw[u])return;B.stat(u,{streak:d.streak,score:d.score})}
function bandClear(){const B=BAND();if(B){B.onJudge=null;try{B.clear()}catch(e){}}MP.hw={};MP.hwq={};jq=[]}

/* band songs: Esc opens the vote menu (pause, restart, leave). Pause and restart need every player's yes */
addEventListener('keydown',e=>{
  if(!MP.inSong)return;
  const esc=!$('#mpEsc').hidden,paused=K.state==='pause';
  if(e.code==='Escape'){e.preventDefault();e.stopImmediatePropagation();if(e.repeat)return;
    if(paused){vote('resume');return}$('#mpEsc').hidden=esc;return}
  if(esc||paused){const k={KeyP:'pause',KeyR:'restart'}[e.code];if(k&&!e.repeat){e.preventDefault();e.stopImmediatePropagation();vote(paused&&k==='pause'?'resume':k);$('#mpEsc').hidden=true;return}
    if(e.code==='KeyL'&&!e.repeat){e.preventDefault();e.stopImmediatePropagation();leaveSong();return}}
  if(e.code==='KeyR'){e.stopImmediatePropagation()}
  /* battle: Shift sends a stocked attack (Boost otherwise) */
  if(MP.mode==='battle'&&(e.code==='ShiftLeft'||e.code==='ShiftRight')&&MP.atk>0&&K.state==='play'){e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)atkFire()}
},true);
$('#mpVP').onclick=()=>{vote('pause');$('#mpEsc').hidden=true};$('#mpVR').onclick=()=>{vote('restart');$('#mpEsc').hidden=true};
$('#mpVL').onclick=()=>leaveSong();$('#mpVX').onclick=()=>{$('#mpEsc').hidden=true};
/* pause menu during a band song: resume and restart become votes, quit leaves the song, difficulty is locked */
for(const [id,f] of [['#resume',()=>vote('resume')],['#restart',()=>vote('restart')],['#quit',()=>leaveSong()]])
  $(id).addEventListener('click',e=>{if(!MP.inSong)return;e.stopImmediatePropagation();e.preventDefault();f()},true);
function leaveSong(){$('#mpEsc').hidden=true;if(!MP.inSong)return;K.finish(true)}

/* ---------- votes ---------- */
MP.votes={};
const VOTEN={pause:'Pause',resume:'Resume',restart:'Restart'};
function vote(kind){if(!MP.inSong||!acts.vote)return;if(kind==='pause'&&K.state==='pause')kind='resume';if(kind==='resume'&&K.state!=='pause')return;
  let v=MP.votes[kind];if(!v||now()-v.t>20000)v=MP.votes[kind]={id:Math.random().toString(36).slice(2,8),by:{},t:now()};
  v.by[MP.selfUser]=1;(MP.myVotes=MP.myVotes||{})[kind]=1;acts.vote.send({r:songRound,kind,id:v.id});voteDraw();voteCheck(kind)}
function voteIn(d,u){if(!MP.inSong||!d||d.r!==songRound||!VOTEN[d.kind])return;let v=MP.votes[d.kind];
  if(!v||(v.id!==d.id&&now()-v.t>20000)||(v.id!==d.id&&d.id<v.id))v=MP.votes[d.kind]={id:d.id,by:Object.assign({},v&&v.id===d.id?v.by:{}),t:now()};
  if(v.id!==d.id)return;const had=MP.myVotes&&MP.myVotes[d.kind];v.by[u]=1;if(had&&!v.by[MP.selfUser])vote(d.kind);voteDraw();voteCheck(d.kind);
  if(BOT)setTimeout(()=>{if(!MP.votes[d.kind]?.by[MP.selfUser])vote(d.kind)},700)}
function voteNeed(){return Object.keys(players()).length}
async function voteCheck(kind){const v=MP.votes[kind];if(!MP.host||!v||Object.keys(v.by).length<voteNeed())return;
  delete MP.votes[kind];voteDraw();const L=lobby.get();
  if(kind==='pause')await lobby.set({...L,pz:{id:v.id,at:now()+350}});
  else if(kind==='resume')await lobby.set({...L,rz:{id:v.id,at:now()+350+cdMs()}});
  else if(kind==='restart')await lobby.set({...L,startAt:now()+4000,rs:(L.rs||0)+1,pz:null,rz:null});
  onLobby(lobby.get())}
function voteDraw(){const el=$('#mpVote');const vs=Object.entries(MP.votes||{}).filter(([k,v])=>now()-v.t<20000);
  if(!MP.inSong||!vs.length){el.hidden=true;pzDraw();return}const n=voteNeed();
  el.innerHTML=vs.map(([k,v])=>{const c=Object.keys(v.by).length,mine=v.by[MP.selfUser];return `<div><b>${VOTEN[k]}?</b> ${c}/${n} agree <span class="k">${mine?'you voted yes':k==='resume'?'press Esc to agree':'press Esc, then '+(k==='pause'?'P':'R')+' to agree'}</span></div>`}).join('');el.hidden=false;pzDraw()}
setInterval(()=>{if(MP.inSong&&Object.keys(MP.votes||{}).length){for(const [k,v] of Object.entries(MP.votes))if(now()-v.t>20000)delete MP.votes[k];voteDraw()}},1000);
/* synced pause: everyone suspends at the same wall time; resume counts in together and starts at the same wall time */
const cdMs=()=>{let b=60/((K.A&&K.A.bpm)||120);while(b<.42)b*=2;while(b>.9)b/=2;return 3*b*1000};
function pzCheck(L){
  if(L.pz&&L.pz.id!==MP.pzSeen){MP.pzSeen=L.pz.id;const at=L.pz.at-(MP.host?0:MP.off);
    setTimeout(()=>{if(!MP.inSong||K.state!=='play')return;$('#mpEsc').hidden=true;MP.vPause=true;try{K.pause()}finally{MP.vPause=false}pzDraw()},Math.max(0,at-now()))}
  if(L.rz&&L.rz.id!==MP.rzSeen){MP.rzSeen=L.rz.id;const at=L.rz.at-(MP.host?0:MP.off)-cdMs();
    setTimeout(()=>{if(MP.inSong&&K.state==='pause')K.resume()},Math.max(0,at-now()))}}
function pzDraw(){const el=$('#mpPz');if(!MP.inSong||K.state!=='pause'){el.hidden=true;$('#pDiffs')&&($('#pDiffs').style.display='');return}
  $('#pDiffs')&&($('#pDiffs').style.display='none');const v=MP.votes.resume,n=voteNeed(),c=v?Object.keys(v.by).length:0;
  el.innerHTML=`<b>Band paused.</b> Resume when everyone agrees: ${c}/${n}${v&&v.by[MP.selfUser]?' (you voted yes)':''}. Restart is a vote too; Quit leaves only you.`;el.hidden=false}
function restartLocal(){MP.rsSeen=lobby.get()?.rs;bandFlush();bandClear();modeStop();try{K.stopSong()}catch(e){}MP.inSong=false;MP.restarting=true;MP.votes={};voteDraw();toast('Restarting the song for the band…')}

/* ---------- co-op trade-off: 4-bar phrases rotate between players ---------- */
function phrases(){const b=K.A&&K.A.beats||[],out=[];if(b.length>20){for(let i=0;i<b.length;i+=16)out.push(+b[i].toFixed(3))}else{for(let t=0;t<(K.A?.dur||300);t+=8)out.push(t)}return out}
function phraseOf(L,t){const ph=L.phr&&L.phr.length?L.phr:[0];let lo=0,hi=ph.length-1;if(t<ph[0])return 0;while(lo<hi){const m=(lo+hi+1)>>1;if(ph[m]<=t)lo=m;else hi=m-1}return lo}
function ownerOf(L,t){const o=L.order||[];return o.length?o[phraseOf(L,t)%o.length]:MP.selfUser}
function tradeChart(ch,L){if(!(L.order||[]).includes(MP.selfUser))return ch;const c={...ch,notes:ch.notes.filter(n=>ownerOf(L,n.t)===MP.selfUser)};return c}
/* ---------- battle: attacks ---------- */
const ATKS={mines:'MINES',flip:'FLIP',fog:'FOG',rush:'RUSH',doubles:'DOUBLES'};
function atkFire(){if(MP.atk<=0||!K.G)return;const ps=players(),others=Object.keys(ps).filter(u=>u!==MP.selfUser);if(!others.length)return;
  others.sort((a,b)=>(MP.live[b]?.score||0)-(MP.live[a]?.score||0));const to=others[0],keys=Object.keys(ATKS),kind=keys[Math.floor(Math.random()*keys.length)];
  MP.atk--;MP.atkS++;acts.atk.send({r:songRound,to,kind});K.G.sting={txt:ATKS[kind]+' SENT',life:1}}
function atkApply(kind,from){const G=K.G;if(!G||K.state!=='play')return;MP.atkR++;const t=K.songTime(),L=K.chart.lanes,name=players()[from]?.name||'Rival';
  G.sting={txt:ATKS[kind]+' FROM '+name.toUpperCase(),life:1.2};
  const win=(a,b)=>G.notes.filter(n=>!n.st&&n.t>t+a&&n.t<t+b);
  if(kind==='mines'){const ns=win(1.6,7.5),busy=x=>ns.some(n=>Math.abs(n.t-x.t)<.12&&n.lanes.includes(x.l));let k=0;
    for(let x=t+1.8;x<t+7.5&&k<10;x+=.35+Math.random()*.4){const m={t:x,l:Math.floor(Math.random()*L),st:0};if(!busy(m)){G.mines.push(m);k++}}}
  else if(kind==='flip'){for(const n of win(1.6,9.6))n.lanes=n.lanes.map(l=>L-1-l).sort((a,b)=>a-b)}
  else if(kind==='doubles'&&!K.chart.drums){for(const n of win(1.6,8.6))if(n.lanes.length===1){const l=n.lanes[0];n.lanes=[l,l+1<L?l+1:l-1].sort((a,b)=>a-b)}}
  else if(kind==='doubles'){atkApply('mines',from);MP.atkR--}
  else if(kind==='fog'){const c=K.S.cover||0;K.S.cover=Math.max(c,55);setTimeout(()=>{K.S.cover=c},8000)}
  else if(kind==='rush'){const v=K.S.vis;K.S.vis=Math.max(450,Math.round(v*.6));setTimeout(()=>{K.S.vis=v},8000)}}
let modeIv=0,lastPh=-1;
function modeStart(L){modeStop();lastPh=-1;
  modeIv=setInterval(()=>{if(!MP.inSong||!K.G||K.state!=='play')return;const t=K.songTime();
    if(MP.mode==='trade'){const p=phraseOf(L,t+1.2);if(p!==lastPh){lastPh=p;const o=ownerOf(L,t+1.2),nm=players()[o]?.name||'Partner';
      if(K.G.notes.some(n=>n.t>t))K.G.sting={txt:o===MP.selfUser?'YOUR PHRASE':nm.toUpperCase()+"'S PHRASE",life:1}}}
    if(BOT&&MP.mode==='battle'&&MP.atk>0&&Math.random()<.02)atkFire()},100)}
function modeStop(){clearInterval(modeIv);modeIv=0}
/* attacks are earned in battle: every 30-note streak, up to 2 stocked */
function atkEarn(st){if(MP.mode!=='battle'||!st||!st.streak||st.streak%30||!K.G)return;if(MP.atk<2){MP.atk++;K.G.sting={txt:'ATTACK READY · SHIFT',life:1}}}

/* ---------- post-song report (sent with results so bandmates can inspect it) ---------- */
function report(){const G=K.G;if(!G)return null;const N=G.notes.length||1,o=G.offs||[],med=o.length?[...o].sort((a,b)=>a-b)[o.length>>1]:0,bins=new Array(27).fill(0);
  for(const x of o)bins[Math.max(0,Math.min(26,Math.floor((x+135)/10)))]++;
  let sec=[];try{const ss=K.sections()||[];for(const s of ss){const ns=G.notes.filter(n=>n.t>=s.t0-.05&&n.t<s.t1-.05);if(ns.length&&ns.some(n=>n.st))sec.push([s.label,+(ns.reduce((q,n)=>q+(n.j?({critical:1,perfect:.9,great:.6,ok:.25}[n.j]||0):0),0)/ns.length).toFixed(3)])}}catch(e){}
  return {j:{...G.j},n:N,best:G.best,over:G.over||0,mines:G.mineHits||0,fast:o.filter(x=>x<-22).length,slow:o.filter(x=>x>22).length,med:Math.round(med),hist:bins,sec,boost:G.surges||0,atkS:MP.atkS||0,atkR:MP.atkR||0,mode:MP.mode}}
function drawDet(){const el=$('#mpDet');if(!el)return;const u=MP.resSel,r=MP.res[u],p=players()[u];if(!r||!r.rep){el.hidden=true;return}const R=r.rep,J=R.j,JK=['critical','perfect','great','ok','miss'],
  JC={critical:'#ffffff',perfect:'#7ff6ff',great:'#9dff7a',ok:'#f2c200',miss:'#ff5a72'},JN={critical:'CRITICAL',perfect:'PERFECT',great:'GREAT',ok:'GOOD',miss:'MISS'},mx=Math.max(1,...JK.map(k=>J[k]||0)),hm=Math.max(1,...R.hist);
  el.innerHTML=`<div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap"><b>${esc(r.name||p?.name||'Player')}</b><span class="note">${esc(r.part)} · ${esc(r.diff)} · rank ${esc(r.rank)} · max combo ${R.best}</span></div>`+
    JK.map(k=>`<div class="jl"><span style="color:${JC[k]}">${JN[k]}</span><div><i style="width:${((J[k]||0)/mx*100).toFixed(1)}%;background:${JC[k]}"></i></div><b>${J[k]||0}</b></div>`).join('')+
    `<div class="hg">${R.hist.map((b,i)=>`<i style="height:${(b/hm*100).toFixed(0)}%;background:${Math.abs(i*10-130)<=22?'#fff':Math.abs(i*10-130)<=45?'#7ff6ff':Math.abs(i*10-130)<=90?'#9dff7a':'#f2c200'}"></i>`).join('')}</div>
    <div class="note" style="display:flex;justify-content:space-between"><span>FAST −135 ms</span><span>0</span><span>+135 ms SLOW</span></div>
    <div class="fs" style="margin:6px 0"><span>FAST ${R.fast}</span><span>SLOW ${R.slow}</span><span>MEDIAN ${R.med>0?'+':''}${R.med} ms</span>${R.over?`<span>OVERHIT ${R.over}</span>`:''}${R.mines?`<span>MINES HIT ${R.mines}</span>`:''}${R.boost?`<span>BOOST ×${R.boost}</span>`:''}${R.mode==='battle'?`<span>ATTACKS sent ${R.atkS} · taken ${R.atkR}</span>`:''}</div>
    ${R.sec.length?`<div class="sec">${R.sec.map(([l,a])=>`<span>${esc(l)} <b style="color:${a>=.95?'#7ff6ff':a<.7?'#ff5a72':'#e8edf2'}">${(a*100).toFixed(1)}</b></span>`).join('')}</div>`:''}`;el.hidden=false}

function backToLobby(){$('#mpRes').hidden=true;$('#results .row').hidden=false;K.state=K.chart?'ready':'idle';K.G=null;K.hud();setMe({status:MP.myChart||MP.host?'ready':'joined'});openLobby()}
for(const id of ['#again','#menu'])$(id).addEventListener('click',e=>{if(MP.active){e.stopImmediatePropagation();backToLobby()}},true);
addEventListener('keydown',e=>{if(MP.active&&K.state==='done'&&e.code==='KeyR')e.stopImmediatePropagation()},true);

/* ---------- lobby rendering ---------- */
function render(){
  const on=MP.active;$('#mpOff').hidden=on;$('#mpOn').hidden=!on;
  $('#mpBar').hidden=!on;$('#mpEntry').hidden=on;
  if(on)$('#mpBarT').textContent=`In band room ${MP.code}`+(MP.host?' (host)':'');
  if(!on||!me)return;
  if($('#mpCode').textContent!==MP.code)$('#mpCode').textContent=MP.code; // rewriting it would drop the selection
  const L=lobby.get()||{},ps=players(),mine=me.get();
  $('#mpHostRow').hidden=!MP.host;$('#mpMode').value=L.mode||'band';$('#mpMode').disabled=!MP.host;$('#mpModeN').textContent=MODEN[L.mode||'band'];
  $('#mpSong').innerHTML=L.song?`Song: <b>${esc(L.song.name)}</b>`+(MP.host?'':' · sent by the host'):MP.host?'Pick a song on the main menu (tab or AI split), then share it here.':'Waiting for the host to pick a song.';
  const parts=L.parts||[];const sel=$('#mpPart');const k=parts.map(p=>p.id).join();
  if(sel.dataset.k!==k){sel.innerHTML=parts.length?parts.map(p=>`<option value="${esc(p.id)}">${esc(p.label)}</option>`).join(''):'<option value="">No song yet</option>';sel.dataset.k=k}
  if(mine.part)sel.value=mine.part;sel.disabled=!parts.length;$('#mpDiff').value=mine.diff||'medium';
  const lab=id=>(parts.find(p=>p.id===id)||{}).label||'–';
  const stl={host:'ready',ready:'ready',loading:'loading',error:'err',playing:'loading',done:'ready'};
  const stt={host:'host',ready:'ready',loading:'loading',error:'problem',playing:'playing',done:'finished',joined:'joined'};
  $('#mpList').innerHTML='<span class="h">Player</span><span class="h">Part</span><span class="h">Difficulty</span><span class="h">Status</span>'+
    Object.entries(ps).map(([u,p])=>`<span>${esc(p.name)}${u===MP.selfUser?' (you)':''}${p.host?' ★':''}</span><span>${esc(lab(p.part))}</span><span>${esc(p.diff)}</span><span class="st ${stl[p.status]||''}">${stt[p.status]||esc(p.status)}</span>`).join('');
  $('#mpShare').disabled=!K.A||(!!K.splitRun&&!K.A.qsplit)||!!K.aiRun;$('#mpShare').textContent=L.song&&K.song&&L.song.name===K.song.name?'Re-share current song':'Share current song';
  $('#mpStart').hidden=!MP.host;$('#mpStart').disabled=!L.song||!allReady()||Object.keys(ps).length<1;
}
setInterval(()=>{if(MP.active&&!$('#mpP').hidden)render()},1000);

/* keep the original mp3 bytes (any load path: file, drop, library) so the host can share them */
MP.onLoad=(buf,name)=>{MP._raw=buf instanceof ArrayBuffer&&buf.byteLength?{name,bytes:buf.slice(0)}:null};
Object.defineProperty(MP,'songRaw',{get:()=>MP._raw&&K.song&&MP._raw.name===K.song.name?MP._raw.bytes:null});

/* ---------- offline practice: bots are separate hidden app windows on a local relay ---------- */
if(APPB&&!BOT){$('#mpOffline').hidden=false;
  $('#mpBots').onclick=async()=>{if(MP.active)return;msg('Starting the local matchmaking relay…');
    try{const {url}=await APPB.offline();const code=genCode();await connect(code,true,[url]);
      const n=+$('#mpBotN').value,sk=+$('#mpBotS').value;await APPB.startBots({code,url,n,skill:sk});
      msg(`Waiting for ${n} bot${n>1?'s':''} to join. Then pick a song and share it.`)}
    catch(e){console.error(e);msg('Could not start offline practice: '+e.message)}}}
const gauss=()=>{let u=0,v=0;while(!u)u=Math.random();while(!v)v=Math.random();return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*v)};
function botPlay(){
  const sk=BOT.skill,sigma=.012+(1-sk)*.09,bias=(Math.random()-.5)*.02;
  const id=setInterval(()=>{
    if(!MP.inSong||K.state!=='play'||!K.G){if(!MP.inSong)clearInterval(id);return}
    const t=K.songTime(),ns=K.G.notes;
    for(let i=K.G.next;i<ns.length;i++){const n=ns[i];if(n.t>t+.25)break;if(n.st||n.__b)continue;
      if(n.__bt===undefined)n.__bt=Math.random()<sk?n.t+bias+gauss()*sigma:null;
      if(n.__bt===null){n.__b=1;continue}
      if(t>=n.__bt){n.__b=1;const ts=performance.now();
        if(K.chart.drums)K.drumHit(ts,n.lanes[0]);
        else{for(const l of n.lanes)K.held.add(l);for(const l of n.lanes)K.strum(ts,l);
          const hold=n.len>0?n.len*(Math.random()<sk?1:.5)*1000:40;setTimeout(()=>{for(const l of n.lanes)K.held.delete(l)},hold)}}}
  },4);
}
if(BOT){
  const orig=MP.onFinish;
  setTimeout(()=>{$('#mpName').value=BOT.name;connect(BOT.code,false,RELAYS);setMe&&0},300);
  const iv=setInterval(()=>{if(me){setMe({diff:BOT.diff});clearInterval(iv)}},200);
  setInterval(()=>{if(MP.inSong&&!MP.__botOn){MP.__botOn=true;botPlay()}if(!MP.inSong)MP.__botOn=false},100);
}
};
