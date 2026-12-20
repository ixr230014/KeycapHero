/* ---------- visualizer stack: unlocked one by one as intensity climbs ---------- */
const VZ={c:null,x:null,spec:null,sx:null,peaks:new Float32Array(64),terr:[],t:0};
function vzA(I,th){return Math.max(0,Math.min(1,(I-th)/.18))}
function vizDraw(W,H,I,bp,bass,hue,dtf,live,cyY){
  if(GQ()<0&&S.trip!=='always')return;
  if(!VZ.c){VZ.c=document.createElement('canvas');VZ.x=VZ.c.getContext('2d');VZ.spec=document.createElement('canvas');VZ.spec.width=256;VZ.spec.height=180;VZ.sx=VZ.spec.getContext('2d')}
  const pw=Math.round(W/2),ph=Math.round(H/2);if(VZ.c.width!==pw||VZ.c.height!==ph){VZ.c.width=pw;VZ.c.height=ph}
  const x=VZ.x,hasLR=live&&anL&&state==='play';if(hasLR){anL.getFloatTimeDomainData(tL);anR.getFloatTimeDomainData(tR)}else for(let i=0;i<1024;i++){tL[i]=(tbuf[i*2]-128)/128;tR[i]=(tbuf[(i*2+37)%2048]-128)/128}
  const a0=Math.min(.85,.1+.75*I);g2.globalCompositeOperation='lighter';
  // 1. spectrogram waterfall, mirrored up both sides
  {const sp=VZ.sx;sp.drawImage(VZ.spec,0,-1);sp.globalCompositeOperation='destination-out';sp.fillStyle='rgba(0,0,0,.035)';sp.fillRect(0,0,256,180);sp.globalCompositeOperation='source-over';const row=sp.createImageData(256,1);for(let i=0;i<256;i++){const v=fbuf[Math.floor(Math.pow(i/256,1.7)*420)]/255,hh=(hue+i*1.2+v*160)%360;const [r2,g3,b2]=hsl2rgb(hh/360,1,Math.min(.6,v*v*.75));row.data[i*4]=r2;row.data[i*4+1]=g3;row.data[i*4+2]=b2;row.data[i*4+3]=255}sp.putImageData(row,0,179);
   const a=.1+.3*vzA(I,0),w=W*.2;g2.globalAlpha=a;g2.save();g2.translate(0,H);g2.rotate(-Math.PI/2);g2.drawImage(VZ.spec,0,0,H,w);g2.restore();g2.save();g2.translate(W,0);g2.rotate(Math.PI/2);g2.drawImage(VZ.spec,0,0,H,w);g2.restore();g2.globalAlpha=1}
  // 2. Winamp-style mirrored bars with falling peak caps, top and bottom
  {const a=vzA(I,.08);if(a>0){const n=64,bw=W/n;for(let i=0;i<n;i++){const d=Math.abs(i-(n-1)/2)/(n/2),v=fbuf[2+Math.floor(Math.pow(d,1.5)*360)]/255,hgt=v*v*H*(.12+.18*I);VZ.peaks[i]=Math.max(VZ.peaks[i]-dtf*H*.15,hgt);
     g2.fillStyle=hsl(hue+i*6,100,55,.35*a);g2.fillRect(i*bw+1,H-hgt,bw-2,hgt);g2.fillRect(i*bw+1,0,bw-2,hgt*.6);g2.fillStyle=hsl(hue+i*6+60,100,75,.7*a);g2.fillRect(i*bw+1,H-VZ.peaks[i]-3,bw-2,2);g2.fillRect(i*bw+1,VZ.peaks[i]*.6+1,bw-2,2)}}}
  // phosphor buffer for scopes: fade the old frame, draw the new one
  x.globalCompositeOperation='destination-out';x.fillStyle=`rgba(0,0,0,${.32-.12*I})`;x.fillRect(0,0,pw,ph);x.globalCompositeOperation='lighter';
  const sc=pw/W;x.setTransform(sc,0,0,sc,0,0);
  // 3. circular oscilloscope ring around the vanishing point
  {const a=vzA(I,.15);if(a>0){const R=Math.min(W,H)*(.16+.06*bass+.04*bp);x.strokeStyle=hsl(hue+180,100,65,.55*a);x.lineWidth=2;x.beginPath();
     for(let i=0;i<=256;i++){const k=i%256,an2=k/256*6.283+T*.4,v=tL[k*4%1024]+tR[k*4%1024],rr2=R*(1+v*(.25+.5*I));const px=W/2+Math.cos(an2)*rr2,py=cyY+Math.sin(an2)*rr2;i?x.lineTo(px,py):x.moveTo(px,py)}x.stroke()}}
  // 4. Lissajous XY scopes in the upper corners
  {const a=vzA(I,.25);if(a>0){for(const [cx,rot] of [[W*.13,0],[W*.87,Math.PI/4]]){const cy=H*.3,R=Math.min(W,H)*(.1+.08*I);x.save();x.translate(cx,cy);x.rotate(rot+(rot?0:T*.1));x.strokeStyle=hsl(hue+(rot?90:0)+T*30,100,65,.6*a);x.lineWidth=1.4;x.beginPath();
       for(let i=0;i<1024;i+=2){const px=tL[i]*R*1.3,py=-tR[i]*R*1.3;i?x.lineTo(px,py):x.moveTo(px,py)}x.stroke();x.restore()}}}
  // 5. vectorscope (mid/side) blooms at the bottom corners
  {const a=vzA(I,.38);if(a>0){for(const cx of [W*.1,W*.9]){const cy=H*.78,R=Math.min(W,H)*(.12+.08*I);x.fillStyle=hsl(hue+240,100,70,.5*a);
       for(let i=0;i<1024;i+=3){const m=(tL[i]+tR[i])*.5,sd=(tL[i]-tR[i])*.5;x.fillRect(cx+sd*R*2-1,cy-m*R*2-1,2,2)}
       x.strokeStyle=hsl(hue+240,60,70,.25*a);x.beginPath();x.arc(cx,cy,R*1.1,0,6.283);x.stroke()}}}
  // 6. spiral spectrum unwinding from the centre
  {const a=vzA(I,.5);if(a>0){const N=180;x.lineWidth=2;for(let k=0;k<N;k++){const f=k/N,v=fbuf[2+Math.floor(f*f*380)]/255,an2=f*6.283*4+T*(.6+I),rr2=Math.min(W,H)*(.04+.5*f),len=v*v*(10+60*I);
       x.strokeStyle=hsl(hue+f*720,100,60,(.15+.7*v)*a);x.beginPath();x.moveTo(W/2+Math.cos(an2)*rr2,cyY+Math.sin(an2)*rr2*.8);x.lineTo(W/2+Math.cos(an2)*(rr2+len),cyY+Math.sin(an2)*(rr2+len)*.8);x.stroke()}}}
  // 7. rose curves (petal count from the band balance) breathing on the beat
  {const a=vzA(I,.62);if(a>0){for(let j=0;j<3;j++){const kk=3+j*2+Math.round(bass*4),R=Math.min(W,H)*(.25+.12*j)*(1+.12*bp);x.strokeStyle=hsl(hue+j*120+T*40,100,62,.35*a);x.lineWidth=1.5;x.beginPath();
       for(let i=0;i<=360;i++){const th=i/360*6.283*(kk%2?1:2),rr2=R*Math.cos(kk*th+T*(j+1)*.3)*(1+.3*fbuf[4+j*30]/255);const px=W/2+Math.cos(th+T*.2)*rr2,py=cyY+Math.sin(th+T*.2)*rr2;i?x.lineTo(px,py):x.moveTo(px,py)}x.stroke()}}}
  // 8. ridgeline spectrum terrain scrolling up the sides
  {const a=vzA(I,.72);VZ.t+=dtf;if(VZ.t>.06){VZ.t=0;const row=new Float32Array(48);for(let i=0;i<48;i++)row[i]=fbuf[2+Math.floor(Math.pow(i/48,1.6)*360)]/255;VZ.terr.unshift(row);if(VZ.terr.length>22)VZ.terr.pop()}
   if(a>0){for(const side of [0,1])for(let r3=VZ.terr.length-1;r3>=0;r3--){const row=VZ.terr[r3],y0=H*.95-r3*H*.04,w=W*.26,x0=side?W-w-8:8;x.strokeStyle=hsl(hue+r3*12,100,60,(1-r3/22)*.6*a);x.lineWidth=1.3;x.beginPath();
       for(let i=0;i<48;i++){const px=x0+(side?w-i/47*w:i/47*w),py=y0-row[i]*row[i]*H*.12*(1+I);i?x.lineTo(px,py):x.moveTo(px,py)}x.stroke()}}}
  // 10. oscilloscope wall: traces stacked in perspective, unlocking one by one
  {for(let j=0;j<6;j++){const a=vzA(I,.04+j*.1);if(!a)continue;const yy=H*(j%2?.18+j*.05:.82-j*.05),sc2=.6+.15*j,amp=H*(.04+.05*I)*sc2,src=j%2?tR:tL;
     x.strokeStyle=hsl(hue+j*55+T*20,100,62,.5*a);x.lineWidth=1+sc2;x.beginPath();const sk=Math.sin(T*.4+j)*.15*I;
     for(let i=0;i<512;i++){const xx=W*(.5+(i/511-.5)*(1.1+.3*j*I)),yv=yy+src[(i*2+j*37)%1024]*amp+(xx-W/2)*sk;i?x.lineTo(xx,yv):x.moveTo(xx,yv)}x.stroke()}}
  // 11. coronal orbs: glowing spheres orbiting the vanishing point, each with a spectrum corona
  {const a=vzA(I,.12);if(a>0){const n=2+Math.floor(I*6);for(let o=0;o<n;o++){const ph=o/n*6.283+T*(.25+.35*I)*(o%2?1:-1),orr=Math.min(W,H)*(.2+.12*Math.sin(T*.3+o)+.08*I),ox=W/2+Math.cos(ph)*orr*1.5,oy=cyY+Math.sin(ph)*orr*.7,R=Math.min(W,H)*(.025+.025*I)*(1+.4*bp);
     const gg=x.createRadialGradient(ox,oy,0,ox,oy,R*2.2);gg.addColorStop(0,hsl(hue+o*45,100,85,.9*a));gg.addColorStop(.45,hsl(hue+o*45+30,100,55,.5*a));gg.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=gg;x.beginPath();x.arc(ox,oy,R*2.2,0,6.283);x.fill();
     x.lineWidth=1.6;for(let k=0;k<48;k++){const v=fbuf[2+((k*7+o*13)%48)*6]/255,an2=k/48*6.283+T*(1+o*.2),l=v*v*R*(1.5+3*I);x.strokeStyle=hsl(hue+o*45+k*4,100,65,(.2+.7*v)*a);x.beginPath();x.moveTo(ox+Math.cos(an2)*R*1.1,oy+Math.sin(an2)*R*1.1);x.lineTo(ox+Math.cos(an2)*(R*1.1+l),oy+Math.sin(an2)*(R*1.1+l));x.stroke()}}}}
  // 12. scope tunnel: the last waveforms drawn on frames receding into the vanishing point
  {VZ.wh=VZ.wh||[];VZ.whT=(VZ.whT||0)+dtf;if(VZ.whT>.04){VZ.whT=0;const w2=new Float32Array(128);for(let i=0;i<128;i++)w2[i]=tL[i*8]+tR[i*8];VZ.wh.unshift(w2);if(VZ.wh.length>16)VZ.wh.pop()}
   const a=vzA(I,.0);if(a>0)for(let j=0;j<VZ.wh.length;j++){const f=1-j/16,sw=W*(.15+.85*f*f),sh=H*(.1+.8*f*f),cx=W/2,cy=cyY+(H*.5-cyY)*f*f,w2=VZ.wh[j];x.strokeStyle=hsl(hue+j*22,100,62,(.18+.5*I)*f*a);x.lineWidth=1+f*1.5;
     for(const yy of [cy-sh/2,cy+sh/2]){x.beginPath();for(let i=0;i<128;i++){const px=cx-sw/2+i/127*sw,py=yy+w2[i]*sh*.12*(yy<cy?-1:1);i?x.lineTo(px,py):x.moveTo(px,py)}x.stroke()}
     for(const xx of [cx-sw/2,cx+sw/2]){x.beginPath();for(let i=0;i<128;i++){const py=cy-sh/2+i/127*sh,px=xx+w2[i]*sw*.08*(xx<cx?-1:1);i?x.lineTo(px,py):x.moveTo(px,py)}x.stroke()}}}
  // 13. Lissajous mandala: the stereo XY trace mirrored six ways around the centre
  {const a=vzA(I,.18);if(a>0){const R=Math.min(W,H)*(.16+.14*I)*(1+.15*bp);for(let m=0;m<6;m++){x.save();x.translate(W/2,cyY);x.rotate(m*Math.PI/3+T*.15);if(m%2)x.scale(1,-1);x.strokeStyle=hsl(hue+m*30+T*25,100,66,.38*a);x.lineWidth=1.2;x.beginPath();
     for(let i=0;i<1024;i+=3){const px=(tL[i]+tR[i])*R*.9,py=(tL[i]-tR[i])*R*1.8+R*.6;i?x.lineTo(px,py):x.moveTo(px,py)}x.stroke();x.restore()}}}
  // 14. edge scopes: vertical waveforms racing up both screen edges
  {const a=vzA(I,.1);if(a>0)for(const [x0,src,dir] of [[W*.035,tL,1],[W*.965,tR,-1],[W*.075,tR,1],[W*.925,tL,-1]]){x.strokeStyle=hsl(hue+(dir>0?0:180)+x0,100,65,.5*a);x.lineWidth=1.4;x.beginPath();
     for(let i=0;i<256;i++){const py=H-i/255*H,px=x0+src[(i*4+Math.floor(T*900))%1024]*W*(.03+.05*I)*dir;i?x.lineTo(px,py):x.moveTo(px,py)}x.stroke()}}
  // 15. concentric scope rings: three more circular oscilloscopes at different radii and spins
  {const a=vzA(I,.3);if(a>0)for(let j=1;j<=3;j++){const R=Math.min(W,H)*(.16+.1*j)*(1+.05*bp),src=j%2?tL:tR;x.strokeStyle=hsl(hue+120+j*40,100,64,.35*a);x.lineWidth=1.3;x.beginPath();
     for(let i=0;i<=200;i++){const k=i%200,an2=k/200*6.283+T*(j%2?.3:-.4)*j,rr2=R*(1+src[(k*5)%1024]*(.2+.35*I));const px=W/2+Math.cos(an2)*rr2,py=cyY+Math.sin(an2)*rr2*.85;i?x.lineTo(px,py):x.moveTo(px,py)}x.stroke()}}
  // 9. beat starburst: lines fired from the centre on strong beats
  {const a=vzA(I,.82);if(a>0&&bp>.55){const n=48;x.lineWidth=1.5;for(let k=0;k<n;k++){const an2=k/n*6.283+T,r1=Math.min(W,H)*.1,r2=r1+Math.max(W,H)*.6*bp;x.strokeStyle=hsl(hue+k*15,100,70,.25*a*bp);x.beginPath();x.moveTo(W/2+Math.cos(an2)*r1,cyY+Math.sin(an2)*r1);x.lineTo(W/2+Math.cos(an2)*r2,cyY+Math.sin(an2)*r2);x.stroke()}}}
  x.setTransform(1,0,0,1,0,0);g2.globalAlpha=a0;g2.drawImage(VZ.c,0,0,W,H);g2.globalAlpha=1;g2.globalCompositeOperation='source-over'}
