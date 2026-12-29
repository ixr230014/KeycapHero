function draw(t,now){if(hc.width!==Math.round(cw*hdp)||hc.height!==Math.round(ch*hdp)){hc.width=Math.round(cw*hdp);hc.height=Math.round(ch*hdp)}h2.setTransform(1,0,0,1,0,0);h2.clearRect(0,0,hc.width,hc.height);h2.setTransform(hdp,0,0,hdp,0,0);h2.globalAlpha=1;h2.globalCompositeOperation='source-over';draw0(t,now);h2.setTransform(hdp,0,0,hdp,0,0);try{hudClean(Math.min(.05,DTF||.016))}catch(e){console.warn('hud',e)}if(B3&&B3.post){try{B3.post(PD)}catch(e){console.warn(e);cv.style.opacity=1;B3=B3o=null}}else cv.style.opacity=1}
function draw0(t,now){
  const W=cw,H=ch;geo=mkGeo();const L=geo.L,dtf=Math.min(.05,Math.max(0,(now-lastNow)/1000));lastNow=now;T+=dtf;DTF=dtf;
  g2.setTransform(dpr,0,0,dpr,0,0);
  const live=state==='play'||state==='pause',playing=state==='play';
  const pot=POT();if(pot){fbuf.fill(0);tbuf.fill(128)}
  else if(playing)an.getByteFrequencyData(fbuf),an.getByteTimeDomainData(tbuf);
  else if(!live){fake+=.016;for(let i=0;i<fbuf.length;i++)fbuf[i]=Math.max(0,(150-i*.25)*(.55+.45*Math.sin(fake*2+i*.05)*Math.sin(fake*.7+i*.013)));for(let i=0;i<tbuf.length;i++)tbuf[i]=128+30*Math.sin(i*.02+fake*3)*Math.sin(i*.003+fake)}
  let bass=0,mid=0,hiE=0;for(let i=1;i<8;i++)bass+=fbuf[i];bass/=7*255;for(let i=8;i<90;i++)mid+=fbuf[i];mid/=82*255;for(let i=90;i<400;i++)hiE+=fbuf[i];hiE/=310*255;
  const energy=Math.min(1,bass*.5+mid*.8+hiE*.9);
  // intensity grows with streak and song progress
  const prog=live&&A?Math.max(0,Math.min(1,t/A.dur)):0,stk=G&&live?Math.min(1,G.streak/60):0;
  let I=.18;
  if(live&&G){const z=G.mu/100,ld=Math.min(1,muRel(t)/1.15),tgt=.08+.92*Math.pow(z,2.4)*(.3+.7*ld)+(G.son?.15:0)+.06*energy;G.Is=G.Is??.1;G.Is+=(Math.min(1,tgt)-G.Is)*Math.min(1,dtf*(tgt>G.Is?1.5:3));I=G.Is}if(RM.matches&&S.trip==='off')I*=.35;if(GQ()>0)I=Math.min(1,I*1.25+.12);if(pot)I=0;
  // evolving highway bend and slow parallax drift (both scale with intensity)
  HB=W*.015*(.2+.8*I)*(Math.sin(T*.17)*.7+Math.sin(T*.071+2)*.3)*(live?.5+.5*prog:.35);
  const SD=songSeed();PXo=(Math.sin(T*.11)+.6*Math.sin(T*.047+1.3))*(.35+.65*I);PYo=(Math.cos(T*.09+.5)+.5*Math.sin(T*.053))*(.35+.65*I);
  if(pot)HB=PXo=PYo=0;// potato: straight, still highway
  // beat pulse from the chart's beat grid
  const beats=live&&A?(chart&&chart.beats)||A.beats:null;let bp=0,bi=0;
  if(beats){let lo=0,hi=beats.length-1;while(lo<hi){const m=(lo+hi+1)>>1;if(beats[m]<=t)lo=m;else hi=m-1}bi=lo;const d=t-beats[lo];if(d>=0)bp=Math.exp(-d*9)*(lo%4===0?1:.6)}
  else bp=Math.exp(-((now/1000)%.476)*9)*.5;
  palStep(I,G&&live&&G.son,G&&G.secI,dtf);const hue=T*18+mid*120;WV=W*.004*I*I*(1+.3*bp);LB=.05*I*I;PD.bp=bp;PD.hue=hue;HVS=0;PD.hv=0;PD.rip=Math.min(1,(bp>.55&&I>.5?bp*(I-.4)*2.5:0));PD.hurt=0;PD.I=I;PUNCH*=Math.pow(.004,dtf);PD.punch=PUNCH;PD.hold=Math.min(1,HOLDS.reduce((a,b)=>a+b,0));
  const cyY=geo.topY+(geo.hitY-geo.topY)*.22;
  tripShow=0;
  if(B3){g2.clearRect(0,0,W,H);try{B3.frame({px:PXo,py:PYo,sd:songSeed(),gr:prog,dt:dtf,k:S.trip==='off'?Math.min(.3,I):S.trip==='always'?Math.max(.8,I):live?Math.max(.12,Math.min(1,I*1.1)):(!$('#optP').hidden||performance.now()<THPV?.5:.22),hue:hue+SD[3]*240+SD[1]*60,bass,hi:hiE,bp})}catch(e){console.warn(e);B3=B3o=null}}
  else if(pot){g2.fillStyle='#120f0d';g2.fillRect(0,0,W,H)}
  else{
  // ground with pulsing colour wash
  g2.clearRect(0,0,W,H);g2.globalAlpha=1-.8*tripShow;g2.fillStyle='#120f0d';g2.fillRect(0,0,W,H);g2.globalAlpha=1;
  let gr=g2.createRadialGradient(geo.cx,cyY,10,geo.cx,cyY,Math.max(W,H)*(.5+bass*.45+bp*.15*I));
  gr.addColorStop(0,hsl(hue+20,85,55,.14+bass*.4+bp*.25*I));gr.addColorStop(.55,hsl(hue+70,70,35,.06+bass*.12));gr.addColorStop(1,'rgba(18,15,13,0)');g2.fillStyle=gr;g2.fillRect(0,0,W,H);
  // keyboard-matrix spectrum, pulsing on the beat
  const cs=Math.max(26,Math.min(44,W/26)),cols=Math.ceil(W/cs),rows=Math.ceil(H/cs);
  for(let c=0;c<cols;c++){
    const d=Math.abs(c-(cols-1)/2)/(cols/2),bi2=Math.min(fbuf.length-1,Math.floor(2+Math.pow(d,1.6)*360)),v=fbuf[bi2]/255;
    const lit=Math.floor(v*v*rows*(.7+.4*I)),col=LANES[Math.min(4,Math.floor(d*5))].c;
    for(let r=0;r<rows;r++){const y=H-(r+1)*cs,on=r<lit;
      g2.fillStyle=on?rgba(col,Math.min(.85,(.16+.5*(1-r/rows)*v)*(.8+.6*I)+bp*.12)):`rgba(255,240,225,${.03+bp*.03*I})`;rr(c*cs+3,y+3,cs-6,cs-6,5);g2.fill()}}
  g2.globalCompositeOperation='lighter';
  // flow-field particles
  const lowq=GQ()<0,np=lowq?0:GQ()>0?PN:Math.floor(PN*(.12+.88*I)),sp=(40+260*energy)*(.4+I);
  for(let i=0;i<np;i++){const p=PART[i];let x=p.x*W,y=p.y*H;
    const a=Math.sin(x*.005+T*.35+p.seed)*2.2+Math.cos(y*.006-T*.28)*2.2+(bp>.8&&Math.random()<.1?Math.random()*6:0);
    const nx=x+Math.cos(a)*sp*dtf,ny=y+Math.sin(a)*sp*dtf;
    g2.strokeStyle=hsl(p.h+hue*2,90,62,.18+.5*energy*I);g2.lineWidth=1.2+2*bass*I;g2.beginPath();g2.moveTo(x,y);g2.lineTo(nx+(nx-x)*2,ny+(ny-y)*2);g2.stroke();
    p.x=nx/W;p.y=ny/H;if(p.x<0||p.x>1||p.y<0||p.y>1||Math.random()<.002){const r=Math.random()*.2,an2=Math.random()*6.283;p.x=.5+Math.cos(an2)*r;p.y=cyY/H+Math.sin(an2)*r*.7}}
  // rotating spectrum rings around the vanishing point
  const R0=Math.min(W,H)*(.1+.05*bass+.03*bp),NBAR=72;
  for(let ring=0;ring<(lowq?0:2);ring++){const rot=T*(ring?-.35:.22)*(1+I),Ln=Math.min(W,H)*(ring?.1:.22)*(.4+I);
    g2.lineWidth=ring?2:3;
    for(let k=0;k<NBAR;k++){const half=k<NBAR/2?k:NBAR-1-k,v=fbuf[3+Math.floor(Math.pow(half/(NBAR/2),1.5)*300)]/255,an3=rot+k/NBAR*6.283;
      const r1=ring?R0*.55:R0,r2=r1+v*v*Ln;
      g2.strokeStyle=hsl(hue+k*5+ring*180,90,60,(.12+.55*v)*(.35+.65*I));g2.beginPath();g2.moveTo(geo.cx+Math.cos(an3)*r1,cyY+Math.sin(an3)*r1);g2.lineTo(geo.cx+Math.cos(an3)*r2,cyY+Math.sin(an3)*r2);g2.stroke()}}
  g2.globalCompositeOperation='source-over';
  }
  if(B3||GQ()>=0){g2.setTransform(dpr,0,0,dpr,-dpr*PXo*3,-dpr*PYo*2);try{vizDraw(W,H,I,bp,bass,hue,dtf,live,cyY)}catch(e){console.warn('viz',e)}}
  // waveform (far layer)
  g2.setTransform(dpr,0,0,dpr,-dpr*PXo*2,-dpr*PYo*1.5);
  if(!pot){g2.strokeStyle=hsl(hue+40,60,80,.3+.3*I);g2.lineWidth=1.5+bass*2;g2.beginPath();
  for(let i=0;i<tbuf.length;i+=4){const x=i/tbuf.length*W,y=H*.1+(tbuf[i]-128)/128*H*(.07+.05*I);i?g2.lineTo(x,y):g2.moveTo(x,y)}g2.stroke()}
  // highway layer: slight parallax, beat squash
  {const sq=1+.02*bp*I*I,sh=(bp*I*I+(I>.7?(I-.7):0))*(GQ()<0?.3:1),sx2=(Math.random()-.5)*sh,sy2=(Math.random()-.5)*sh;SHK=[sx2,sy2];g2.setTransform(dpr*sq,0,0,dpr*sq,dpr*(PXo*5+sx2+geo.cx*(1-sq)),dpr*(PYo*3+sy2+geo.hitY*(1-sq)))}
  const top=pr(look()),SEG=16,sAt=k=>top.s+(1.25-top.s)*k/SEG,yAt=s2=>geo.hitY-(geo.hitY-geo.topY)*(1-s2)/.75;
  PD.hq=[laneX(-.5,top.s)/W,laneX(L-.5,top.s)/W,top.y/H,laneX(-.5,1.25)/W,laneX(L-.5,1.25)/W,Math.min(1.2,yAt(1.25)/H)];PD.lg=live?1:0;
  const edge=(l,rev,mv)=>{for(let k=0;k<=SEG;k++){const s2=sAt(rev?SEG-k:k),x=laneX(l,s2),y=yAt(s2);k===0&&mv?g2.moveTo(x,y):g2.lineTo(x,y)}};
  g2.fillStyle=B3?'rgba(18,15,13,.92)':'rgba(30,25,21,.9)';g2.beginPath();edge(-.5,false,true);edge(L-.5,true,false);g2.closePath();g2.fill();
  // the highway floor evolves: hue-shifting glow from the far end that deepens with song progress and zone
  if(live&&!pot){const hg=g2.createLinearGradient(0,top.y,0,geo.hitY);const hh=hue+prog*220+SD[0]*360;
    hg.addColorStop(0,hsl(hh,90,55,.06+.2*I));hg.addColorStop(.45,hsl(hh+60,90,45,.02+.07*I*I));hg.addColorStop(1,hsl(hh+120,90,50,.02+.08*bp*I));g2.fillStyle=hg;g2.fill();
    if(I>.35){g2.save();g2.clip();g2.globalCompositeOperation='lighter';const n=10,ph=(T*(.6+1.2*I))%1;
      for(let k=0;k<n;k++){const f=(k+ph)/n,s2=top.s+(1.25-top.s)*f*f,y=yAt(s2),a=(I-.35)*.5*Math.sin(f*Math.PI);
        g2.strokeStyle=hsl(hh+k*25,100,65,a);g2.lineWidth=(1+3*s2)*(1+bp);g2.beginPath();g2.moveTo(laneX(-.5,s2),y);g2.quadraticCurveTo(laneX((L-1)/2,s2),y-geo.lw*.35*s2*(.3+bp),laneX(L-.5,s2),y);g2.stroke()}
      g2.restore()}}
  // living floor: song-time tiles that scroll with the notes, pattern morphs every 8 bars, lane tiles pulse with their spectrum band; dim near the strike line
  if(live&&beats&&GQ()>=0){const bt=chart&&chart.beat||60/(A.bpm||120),rd=bt/2,lk3=look(),tt3=t/rd,cyc=Math.max(0,bi)/32,pa=Math.floor(cyc)%4,pb=(pa+1)%4,mx3=Math.max(0,(cyc%1-.85)/.15);
    const pat=(q,k,l)=>{const c=Math.abs(l-(L-1)/2);return q===0?(k+l)&1:q===1?1-Math.abs(((k+c*2)%6)/3-1):q===2?(((k+l)%4===0)||(((k-l)%4+4)%4===0)?1:.15):.5+.5*Math.sin(k*.9-c*1.7+T*3)};
    g2.save();g2.beginPath();edge(-.5,false,true);edge(L-.5,true,false);g2.closePath();g2.clip();g2.globalCompositeOperation='lighter';
    for(let k=Math.floor(tt3);(k*rd-t)<lk3;k++){const d0=k*rd-t,d1=d0+rd;if(d1<-.05)continue;const p0=pr(Math.max(-.05,d0)),p1=pr(d1);if(p1.y>H)continue;
      const far=Math.min(1,(lk3-d0)/(lk3*.3)),near=Math.min(1,Math.max(.12,d0/(lk3*.22)));
      for(let l=0;l<L;l++){const bnd=fbuf[3+Math.floor(Math.pow((l+.5)/L,1.6)*150)]/255,v=pat(pa,k,l)*(1-mx3)+pat(pb,k,l)*mx3,a=v*(.045+.11*I+.05*bp)*(.35+.65*bnd*bnd)*far*near;if(a<.004)continue;
        g2.fillStyle=hsl(hue+l*(360/L)*.35+k*3+prog*90,85,55,a);g2.beginPath();g2.moveTo(laneX(l-.46,p0.s),p0.y);g2.lineTo(laneX(l+.46,p0.s),p0.y);g2.lineTo(laneX(l+.46,p1.s),p1.y+1);g2.lineTo(laneX(l-.46,p1.s),p1.y+1);g2.closePath();g2.fill()}}
    // a soft scan wave that rolls down the highway on each bar
    const bf=beats[bi]!==undefined?((t-beats[Math.max(0,bi-(bi%4))])/(bt*4)):0,sw2=top.s+(1.25-top.s)*Math.min(1,Math.max(0,bf)),sy3=yAt(sw2);
    const sg=g2.createLinearGradient(0,sy3-40*sw2,0,sy3+6);sg.addColorStop(0,'rgba(0,0,0,0)');sg.addColorStop(1,hsl(hue+180,90,65,(.04+.12*I)*(1-bf*.7)));g2.fillStyle=sg;g2.fillRect(0,sy3-40*sw2,W,46*sw2);
    g2.restore();g2.globalCompositeOperation='source-over'}
  const m4=G&&live&&mbase()===4,son=G&&live&&G.son,muz=G&&live&&G.mu>=MU_TOP,rail=son?`rgba(127,246,255,${.75+bp*.25})`:muz?`hsla(272,100%,${74+12*bp}%,${.7+bp*.3})`:m4?hsl(hue*3,90,60,.6+bp*.4):rgba('#f2c94c',.35+bass*.4+bp*.35);
  for(let l=0;l<=L;l++){const ed=l===0||l===L;g2.strokeStyle=ed?rail:`rgba(255,240,225,${.08+.1*I*bp})`;g2.lineWidth=ed?3+bp*3*I:1;
    if(ed&&I>.3&&GQ()>=0){g2.shadowColor=rail;g2.shadowBlur=8+22*I*(.5+bp)}
    g2.beginPath();edge(l-.5,false,true);g2.stroke();g2.shadowBlur=0}
  // speed lines: anime/racing streaks shooting out of the vanishing point
  if(live&&!pot){FX.sl=FX.sl||[];const sp2=.4+2.6*I*I;let want=Math.floor(8+220*I*I);while(FX.sl.length<want)FX.sl.push({a:Math.random()*6.283,d:Math.random()*.3,v:.6+Math.random(),w:Math.random()});
    const vx=geo.cx+HB*.56,vy=top.y,maxR=Math.hypot(W,H);g2.globalCompositeOperation='lighter';
    FX.sl=FX.sl.filter((q,i)=>{q.d+=dtf*q.v*sp2*(.4+q.d*2);if(q.d>1.2){if(i>=want)return false;q.d=0;q.a=Math.random()*6.283;q.v=.6+Math.random()}
      const r1=maxR*q.d*q.d,r2=r1+maxR*(.05+.25*I)*q.d;const ca=Math.cos(q.a),sa=Math.sin(q.a);g2.strokeStyle=q.w<.15?hsl(hue+q.a*57,100,70,.5*I):`rgba(255,255,255,${(.12+.5*I)*Math.min(1,q.d*3)})`;g2.lineWidth=.6+q.d*3*(1+I);
      g2.beginPath();g2.moveTo(vx+ca*r1,vy+sa*r1);g2.lineTo(vx+ca*r2,vy+sa*r2);g2.stroke();return true});g2.globalCompositeOperation='source-over'}
  // reality fraying: the rails shed glowing dust that drifts off into the void
  if(live&&I>.45){FX.dust=FX.dust||[];const nn=Math.floor((I-.45)*30*(1+bp));for(let i=0;i<nn&&FX.dust.length<900;i++){const side=Math.random()<.5?-1:1,s2=top.s+(1-top.s)*Math.random(),y=yAt(s2);FX.dust.push({x:laneX(side<0?-.5:L-.5,s2),y,vx:side*(30+Math.random()*160)*s2,vy:-(20+Math.random()*90),life:1,h:hue+Math.random()*120})}}
  if(FX.dust&&FX.dust.length){g2.globalCompositeOperation='lighter';FX.dust=FX.dust.filter(d=>{d.life-=dtf*.8;if(d.life<=0)return false;d.x+=d.vx*dtf;d.y+=d.vy*dtf;d.vx*=1+dtf*.6;g2.fillStyle=hsl(d.h,100,70,d.life*.8);g2.fillRect(d.x-1.2,d.y-1.2,2.4,2.4);return true});g2.globalCompositeOperation='source-over'}
  // spectrum fins along the rails once you're cooking
  if(live&&I>.3){g2.globalCompositeOperation='lighter';const NF=28;
    for(const side of [-1,1]){for(let k=0;k<NF;k++){const f=k/NF,s2=top.s+(1-top.s)*f,y=yAt(s2),x=laneX(side<0?-.5:L-.5,s2),v=fbuf[2+Math.floor(f*f*200)]/255,len=v*v*(10+40*I)*s2*(.5+bp);
      g2.strokeStyle=hsl(hue+f*200+prog*120,100,62,(I-.3)*1.2*v);g2.lineWidth=2*s2+1;g2.beginPath();g2.moveTo(x,y);g2.lineTo(x+side*len,y-len*.35);g2.stroke()}}
    g2.globalCompositeOperation='source-over'}
  // top-speed cues: roadside posts and lane dashes that outrun the notes as intensity climbs
  if(live&&GQ()>=0){const m=1+2.2*I*I+(G&&G.son?1:0),iv=.09,tt2=t*m,lk2=look();g2.globalCompositeOperation='lighter';
    for(let k=Math.ceil(tt2/iv);(k*iv-tt2)<lk2;k++){const dt2=k*iv-tt2,p=pr(dt2);if(p.y>H+20)continue;const a=Math.min(1,(lk2-dt2)/(lk2*.25))*(.12+.7*I);
      for(const side of [-1,1]){const x=laneX(side<0?-.5:L-.5,p.s)+side*geo.lw*(.18+.1*I)*p.s,hh=geo.lw*(.35+.5*I)*p.s;g2.fillStyle=k%4===0?hsl(hue+k*7,100,70,a):`rgba(255,255,255,${a*.7})`;g2.fillRect(x-2*p.s,p.y-hh,4*p.s,hh)}
      if(k%2===0&&I>.2){const p2=pr(dt2+iv*.55);g2.strokeStyle=`rgba(255,255,255,${a*.28})`;g2.lineWidth=2.5*p.s;for(let l=1;l<L;l++){g2.beginPath();g2.moveTo(laneX(l-.5,p.s),p.y);g2.lineTo(laneX(l-.5,p2.s),p2.y);g2.stroke()}}}
    g2.globalCompositeOperation='source-over'}
  // beat lines
  if(beats){let i=Math.max(0,bi-1);
    for(;i<beats.length&&beats[i]<t+look();i++){if(beats[i]<t-.1)continue;const p=pr(beats[i]-t);if(p.y>H)continue;const bar=i%4===0;
      g2.strokeStyle=bar?'rgba(255,240,225,.3)':'rgba(255,240,225,.12)';g2.lineWidth=bar?3*p.s:1.5*p.s;
      g2.beginPath();g2.moveTo(laneX(-.5,p.s),p.y);g2.lineTo(laneX(L-.5,p.s),p.y);g2.stroke()}}
  else{const per=.476,ph=(now/1000)%per;for(let k=0;k*per<look();k++){const p=pr(k*per-ph);if(p.y>geo.hitY)continue;
      g2.strokeStyle='rgba(255,240,225,.1)';g2.lineWidth=1.5*p.s;g2.beginPath();g2.moveTo(laneX(-.5,p.s),p.y);g2.lineTo(laneX(L-.5,p.s),p.y);g2.stroke()}}
  // strike line
  FX.kick*=.85;
  g2.strokeStyle=FX.kick>.05?`rgba(255,220,170,${.55+.45*FX.kick})`:'rgba(255,240,225,.55)';g2.lineWidth=2+FX.kick*6;g2.beginPath();g2.moveTo(laneX(-.5,1),geo.hitY);g2.lineTo(laneX(L-.5,1),geo.hitY);g2.stroke();
  // strike keycaps
  const kw=geo.lw*.8,drums=chart&&chart.drums;
  for(let l=0;l<L;l++){const x=laneX(l,1);press[l]+=((held.has(l)?1:0)-press[l])*.5;
    if(flash[l]>(pot?.1:.01)){const fg=g2.createRadialGradient(x,geo.hitY,2,x,geo.hitY,kw*1.2);fg.addColorStop(0,rgba(LANES[l].c,.75*flash[l]));fg.addColorStop(1,rgba(LANES[l].c,0));g2.fillStyle=fg;g2.fillRect(x-kw*1.3,geo.hitY-kw*1.3,kw*2.6,kw*2.6)}
    g2.globalAlpha=1;g2.strokeStyle=rgba(LANES[l].c,.9);g2.lineWidth=2.5;rr(x-kw/2-3,geo.hitY-kw*.33-3,kw+6,kw*.66+6,kw*.22);g2.stroke();
    cap(x,geo.hitY,kw,l,LANES[l].k,press[l]>.5,press[l]>.5?1:.55,flash[l]>.4);
    if(drums&&(t<.5||!live)){g2.fillStyle='rgba(246,238,230,.8)';g2.font='500 13px Rubik,sans-serif';g2.textAlign='center';g2.fillText(DRUMN[l],x,geo.hitY-kw*.55)}
    flash[l]*=.86}
  // space bar (strum or kick)
  spaceFx*=.8;if(chart&&chart.hasOpen==null)chart.hasOpen=chart.notes.some(n=>!n.lanes.length);if(false){const sw=Math.min(geo.bw*.62,W-32),sy=geo.hitY+kw*.62,sh=Math.min(34,kw*.42),dn=spaceFx>.3;
  g2.fillStyle='rgba(0,0,0,.35)';rr(geo.cx-sw/2+3,sy+5,sw,sh,9);g2.fill();
  g2.fillStyle=drums?'#a0563a':'#8f8073';rr(geo.cx-sw/2,sy,sw,sh,9);g2.fill();
  g2.fillStyle=dn?'#ffffff':drums?'#f0b48f':'#e9dfd4';rr(geo.cx-sw/2+6,sy+2+(dn?3:0),sw-12,sh-9,7);g2.fill();
  g2.fillStyle='rgba(27,21,17,.7)';g2.font='500 13px Rubik,sans-serif';g2.textAlign='center';g2.textBaseline='middle';g2.fillText(drums?'space · kick':'space',geo.cx,sy+sh/2-2+(dn?3:0))}
  // shockwaves
  FX.waves=FX.waves.filter(w=>{w.life-=dtf*(w.k?3.2:1.6);if(w.life<=0)return false;const e=1-w.life;
    g2.strokeStyle=w.k?`rgba(240,180,143,${.7*w.life})`:hsl(hue*3,90,65,.8*w.life);g2.lineWidth=(w.k?4:6)*w.life;
    g2.beginPath();g2.ellipse(geo.cx,geo.hitY,geo.bw*(.2+e*(w.k?.5:.9)),geo.lw*(.15+e*(w.k?.35:.8)),0,0,6.283);g2.stroke();return true});
  if(!G||!live){FX.flames.length=0;FX.arcs.length=0;return}
  // flames and electric arcs: drawn before the notes so incoming notes stay on top
  g2.globalCompositeOperation='lighter';
  FX.flames=FX.flames.filter(f=>{f.life-=dtf*3.4;if(f.life<=0)return false;flameDraw(f);return true});
  FX.arcs=FX.arcs.filter(a=>{a.life-=dtf*6;if(a.life<=0)return false;arcDraw(a);return true});
  if(!pot){
   // glitter: tiny four-point lens flares that pop off hits and halos
   FX.st=(FX.st||[]).filter(q=>{q.life-=dtf*1.7;if(q.life<=0)return false;q.x+=q.vx*dtf;q.y+=q.vy*dtf;q.vy+=260*dtf;q.rot+=dtf*3;const L2=q.sz*(.6+.6*Math.sin(q.life*9+q.rot))*q.life,a=q.life;
     g2.save();g2.translate(q.x,q.y);g2.rotate(q.rot*.3);g2.strokeStyle=`rgba(255,255,255,${a})`;g2.lineWidth=1.2;g2.beginPath();g2.moveTo(-L2*2,0);g2.lineTo(L2*2,0);g2.moveTo(0,-L2*2);g2.lineTo(0,L2*2);g2.stroke();
     g2.strokeStyle=rgba(q.c,.7*a);g2.lineWidth=.8;g2.beginPath();g2.moveTo(-L2,-L2);g2.lineTo(L2,L2);g2.moveTo(L2,-L2);g2.lineTo(-L2,L2);g2.stroke();
     const fg=g2.createRadialGradient(0,0,0,0,0,L2*1.2);fg.addColorStop(0,`rgba(255,255,255,${.9*a})`);fg.addColorStop(1,rgba(q.c,0));g2.fillStyle=fg;g2.beginPath();g2.arc(0,0,L2*1.2,0,6.283);g2.fill();g2.restore();return true});
   }
  // shock rings at the keycap
  FX.rg=(FX.rg||[]).filter(q=>{q.life-=dtf*2.6;if(q.life<=0)return false;const e=1-q.life,x=laneX(q.l,1),R=geo.lw*(.4+1.6*e)*(q.big?1.4:1);
     g2.strokeStyle=hsl(hue+q.l*50,100,72,.8*q.life);g2.lineWidth=(q.big?5:3)*q.life+1;g2.beginPath();g2.ellipse(x,geo.hitY,R,R*.38,0,0,6.283);g2.stroke();
     if(q.big){g2.strokeStyle=`rgba(255,255,255,${.6*q.life})`;g2.lineWidth=1.5;g2.beginPath();g2.ellipse(x,geo.hitY,R*.7,R*.27,0,0,6.283);g2.stroke()}return true});
  if(!pot){const tp=pr(look());
   // sustains: a roaring beam, spinning halo and rising embers while held
   for(let l=0;l<L;l++){HOLDS[l]*=Math.pow(.001,dtf);const hv=HOLDS[l];if(hv<.03)continue;const c=LANES[l].c,x0=laneX(l,1),x1=laneX(l,tp.s),fl2=.75+.25*Math.sin(T*37+l);
     const w0=geo.lw*(.3+.08*Math.sin(T*23+l))*hv,gg=g2.createLinearGradient(0,geo.hitY,0,tp.y);gg.addColorStop(0,`rgba(255,255,255,${.6*hv*fl2})`);gg.addColorStop(.15,rgba(c,.5*hv));gg.addColorStop(1,rgba(c,0));
     g2.fillStyle=gg;g2.beginPath();g2.moveTo(x0-w0,geo.hitY);g2.lineTo(x1-w0*tp.s*.4,tp.y);g2.lineTo(x1+w0*tp.s*.4,tp.y);g2.lineTo(x0+w0,geo.hitY);g2.closePath();g2.fill();
     for(let k=0;k<3;k++){const R=geo.lw*(.5+.22*k)*(1+.08*Math.sin(T*9+k)),a0=T*(4+k*2)*(k%2?-1:1);g2.strokeStyle=rgba(k===1?'#ffffff':c,.7*hv);g2.lineWidth=2.5-k*.5;g2.beginPath();g2.ellipse(x0,geo.hitY,R,R*.36,0,a0,a0+3.6);g2.stroke()}
     if(Math.random()<hv*.8){FX.st=FX.st||[];const an=Math.random()*6.283,R=geo.lw*(.5+Math.random()*.5);FX.st.push({x:x0+Math.cos(an)*R,y:geo.hitY+Math.sin(an)*R*.36,vx:Math.cos(an)*60,vy:-80-Math.random()*160,life:1,sz:2+Math.random()*6,c,rot:Math.random()*3})}
     if(Math.random()<hv*.9&&G)G.sparks.push({x:x0+(Math.random()-.5)*geo.lw*.5,y:geo.hitY-geo.lw*.2,vx:(Math.random()-.5)*120,vy:-(400+Math.random()*500),life:1,c})}}
  g2.globalCompositeOperation='source-over';
  // sustain tails
  const lk=look(),lo=Math.max(0,G.next-40);let hi=lo;while(hi<G.notes.length&&G.notes[hi].t<t+lk)hi++;
  for(let i=hi-1;i>=lo;i--){const n=G.notes[i];if(!n.len)continue;const e=n.t+n.len;if(e<t-.05)continue;
    const a=n.hold?t:(n.drop??n.t),s=Math.max(a,t-.05);if(e<=s)continue;
    const p1=pr(s-t),p2=pr(Math.min(e,t+lk)-t);
    for(const l of n.lanes){const w1=geo.lw*.12*p1.s*(n.hold?1+.1*Math.sin(now/30):1),w2=geo.lw*.12*p2.s;
      g2.fillStyle=n.st===2||n.drop!=null?'rgba(150,135,120,.35)':rgba(LANES[l].c,n.hold?.95:.7);
      g2.beginPath();g2.moveTo(laneX(l,p1.s)-w1,p1.y);g2.lineTo(laneX(l,p2.s)-w2,p2.y);g2.lineTo(laneX(l,p2.s)+w2,p2.y);g2.lineTo(laneX(l,p1.s)+w1,p1.y);g2.closePath();g2.fill();
      if(n.hold)HOLDS[l]=1;if(n.hold&&!pot&&Math.random()<.7)FX.arcs.push({l,life:.6,dir:Math.random()<.5?-1:1,len:.35+Math.random()*.4})}}
  // notes, far to near
  for(let i=hi-1;i>=lo;i--){const n=G.notes[i];if(n.st===1)continue;const dt=n.t-t;if(dt<-.25)continue;
    const p=pr(dt);if(p.y>H+20)continue;const al=n.st===2?.3:Math.min(1,(lk-dt)/(lk*.15));
    if(chart.drums&&n.sp!=null&&n.st!==2&&!(G.spP[n.sp]&&G.spP[n.sp].broke))spRim(n,p,al);
    if(chart.drums){for(const l of n.lanes)drumNote(laneX(l,p.s),p.y,geo.lw*.74*p.s,n.kind||['kick','snare','hat','tomm','crash'][l],l,al);continue}
    if(!n.lanes.length){const x0=laneX(-.42,p.s),x1=laneX(chart.lanes-.58,p.s),h=Math.max(4,geo.lw*.16*p.s);g2.globalAlpha=al;
      g2.fillStyle='rgba(0,0,0,.4)';rr(x0,p.y-h/2+3,x1-x0,h,h/2);g2.fill();g2.fillStyle='#b07cff';rr(x0,p.y-h/2,x1-x0,h,h/2);g2.fill();g2.fillStyle='rgba(255,255,255,.55)';rr(x0+4,p.y-h/2+1,x1-x0-8,h*.35,h/4);g2.fill();g2.globalAlpha=1;if(n.sp!=null&&n.st!==2&&!(G.spP[n.sp]&&G.spP[n.sp].broke)){g2.strokeStyle=`rgba(127,246,255,${al})`;g2.lineWidth=2;rr(x0-3,p.y-h/2-3,x1-x0+6,h+6,h/2+3);g2.stroke()}continue}
    if(n.lanes.length>1){g2.strokeStyle=`rgba(255,240,225,${.4*al})`;g2.lineWidth=3*p.s;g2.beginPath();g2.moveTo(laneX(n.lanes[0],p.s),p.y);g2.lineTo(laneX(n.lanes[n.lanes.length-1],p.s),p.y);g2.stroke()}
    for(const l of n.lanes){const x=laneX(l,p.s),w=geo.lw*.74*p.s;
      if(I>.3&&n.st!==2){const tl=w*(1.2+5*I*I),p2=pr(dt+.06+.12*I);g2.globalCompositeOperation='lighter';const tg=g2.createLinearGradient(0,p.y,0,p2.y);tg.addColorStop(0,rgba(LANES[l].c,.55*al*I));tg.addColorStop(1,rgba(LANES[l].c,0));g2.fillStyle=tg;
        g2.beginPath();g2.moveTo(x-w*.42,p.y);g2.lineTo(laneX(l,p2.s)-w*.15,p2.y);g2.lineTo(laneX(l,p2.s)+w*.15,p2.y);g2.lineTo(x+w*.42,p.y);g2.closePath();g2.fill();g2.globalCompositeOperation='source-over'}
      if(I>.2){const ph=T*6+dt*9+l,mo=.35*I*I;g2.save();g2.translate(x,p.y);g2.transform(1+.22*mo*Math.sin(ph),.12*mo*Math.sin(ph*1.3),.35*mo*Math.sin(ph*.7),1+.3*mo*Math.cos(ph*1.1)+.2*bp*mo,0,0);cap(0,0,w,l,LANES[l].k,false,al,false);g2.restore()}
      else cap(x,p.y,w,l,LANES[l].k,false,al,false)}
    if(n.sp!=null&&n.st!==2&&!(G.spP[n.sp]&&G.spP[n.sp].broke))spRim(n,p,al)}
  // mines (battle attacks): dark spiked discs with a white cross, never hit them
  if(G.mines&&G.mines.length)for(const m of G.mines){if(m.st)continue;const dt=m.t-t;if(dt<-.2||dt>lk)continue;const p=pr(dt);if(p.y>H+20)continue;
    const x=laneX(m.l,p.s),r=geo.lw*.3*p.s,al=Math.min(1,(lk-dt)/(lk*.15));g2.globalAlpha=al;g2.fillStyle='#14161a';g2.strokeStyle='#ff4fd8';g2.lineWidth=Math.max(1.5,3*p.s);g2.beginPath();
    for(let k=0;k<16;k++){const a=k*Math.PI/8+T*2,q=k%2?r*.62:r;g2.lineTo(x+Math.cos(a)*q,p.y+Math.sin(a)*q*.7)}g2.closePath();g2.fill();g2.stroke();
    g2.strokeStyle='#fff';g2.lineWidth=Math.max(1.2,2*p.s);g2.beginPath();g2.moveTo(x-r*.3,p.y-r*.21);g2.lineTo(x+r*.3,p.y+r*.21);g2.moveTo(x+r*.3,p.y-r*.21);g2.lineTo(x-r*.3,p.y+r*.21);g2.stroke();g2.globalAlpha=1}
  // lane cover (hides the far end of the highway)
  if(S.cover>0){const y0=geo.topY-4,y1=geo.topY+(geo.hitY-geo.topY)*S.cover/100,sOf=y=>1-.75*(geo.hitY-y)/(geo.hitY-geo.topY),s0=sOf(geo.topY),s1=sOf(y1),L2=geo.L;
    g2.fillStyle='#0b0d10';g2.beginPath();g2.moveTo(laneX(-.55,s0),y0);g2.lineTo(laneX(L2-.45,s0),y0);g2.lineTo(laneX(L2-.45,s1),y1);g2.lineTo(laneX(-.55,s1),y1);g2.closePath();g2.fill();
    g2.strokeStyle='#ff2e4d';g2.lineWidth=2;g2.beginPath();g2.moveTo(laneX(-.55,s1),y1);g2.lineTo(laneX(L2-.45,s1),y1);g2.stroke()}
  if(live&&!pot){const bs=document.body.style;bs.setProperty('--bp',(bp*I).toFixed(3));bs.setProperty('--sk',(Math.sin(T*1.3)*4*I*I+Math.sin(T*7.1)*2*I*I*bp).toFixed(2));bs.setProperty('--gl',I.toFixed(3));bs.setProperty('--hu',Math.round(hue*2+prog*200)%360)}
  // HUD layer: nearest, so it drifts the most
  h2.setTransform(hdp,0,0,hdp,hdp*PXo*8,hdp*PYo*5);
  // gauge
  if(G.gauge){hudT(Math.min(W-26,laneX(geo.L-.5,1)+66),0);const gx=Math.min(W-26,laneX(geo.L-.5,1)+66),gy=geo.topY+20,gh=geo.hitY-geo.topY-20,v=G.gauge.v/100,hard=G.gauge.hard;
    h2.fillStyle='rgba(8,10,12,.8)';h2.fillRect(gx-8,gy-4,16,gh+8);
    const segs=40;for(let i=0;i<segs;i++){const on=(i+.5)/segs<=v,y=gy+gh-(i+1)*gh/segs;h2.fillStyle=on?(hard?(v<.25?'#ff2e4d':'#f2c200'):(i/segs>=.8?'#ff2e4d':'#7ff6ff')):'#1c2329';{const wb=Math.sin(i*.45+T*5)*1.8*I*(on?1:.3),ww=10*(1+(on?.3*bp*I:0));h2.fillRect(gx-ww/2+wb,y+1,ww,gh/segs-2)}}
    if(!hard){const y=gy+gh*.2;h2.fillStyle='#ffffff';h2.fillRect(gx-10,y-1,20,2)}
    h2.fillStyle='#e8edf2';h2.font="13px 'Share Tech Mono',monospace";h2.textAlign='center';h2.fillText(Math.round(G.gauge.v)+'%',gx,gy-10)}
  h2.setTransform(hdp,0,0,hdp,hdp*PXo*8,hdp*PYo*5);
  g2.setTransform(dpr,0,0,dpr,dpr*PXo*8,dpr*PYo*5);
  // embers
  g2.globalCompositeOperation='lighter';
  G.sparks=G.sparks.filter(s=>{s.life-=dtf*1.8;s.x+=s.vx*dtf;s.y+=s.vy*dtf;s.vy+=900*dtf;
    if(s.life<=0)return false;g2.fillStyle=s.life>.6?`rgba(255,236,190,${s.life})`:rgba(s.c,s.life);g2.fillRect(s.x-1.5,s.y-1.5,3,3);return true});
  g2.globalCompositeOperation='source-over';
  h2.setTransform(hdp,0,0,hdp,hdp*PXo*8,hdp*PYo*5);
  // judgment pops
  G.pops=G.pops.filter(p=>{p.life-=dtf*1.6;if(p.life<=0)return false;
    const fs=Math.round(Math.min(38,geo.lw*.5)),y=geo.hitY-geo.lw*1.6,fresh=p.life>.94;
    h2.textAlign='center';h2.textBaseline='alphabetic';h2.font=`italic 800 ${fs}px 'Barlow Condensed',Rubik,sans-serif`;
    h2.globalAlpha=Math.min(1,p.life*1.8);
    if(fresh){h2.fillStyle='#ffffff';h2.fillText(p.txt,geo.cx,y)}else{
      h2.globalCompositeOperation='lighter';h2.fillStyle='rgba(255,40,80,.55)';h2.fillText(p.txt,geo.cx-2,y);h2.fillStyle='rgba(60,220,255,.55)';h2.fillText(p.txt,geo.cx+2,y);h2.globalCompositeOperation='source-over';
      h2.fillStyle=p.c;h2.fillText(p.txt,geo.cx,y)}
    if(p.sub){h2.font=`500 ${Math.round(fs*.42)}px 'Share Tech Mono',monospace`;h2.fillStyle=p.sub[0]==='F'?'#7ff6ff':'#ff5a72';h2.fillText(p.sub,geo.cx,y+fs*.55)}
    h2.globalAlpha=1;return true});
  hudT(Math.max(40,laneX(-.5,1)-62),0);
  if(G.sting){const st=G.sting;st.life-=dtf*.8;if(st.life<=0)G.sting=null;else{const x=Math.max(40,laneX(-.5,1)-62)+32,y=geo.topY+120,
     sOf=yy=>1-.75*(geo.hitY-yy)/(geo.hitY-geo.topY),avail=Math.max(60,laneX(-.5,sOf(y))-x-12);let fs=22;h2.font=`italic 800 ${fs}px 'Barlow Condensed',sans-serif`;
     while(fs>12&&h2.measureText(st.txt).width>avail){fs--;h2.font=`italic 800 ${fs}px 'Barlow Condensed',sans-serif`}
     h2.save();h2.globalAlpha=Math.min(1,st.life*2.5);h2.textAlign='left';h2.textBaseline='middle';h2.fillStyle='#7ff6ff';h2.fillText(st.txt,x,y);h2.fillRect(x,y+fs*.6,24,2);h2.restore()}}
  // AFFLATUS meter (left of the highway, above the multiplier dial)
  {const mx=Math.max(40,laneX(-.5,1)-62),top=geo.topY+40,bot=geo.hitY-geo.lw*.9-Math.min(34,geo.lw*.42)-40,hgt=bot-top;
   if(mx>30&&hgt>120){const v=G.mu/100,k=muTier(G.mu),col=MUT[k][2],segs=30,mz=k===4;G.muFx*=.92;
     {const fw=26+10*bp*I;h2.fillStyle='rgba(8,10,12,.82)';h2.fillRect(mx-fw/2,top-6,fw,hgt+12);
      if(I>.25){const ly=bot-hgt*v,gg=h2.createRadialGradient(mx,ly,2,mx,ly,40+60*I*(.6+bp));gg.addColorStop(0,mz?`hsla(272,100%,72%,${.5*I})`:rgba(col,.45*I));gg.addColorStop(1,'rgba(0,0,0,0)');
        h2.globalCompositeOperation='lighter';h2.fillStyle=gg;h2.fillRect(mx-110,ly-110,220,220);h2.globalCompositeOperation='source-over'}}
     h2.strokeStyle='rgba(232,237,242,.5)';h2.lineWidth=1.5;for(const [cx,cy,sx,sy] of [[mx-13,top-6,1,1],[mx+13,top-6,-1,1],[mx-13,bot+6,1,-1],[mx+13,bot+6,-1,-1]]){h2.beginPath();h2.moveTo(cx,cy+sy*7);h2.lineTo(cx,cy);h2.lineTo(cx+sx*7,cy);h2.stroke()}
     for(let i=0;i<segs;i++){const f=(i+.5)/segs,on=f<=v,y=bot-(i+1)*hgt/segs,tk=MUT[muTier(f*100)][2];
       h2.fillStyle=on?(mz?`hsl(272,100%,${(Math.sin(i*91.7+Math.floor(T*10)*13.1)*43758.5%1+1)%1>.82?92:66+6*bp}%)`:tk):'#151b21';{const wb=Math.sin(i*.5-T*6)*2.4*I*(on?1:.3),ww=16*(1+(on?.35*bp*I:0)+.18*I*Math.sin(i*.9+T*3.1));h2.fillRect(mx-ww/2+wb,y+1.5,ww,hgt/segs-3)}}
     for(let i=1;i<MUT.length;i++){const y=bot-hgt*MUT[i][1]/100;h2.fillStyle='rgba(232,237,242,.7)';h2.fillRect(mx-15,y-.5,4,1);h2.fillRect(mx+11,y-.5,4,1)}
     if(mz){h2.globalCompositeOperation='lighter';h2.strokeStyle=`rgba(185,140,255,${.35+.35*bp})`;h2.lineWidth=3;h2.strokeRect(mx-14,top-7,28,hgt+14);h2.globalCompositeOperation='source-over'}
     
     const jt=JK.reduce((a,q)=>a+G.j[q],0);if(jt){const acc=G.w/jt,rk=rankOf(acc,G.j.miss===0&&!G.over,false);h2.font="italic 800 26px 'Barlow Condensed',sans-serif";h2.fillStyle=rk[0]==='S'?'#7ff6ff':rk==='F'?'#ff2e4d':'#e8edf2';G.rk=rk}else G.rk=''}}
  {const zc=G.zc;if(zc){zc.life-=dtf*.7;if(zc.life<=0)G.zc=null;else{const mx2=Math.max(40,laneX(-.5,1)-62)+32,y=geo.topY+56,a=Math.min(1,zc.life*2.5),e=1-zc.life,sl=Math.max(0,1-e*6);
     h2.save();h2.globalAlpha=a;h2.textAlign='left';h2.textBaseline='middle';h2.font=`italic 800 ${zc.txt.length>9?22:28}px 'Barlow Condensed',sans-serif`;
     {const sOf=yy=>1-.75*(geo.hitY-yy)/(geo.hitY-geo.topY),avail=Math.max(60,laneX(-.5,sOf(y))-mx2-12);let fs=zc.txt.length>9?22:28;while(fs>12&&h2.measureText(zc.txt).width>avail){fs--;h2.font=`italic 800 ${fs}px 'Barlow Condensed',sans-serif`}}
     const x=mx2-sl*40;if(e<.06){h2.fillStyle='#fff';h2.fillText(zc.txt,x,y)}else{h2.globalCompositeOperation='lighter';h2.fillStyle='rgba(255,40,80,.5)';h2.fillText(zc.txt,x-2,y);h2.fillStyle='rgba(60,220,255,.5)';h2.fillText(zc.txt,x+2,y);h2.globalCompositeOperation='source-over';h2.fillStyle=zc.col;h2.fillText(zc.txt,x,y)}
     h2.fillStyle=zc.col;h2.fillRect(x,y+17,Math.min(1,e*4)*60,2);h2.font="10px 'Share Tech Mono',monospace";h2.fillStyle='rgba(232,237,242,.6)';h2.fillText(zc.up?'ZONE UP':'ZONE DOWN',x,y-20);h2.restore()}}}
  // multiplier dial
  const m=mbase(),mm=mult(),dx=Math.max(48,laneX(-.5,1)-62),dy=geo.hitY-geo.lw*.9,rad=Math.min(34,geo.lw*.42)*(1+.1*bp*I);
  if(dx>40){h2.fillStyle='rgba(12,10,9,.72)';h2.beginPath();h2.arc(dx,dy,rad+12,0,6.283);h2.fill();h2.lineWidth=6;h2.strokeStyle='rgba(255,240,225,.12)';h2.beginPath();h2.arc(dx,dy,rad,0,Math.PI*2);h2.stroke();
    h2.strokeStyle=G.son?'#7ff6ff':m===4?hsl(hue*3,90,62,1):LANES[m-1+(m>1?1:0)].c;h2.beginPath();h2.arc(dx,dy,rad,-Math.PI/2,-Math.PI/2+Math.PI*2*(m===4?1:(G.streak%10)/10));h2.stroke();
    if(I>.3){h2.globalCompositeOperation='lighter';h2.strokeStyle=hsl(hue*2+prog*200,100,62,(I-.3)*1.1);h2.lineWidth=2;h2.beginPath();
      for(let k=0;k<=64;k++){const a=k/64*6.283+T*.8,v=fbuf[3+(k%32)*6]/255,R2=rad+16+v*v*(6+18*I)*(.6+bp);k?h2.lineTo(dx+Math.cos(a)*R2,dy+Math.sin(a)*R2):h2.moveTo(dx+Math.cos(a)*R2,dy+Math.sin(a)*R2)}h2.stroke();h2.globalCompositeOperation='source-over'}
    h2.fillStyle='#f6eee6';h2.font=`800 ${Math.round(rad*.75)}px Rubik,sans-serif`;h2.textAlign='center';h2.textBaseline='middle';h2.fillText('×'+mm,dx,dy+1);
    {const e=G.se/100,R=rad+8;h2.lineWidth=4;h2.strokeStyle='rgba(127,246,255,.15)';h2.beginPath();h2.arc(dx,dy,R,-Math.PI/2,Math.PI*1.5);h2.stroke();
     if(e>0){h2.strokeStyle=G.son?`rgba(255,255,255,${.8+.2*bp})`:e>=.5?'#7ff6ff':'rgba(127,246,255,.6)';h2.beginPath();h2.arc(dx,dy,R,-Math.PI/2,-Math.PI/2+Math.PI*2*e);h2.stroke()}
     h2.fillStyle='#0b0d10';for(let q=0;q<4;q++){const a=-Math.PI/2+q*Math.PI/2;h2.fillRect(dx+Math.cos(a)*R-2,dy+Math.sin(a)*R-2,4,4)}
     if(e>=.5&&!G.son){const q=.5+.5*Math.sin(T*9);h2.save();h2.globalCompositeOperation='lighter';h2.strokeStyle=`rgba(127,246,255,${.35+.5*q})`;h2.lineWidth=3+3*q;h2.beginPath();h2.arc(dx,dy,R+8+6*q,0,6.283);h2.stroke();h2.restore()}}
    }
  {const ss=A&&A.secs;if(ss){let k=-1;for(let i=0;i<ss.length;i++)if(t>=ss[i].t0-.05)k=i;if(k!==G.secI){G.secI=k;if(k>=0)G.secB={txt:ss[k].label,life:1}}}
   if(G.secB){G.secB.life-=dtf*.45;if(G.secB.life<=0)G.secB=null}}
  h2.setTransform(hdp,0,0,hdp,0,0);
  if(t<G.sk){h2.fillStyle='#f6eee6';h2.font='800 56px Rubik,sans-serif';h2.textAlign='center';h2.fillText(Math.ceil(G.sk-t),geo.cx,H*.4)}
  if(G.cd){const cdv=G.cd,el=(performance.now()-cdv.t0)/1000,k=Math.floor(el/cdv.b),f=el/cdv.b-k,txt=k<cdv.n?String(cdv.n-k):'GO';
    h2.save();h2.translate(geo.cx,H*.42);const sc=1.6-.6*Math.min(1,f*4);h2.scale(sc,sc);h2.globalAlpha=Math.max(0,1-f*.9);h2.textAlign='center';h2.textBaseline='middle';h2.font="italic 900 96px 'Barlow Condensed',Rubik,sans-serif";
    h2.globalCompositeOperation='lighter';h2.fillStyle='rgba(255,40,80,.6)';h2.fillText(txt,-4,0);h2.fillStyle='rgba(60,220,255,.6)';h2.fillText(txt,4,0);h2.globalCompositeOperation='source-over';h2.fillStyle='#fff';h2.fillText(txt,0,0);
    h2.globalAlpha=.8;h2.strokeStyle='#7ff6ff';h2.lineWidth=4;h2.beginPath();h2.arc(0,0,80,-Math.PI/2,-Math.PI/2+6.283*f);h2.stroke();h2.restore()}
}
function hud(){
  const j=G?G.j:null,tot=j?JK.reduce((a,k)=>a+j[k],0):0;
  const set=(q,v)=>{const el=$(q);if(el.textContent!==v)el.textContent=v};// untouched text costs no layout
  set('#hScore',G?Math.floor(G.score).toLocaleString():'0');
  set('#hStreak',G?String(G.streak):'0');set('#hMult','×'+(G?mult():1));
  set('#hAcc',tot?(G.w/tot*100).toFixed(2)+'%':'–');
}
function loop(now){
  requestAnimationFrame(loop);if(!cw)return;const ig=state==='play'||state==='pause';if(document.body.classList.contains('ingame')!==ig)document.body.classList.toggle('ingame',ig);if(splitRun&&!ig)return;
  let t=0;
  if(state==='play'&&G){t=songTime();update(t);hud();if(G.practice)pracHead(t);{const w=Math.max(0,Math.min(100,t/A.dur*100));$('#prog i').style.width=(POT()?Math.round(w*2)/2:w)+'%'}}
  else if(state==='pause'&&G)t=G.pauseT;
  // potato: about 10 fps in menus, at most about 80 in a song; judging above still runs every frame
  if(POT()&&now-lastNow<(ig?12:95))return;
  draw(t,now);
}

