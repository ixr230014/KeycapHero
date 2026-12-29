/* ---------- effects ---------- */
// bandmates (online play): their charts and judgements arrive through window.__kh.band, drawn as small highways right of ours
const BAND={p:[],onJudge:null};
// VS CPU: offline opponents on the band highways. Each CPU plays another part when the AI split has one, else the same chart.
const CPUSK={rookie:{p:.83,sd:.042,nm:'Rookie'},pro:{p:.93,sd:.027,nm:'Pro'},ace:{p:.985,sd:.013,nm:'Ace'}},PARTNM={vocals:'Vocals',melody:'Guitars',bass:'Bass',mix:'Full mix',mh:'Harmony + Melody',drums:'Drums'};
function cpuCharts(n){const out=[],dk=chart.diff,sp=chart.focus&&String(chart.focus).startsWith('split')?(A.split||A.qsplit):null,mine=chart.drums?'drums':S.splitPart;
  if(sp&&sp.parts){const cand=[...sp.parts,...(sp.ev&&sp.ev.bass&&sp.ev.bass.length?['bass']:[])].filter((q,i,a)=>q!==mine&&q!=='mh'&&q!=='mb'&&a.indexOf(q)===i);if(!chart.drums&&sp.ev&&sp.ev.drums&&sp.ev.drums.length)cand.splice(1,0,'drums');
    for(const q of cand){if(out.length>=n)break;try{let c;if(q==='drums'){const si=S.inst;S.inst='drums';try{c=splitChart(dk,sp)}finally{S.inst=si}}else{const si=S.inst;S.inst='guitar';try{c=splitChart(dk,sp,q)}finally{S.inst=si}}
      if(c&&c.notes&&c.notes.length>20)out.push({part:(PARTNM[q]||q),c})}catch(e){console.warn('cpu chart',q,e)}}}
  while(out.length<n)out.push({part:chart.drums?'Drums':'Same part',c:chart});return out}
function cpuSetup(){BAND.p=BAND.p.filter(p=>!p.cpu);const n=+S.vs||0;if(!n||BAND.mp||!chart||!G||G.practice)return;
  const sks=S.vsk==='mixed'?['rookie','pro','ace']:[S.vsk||'pro',S.vsk||'pro',S.vsk||'pro'],names=['Axel','Juno','Riff'],cs=cpuCharts(n),dk=chart.diff;
  cs.forEach((o,i)=>{const sk=CPUSK[sks[i%3]],ns=o.c.notes.filter(q=>q.t>=G.sk).map(q=>({t:q.t,lanes:q.lanes,len:q.len||0}));
    const p={id:'cpu'+i,cpu:true,sk,name:'CPU '+names[i],part:o.part+' · '+dk[0].toUpperCase()+dk.slice(1)+' · '+sk.nm,lanes:o.c.lanes,notes:ns,fl:[0,0,0,0,0,0],mf:0,streak:0,score:0,mult:1,hit:0,miss:0,nx:0,cx:0,best:0,slump:0};
    // decide each note in advance: denser passages and a recent miss lower the hit chance; timing error ~ normal
    let prev=-9;for(let k=0;k<ns.length;k++){const q=ns[k];let c=0;for(let m=k;m>=0&&ns[m].t>q.t-1;m--)c++;for(let m=k+1;m<ns.length&&ns[m].t<q.t+1;m++)c++;
      const nps=c/2,pe=Math.max(.4,sk.p-(1-sk.p)*Math.max(0,nps-4)*.12)*(q.lanes.length>2?.97:1)*(q.t-prev<1.2&&p.slump?.94:1);const hit=Math.random()<pe;
      let g=0;for(let z=0;z<3;z++)g+=Math.random();g=(g-1.5)*2*sk.sd;q.cd=hit?Math.max(-WIN.ok*.95,Math.min(WIN.ok*.95,g)):WIN.ok+.01;q.ch=hit;if(!hit){prev=q.t;p.slump=1}else if(q.t-prev>1.5)p.slump=0}
    p.slump=0;BAND.p.push(p)})}
