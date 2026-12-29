/* ---------- background: one self-contained WebGL fractal shader (no libraries, nothing to download).
   Julia-set zoom, kaleidoscopic fold fractal, domain-warp phasing, sacred-geometry lattice, a tunnel of jester faces,
   and a smeared colour-split feedback loop. k (0..1) is how hard it goes: chill in the menu, full only when you're locked in ---------- */
let BG_ERR='';
function initBG(){
  if(B3o||b3Loading)return;b3Loading=true;
  try{const cv3=$('#bg'),gl=cv3.getContext('webgl',{antialias:false,premultipliedAlpha:false,preserveDrawingBuffer:false});
    if(!gl){BG_ERR='WebGL is not available in this browser';b3Loading=false;return}
    const sh=(t,s)=>{const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))throw new Error('shader: '+gl.getShaderInfoLog(o));return o};
    const prog=fs=>{const p=gl.createProgram();gl.attachShader(p,sh(gl.VERTEX_SHADER,'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}'));gl.attachShader(p,sh(gl.FRAGMENT_SHADER,fs));gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error('link: '+gl.getProgramInfoLog(p));return p};
    const P=prog(`precision highp float;
uniform vec2 R,off;uniform vec4 sd;uniform float t,k,bp,bass,hi,hue,flash,gr;uniform sampler2D prev;
uniform vec3 pd,pt;uniform float psp,psat;
vec3 pal(float x){vec3 c=.5+.5*cos(6.2831*(x*psp+pd));float l=dot(c,vec3(.3,.5,.2));return mix(vec3(l*l)*(.35+pt)*1.1,c,psat);}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
float sm(float d,float w){return 1.-smoothstep(0.,w,d);}
// visionary-temple layer: eye tiles, crowned faces, nested arches
// nature layer, shaped by the song's seed: sunflower phyllotaxis and a branching tree
vec4 phyl(vec2 p,float tt,float hu,float bp){float c=.028+.012*sd.z,r=length(p);float n=floor(pow(r/c,2.));
  float th0=atan(p.y,p.x),best=9.,bi=0.;
  for(int j=0;j<23;j++){float o=j==0?0.:j<12?1.:-1.;int jj=j<12?j:j-11;float f=jj==1?1.:jj==2?2.:jj==3?3.:jj==4?5.:jj==5?8.:jj==6?13.:jj==7?21.:jj==8?34.:jj==9?55.:jj==10?89.:144.;
    float m=n+o*f;if(m<0.)continue;float th=m*2.39996323+tt*(.06+.08*sd.x);vec2 q=c*sqrt(m)*vec2(cos(th),sin(th));float d=length(p-q);if(d<best){best=d;bi=m;}}
  float sz=c*(.42+.18*sin(bi*.07-tt*2.5)+.15*bp);float fl=1.-smoothstep(sz*.6,sz,best);
  vec3 col=mix(pal(hu+.12+bi*.0007*(1.+sd.y*3.)),vec3(1.,.85,.3),.35*exp(-r*4.));col*=.6+.4*(1.-best/sz);
  return vec4(col,fl*smoothstep(.95,.5,r));}
float tree(vec2 p,float tt,float g){float d=9.,s=1.,an=.32+.4*sd.y+.06*sin(tt*.27),sc=1.28+.15*sd.z;
  for(int i=0;i<11;i++){if(float(i)>2.+9.*g)break;d=min(d,length(vec2(p.x,p.y-clamp(p.y,0.,.28)))/s);
    p.y-=.28;p.x=abs(p.x);p=rot(an+.05*sin(tt*.5+float(i)))*p;p*=sc;s*=sc;}
  return d;}
float hsh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hsh(i),hsh(i+vec2(1,0)),f.x),mix(hsh(i+vec2(0,1)),hsh(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*vn(p);p=rot(.5)*p*2.03+3.1;a*=.5;}return v;}
void main(){vec2 fc=gl_FragCoord.xy,uv=(fc-.5*R)/R.y+off;
  float K=k;
  // circling and descending: the camera orbits and rolls, harder as you climb
  uv=rot(t*.06*(.3+K)+.25*K*sin(t*.13))*uv+.07*K*vec2(cos(t*.29),sin(t*.37));
  uv+=K*.045*vec2(sin(uv.y*7.+t*1.3),cos(uv.x*6.-t*1.1))+K*.02*bass*vec2(sin(t*9.),cos(t*7.));
  uv+=K*K*.06*vec2(sin(uv.y*17.-t*3.1+sin(uv.x*5.)),cos(uv.x*15.+t*2.7))*(.5+bp);uv*=1.-.12*bp*K*K;
  float r=length(uv)+1e-4,a=atan(uv.y,uv.x);
  float n=6.+2.*floor(K*4.);float seg=6.2831/n;float ak=mod(a+t*.04,seg);ak=abs(ak-seg*.5);
  vec2 p=vec2(cos(ak),sin(ak))*r;
  // julia set, breathing zoom
  vec2 z=rot(t*.07)*uv*(1.25+.35*sin(t*.11)-.25*bp*K);vec2 jc=vec2(-.79+.12*sin(t*.13)+.14*(sd.x-.5),.16+.08*cos(t*.17)+.12*(sd.w-.5));float it=0.;
  for(int i=0;i<44;i++){z=vec2(z.x*z.x-z.y*z.y,2.*z.x*z.y)+jc;if(dot(z,z)>16.)break;it+=1.;}
  float jn=it<43.?it-log2(log2(dot(z,z)))+4.:0.;
  vec3 col=pal(jn*.045+hue+t*.02)*smoothstep(0.,14.,jn)*(.35+.65*K)*.75*pow(.5+.5*sin(jn*1.1-t*2.5),2.);
  // kaleidoscopic fold fractal
  vec2 q=p*(1.6+.5*sin(t*.17))*rot(t*.07);float acc=0.,trap=9.;
  for(int i=0;i<7;i++){q=abs(q)/dot(q,q)-vec2(.72+.08*sin(t*.31)+.05*bass+.14*(sd.y-.5),.52+.08*cos(t*.23)+.12*(sd.z-.5));q*=rot(.3*sin(t*.11)+.4*(sd.x-.5));acc+=exp(-abs(length(q)-1.)*5.);trap=min(trap,abs(q.x*q.y));}
  col+=(pal(acc*.11+hue+.33+r*.6-t*.05)*pow(acc*.1,2.)*.7+pal(hue+.5+trap)*exp(-trap*60.)*.7)*(.25+.75*K);
  // nature: phyllotaxis portal at the vanishing point, branching trees rising at the sides
  {vec4 ph=phyl(rot(t*.03)*(uv-vec2(0.,.12))*(1.1-.25*K),t,hue,bp);col+=ph.rgb*ph.a*(.25+.9*K);
   vec2 tp=vec2(abs(uv.x)-.55-.1*sd.w,uv.y+.62)*(1.6-.3*K);float td=tree(tp,t,clamp(gr*.6+K*.6,0.,1.));
   col+=pal(hue+.3+tp.y*.3)*(exp(-td*160.)*1.2+exp(-td*25.)*.25)*(.15+.85*K);}
  // sacred-geometry lattice, shifting
  vec2 hx=rot(t*.05)*uv*(4.+2.*sin(t*.09));hx.x*=1.1547;hx.y+=mod(floor(hx.x),2.)*.5;vec2 hf=fract(hx)-.5;
  col+=pal(hue+.66)*sm(abs(length(hf)-.36-.05*sin(t+r*8.)),.03)*(.08+.35*K);
  // infinity mirror: nested screen frames twisting down into the floor of the universe
  {vec2 m=rot(log(r)*(.4+1.2*K)+t*.08)*uv;float wq=max(abs(m.x)/.95,abs(m.y)/.56)+1e-3;float zq=log(wq)*2.4+t*(.3+1.1*K);float li=floor(zq),lf=fract(zq);
   float fr=sm(abs(lf-.5)-.43,.05)+.35*sm(abs(lf-.5)-.47,.012);col+=pal(hue+li*.13+.4)*fr*(.12+1.1*K)*(1.+1.5*bp)*smoothstep(.02,.15,wq);}
  // nebula: breathing gas clouds, domain-warped twice, blooming on the beat
  {vec2 nq=uv*1.6*(1.+.08*sin(t*.4))+vec2(t*.05,-t*.03);float w1=fbm(nq+fbm(nq*1.7+t*.1)*1.8);float w2=fbm(nq*2.3-w1*2.+t*.07);
   vec3 neb=pal(hue+w1*.8+.55)*pow(w1,2.2)*1.6+pal(hue+w2+.1)*pow(w2,3.)*1.2;col+=neb*(.12+.55*K)*(1.+.8*bp*K);}
  // lightspeed: star field stretching into streaks as intensity rises
  {float an=atan(uv.y,uv.x);for(int L=0;L<2;L++){float fl=float(L);float sec=floor(an*(90.+60.*fl)/6.2831);float hs=hsh(vec2(sec,fl*7.));
   float dpt=fract(hs*13.+t*(.08+.9*K*K+.3*bp)*(.5+hs));float rs=dpt*dpt*1.6;float len=.004+(.03+.5*K*K)*dpt*dpt;
   float d=abs(r-rs);float ang=abs(fract(an*(90.+60.*fl)/6.2831)-.5);float stv=smoothstep(len,0.,d)*smoothstep(.12+.1*K,0.,ang)*step(.35,hs);
   col+=mix(vec3(.75,.85,1.),pal(hue+hs),.35+.3*K)*stv*(.6+2.2*K)*dpt;}}
  // slit-scan streaks whooshing past
  {float an=atan(uv.y,uv.x);float id2=floor(an*64./6.2831);float hs=fract(sin(id2*91.7)*4375.85);
   float st=fract(log(r)*(.8+hs)-t*(.6+2.6*K)*(.4+hs)+hs*7.);
   float streak=smoothstep(0.,.015,st)*smoothstep(.3,.015,st)*smoothstep(.04,.35,r);
   float ln=1.-smoothstep(.15,.45,abs(fract(an*64./6.2831)-.5));
   col+=pal(hue+hs*.5+.15)*streak*ln*(.12+2.2*K*K)*(.6+bp);}
  // descending layers: a second kaleidoscope zooming in underneath at a different rate
  {vec2 q2=p*exp(-fract(t*.07*(1.+K))*1.6)*3.;float ac2=0.;for(int i=0;i<5;i++){q2=abs(q2)/dot(q2,q2)-vec2(.9+.1*sd.z,.6);ac2+=exp(-abs(length(q2)-.8)*7.);}
   col+=pal(hue+.6+ac2*.07)*pow(ac2*.12,2.)*smoothstep(.25,.9,K)*.8;}
  col*=.55+.45*K;col+=flash*pal(hue+.8)*.2;
  col*=1.-.55*smoothstep(.2,.9,K)*(1.-sm(abs(fract(r*3.-t*.6)-.5),.18));
  vec3 cc=col/(1.+col);cc=max(mix(vec3(dot(cc,vec3(.333))),cc,1.7),0.);cc=pow(cc,vec3(1.25));cc*=.62+.38*psat;
  vec2 f=fc/R-.5;f*=rot(.004+.02*K*sin(t*.2))*(.985-.012*bass*K-.01*bp*K);vec2 o2=vec2(.002+.005*K,0.);
  vec3 pv=vec3(texture2D(prev,f+.5+o2).r,texture2D(prev,f+.5).g,texture2D(prev,f+.5-o2).b);
  vec3 outc=max(cc,pv*(.62+.3*K)-.02);
  gl_FragColor=vec4(clamp(outc,0.,.96),1.);}`);
    const Q=prog(`precision highp float;
uniform vec2 R;uniform sampler2D s,ui;uniform float t,k,bp,hue,rip,hasUI,hurt,spd,punch,hold,hv,lg;uniform vec4 hq0;uniform vec2 hq1;
uniform vec3 pd,pt;uniform float psp,psat;
vec3 pal(float x){vec3 c=.5+.5*cos(6.2831*(x*psp+pd));float l=dot(c,vec3(.3,.5,.2));return mix(vec3(l*l)*(.35+pt)*1.1,c,psat);}
float h1(float x){return fract(sin(x*127.1)*43758.5453);}
vec4 U(vec2 u){return hasUI>.5?texture2D(ui,u):vec4(0.);}
void main(){vec2 u=gl_FragCoord.xy/R,c=u-.5;float K=k,asp=R.x/R.y;vec2 ca2=c*vec2(asp,1.);float ed=length(ca2)*1.25,rr=dot(ca2,ca2);
  float yd=1.-u.y,fy=clamp((yd-hq0.z)/max(.01,hq1.y-hq0.z),0.,1.),xl=mix(hq0.x,hq0.w,fy),xr=mix(hq0.y,hq1.x,fy);
  float m=lg*smoothstep(-.035,.0,u.x-xl)*smoothstep(-.035,.0,xr-u.x)*smoothstep(hq0.z-.04,hq0.z+.02,yd);
  float rp=rip*(1.-.9*m)+hv*(.35+K)*step(.86,h1(floor(t*18.)))*(1.-m);
  vec2 w=c*(1.+(.04+.12*bp)*K*rr*(1.-.95*m)-.03*K*K*sin(t*.8)*rr*(1.-.95*m));w+=.004*K*K*vec2(sin(u.y*40.+t*20.),0.)*bp*(1.-m);w.x+=hv*(1.-m)*(h1(floor(u.y*R.y/3.)+floor(t*50.))-.5)*.012*(.4+K);
  float sl=floor(u.y*36.+floor(t*14.));w.x+=step(.75,h1(sl))*rp*(h1(sl+3.)-.5)*.14;w.y+=step(.93,h1(sl+7.))*rp*.02;
  float ang=.4*K*K*(.025*sin(t*.37)+.012*sin(t*.91));vec2 uc=w*vec2(asp,1.);uc=mat2(cos(ang),-sin(ang),sin(ang),cos(ang))*uc;uc/=vec2(asp,1.);
  uc*=1.-.006*K*sin(t*.5)-.004*bp*K-.004*punch;uc+=vec2(.005*sin(t*.43),.007*sin(t*.61))*K*.35;vec2 uu=uc+.5;
  vec2 ca=c*(.002+.04*K*K*ed*ed+.02*bp*K+.012*punch+.01*hold*sin(t*30.))*(1.-.75*m);
  vec4 uR=U(uu+ca),uG=U(uu),uB=U(uu-ca);vec4 ui4=vec4(uR.r,uG.g,uB.b,max(max(uR.a,uG.a),uB.a));
  vec2 bu=w+.5;vec3 bg=vec3(0.);float ws=0.;
  for(int i=0;i<8;i++){float f=float(i)/7.,sc=1.-f*(.02+.3*K*K)*(ed+.2);vec2 q=(bu-.5)*sc+.5,cq=(q-.5)*(.008+.04*K*ed);float wt=1.-f*.6;
    bg+=vec3(texture2D(s,q+cq).r,texture2D(s,q).g,texture2D(s,q-cq).b)*wt;ws+=wt;}
  bg/=ws;
  vec3 gr=vec3(0.);vec2 q=bu,d=(bu-vec2(.5,1.08))/12.;for(int i=0;i<12;i++){q-=d;gr+=texture2D(s,q).rgb;}
  vec3 col=bg+gr/12.*(.1+.35*K)*vec3(1.,.95,.85)*(1.-.6*m);
  {vec3 bl=vec3(0.);for(int i=0;i<10;i++){float an=float(i)*.6283+t*.3;vec2 o=vec2(cos(an),sin(an))*(.012+.03*K)*(1.+float(i-i/2*2));bl+=texture2D(s,bu+o).rgb;}bl/=10.;col+=max(bl-.5,0.)*(.4+.9*K*K)*(1.+.6*bp);}
  if(K>.6){vec2 mu2=vec2(.5-abs(bu.x-.5),bu.y);vec3 mc=texture2D(s,mu2*vec2(1.,1.)+vec2(0.,.02*sin(t))).rgb;col=mix(col,max(col,mc),smoothstep(.6,1.,K)*.45);}
  vec4 ug=vec4(0.);for(int i=1;i<7;i++){float sc=1.+float(i)*(.006+.05*K*K+.03*spd)*(ed+.15);ug+=U((uu-.5)*sc+.5)*(.6/float(i));}
    {float hb=hv*(1.-.6*m);col=mix(col,col/(1.+col),hb);float l0=dot(col,vec3(.3,.59,.11));col=mix(col,vec3(l0)*vec3(1.15,.4,.45)*.8,.65*hb);col*=1.-.5*hb;}
  col*=1.-.5*m*(.3+K);
  col=mix(col,ui4.rgb,ui4.a);col+=ug.rgb*ug.a*.45*K*(1.-.85*m)*(1.-.5*smoothstep(-.5,-.3,-c.y-.0)*step(c.y,-.2));
  float vg=smoothstep(.3,.8,ed),pul=.5+.5*sin(ed*28.-t*9.-atan(c.y,c.x)*5.);
  col+=pal(hue+ed+t*.1)*vg*(.12+.7*bp)*K*pul*(1.-.6*m)*(1.-.5*hv);col*=1.-vg*(.5-.3*K+.25*hv);
  col+=(h1(u.x*911.+u.y*137.+fract(t)*31.)-.5)*(.08*K+.22*hv*(.35+K))*(1.-.7*m);
  if(hv>.01){float gl2=step(1.-.06*hv*(.3+K),h1(floor(u.y*54.)+floor(t*16.)*3.1))*(1.-m);col=mix(col,col.brg*.3,gl2*.8*(1.-ui4.a*.7));
    col*=1.-.12*hv*(1.-.6*m)*(1.-ui4.a*.6)*(.5+.5*sin(gl_FragCoord.y*1.9+t*40.));col+=step(.985,h1(floor(gl_FragCoord.y*.5)+floor(t*30.)*7.))*hv*(1.-m)*.25;}
  col=mix(col,vec3(dot(col,vec3(.3,.59,.11)))*vec3(1.3,.4,.4),hurt*.35);col+=vec3(.5,0.,.05)*hurt*vg;
  col*=1.+.2*bp*K*K+.12*punch;col+=pal(hue+.2)*hold*vg*.35*(.6+.4*sin(t*20.));col=mix(col,col*col*1.5,(.3*K*K+.25*hv)*(1.-.6*m));col=col/(1.+col*.35);
  {float hb=hv*(1.-m)*.6;float l0=dot(col,vec3(.3,.59,.11));col=mix(col,vec3(l0)*vec3(1.1,.45,.5),.5*hb);col*=1.-.4*hb;}
  gl_FragColor=vec4(col,1.);}`);
    const setPal=u=>{gl.uniform3f(u('pd'),PAL3.d[0],PAL3.d[1],PAL3.d[2]);gl.uniform3f(u('pt'),PAL3.t[0],PAL3.t[1],PAL3.t[2]);gl.uniform1f(u('psp'),PAL3.sp);gl.uniform1f(u('psat'),PAL3.sat)};
    const uiTx=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,uiTx);for(const [k2,v] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k2,v);
    let FW=0,FH=0,pUI=true;
    const buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
    const mk=(w,hh)=>{const tx=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tx);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,hh,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
      for(const [k2,v] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k2,v);
      const fb=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tx,0);return {tx,fb}};
    const U=p=>{const m={};return n=>m[n]??(m[n]=gl.getUniformLocation(p,n))},uP=U(P),uQ=U(Q);
    const draw=p=>{gl.useProgram(p);const loc=gl.getAttribLocation(p,'a');gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,2,gl.FLOAT,false,0,0)};
    let W=0,H=0,A2=null,B2=null,tt=0,ks=.25,fl=0;
    B3={
      hit(col,big){fl=Math.min(1.5,fl+(big?.6:.3))},
      frame(d){const sc=GFX()==='insane'?.7:.5,w=Math.max(64,Math.round(cw*sc)),hh=Math.max(64,Math.round(ch*sc));
        if(w!==W||hh!==H){W=w;H=hh;A2=mk(w,hh);B2=mk(w,hh)}
        const pd=Math.min(devicePixelRatio||1,GFX()==='insane'?2:1.5),fw=Math.round(cw*pd),fh=Math.round(ch*pd);if(fw!==FW||fh!==FH){FW=fw;FH=fh;cv3.width=fw;cv3.height=fh}
        ks+=(d.k-ks)*Math.min(1,d.dt*2.5);fl*=Math.pow(.02,d.dt);tt+=d.dt*(.45+.9*ks+.5*d.bp*ks);
        gl.viewport(0,0,W,H);gl.bindFramebuffer(gl.FRAMEBUFFER,B2.fb);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,A2.tx);draw(P);
        gl.uniform2f(uP('R'),W,H);gl.uniform1f(uP('t'),tt);gl.uniform1f(uP('k'),ks);gl.uniform1f(uP('bp'),d.bp);gl.uniform1f(uP('bass'),d.bass);gl.uniform1f(uP('hi'),d.hi);gl.uniform1f(uP('hue'),d.hue/360);gl.uniform1f(uP('flash'),fl*ks);gl.uniform1i(uP('prev'),0);gl.uniform2f(uP('off'),(d.px||0)*.025,(d.py||0)*.018);const sdv=d.sd||[.5,.5,.5,.5];gl.uniform4f(uP('sd'),sdv[0],sdv[1],sdv[2],sdv[3]);gl.uniform1f(uP('gr'),d.gr||0);setPal(uP);
        gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
        const s=A2;A2=B2;B2=s;this.pk=ks;this.pt=tt},
      post(d){if(!A2)return;gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,FW,FH);draw(Q);
        gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,A2.tx);gl.uniform1i(uQ('s'),0);
        let ok=0;if(pUI){try{gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,uiTx);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,cv);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);ok=1}catch(e){pUI=false;console.warn('post ui',e)}}
        gl.uniform1i(uQ('ui'),1);gl.uniform1f(uQ('hasUI'),ok);cv.style.opacity=ok?0:1;
        gl.uniform2f(uQ('R'),FW,FH);gl.uniform1f(uQ('t'),this.pt||0);gl.uniform1f(uQ('k'),this.pk||0);gl.uniform1f(uQ('bp'),d.bp);gl.uniform1f(uQ('hue'),d.hue/360);gl.uniform1f(uQ('rip'),d.rip);gl.uniform1f(uQ('hurt'),0);gl.uniform1f(uQ('punch'),d.punch||0);gl.uniform1f(uQ('hold'),d.hold||0);setPal(uQ);gl.uniform1f(uQ('spd'),d.I||0);gl.uniform1f(uQ('hv'),d.hv||0);gl.uniform1f(uQ('lg'),d.lg||0);const hq=d.hq||[0,0,2,0,0,2];gl.uniform4f(uQ('hq0'),hq[0],hq[1],hq[2],hq[3]);gl.uniform2f(uQ('hq1'),hq[4],hq[5]);
        gl.drawArrays(gl.TRIANGLE_STRIP,0,4);gl.activeTexture(gl.TEXTURE0)}};
    B3o=B3;if(GQ()<0)B3=null;else cv3.style.opacity=1;
  }catch(e){console.warn('background shader unavailable',e);BG_ERR=String(e.message||e).slice(0,160);B3=B3o=null}
  b3Loading=false;
}

