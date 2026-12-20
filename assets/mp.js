/* Keycap Hero: play together (peer to peer).
   Players' apps connect directly over WebRTC; a public Nostr relay only introduces them (room code).
   The host's app holds the song and its charts: it streams the mp3 to friends (memory only) and
   builds each friend's chart for the part and difficulty they pick. Hits are judged locally;
   only the start time and scores cross the network. */
window.__khMP=K=>{
'use strict';
const APP='keycap-hero/band-v1',MAXP=4,LIVE_HZ=5;
const q=new URLSearchParams(location.search);
const BOT=q.get('bot')?{i:+(q.get('bi')||0),code:q.get('bot'),name:q.get('bn')||'Bot',diff:q.get('bd')||'medium',skill:Math.max(.3,Math.min(1,+(q.get('bs')||.85)))}:null;
if(BOT)try{localStorage.setItem('kh-settings',JSON.stringify({gfx:'low',focus:'guitar',sv:4,mode:'tap',diff:BOT.diff,vm:0,vs:0}))}catch(e){}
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
#mpP h2{margin:0 0 4px}#mpP .code{font:800 44px/1 'Barlow Condensed',sans-serif;letter-spacing:.12em;color:var(--d)}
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
    <div class="pl" id="mpList"></div>
    <div class="grid2"><label class="note">Your part<select id="mpPart"></select></label><label class="note">Difficulty<select id="mpDiff">${DIFFS.map(d=>`<option value="${d}">${d[0].toUpperCase()+d.slice(1)}</option>`).join('')}</select></label></div>
    <div class="row" id="mpHostRow"><button id="mpShare">Share current song</button><button id="mpPick">Pick or prepare a song</button></div>
    <div class="row"><button id="mpStart" class="primary" disabled>Start</button><button id="mpLeave">Leave</button></div>
    <div class="note" id="mpMsg2"></div>
  </div>
</section>
<div id="mpLive" hidden></div><div id="mpToast" hidden></div>`);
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
$('#mpCopy').onclick=()=>{navigator.clipboard?.writeText(MP.code).then(()=>toast('Code copied'),()=>toast('Code: '+MP.code))};
$('#mpHost').onclick=()=>connect(genCode(),true);
$('#mpJoin').onclick=()=>{const c=$('#mpCodeIn').value.trim().toUpperCase();if(!/^[A-Z]{4}$/.test(c)){msg('Type the 4-letter room code.');return}connect(c,false)};
$('#mpCodeIn').addEventListener('keydown',e=>{if(e.key==='Enter')$('#mpJoin').click()});
$('#mpLeave').onclick=()=>leave();
$('#mpPart').onchange=()=>{setMe({part:$('#mpPart').value});requestChart()};
$('#mpDiff').onchange=()=>{setMe({diff:$('#mpDiff').value});requestChart()};
$('#mpShare').onclick=()=>shareSong();
$('#mpStart').onclick=()=>hostStart();

/* ---------- connection ---------- */
function myName(){const n=($('#mpName').value||'').trim().slice(0,16)||'Player';localStorage.setItem('kh-mp-name',n);return n}
async function connect(code,asHost,relays){
  if(room)return;K.getCtx()?.resume?.();
  if(!window.Trystero){msg('Networking library failed to load.');return}
  msg(asHost?'Opening a room…':'Looking for room '+code+'…');
  const cfg={appId:APP,identity:'none',maxUsers:MAXP,maxReceiveBytes:64*1024*1024,password:'kh-'+code};
  if(relays||RELAYS)cfg.relayConfig={urls:relays||RELAYS};MP.offline=!!relays;
  try{room=Trystero.joinRoom(cfg,'band-'+code)}catch(e){console.error(e);msg('Could not open the network: '+e.message);return}
  MP.room=room;MP.code=code;MP.active=true;MP.host=asHost;MP.guest=!asHost;leaving=false;
  room.onError(e=>{console.warn('[mp]',e.code,e.message);if(e.code==='room-full')msg('That room is full.');else if(e.code==='peer-connect-failed')msg('Could not connect directly to a player. Their network may block peer to peer links.')});
  const self=await room.getSelf();MP.selfUser=self.userId;MP.selfPeer=self.peerId;
  const init={name:myName(),part:'',diff:K.S.diff||'medium',status:asHost?'host':'joined',host:asHost};
  me=room.makeUserState('p',init);await me.set(init);
  lobby=room.makeState('lobby',null);
  acts.song=room.makeAction('song');
  acts.chart=room.makeAction('chart',{kind:'request'});
  acts.clk=room.makeAction('clk',{kind:'request'});
  acts.live=room.makeAction('live');
  acts.res=room.makeAction('res');
  acts.hw=room.makeAction('hw');acts.jd=room.makeAction('jd');
  me.onChange(()=>{render();if(MP.host)autoAssign()});
  lobby.onChange(v=>onLobby(v),{replay:true});
  acts.chart.onRequest((d)=>MP.host?hostChart(d):JSON.stringify({err:'not host'}));
  acts.clk.onRequest(()=>now());
  acts.live.onMessage((d,{userId})=>{MP.live[userId]=d;drawLive();bandStat(userId,d)});
  acts.hw.onMessage((d,{userId})=>{if(!MP.inSong||!d||d.r!==songRound)return;MP.hw[userId]=d.chart;bandSet();
    for(const x of (MP.hwq[userId]||[]))bandJudge(userId,x);delete MP.hwq[userId]});
  acts.jd.onMessage((d,{userId})=>{if(!MP.inSong||!d||d.r!==songRound)return;if(!MP.hw[userId]){(MP.hwq[userId]=MP.hwq[userId]||[]).push(d);return}bandJudge(userId,d)});
  acts.res.onMessage((d,{userId})=>{MP.res[userId]=d;drawRes()});
  acts.song.onReceive(({byteLength})=>byteLength<=64*1024*1024);
  acts.song.onReceiveProgress((p,{metadata})=>{if(!MP.host){setMe({status:'loading'});msg(`Receiving ${metadata?.name||'song'} ${Math.round(p*100)}%`)}});
  acts.song.onMessage((bytes,{metadata})=>{if(!MP.host)guestSong(bytes,metadata||{})});
  room.onUserJoin(({userId})=>{render();if(MP.host&&lobby.get()?.song){setTimeout(()=>sendSongTo(userId),300)}});
  room.onUserLeave(({userId})=>{delete MP.live[userId];render();drawLive();BAND()&&MP.hw[userId]&&BAND().stat(userId,{gone:true});
    const L=lobby.get();if(!MP.host&&L&&L.hostUser===userId){toast('The host left the band.',4000);leave(true)}});
  if(asHost)await lobby.set({hostUser:self.userId,hostPeer:self.peerId,phase:'lobby',song:null,parts:[],round:0,startAt:0});
  setTimeout(()=>{if(MP.active&&!asHost&&!lobby.get())msg('Still looking for room '+code+'. Check the code, or ask the host to keep the game open.')},12000);
  render();openLobby();
}
async function leave(silent){
  if(leaving)return;leaving=true;
  if(MP.inSong){K.stopSong();MP.inSong=false}
  bandClear();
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
  if(K.A.split&&!K.splitRun&&K.reelChart)P.push({id:'split:auto',label:K.SPARTS.auto||'Harmony + Melody',set:{focus:'split',inst:'guitar',splitPart:'auto'}});
  else if(K.A.qsplit&&K.reelChart)P.push({id:'split:auto',label:(K.SPARTS.auto||'Harmony + Melody')+' (quick split)',set:{focus:'split',inst:'guitar',splitPart:'auto'}});
  /* split parts: Harmony + Melody (auto reel), Bass, Drums only (genre-agnostic names, per Eli) */
  if(K.A.split&&!K.splitRun){if(K.A.split.parts.includes('bass'))P.push({id:'split:bass',label:K.SPARTS.bass||'Bass',set:{focus:'split',inst:'guitar',splitPart:'bass'}});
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
    if(K.trillify&&!ch.drums)K.trillify(ch);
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
async function shareSong(){
  if(!MP.host)return;if(!K.song||!K.A){msg('Load a song on the main menu first.');return}
  if((K.splitRun&&!K.A.qsplit)||K.aiRun){msg('Wait for the split to finish, then share.');return}
  const raw=MP.songRaw;if(!raw){msg('This song can\'t be shared. Load it from an mp3 file.');return}
  MP.parts=hostParts().map(p=>({id:p.id,label:p.label,set:p.set}));
  const L=lobby.get();const round=(L.round||0)+1;MP.round=round;MP.res={};
  await lobby.set({...L,phase:'lobby',round,song:{name:K.song.name,size:raw.byteLength,dur:K.A.dur},parts:MP.parts.map(({id,label})=>({id,label})),startAt:0});
  setMe({status:'ready'});autoAssign();
  msg('Sending the song to the band…');
  for(const uid of Object.keys(players()))if(uid!==MP.selfUser)sendSongTo(uid);
}
async function sendSongTo(uid){
  const L=lobby.get();const raw=MP.songRaw;if(!L?.song||!raw)return;
  try{await acts.song.send(raw.slice(0),{target:uid,metadata:{name:K.song.name,round:L.round}})}catch(e){console.warn('[mp] send failed',e);msg('Sending the song to a player failed: '+e.message)}
}
async function guestSong(bytes,meta){
  if(meta.round===songRound)return;songRound=meta.round;MP.myChart=null;
  setMe({status:'loading'});msg('Got the song. Getting it ready…');
  const buf=bytes instanceof ArrayBuffer?bytes:bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength);
  await K.loadBuffer(buf,String(meta.name||'Band song').slice(0,80));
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
  MP.res={};await lobby.set({...L,phase:'play',startAt:now()+4000});onLobby(lobby.get());
}
function onLobby(L){
  if(!L){render();return}
  if(L.parts?.length)autoAssign();
  if(!MP.host&&L.song&&$('#mpSong'))render();
  if(L.phase==='play'&&L.startAt&&!MP.inSong&&L.startAt+((L.song?.dur||0)*1000)>now()-0){beginSong(L)}
  render();
}
function beginSong(L){
  const mine=me.get();if(!MP.myChart||(!MP.host&&!['ready','done'].includes(mine.status)))return;
  const local=L.startAt-(MP.host?0:MP.off),delay=(local-now())/1000;
  if(delay<-1){toast('Missed the start of this song.');return}
  K.chart=MP.myChart;MP.inSong=true;MP.res={};MP.live={};escT=0;
  $('#mpP').hidden=true;for(const p of panels)$(p).hidden=true;
  setMe({status:'playing'});
  const c=K.getCtx();c.resume();MP.lastStartWall=local;
  K.start(c.currentTime+delay);
  if(K.G)MP.audioStartWall=now()+(K.G.t0-K.ctx.currentTime)*1000;
  songRound=L.round;bandStart();
  $('#mpLive').hidden=false;drawLive();
}
MP.gate=at=>{
  if(!MP.active)return false;
  if(typeof at==='number')return false;            // our own synced start
  if(MP.inSong)return true;                        // no restarts mid band song
  openLobby();toast(MP.host?'Start band songs from the lobby.':'The host starts the song.');return true;
};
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
  const d={...r,name:me.get().name,part:MP.myChart?.partLabel||'',diff:MP.myChart?.diff||''};
  MP.res[MP.selfUser]=d;acts.res.send(d);setMe({status:'done'});sendLive(true);
  $('#mpLive').hidden=true;$('#mpRes').hidden=false;$('#results .row').hidden=true;drawRes();
  if(BOT)setTimeout(backToLobby,2500);
};
function drawRes(){
  const el=$('#mpRes');if(el.hidden)return;
  const rows=Object.entries(players()).map(([u,p])=>({u,p,r:MP.res[u]}));
  rows.sort((a,b)=>(b.r?.score||0)-(a.r?.score||0));
  const total=rows.reduce((s,x)=>s+(x.r?.score||0),0);
  el.innerHTML=`<div class="rMeta">BAND TOTAL <b>${total.toLocaleString()}</b></div>`+rows.map(({u,p,r})=>`<div class="r"><span>${esc(p.name)}${u===MP.selfUser?' (you)':''}</span><span>${esc(r?r.part+' · '+r.diff:'still playing')}</span><b>${r?(r.acc*100).toFixed(1)+'%':''}</b><b>${r?r.score.toLocaleString():'…'}</b></div>`).join('')+
    `<div class="row"><button id="mpToLobby" class="primary">Back to band lobby</button></div>`;
  $('#mpToLobby').onclick=backToLobby;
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
  B.onJudge=(ix,j,lanes,st)=>{jq.push([ix,j]);jst=st};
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

/* Esc twice leaves a band song (pausing would desync you from the band) */
addEventListener('keydown',e=>{
  if(!MP.inSong)return;
  if(e.code==='Escape'){e.preventDefault();e.stopImmediatePropagation();const t=now();
    if(t-escT<2000){escT=0;K.finish(true)}else{escT=t;toast('Band songs can\'t pause. Press Esc again to leave this song.')}}
  if(e.code==='KeyR'){e.stopImmediatePropagation()}
},true);
function backToLobby(){$('#mpRes').hidden=true;$('#results .row').hidden=false;K.state=K.chart?'ready':'idle';K.G=null;K.hud();setMe({status:MP.myChart||MP.host?'ready':'joined'});openLobby()}
for(const id of ['#again','#menu'])$(id).addEventListener('click',e=>{if(MP.active){e.stopImmediatePropagation();backToLobby()}},true);
addEventListener('keydown',e=>{if(MP.active&&K.state==='done'&&e.code==='KeyR')e.stopImmediatePropagation()},true);

/* ---------- lobby rendering ---------- */
function render(){
  const on=MP.active;$('#mpOff').hidden=on;$('#mpOn').hidden=!on;
  $('#mpBar').hidden=!on;$('#mpEntry').hidden=on;
  if(on)$('#mpBarT').textContent=`In band room ${MP.code}`+(MP.host?' (host)':'');
  if(!on||!me)return;
  $('#mpCode').textContent=MP.code;
  const L=lobby.get()||{},ps=players(),mine=me.get();
  $('#mpHostRow').hidden=!MP.host;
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