function cpuTick(t){if(!BAND.p.length||G.practice)return;for(const p of BAND.p){if(!p.cpu)continue;const ns=p.notes;
  while(p.cx<ns.length&&t>=ns[p.cx].t+ns[p.cx].cd){const q=ns[p.cx];p.cx++;if(q.ch){const d=Math.abs(q.cd),jj=d<=WIN.critical?'critical':d<=WIN.perfect?'perfect':d<=WIN.great?'great':'ok';
      p.streak++;p.best=Math.max(p.best,p.streak);p.mult=Math.min(4,1+Math.floor(p.streak/10));p.score+=BASE[jj]*Math.max(1,q.lanes.length)*p.mult+(q.len?25*q.lanes.length*p.mult*q.len/(chart.beat||.5):0);q.j=jj;p.hit++;for(const l of q.lanes)p.fl[l%6]=1}
    else{q.j='miss';p.miss++;p.mf=1;p.streak=0;p.mult=1}}
  p.score=Math.round(p.score)}}
function bandEmit(n,j){const f=BAND.onJudge;if(f)try{f(n.ix,j,n.lanes,{streak:G.streak,score:Math.round(G.score),mult:mult()})}catch(e){}}
function bandDraw(W,H){const b=geo&&geo.band;if(!b||!BAND.p.length)return;if(b.full){bandFull(W,H,b);return}const t=songTime(),lk=look(),top=geo.topY+34,bot=geo.hitY,hh=bot-top,dtf=DTF||.016;
  BAND.p.forEach((p,k)=>{const x=b.x0+k*(b.mw+10),w=b.mw,L=p.lanes||5,lw=w/L,gone=p.gone;h2.save();h2.globalAlpha=gone?.4:1;
    h2.fillStyle='rgba(6,7,9,.74)';h2.beginPath();h2.roundRect(x,top-30,w,hh+30+44,8);h2.fill();h2.strokeStyle=p.mf>0?`rgba(255,70,90,${.25+.6*p.mf})`:'rgba(255,255,255,.16)';h2.lineWidth=1+2*(p.mf||0);h2.stroke();
    h2.textBaseline='alphabetic';h2.textAlign='left';h2.font="700 12px Rubik,sans-serif";h2.fillStyle='#e8edf2';let nm=p.name||'Player';while(nm.length>2&&h2.measureText(nm).width>w-10)nm=nm.slice(0,-1);h2.fillText(nm,x+5,top-15);
    h2.font="10px 'Share Tech Mono',monospace";h2.fillStyle='rgba(232,237,242,.6)';let sub=p.part||'';while(sub.length>2&&h2.measureText(sub).width>w-10)sub=sub.slice(0,-1);h2.fillText(sub,x+5,top-4);
    h2.save();h2.beginPath();h2.rect(x,top,w,hh+6);h2.clip();
    for(let l=1;l<L;l++){h2.fillStyle='rgba(255,255,255,.08)';h2.fillRect(x+l*lw,top,1,hh)}
    const yOf=tt=>bot-(tt-t)/lk*hh,ns=p.notes;let i=p.nx||0;while(i<ns.length&&ns[i].t+(ns[i].len||0)<t-.6)i++;p.nx=i;
    for(;i<ns.length;i++){const n=ns[i];if(n.t>t+lk)break;const y=yOf(n.t);if(n.j&&n.j!=='miss'&&n.t<=t+.02){
        if(n.len&&n.t+n.len>t){for(const l of n.lanes){h2.fillStyle=LANES[l%6].c;h2.globalAlpha=(gone?.4:1)*.9;h2.fillRect(x+l*lw+lw*.36,yOf(n.t+n.len),lw*.28,bot-yOf(n.t+n.len))}h2.globalAlpha=gone?.4:1}continue}
      const miss=n.j==='miss',late=!n.j&&n.t<t-.15,a=miss?Math.max(0,1-(t-n.t)/.5):late?.55:1;if(a<=0)continue;
      for(const l of (n.lanes.length?n.lanes:[...Array(L).keys()])){const c=miss?'#5d5560':LANES[l%6].c;h2.globalAlpha=(gone?.4:1)*a;
        if(n.len){h2.fillStyle=c;h2.globalAlpha*=.55;h2.fillRect(x+l*lw+lw*.36,yOf(n.t+n.len),lw*.28,y-yOf(n.t+n.len));h2.globalAlpha=(gone?.4:1)*a}
        h2.fillStyle=c;h2.beginPath();h2.roundRect(x+l*lw+lw*.12,y-4,lw*.76,8,3);h2.fill();if(miss){h2.strokeStyle='rgba(255,70,90,.9)';h2.lineWidth=1.5;h2.stroke()}}
      h2.globalAlpha=gone?.4:1}
    h2.restore();
    for(let l=0;l<L;l++){const f=(p.fl&&p.fl[l])||0;h2.strokeStyle=LANES[l%6].c;h2.globalAlpha=(gone?.4:1)*(.55+.45*f);h2.lineWidth=1.5;h2.beginPath();h2.roundRect(x+l*lw+lw*.1,bot-5,lw*.8,10,3);h2.stroke();
      if(f>0){h2.fillStyle=LANES[l%6].c;h2.globalAlpha=(gone?.4:1)*f;h2.fill();h2.globalCompositeOperation='lighter';const g=h2.createLinearGradient(0,bot-40,0,bot);g.addColorStop(0,'rgba(255,255,255,0)');g.addColorStop(1,LANES[l%6].c);h2.fillStyle=g;h2.globalAlpha=(gone?.4:1)*.6*f;h2.fillRect(x+l*lw+lw*.1,bot-40,lw*.8,36);h2.globalCompositeOperation='source-over';p.fl[l]=Math.max(0,f-dtf*5)}}
    h2.globalAlpha=gone?.4:1;if(p.mf>0){h2.fillStyle=`rgba(255,60,80,${.55*p.mf})`;h2.fillRect(x+2,bot-1,w-4,3);p.mf=Math.max(0,p.mf-dtf*2.5)}
    h2.textAlign='left';h2.font="800 16px Rubik,sans-serif";h2.fillStyle='#ffffff';h2.fillText(String(p.streak||0),x+5,bot+24);h2.font="700 11px Rubik,sans-serif";h2.fillStyle=p.boost?'#7ff6ff':'#f2c94c';h2.textAlign='right';h2.fillText('×'+(p.mult||1),x+w-5,bot+23);
    h2.textAlign='left';h2.font="10px 'Share Tech Mono',monospace";h2.fillStyle='rgba(232,237,242,.7)';h2.fillText(gone?'LEFT':(p.score||0).toLocaleString(),x+5,bot+38);
    const tot=p.hit+p.miss;if(tot){h2.textAlign='right';h2.fillText(Math.round(100*p.hit/tot)+'%',x+w-5,bot+38)}
    h2.restore()})}
