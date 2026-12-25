const $=s=>document.querySelector(s);
const LANES=[
  {k:'A',code:'KeyA',c:'#ef5b4c'},{k:'S',code:'KeyS',c:'#f39237'},{k:'D',code:'KeyD',c:'#f2c94c'},
  {k:'F',code:'KeyF',c:'#3fb6a8'},{k:'G',code:'KeyG',c:'#5b8def'},{k:'H',code:'KeyH',c:'#e43fd0'}];
const DIFF={
  easy:  {lanes:4,sub:1,gap:1,nps:1.2,chord:0,  chord3:0,  sus:2,  cg:.9},
  medium:{lanes:5,sub:2,gap:1,nps:1.7,chord:.05,chord3:0,  sus:1.5,cg:.45},
  hard:  {lanes:6,sub:4,gap:1,nps:2.4,chord:.12,chord3:0,  sus:1.25,cg:.3},
  expert:{lanes:6,sub:4,gap:1,nps:5.2,chord:.16,chord3:.04,sus:1,  cg:.24}};
const WIN={critical:.022,perfect:.045,great:.09,ok:.135};
const BASE={critical:55,perfect:50,great:40,ok:25};
const JW={critical:1,perfect:.9,great:.6,ok:.25,miss:0},JK=['critical','perfect','great','ok','miss'];
const JL={critical:'CRITICAL',perfect:'PERFECT',great:'GREAT',ok:'GOOD',miss:'MISS'};
const JCOL={critical:'#7ff6ff',perfect:'#f2c94c',great:'#3fb6a8',ok:'#f39237',miss:'#ef5b4c'};
const RANKS=[[.95,'S'],[.9,'A'],[.8,'B'],[.7,'C'],[.6,'D'],[.5,'E'],[0,'F']];
const rankOf=(acc,fc,failed)=>failed?'F':acc>=.99&&fc?'S+':RANKS.find(r=>acc>=r[0])[1];
const LEAD=2.4;
const GMIN=.3;

let S={splitPart:'auto',aiPart:'mh',diff:'medium',speed:1.1,lat:0,layout:'sdfjkl',mode:'tap',focus:'guitar',inst:'guitar',tabPart:'best',splitM:'auto',nudge:0,best:{}};
try{Object.assign(S,JSON.parse(localStorage.getItem('kh-settings')||'{}'))}catch(e){}
S.mode='tap';if(!(S.sv>=4)){if(S.focus!=='tab')S.focus='split';S.sv=4}
if(!(S.sv>=5)){S.splitPart='auto';S.sv=5}
if(S.splitM!=='quick')S.splitM='auto'; // the slow "best" splitter is gone; its saved splits still load
if(!['auto','melody','vocals','bass'].includes(S.splitPart))S.splitPart='auto';
if(!S.vis)S.vis=Math.max(500,Math.min(3000,Math.round(1900/(S.speed||1.1)/50)*50)); // tap frets is the default from v11 on; switch once for older saved settings
/* loudness normalisation: measure the loud parts of the track (95th percentile of 400 ms RMS) and bring them to about -18 dBFS RMS,
   so a brickwalled master doesn't blast and a quiet one isn't lost. Never boosts more than 2x. */
function loudNorm(b){try{const d=b.getChannelData(0),d2=b.numberOfChannels>1?b.getChannelData(1):d,w=Math.round(b.sampleRate*.4),rs=[];
  for(let i=0;i+w<=d.length;i+=w){let s=0;for(let j=i;j<i+w;j+=4){const x=(d[j]+d2[j])*.5;s+=x*x}rs.push(Math.sqrt(s/(w/4)))}rs.sort((a,b)=>a-b);const p95=rs[Math.floor(rs.length*.95)]||.1;
  return Math.max(.12,Math.min(2,.126/p95))}catch(e){return 1}}
const volC=v=>{v=(v==null?100:v)/100;return v*v};
function applyVol(){const ids=[['vm','vmO'],['vs','vsO'],['pVm','pVmO'],['pVs','pVsO']];
  for(const [i,o] of ids){const e=document.getElementById(i);if(!e)continue;const k=i.toLowerCase().endsWith('vm')?'vm':'vs',v=S[k]==null?100:S[k];e.value=v;document.getElementById(o).textContent=' '+v+'%'}
  if(ctx&&gainN)gainN.gain.setTargetAtTime(.9*volC(S.vm)*((typeof song!=='undefined'&&song&&song.norm)||1),ctx.currentTime,.02);
  if(ctx&&sfxBus)sfxBus.gain.setTargetAtTime(.5*volC(S.vs),ctx.currentTime,.02)}
const save=()=>{try{localStorage.setItem('kh-settings',JSON.stringify(S))}catch(e){}};