function hsl2rgb(h,s,l){const f=n=>{const k=(n+h*12)%12,a=s*Math.min(l,1-l);return Math.round(255*(l-a*Math.max(-1,Math.min(k-3,9-k,1))))};return [f(0),f(8),f(4)]}
let HVS=0;
/* heaviness from the audio: bright wall of distorted highs and fast tempo push visuals darker and more staticky */
function heavyOf(){if(!A||!A.sf)return 0;if(A.heavy!=null)return A.heavy;const NB=36,sf=A.sf,n=sf.length/NB|0;let hi=0,tot=0;for(let i=0;i<n;i++)for(let k=0;k<NB;k++){const v=sf[i*NB+k];tot+=v;if(k>=20)hi+=v}
  const hiF=tot?hi/tot:0,c=x=>Math.max(0,Math.min(1,x));return A.heavy=c(c((hiF-.2)*10)*.65+c(((A.bpm||120)-120)/50)*.35+(A.peaks&&A.dur&&A.peaks.length/A.dur>8.5?.1:0))}
let DTF=.016,FMX=0,PD={bp:0,hue:0,rip:0},PUNCH=0,HOLDS=[0,0,0,0,0,0];
/* palettes generated from the song: base hue from the name hash, scheme from tempo, spread from brightness; a new one each section.
   Saturation stays low until full intensity or Flowmaxx. */