// Full band view: every bandmate gets a perspective highway the size of yours, effects-free, name plate under it
function bandFull(W,H,b){const t=songTime(),lk=look(),dtf=DTF||.016,hy=geo.hitY,ty=geo.topY;
  BAND.p.forEach((p,k)=>{const L=p.lanes||5,bw=b.mw,lw=bw/L,cx=b.x0+k*(bw+b.g)+bw/2,gone=p.gone,A0=gone?.4:1;
    const X=(l,sc)=>cx+(l-(L-1)/2)*lw*sc,top=pr(lk);h2.save();h2.globalAlpha=A0;
    h2.fillStyle='rgba(8,9,12,.82)';h2.beginPath();h2.moveTo(X(-.5,top.s),top.y);h2.lineTo(X(L-.5,top.s),top.y);h2.lineTo(X(L-.5,1),hy+10);h2.lineTo(X(-.5,1),hy+10);h2.closePath();h2.fill();
    h2.strokeStyle=p.mf>0?`rgba(255,70,90,${.35+.6*p.mf})`:'rgba(255,255,255,.28)';h2.lineWidth=1.5+2*(p.mf||0);h2.stroke();
    for(let l=1;l<L;l++){h2.strokeStyle='rgba(255,255,255,.08)';h2.lineWidth=1;h2.beginPath();h2.moveTo(X(l-.5,top.s),top.y);h2.lineTo(X(l-.5,1),hy+10);h2.stroke()}
    h2.save();h2.beginPath();h2.rect(X(-.5,1.3)-4,0,bw*1.3+8,hy+12);h2.clip();
    const ns=p.notes;let i=p.nx||0;while(i<ns.length&&ns[i].t+(ns[i].len||0)<t-.6)i++;p.nx=i;
    const vis=[];for(;i<ns.length;i++){const n=ns[i];if(n.t>t+lk)break;vis.push(n)}
    for(let q=vis.length-1;q>=0;q--){const n=vis[q],hit=n.j&&n.j!=='miss',miss=n.j==='miss',late=!n.j&&n.t<t-.15,dt=n.t-t;
      const ls=n.lanes.length?n.lanes:[...Array(L).keys()];
      if(n.len){const e=Math.min(lk,n.t+n.len-t),s0=Math.max(dt,0);if(e>s0&&!(miss&&t>n.t+.5)){const a=pr(s0),z=pr(e);for(const l of ls){const c=miss?'#5d5560':LANES[l%6].c;h2.fillStyle=c;h2.globalAlpha=A0*(hit?.9:.55);const wa=lw*.14*a.s,wz=lw*.14*z.s;h2.beginPath();h2.moveTo(X(l,a.s)-wa,a.y);h2.lineTo(X(l,a.s)+wa,a.y);h2.lineTo(X(l,z.s)+wz,z.y);h2.lineTo(X(l,z.s)-wz,z.y);h2.fill()}h2.globalAlpha=A0}}
      if(hit&&dt<=.02)continue;const al=miss?Math.max(0,1-(t-n.t)/.5):late?.55:1;if(al<=0)continue;const P=pr(Math.max(dt,-.2));
      for(const l of ls){const c=miss?'#5d5560':LANES[l%6].c,w=lw*.76*P.s,hh=Math.max(4,lw*.32*P.s);h2.globalAlpha=A0*al;h2.fillStyle=c;h2.beginPath();h2.roundRect(X(l,P.s)-w/2,P.y-hh/2,w,hh,hh*.35);h2.fill();
        h2.strokeStyle=miss?'rgba(255,70,90,.9)':'rgba(255,255,255,.45)';h2.lineWidth=miss?2:1;h2.stroke()}h2.globalAlpha=A0}
    h2.restore();
    for(let l=0;l<L;l++){const f=(p.fl&&p.fl[l])||0,w=lw*.8,c=LANES[l%6].c;h2.strokeStyle=c;h2.globalAlpha=A0*(.6+.4*f);h2.lineWidth=2;h2.beginPath();h2.roundRect(X(l,1)-w/2,hy-lw*.2,w,lw*.4,6);h2.stroke();
      if(f>0){h2.fillStyle=c;h2.globalAlpha=A0*f*.85;h2.fill();h2.globalCompositeOperation='lighter';const gr=h2.createLinearGradient(0,hy-lw*1.6,0,hy);gr.addColorStop(0,'rgba(255,255,255,0)');gr.addColorStop(1,c);h2.fillStyle=gr;h2.globalAlpha=A0*.55*f;h2.fillRect(X(l,1)-w/2,hy-lw*1.6,w,lw*1.6);h2.globalCompositeOperation='source-over';p.fl[l]=Math.max(0,f-dtf*5)}}
    h2.globalAlpha=A0;if(p.mf>0){h2.fillStyle=`rgba(255,60,80,${.6*p.mf})`;h2.fillRect(X(-.5,1),hy-2,bw,4);p.mf=Math.max(0,p.mf-dtf*2.5)}
    // name plate under the highway
    const py=hy+Math.max(22,lw*.3),pw=Math.min(bw,240),px=cx-pw/2;h2.fillStyle='rgba(6,7,9,.78)';h2.beginPath();h2.roundRect(px,py,pw,52,8);h2.fill();h2.strokeStyle='rgba(255,255,255,.18)';h2.lineWidth=1;h2.stroke();
    const fit=(tx,mw)=>{while(tx.length>2&&h2.measureText(tx).width>mw)tx=tx.slice(0,-1);return tx};
    h2.textBaseline='alphabetic';h2.textAlign='left';h2.font="700 14px Rubik,sans-serif";h2.fillStyle='#e8edf2';h2.fillText(fit(p.name||'Player',pw-70),px+8,py+18);
    h2.textAlign='right';h2.font="800 14px Rubik,sans-serif";h2.fillStyle='#ffffff';h2.fillText(String(p.streak||0),px+pw-34,py+18);h2.fillStyle=p.boost?'#7ff6ff':'#f2c94c';h2.fillText('×'+(p.mult||1),px+pw-8,py+18);
    h2.textAlign='left';h2.font="10px 'Share Tech Mono',monospace";h2.fillStyle='rgba(232,237,242,.65)';h2.fillText(fit(p.part||'',pw-16),px+8,py+32);
    h2.fillStyle='rgba(232,237,242,.85)';h2.font="11px 'Share Tech Mono',monospace";h2.fillText(gone?'LEFT':(p.score||0).toLocaleString(),px+8,py+46);const tot=p.hit+p.miss;if(tot){h2.textAlign='right';h2.fillText(Math.round(100*p.hit/tot)+'%',px+pw-8,py+46)}
    h2.restore()})}
