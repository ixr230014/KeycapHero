/* visor HUD: elements bend toward the viewer the closer they sit to the screen edge */
function hudT(ax,ay){const k=Math.max(-1,Math.min(1,(ax-cw/2)/(cw/2))),sx=1+.14*Math.abs(k),ky=k*.26,ox=PXo*8,oy=PYo*5;
  h2.setTransform(dpr*sx,dpr*ky,0,dpr,dpr*(ax-sx*ax+ox),dpr*(-ky*ax+oy))}
function railText(side,tier,fill,boost,s0=1.02,s1=.5,X=h2){const yAt=s2=>geo.hitY-(geo.hitY-geo.topY)*(1-s2)/.75,xAt=s2=>laneX(side<0?-.5:geo.L-.5,s2);
  const P0=[xAt(s0),yAt(s0)],P1=[xAt(s1),yAt(s1)],len=Math.hypot(P1[0]-P0[0],P1[1]-P0[1]),ang=Math.atan2(P1[1]-P0[1],P1[0]-P0[0]);let pos=0;
  X.textBaseline='bottom';X.textAlign='center';for(const ch2 of (side>0?tier.split('').reverse():tier.split(''))){const f=pos/len;if(f>1)break;const s2=s0+(s1-s0)*f,fs=Math.round(46*(s0<1?.35+.65*s2:s2)*boost),x=P0[0]+(P1[0]-P0[0])*f,y=P0[1]+(P1[1]-P0[1])*f;
    X.font=`italic 900 ${fs}px 'Barlow Condensed',sans-serif`;const cw2=X.measureText(ch2).width+2*s2;X.save();X.translate(x,y);X.rotate(ang);if(side>0){X.rotate(Math.PI);X.translate(-cw2/2,-6*s2)}else X.translate(cw2/2,-6*s2);
    X.lineWidth=5*s2;X.strokeStyle='rgba(4,6,8,.85)';X.strokeText(ch2,0,0);X.fillStyle=fill;X.fillText(ch2,0,0);X.restore();pos+=cw2}}
function offHwy(X,W,H){const q=PD.hq;if(!q)return;X.beginPath();X.rect(0,0,W,H);X.moveTo(q[0]*W-6,q[2]*H-4);X.lineTo(q[1]*W+6,q[2]*H-4);X.lineTo(q[4]*W+6,q[5]*H);X.lineTo(q[3]*W-6,q[5]*H);X.closePath();X.clip('evenodd')}
// big transient words in the two gutters beside the highway, never over the notes
function gutterSlam(W,H,wl,wr,fs0,sc,a,sub){const q=PD.hq;if(!q)return;const y=H*.36,f=(y-q[2]*H)/Math.max(1,(q[5]-q[2])*H),xl=q[0]*W+(q[3]-q[0])*W*f,xr=q[1]*W+(q[4]-q[1])*W*f;
  const mL=Math.max(40,laneX(-.5,1)-62)-20,gR=Math.min(W-26,laneX(geo.L-.5,1)+66)+16;
  const lz=mL>110?[8,mL]:[mL+40,xl-8],rE=geo.band?geo.band.x0-10:W-8,rz=rE-gR>110?[gR,rE]:[xr+8,gR-32];
  for(const [w,cx,gw,sb] of [[wl,(lz[0]+lz[1])/2,lz[1]-lz[0],''],[wr,(rz[0]+rz[1])/2,rz[1]-rz[0],sub]]){if(gw<40)continue;let fs=fs0;h2.font=`italic 900 ${fs}px 'Barlow Condensed',Rubik,sans-serif`;while(fs>18&&h2.measureText(w).width>gw){fs-=2;h2.font=`italic 900 ${fs}px 'Barlow Condensed',Rubik,sans-serif`}
    h2.save();h2.translate(cx,y);h2.scale(sc,sc);h2.globalAlpha=Math.max(0,a);h2.textAlign='center';h2.textBaseline='middle';
    h2.globalCompositeOperation='lighter';h2.fillStyle='rgba(255,40,200,.55)';h2.fillText(w,-4,0);h2.fillStyle='rgba(60,220,255,.7)';h2.fillText(w,4,0);h2.globalCompositeOperation='source-over';
    h2.shadowColor='#7ff6ff';h2.shadowBlur=24;h2.fillStyle='#fff';h2.fillText(w,0,0);h2.shadowBlur=0;
    if(sb){h2.font=`800 ${Math.round(Math.min(fs*.4,gw/5))}px Rubik,sans-serif`;h2.fillStyle='#7ff6ff';h2.fillText(sb,0,fs*.75)}h2.restore()}}