const PAL3={d:[0,.33,.67],t:[.6,.6,.7],sp:.3,sat:.3,cur:null,key:'',h0:0,dir:1};
/* themes: album art (ID3 cover), the song's own sound, or a preset. The shader palette is a cosine palette, so a target hue is turned into a phase */
const THEMES={auto:'Auto: album art, else the sound',art:'Album art only',sound:'From the sound',neon:'Neon',inferno:'Inferno',glacier:'Glacier',acid:'Acid',vapor:'Vapor',gold:'Gold'};
const THP={neon:[.87,.5,.76],inferno:[.0,.06,.11],glacier:[.53,.58,.62],acid:[.24,.86,.15],vapor:[.93,.48,.77],gold:[.11,.13,.09]};
const cosHue=(d,x)=>{const c=[0,1,2].map(j=>.5+.5*Math.cos(6.2831*(x+d[j]))),mx=Math.max(...c),mn=Math.min(...c),df=mx-mn||1e-6;let h=mx===c[0]?((c[1]-c[2])/df)%6:mx===c[1]?(c[2]-c[0])/df+2:(c[0]-c[1])/df+4;return ((h/6)%1+1)%1};
const PHT=[];for(let i=0;i<720;i++){const a=i/720;PHT.push([cosHue([a,a+1/3,a+2/3],0),a])}
const hd=(a,b)=>{const d=Math.abs(a-b)%1;return Math.min(d,1-d)};
function phaseFor(h){let b=PHT[0];for(const q of PHT)if(hd(q[0],h)<hd(b[0],h))b=q;return b[1]}
function themeNow(){const th=S.theme||'auto';if((th==='auto'||th==='art')&&song&&song.artH)return {h:song.artH,sp:.1};if(THP[th])return {h:THP[th],sp:.12};return null}
function id3Art(ab){const u=new Uint8Array(ab);if(u.length<20||u[0]!==73||u[1]!==68||u[2]!==51)return null;const ver=u[3],fl=u[5],ss=o=>(u[o]&127)<<21|(u[o+1]&127)<<14|(u[o+2]&127)<<7|(u[o+3]&127),end=Math.min(u.length,10+ss(6));let o=10;
  if(fl&64)o+=ver===4?ss(10):((u[10]<<24|u[11]<<16|u[12]<<8|u[13])>>>0)+4;
  while(o+10<end){let id,sz,hd2;if(ver===2){id=String.fromCharCode(u[o],u[o+1],u[o+2]);sz=u[o+3]<<16|u[o+4]<<8|u[o+5];hd2=6}else{id=String.fromCharCode(u[o],u[o+1],u[o+2],u[o+3]);sz=ver===4?ss(o+4):(u[o+4]<<24|u[o+5]<<16|u[o+6]<<8|u[o+7])>>>0;hd2=10}
    if(!/^[A-Z0-9]{3,4}$/.test(id)||sz<=0||o+hd2+sz>u.length)break;
    if(id==='APIC'||id==='PIC'){const fe=o+hd2+sz;let p=o+hd2;const enc=u[p++];let mime='image/jpeg';
      if(id==='PIC'){mime=/png/i.test(String.fromCharCode(u[p],u[p+1],u[p+2]))?'image/png':'image/jpeg';p+=3}else{const s0=p;while(p<fe&&u[p])p++;mime=new TextDecoder().decode(u.subarray(s0,p))||'image/jpeg';p++}
      p++;if(enc===1||enc===2){while(p+1<fe&&!(u[p]===0&&u[p+1]===0))p+=2;p+=2}else{while(p<fe&&u[p])p++;p++}
      if(!/^image\//.test(mime))mime=/png/i.test(mime)?'image/png':'image/jpeg';return new Blob([u.slice(p,fe)],{type:mime})}
    o+=hd2+sz}return null}
async function artHues(blob){const bm=await createImageBitmap(blob),c=document.createElement('canvas');c.width=c.height=48;const x=c.getContext('2d');x.drawImage(bm,0,0,48,48);const px=x.getImageData(0,0,48,48).data,bins=new Float32Array(36);let tw=0;
  for(let i=0;i<px.length;i+=4){const r=px[i]/255,g=px[i+1]/255,b=px[i+2]/255,mx=Math.max(r,g,b),mn=Math.min(r,g,b),df=mx-mn,sa=mx?df/mx:0;if(sa<.2||mx<.18)continue;
    let h=mx===r?((g-b)/df)%6:mx===g?(b-r)/df+2:(r-g)/df+4;h=((h/6)%1+1)%1;const w=sa*sa*mx;const k=h*36;bins[Math.floor(k)%36]+=w;bins[(Math.floor(k)+1)%36]+=w*.5;bins[(Math.floor(k)+35)%36]+=w*.5;tw+=w}
  if(tw<20)return null;const out=[];const b2=[...bins];for(let n=0;n<3;n++){let bi=0;for(let i=1;i<36;i++)if(b2[i]>b2[bi])bi=i;if(b2[bi]<tw*.04)break;out.push((bi+.5)/36);for(let d=-4;d<=4;d++)b2[(bi+d+36)%36]=0}
  while(out.length&&out.length<3)out.push((out[0]+.04*out.length)%1);return out.length?out:null}

function palFor(i){const TH=themeNow();if(TH){const h=TH.h[i%TH.h.length],a=phaseFor(h);return {d:[a,a+1/3,a+2/3],sp:TH.sp}}
  const SD=SDV,base=(.62+.55*SD[1]+SD[0]*.15+i*.13)%1,sch=Math.floor(((SD[0]*7+i*.53)%1)*4),
  off=[[0,.07,.15],[0,.42,.58],[0,.33,.67],[0,.5,.06]][sch],br=SD[1];
  return {d:off.map(o=>base+o),sp:.18+.25*br+.1*SD[2]}}
let THPV=0;
function palStep(I,son,secI,dtf){const tg=palFor(Math.max(0,secI||0));const pv=!$('#optP').hidden||performance.now()<THPV;const full=son||pv?1:Math.max(0,Math.min(1,(I-.78)/.15));
  const k=Math.min(1,dtf*(pv?5:1.2));for(let j=0;j<3;j++){let dd=tg.d[j]-PAL3.d[j];dd-=Math.round(dd);PAL3.d[j]+=dd*k}
  PAL3.sp+=((tg.sp+(1-tg.sp)*full)-PAL3.sp)*k;PAL3.sat+=((.28+.72*full)-PAL3.sat)*Math.min(1,dtf*2);
  const c=j=>.5+.5*Math.cos(6.2831*PAL3.d[j]);PAL3.t=[c(0),c(1),c(2)];PAL3.full=full;PAL3.h0=cosHue(PAL3.d,0);let dd2=cosHue(PAL3.d,.02)-PAL3.h0;dd2-=Math.round(dd2);PAL3.dir=dd2<0?-1:1}