// the local player's current part, shown under their highway
function myPart(t){if(!chart)return '';const f=String(chart.focus||''),dk=chart.diff?chart.diff[0].toUpperCase()+chart.diff.slice(1):'';let pt;
  if(chart.drums)pt='Drums';else if(f==='split auto'&&chart.plan&&A&&A.beats){const bt=A.beats;let lo=0,hi=bt.length-1;while(lo<hi){const m=(lo+hi+1)>>1;if(bt[m]<=t)lo=m;else hi=m-1}const w=Math.min(chart.plan.length-1,Math.max(0,Math.floor(lo/8)));pt='Harmony + Melody'}
  else if(f.startsWith('split ')){const q=f.slice(6);pt=PARTNM[q]||q}else if(f.startsWith('tab'))pt='Tab';else pt=f==='mix'?'Full mix':'Guitar';return pt+(dk?' · '+dk:'')}
function myPlate(W,H){if((!BAND.p.length&&!(G&&G.demo))||!geo)return;const t=songTime(),tx=(G&&G.demo?'CPU WATCH · '+(CPUSK[G.demo]?'Human '+CPUSK[G.demo].nm:'Perfect')+' · ':'YOU · ')+myPart(t);h2.save();h2.font="700 12px Rubik,sans-serif";const w=h2.measureText(tx).width+22,full=geo.band&&geo.band.full,y=full?geo.hitY+Math.max(22,geo.lw*.3):geo.hitY+46;
  h2.fillStyle='rgba(6,7,9,.78)';h2.beginPath();h2.roundRect(geo.cx-w/2,y,w,24,8);h2.fill();h2.strokeStyle='rgba(127,246,255,.45)';h2.lineWidth=1;h2.stroke();h2.fillStyle='#e9feff';h2.textAlign='center';h2.textBaseline='middle';h2.fillText(tx,geo.cx,y+12.5);h2.restore()}