let TRIP=false,tripShow=0,TRIP_ERR='';
let fake=0,lastNow=0,T=0;
const FX={flames:[],arcs:[],waves:[],kick:0};
const PN=520,PART=Array.from({length:PN},()=>({x:Math.random(),y:Math.random(),px:0,py:0,h:Math.random()*360,seed:Math.random()*6.28}));
const hsl=(h,s,l,a)=>{const hh=(((h%360)+360)%360)/360,h2=(PAL3.h0+hh*PAL3.sp*PAL3.dir)*360;return `hsla(${((h2%360)+360)%360},${(s*(.25+.75*PAL3.sat)*(1-.25*HVS)).toFixed(0)}%,${(l*(1-.28*HVS)).toFixed(1)}%,${a})`};
function hitFx(lanes,jj){
  const big=jj==='perfect',m=G?mult():1;
  // potato keeps the hit burst itself (flame, ring, sparks, glow) and drops the extras around it
  if(POT()){for(const l of lanes){FX.flames.push({l,life:1,big,seed:Math.random()*100});(FX.rg=FX.rg||[]).push({l,life:1,big})}if(chart&&chart.drums&&lanes.includes(0))FX.kick=1;return}
  for(const l of lanes){
    if(B3)B3.hit(LANES[l].c,big);
    if(chart&&chart.drums&&l===0){FX.kick=1;FX.waves.push({life:1,k:true});for(let q=1;q<geo.L;q++)burst(q,3)}
    FX.flames.push({l,life:1,big,seed:Math.random()*100});FX.st=FX.st||[];for(let q=0;q<(big?10:6);q++)FX.st.push({x:laneX(l,1)+(Math.random()-.5)*geo.lw*1.4,y:geo.hitY-Math.random()*geo.lw*1.1,vx:(Math.random()-.5)*160,vy:-60-Math.random()*220,life:1,sz:3+Math.random()*(big?9:6),c:LANES[l].c,rot:Math.random()*3});FX.rg=FX.rg||[];FX.rg.push({l,life:1,big});PUNCH=Math.min(1.2,PUNCH+(big?.45:.25));
    const na=GQ()<0?0:((big?2:1)+(m>=4?1:0))*(GQ()>0?2:1);for(let i=0;i<na;i++)FX.arcs.push({l,life:1,dir:Math.random()<.5?-1:1,len:.7+Math.random()*.9});
  }
  if(G&&G.streak>0&&G.streak%25===0)FX.waves.push({life:1,k:false});
}
function flameDraw(f){
  const x=laneX(f.l,1),y=geo.hitY-geo.lw*.2,w=geo.lw*.62,e=1-f.life,h=geo.lw*(f.big?1.35:.95)*Math.sin(Math.min(1,e*2.2)*Math.PI*.5+.15)*(f.life*.6+.4),c=LANES[f.l].c;
  for(let k=0;k<3;k++){const off=(k-1)*w*.28,hh=h*(k===1?1:.72)*(1+.12*Math.sin(T*40+f.seed+k*2)),ww=w*(k===1?.55:.38),wob=Math.sin(T*28+f.seed+k)*ww*.35;
    const gr=g2.createLinearGradient(0,y,0,y-hh);
    gr.addColorStop(0,`rgba(255,250,225,${.85*f.life})`);gr.addColorStop(.35,rgba('#f2c94c',.7*f.life));gr.addColorStop(.7,rgba(c,.45*f.life));gr.addColorStop(1,rgba(c,0));
    g2.fillStyle=gr;g2.beginPath();g2.moveTo(x+off-ww,y);g2.quadraticCurveTo(x+off-ww*1.1,y-hh*.45,x+off+wob,y-hh);g2.quadraticCurveTo(x+off+ww*1.1,y-hh*.45,x+off+ww,y);
    g2.quadraticCurveTo(x+off,y+ww*.4,x+off-ww,y);g2.fill()}
}
function arcDraw(a){
  const x0=laneX(a.l,1),y0=geo.hitY-geo.lw*.15,len=geo.lw*a.len,ang=-Math.PI/2+a.dir*(.5+Math.random()*.7);
  const pts=[[x0,y0]];const n=7;for(let i=1;i<=n;i++){const r=len*i/n,j=(i<n?(Math.random()-.5)*geo.lw*.28:0);
    pts.push([x0+Math.cos(ang)*r+Math.cos(ang+Math.PI/2)*j,y0+Math.sin(ang)*r+Math.sin(ang+Math.PI/2)*j])}
  const path=()=>{g2.beginPath();g2.moveTo(pts[0][0],pts[0][1]);for(const p of pts)g2.lineTo(p[0],p[1])};
  g2.lineJoin='round';g2.strokeStyle=rgba('#7fd8ff',.35*a.life);g2.lineWidth=6;path();g2.stroke();
  g2.strokeStyle=rgba(LANES[a.l].c,.7*a.life);g2.lineWidth=3;path();g2.stroke();
  g2.strokeStyle=`rgba(255,255,255,${.95*a.life})`;g2.lineWidth=1.2;path();g2.stroke();
}
