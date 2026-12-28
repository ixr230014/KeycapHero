/* ---------- rendering ---------- */
const cv=$('#cv'),g2=cv.getContext('2d');let cw=0,ch=0,dpr=1,hdp=1;
// potato mode draws the playfield at 720p or less (never under 60%); the HUD canvas stays at up to 1x so its text is readable
const ro=new ResizeObserver(()=>{cw=cv.clientWidth;ch=cv.clientHeight;dpr=hdp=Math.min(GQ()<0?1:2,devicePixelRatio||1);if(POT())dpr=Math.min(dpr,Math.max(.6,Math.sqrt(921600/Math.max(1,cw*ch))));cv.width=cw*dpr;cv.height=ch*dpr});ro.observe(cv);
const hc=$('#hudc'),h2=hc.getContext('2d');
const RM=matchMedia('(prefers-reduced-motion: reduce)');
const GFX=()=>S.gfx||'high',POT=()=>GFX()==='potato',GQ=()=>GFX()==='insane'?1:GFX()==='low'||POT()?-1:0;
const look=()=>(S.vis||1700)/1000;
const lanesN=()=>chart?chart.lanes:DIFF[S.diff].lanes;
function mkGeo(){const L=lanesN(),hitY=ch-Math.max(84,ch*.2),topY=ch*.04;
  let bw=Math.min(cw*.9,(hitY-topY)*1.1,L>5?720:640),cx=cw/2,band=null;const n=BAND.p.length;
  if(n&&(state==='play'||state==='pause')&&S.bandV==='full'){const L0=230,g=16;bw=Math.max(150,Math.min(bw,(cw-12-L0-82-g*n)/(n+1)));cx=L0+bw/2;const x0=cx+bw/2+82;band={full:1,x0,mw:bw,g}}
  else if(n&&(state==='play'||state==='pause')){let mw=96;const need=()=>n*(mw+10)+22,freeR=()=>cw-(cx+bw/2+82);
    if(freeR()<need()){const sh=Math.max(0,Math.min(need()-freeR(),cx-bw/2-190));cx-=sh}
    if(freeR()<need()){const d=Math.min(need()-freeR(),Math.max(0,bw-320));bw-=d;cx-=d/2}
    if(freeR()<need())mw=Math.max(46,(freeR()-22)/n-10);else mw=Math.min(150,(freeR()-22)/n-10);band={x0:cx+bw/2+82+14,mw}}
  return {L,hitY,topY,bw,lw:bw/L,cx,band}}
function pr(dt){const p=dt/look(),s=1/(1+3*p);return {s,y:geo.hitY-(geo.hitY-geo.topY)*(1-s)/.75}}
let WV=0,LB=0,SHK=[0,0];function laneX(l,s){const b=Math.max(0,1-s),o=l-(geo.L-1)/2;return geo.cx+o*geo.lw*s*(1+LB*b*Math.sin(s*9-T*3.3+o*.4))+HB*b*b+WV*b*Math.sin(s*13-T*5.5)}
function rr(x,y,w,h,r){g2.beginPath();g2.roundRect(x,y,w,h,r)}
function rrH(x,y,w,h,r){h2.beginPath();h2.roundRect(x,y,w,h,r)}
function spRim(n,p,al){const w=geo.lw*.74*p.s,h=w*.66;g2.strokeStyle=`rgba(127,246,255,${al*(.75+.25*Math.sin(T*12))})`;g2.lineWidth=Math.max(1.5,2.5*p.s);
  for(const l of n.lanes){const x=laneX(l,p.s);rr(x-w/2-4,p.y-h/2-4,w+8,h+8,w*.24);g2.stroke()}}
function cap(x,y,w,l,legend,pressed,alpha,glow){
  const P=PAL[l],h=w*.66,lift=pressed?h*.05:h*.16;g2.globalAlpha=alpha;
  const pt=POT();if(!pt){g2.fillStyle='rgba(0,0,0,.35)';rr(x-w/2+w*.04,y-h/2+h*.12,w,h,w*.2);g2.fill()}
  g2.fillStyle=P.side;rr(x-w/2,y-h/2,w,h,w*.2);g2.fill();
  const iw=w*.78,ih=h*.7,ix=x-iw/2,iy=y-h/2+h*.08-lift+h*.12;
  g2.fillStyle=glow?P.edge:P.top;rr(ix,iy,iw,ih,w*.14);g2.fill();
  if(!pt){g2.strokeStyle='rgba(255,255,255,.45)';g2.lineWidth=Math.max(1,w*.025);g2.beginPath();g2.moveTo(ix+w*.12,iy+1);g2.lineTo(ix+iw-w*.12,iy+1);g2.stroke()}
  if(legend&&w>(pt?30:18)){g2.fillStyle='rgba(27,21,17,.85)';g2.font=`700 ${Math.round(w*.3)}px Rubik,sans-serif`;g2.textAlign='center';g2.textBaseline='middle';g2.fillText(legend,x,iy+ih/2+1)}
  g2.globalAlpha=1;
}
/* ---------- 3D background (WebGL, three.js + bloom), 2D fallback if unavailable ---------- */
let B3=null,B3o=null,b3Loading=false;
function applyGfx(){const lo=GQ()<0;document.body.classList.toggle('potato',POT());if(lo){B3=null;$('#bg').style.opacity=0;cv.style.opacity=1}else if(B3o){B3=B3o;$('#bg').style.opacity=1}else if(!b3Loading)initBG();ro.disconnect();ro.observe(cv)}
const loadScript=src=>new Promise((res,rej)=>{const s=document.createElement('script');s.src=src;s.onload=res;s.onerror=()=>rej(new Error(src));document.head.append(s)});