let geo=null,HB=0,PXo=0,PYo=0,SDA=null,SDV=[.5,.5,.5,.5];
/* per-song visual seed: tempo, brightness, density, name hash */
function songSeed(){if(!A||SDA===A)return SDV;SDA=A;let h=2166136261;const nm=(song&&song.name)||'x';for(let i=0;i<nm.length;i++){h^=nm.charCodeAt(i);h=Math.imul(h,16777619)}const hh=(h>>>0)/4294967296;
  const mean=a=>{if(!a||!a.length)return 0;let s=0;for(let i=0;i<a.length;i+=7)s+=a[i];return s/Math.ceil(a.length/7)};
  const br=Math.min(1,mean(A.hiE)/(mean(A.rms)+1e-6)*.5),nps=chart&&A.dur?chart.notes.length/A.dur:3;
  SDV=[((A.bpm||120)*.0137+hh)%1,isFinite(br)?br:.5,Math.min(1,nps/8),hh];return SDV}
function burst(l,n){n=Math.round(n*(GQ()<0?.4:GQ()>0?2:1));for(let i=0;i<n;i++)spark(l,1+Math.random()*1.5)}
function spark(l,p){if(!geo||!G||G.sparks.length>(POT()?90:GQ()>0?700:320))return;const x=laneX(l,1),a=-Math.PI/2+(Math.random()-.5)*2.2,v=(120+Math.random()*260)*p;
  G.sparks.push({x,y:geo.hitY,vx:Math.cos(a)*v,vy:Math.sin(a)*v,life:1,c:LANES[l].c})}