function hudClean(dtf){const W=cw,H=ch;if(hc.width!==Math.round(W*dpr)||hc.height!==Math.round(H*dpr)){hc.width=Math.round(W*dpr);hc.height=Math.round(H*dpr)}
  h2.setTransform(dpr,0,0,dpr,0,0);const live=(state==='play'||state==='pause')&&G&&geo;if(!live){FMX=0;return}
  const plate=(x,y,w,h)=>{h2.fillStyle='rgba(6,7,9,.72)';h2.beginPath();h2.roundRect(x,y,w,h,8);h2.fill();h2.strokeStyle='rgba(255,255,255,.18)';h2.lineWidth=1;h2.stroke()};
  const k=muTier(G.mu),col=MUT[k][2],tier=MUT[k][0],x0=12;
  // zone readout, top left
  plate(x0,10,150,34);h2.textAlign='left';h2.textBaseline='alphabetic';h2.font="11px 'Share Tech Mono',monospace";h2.fillStyle='rgba(232,237,242,.7)';h2.fillText('ZONE '+Math.round(G.mu),x0+12,31);
  h2.fillStyle='rgba(255,255,255,.15)';h2.fillRect(x0+70,22,68,6);h2.fillStyle=col;h2.fillRect(x0+70,22,68*G.mu/100,6);
  {const ss=A&&A.secs,sl=ss&&G.secI>=0&&ss[G.secI]?ss[G.secI].label:'';if(sl){const fl=G.secB?Math.min(1,G.secB.life*1.5):0;plate(x0,50,150,26);if(fl>0){h2.fillStyle=`rgba(127,246,255,${.25*fl})`;h2.beginPath();h2.roundRect(x0,50,150,26,8);h2.fill()}
    h2.font="italic 700 16px 'Barlow Condensed',sans-serif";h2.fillStyle='#e8edf2';h2.textAlign='left';h2.fillText(sl,x0+12,68);h2.fillStyle='#7ff6ff';h2.fillRect(x0+1,56,3,14)}}
  // tier name laid along the left edge of the highway, in perspective: big near the strike line, shrinking toward the horizon
  h2.save();h2.globalAlpha=.9;railText(-1,tier,k===4?`hsl(272,100%,${76+10*Math.sin(T*3)}%)`:col,1,.74,.26,h2);h2.restore();
  // score panel, bottom left, kept inside the dark area left of the highway (scaled down when that area is narrow)
  {const q=PD.hq,ph=102,by=H-ph-12,edge=yy=>q?(q[0]+(q[3]-q[0])*Math.min(1,Math.max(0,(yy/H-q[2])/((q[5]-q[2])||1))))*W:W,room=Math.max(60,edge(H-12)-x0-14);
    const j=G.j,tot=j?JK.reduce((a,kk)=>a+j[kk],0):0,acc=tot?(G.w/tot*100).toFixed(1)+'%':'-',sc=Math.floor(G.score).toLocaleString();
    h2.font="800 26px Rubik,sans-serif";const cS=Math.max(40,h2.measureText(String(G.streak)).width),cM=Math.max(40,h2.measureText('×'+mult()).width);
    h2.font="italic 800 28px 'Barlow Condensed',sans-serif";const cR=Math.max(30,h2.measureText(G.rk||'-').width),cA=Math.max(56,h2.measureText(acc).width);
    h2.font="800 30px Rubik,sans-serif";const wS=h2.measureText(sc).width;
    const gap=16,w=Math.max(24+wS+70,24+cS+cM+cR+cA+gap*3),f=Math.min(1,room/w);
    h2.save();h2.translate(x0,H-12);h2.scale(f,f);h2.translate(0,-ph);
    plate(0,0,w,ph);h2.textAlign='left';h2.textBaseline='alphabetic';
    h2.font="11px 'Share Tech Mono',monospace";h2.fillStyle='rgba(232,237,242,.7)';h2.fillText('SCORE',12,26);
    h2.font="800 30px Rubik,sans-serif";h2.fillStyle=G.son?'#7ff6ff':'#ffffff';h2.fillText(sc,12+52,33);
    const r2=54,xs=12,xm=xs+cS+gap,xr=xm+cM+gap,xa=xr+cR+gap;
    h2.font="11px 'Share Tech Mono',monospace";h2.fillStyle='rgba(232,237,242,.7)';h2.fillText('STREAK',xs,r2);h2.fillText('MULT',xm,r2);h2.fillText('RANK',xr,r2);h2.fillText('ACC',xa,r2);
    h2.font="800 26px Rubik,sans-serif";h2.fillStyle='#ffffff';h2.fillText(String(G.streak),xs,r2+36);h2.fillStyle=G.son?'#7ff6ff':'#f2c94c';h2.fillText('×'+mult(),xm,r2+36);
    h2.font="italic 800 28px 'Barlow Condensed',sans-serif";const rk=G.rk||'-';h2.fillStyle=rk[0]==='S'?'#7ff6ff':rk==='F'?'#ff2e4d':'#e8edf2';h2.fillText(rk,xr,r2+36);
    h2.fillStyle='#e8edf2';h2.fillText(acc,xa,r2+36);h2.restore()}
  try{bandDraw(W,H);myPlate(W,H)}catch(e){console.warn('band',e)}
  // Flowmaxx: full-screen slam on activation, then a live border while it lasts
  if(G.son){const p=.5+.5*Math.sin(T*10);h2.strokeStyle=`rgba(127,246,255,${.35+.35*p})`;h2.lineWidth=4+4*p;h2.strokeRect(3,3,W-6,H-6)}
  if(FMX>0)FMX=Math.max(0,FMX-dtf*.9);
  if(G.son||FMX>0){const e=1-FMX,slam=FMX>0&&e<.15?1+1.2*(1-e/.15):1,p=.5+.5*Math.sin(T*10);
    if(FMX>0&&e<.25){h2.save();offHwy(h2,W,H);h2.fillStyle=`rgba(220,255,255,${.85*(1-e/.25)})`;h2.fillRect(0,0,W,H);h2.restore()}
    railText(1,G.son?'BOOST ×2':'BOOST',`rgba(${G.son?127:200},246,255,${G.son?.75+.25*p:FMX})`,slam,.74,.26)}
  // ready: pulsing prompt under the highway plus a short slam the moment it becomes available
  const rdy=G.se>=50&&!G.son&&state==='play';if(rdy&&!G.wasRdy)G.rdyT=performance.now();G.wasRdy=rdy;
  if(rdy){const q=.5+.5*Math.sin(T*9),tb=$('#tbar'),y=G.practice&&!tb.hidden?H-(tb.offsetHeight+8)-26:H-43,txt='BOOST READY · SHIFT';h2.save();h2.textAlign='center';h2.textBaseline='middle';h2.font="italic 800 22px 'Barlow Condensed',sans-serif";
    const tw=h2.measureText(txt).width+36;const px=W-12-tw/2;h2.fillStyle=`rgba(4,30,36,${.78})`;h2.beginPath();h2.roundRect(px-tw/2,y-17,tw,34,17);h2.fill();h2.strokeStyle=`rgba(127,246,255,${.5+.5*q})`;h2.lineWidth=2+2*q;h2.stroke();
    h2.shadowColor='#7ff6ff';h2.shadowBlur=12+14*q;h2.fillStyle='#e9feff';h2.fillText(txt,px,y+1);h2.restore();
    const re=(performance.now()-(G.rdyT||0))/1000;if(re<1.1){const a=re<.8?1:1-(re-.8)/.3,sc=1+1.2*Math.max(0,1-re/.15);gutterSlam(W,H,'BOOST','READY',58,sc,a,'')}}
  // activation: huge slam, x2 SCORE, shockwave rings from the strike line, cyan screen wash
  if(FMX>0){const e=1-FMX;h2.save();offHwy(h2,W,H);
    {const g=h2.createRadialGradient(geo.cx,geo.hitY,10,geo.cx,geo.hitY,Math.max(W,H));g.addColorStop(0,`rgba(127,246,255,${.45*FMX})`);g.addColorStop(1,`rgba(60,120,255,${.18*FMX})`);h2.fillStyle=g;h2.fillRect(0,0,W,H)}
    h2.globalCompositeOperation='lighter';for(let r=0;r<3;r++){const f=e*1.4-r*.12;if(f<=0||f>1)continue;h2.strokeStyle=`rgba(127,246,255,${(1-f)*.9})`;h2.lineWidth=10*(1-f)+2;h2.beginPath();h2.ellipse(geo.cx,geo.hitY,f*W*.75,f*W*.75*.38,0,0,6.283);h2.stroke()}
    h2.restore();const sc=1+2*Math.max(0,1-e/.12),a=e<.65?1:Math.max(0,1-(e-.65)/.35);gutterSlam(W,H,'BOOST','×2',110,sc,a,'SCORE')}}