function pop(txt,c,sub){if(G)G.pops=[{txt,c,sub:sub||'',life:1}]}


// Watch mode: the CPU plays your own chart on your highway. Perfect hits every note dead centre;
// the Human styles reuse the VS CPU skill model (denser passages and recent misses lower the hit chance, timing jitter).
let DEMO=false;
function demoSetup(){const k=S.demoSk||'perfect',sk=CPUSK[k];G.demo=k;G.gauge=mkGauge('nofail',G.notes.length);G.dx=0;G.dh=[];
  const ns=G.notes;let prev=-9,slump=0;
  for(let i=0;i<ns.length;i++){const q=ns[i];if(!sk){q.cd=0;q.ch=true;continue}
    let c=0;for(let m=i;m>=0&&ns[m].t>q.t-1;m--)c++;for(let m=i+1;m<ns.length&&ns[m].t<q.t+1;m++)c++;
    const pe=Math.max(.4,sk.p-(1-sk.p)*Math.max(0,c/2-4)*.12)*(q.lanes.length>2?.97:1)*(q.t-prev<1.2&&slump?.94:1),hit=Math.random()<pe;
    let g=0;for(let z=0;z<3;z++)g+=Math.random();g=(g-1.5)*2*sk.sd;q.cd=hit?Math.max(-WIN.ok*.95,Math.min(WIN.ok*.95,g)):WIN.ok+.01;q.ch=hit;
    if(!hit){prev=q.t;slump=1}else if(q.t-prev>1.5)slump=0}}
function demoTick(t){const ns=G.notes;
  G.dh=G.dh.filter(h=>{if(t>=h.u){held.delete(h.l);return false}return true});
  while(G.dx<ns.length&&t>=ns[G.dx].t+ns[G.dx].cd){const q=ns[G.dx];G.dx++;if(!q.ch||q.st)continue;
    for(const l of q.lanes){held.add(l);G.dh=G.dh.filter(h=>h.l!==l);G.dh.push({l,u:q.t+(q.len||0)+.08})}
    judgeHit(q,q.t+q.cd)}
  if(G.se>=50&&!G.son&&state==='play'&&typeof surgeGo==='function')surgeGo()}
