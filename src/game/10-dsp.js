/* ---------- colour helpers ---------- */
const hex=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
const mix=(h,t,a)=>{const x=hex(h),y=hex(t);return `rgb(${x.map((v,i)=>Math.round(v+(y[i]-v)*a)).join(',')})`};
const rgba=(h,a)=>`rgba(${hex(h).join(',')},${a})`;
const PAL=LANES.map(l=>({c:l.c,top:mix(l.c,'#ffffff',.18),side:mix(l.c,'#000000',.38),edge:mix(l.c,'#ffffff',.55)}));

/* ---------- FFT ---------- */
function makeFFT(N){
  const lv=Math.log2(N),rev=new Uint32Array(N),cs=new Float32Array(N/2),sn=new Float32Array(N/2);
  for(let i=0;i<N;i++){let r=0;for(let b=0;b<lv;b++)r|=((i>>b)&1)<<(lv-1-b);rev[i]=r}
  for(let i=0;i<N/2;i++){cs[i]=Math.cos(2*Math.PI*i/N);sn[i]=-Math.sin(2*Math.PI*i/N)}
  return (re,im)=>{
    for(let i=0;i<N;i++){const j=rev[i];if(j>i){let t=re[i];re[i]=re[j];re[j]=t;t=im[i];im[i]=im[j];im[j]=t}}
    for(let size=2;size<=N;size<<=1){const h=size>>1,st=N/size;
      for(let i=0;i<N;i+=size)for(let k=0;k<h;k++){const a=i+k,b=a+h,wr=cs[k*st],wi=sn[k*st];
        const xr=re[b]*wr-im[b]*wi,xi=re[b]*wi+im[b]*wr;re[b]=re[a]-xr;im[b]=im[a]-xi;re[a]+=xr;im[a]+=xi}}};
}

/* ---------- guitar layer: harmonic/percussive separation, guitar-band onsets, pitch, chroma ---------- */
async function guitarFeatures(x,SR,prog){
  const N=2048,H=512,fps=SR/H,NB=512,nF=Math.max(3,Math.floor((x.length-N)/H)+1),bw=SR/N;
  const fft=makeFFT(N),re=new Float32Array(N),im=new Float32Array(N),win=new Float32Array(N);
  for(let i=0;i<N;i++)win[i]=.5-.5*Math.cos(2*Math.PI*i/N);
  const X=new Float32Array(nF*NB);
  for(let f=0;f<nF;f++){const o=f*H;for(let i=0;i<N;i++){re[i]=(x[o+i]||0)*win[i];im[i]=0}fft(re,im);
    for(let k=0;k<NB;k++)X[f*NB+k]=Math.hypot(re[k],im[k]);
    if(f%600===0){prog(.3*f/nF);await tick()}}
  const buf=new Float32Array(17);
  const med=n=>{for(let i=1;i<n;i++){const v=buf[i];let j=i-1;while(j>=0&&buf[j]>v){buf[j+1]=buf[j];j--}buf[j+1]=v}return buf[n>>1]};
  // harmonic estimate: median along time (sustained tones survive, drum hits do not)
  const HM=new Float32Array(nF*NB),R=6;
  for(let k=0;k<NB;k++){for(let f=0;f<nF;f++){let n=0;for(let d=-R;d<=R;d++){const g=f+d;if(g>=0&&g<nF)buf[n++]=X[g*NB+k]}HM[f*NB+k]=med(n)}
    if(k%64===0){prog(.3+.25*k/NB);await tick()}}
  const bwt=new Float32Array(NB),pc=new Int8Array(NB).fill(-1);
  for(let k=0;k<NB;k++){const fr=k*bw;bwt[k]=fr<190?0:fr<380?(fr-190)/190:fr<3500?1:Math.max(0,1-(fr-3500)/2000);
    if(fr>=75&&fr<=2200)pc[k]=((Math.round(12*Math.log2(fr/440))+69)%12+12)%12}
  const Y=new Float32Array(NB),Lg=new Float32Array(NB),Lp=new Float32Array(NB),cv12=new Float32Array(12),pv=new Float32Array(12);
  const env=new Float32Array(nF),flux=new Float32Array(nF),cfl=new Float32Array(nF),chroma=new Float32Array(nF*12),LA=X;
  const VR=8;
  for(let f=0;f<nF;f++){const o=f*NB;let e=0,fl=0;cv12.fill(0);
    for(let k=0;k<NB;k++){let n=0;for(let d=-VR;d<=VR;d++){const q=k+d;if(q>=0&&q<NB)buf[n++]=X[o+q]}
      const P=med(n),h=HM[o+k],m=h*h/(h*h+P*P+1e-9);Y[k]=X[o+k]*m;Lg[k]=Math.log(1+Y[k]);
      e+=bwt[k]*Y[k]*Y[k];const d=Lg[k]-Lp[k];if(d>0)fl+=bwt[k]*d;if(pc[k]>=0)cv12[pc[k]]+=Y[k]*bwt[k]}
    env[f]=Math.sqrt(e);flux[f]=f?fl:0;
    let cm=1e-9;for(let j=0;j<12;j++)cm=Math.max(cm,cv12[j]);let cf=0;
    for(let j=0;j<12;j++){const v=cv12[j]/cm;chroma[f*12+j]=v;if(v>pv[j])cf+=v-pv[j];pv[j]=v}cfl[f]=f?cf:0;
    for(let k=0;k<NB;k++)HM[o+k]=Lg[k]*bwt[k];Lp.set(Lg);
    if(f%400===0){prog(.55+.4*f/nF);await tick()}}
  const sd=a=>{let m=0;for(const v of a)m+=v;m/=a.length;let s=0;for(const v of a)s+=(v-m)**2;return Math.sqrt(s/a.length)||1};
  const sF=sd(flux),sC=sd(cfl),og=new Float32Array(nF);for(let f=0;f<nF;f++)og[f]=flux[f]/sF+.7*cfl[f]/sC;
  const ps=new Float64Array(nF+1);for(let i=0;i<nF;i++)ps[i+1]=ps[i]+og[i];
  const mean=(a,b)=>{a=Math.max(0,a);b=Math.min(nF-1,b);return (ps[b+1]-ps[a])/(b-a+1)};
  // pitch of the note that just started: harmonic salience over the newly added energy, guitar range E3..E6
  const LS=HM,Dn=new Float32Array(NB),Sn=new Float32Array(NB);
  const pitchAt=f=>{for(let k=0;k<NB;k++){let a=0,b=0;for(let q=1;q<=2;q++)a+=LS[Math.min(nF-1,f+q)*NB+k];for(let q=1;q<=3;q++)b+=LS[Math.max(0,f-q)*NB+k];Sn[k]=a/2;Dn[k]=Math.max(0,a/2-b/3)}
    let bm=52,bs=-1;for(let m=48;m<=88;m++){const f0=440*Math.pow(2,(m-69)/12);let s=0,wt=1;
      for(let hh=1;hh<=5;hh++){const b=Math.round(hh*f0/bw);if(b>=NB-1)break;const i=Dn[b]>=Dn[b-1]&&Dn[b]>=Dn[b+1]?b:Dn[b-1]>Dn[b+1]?b-1:b+1;s+=wt*(Dn[i]+.3*Sn[i]);wt*=.7}
      if(s>bs){bs=s;bm=m}}return bm};
  const es=Array.from(env).sort((a,b)=>a-b),gate=.18*es[Math.floor(es.length*.9)];
  const mw=Math.round(fps*.4),peaks=[],lat=N/(2*SR)+.005;
  for(let f=2;f<nF-4;f++){const v=og[f];if(v<og[f-1]||v<og[f-2]||v<og[f+1]||v<og[f+2])continue;
    const s=v-mean(f-mw,f+mw)*1.1;if(s<=.35||Math.max(env[f+1],env[f+2])<gate)continue;
    const pt=pitchAt(f);
    const c=new Float32Array(12);for(let k=1;k<=3;k++)for(let j=0;j<12;j++)c[j]+=chroma[(f+k)*12+j]/3;
    let a=0;for(let j=1;j<12;j++)if(c[j]>c[a])a=j;let ch=0;
    for(let j=0;j<12;j++)if(j!==a&&j!==(a+7)%12&&c[j]>=.5*c[a])ch+=c[j]/c[a];
    peaks.push({t:f/fps+lat,s,c:pt,ch});
  }
  prog(1);
  return {fps,env,chroma,peaks,lat};
}

/* ---------- analysis: onsets, tempo, beats ---------- */
const tick=()=>new Promise(r=>setTimeout(r,0));
/* Does the music repeat at the tempo we found? Autocorrelation can lock on to 3/4 or 4/3 of the real tempo; the riff then never lines up with the bars.
   Compares how strongly the song repeats after 4 and 8 beats at related tempos and returns a better beat length (s), or 0 to keep the current one. */
function barPeriod(g,oh,fps,lat,ps,dur){
  const dt=.04,n=Math.floor(dur/dt),D=13,nc=g.chroma.length/12,F=new Float32Array(n*D),mu=new Float32Array(D);if(n<900)return 0;
  for(let i=0;i<n;i++){const f=Math.max(0,Math.min(nc-1,Math.round((i*dt-g.lat)*g.fps))),o=Math.round((i*dt-lat)*fps);let s=1e-9,m=0;
    for(let j=0;j<12;j++)s+=g.chroma[f*12+j]**2;s=Math.sqrt(s);for(let j=0;j<12;j++)F[i*D+j]=g.chroma[f*12+j]/s;
    for(let k=-2;k<=2;k++)m=Math.max(m,oh[o+k]||0);F[i*D+12]=Math.sqrt(m)*.6;for(let j=0;j<D;j++)mu[j]+=F[i*D+j]/n}
  let e=1e-9;for(let i=0;i<n;i++)for(let j=0;j<D;j++){F[i*D+j]-=mu[j];e+=F[i*D+j]**2}
  const memo=new Map(),rep=L=>{if(memo.has(L))return memo.get(L);let s=0;for(let i=0;i<(n-L)*D;i++)s+=F[i]*F[i+L*D];s=s/e*n/(n-L);memo.set(L,s);return s};
  const near=T=>{const c=T/dt,w=Math.max(1,Math.round(c*.015));let b=-1,at=0;for(let L=Math.round(c)-w;L<=Math.round(c)+w;L++)if(rep(L)>b){b=rep(L);at=L}return [b,at*dt]};
  const score=p=>{const a=near(4*p),b=near(8*p);return {v:Math.max(0,a[0])+Math.max(0,b[0]),p:b[1]/8}},cur=score(ps);let best=null;
  for(const m of [4/3,3/4,3/2,2/3]){let p=ps*m;if(p>60/70)p/=2;if(p<60/210)p*=2;const s=score(p);if(!best||s.v>best.v)best=s}
  return best&&best.v>.2&&best.v>1.8*cur.v+.05?best.p:0}
async function analyze(buffer,prog,lite){
  const SR=22050,N=1024,H=256,fps=SR/H;
  const off=new OfflineAudioContext(1,Math.ceil(buffer.duration*SR),SR);
  const src=off.createBufferSource();src.buffer=buffer;src.connect(off.destination);src.start();
  prog(.02,'Resampling');
  const x=(await off.startRendering()).getChannelData(0);
  const nF=Math.max(2,Math.floor((x.length-N)/H)+1);
  const NB=36,fmin=40,fmax=10000,edges=[];
  for(let i=0;i<=NB;i++)edges.push(Math.round(fmin*Math.pow(fmax/fmin,i/NB)*N/SR));
  for(let i=1;i<=NB;i++)if(edges[i]<=edges[i-1])edges[i]=edges[i-1]+1;
  const win=new Float32Array(N);for(let i=0;i<N;i++)win[i]=.5-.5*Math.cos(2*Math.PI*i/N);
  const fft=makeFFT(N),re=new Float32Array(N),im=new Float32Array(N);
  const bands=new Float32Array(nF*NB),rms=new Float32Array(nF);
  for(let f=0;f<nF;f++){
    let s=0;const o=f*H;
    for(let i=0;i<N;i++){const v=x[o+i]||0;re[i]=v*win[i];im[i]=0;s+=v*v}
    rms[f]=Math.sqrt(s/N);fft(re,im);
    for(let b=0;b<NB;b++){let e=0;for(let k=edges[b];k<edges[b+1];k++)e+=re[k]*re[k]+im[k]*im[k];
      bands[f*NB+b]=Math.log(1+e/(edges[b+1]-edges[b]))}
    if(f%1500===0){prog(.04+.3*f/nF,'Spectral analysis');await tick()}
  }
  prog(.36,'Onset detection');
  const on=new Float32Array(nF),cen=new Float32Array(nF);
  for(let f=1;f<nF;f++){let s=0,w=0;
    for(let b=0;b<NB;b++){const d=bands[f*NB+b]-bands[(f-1)*NB+b];if(d>0){s+=d;w+=d*b}}
    on[f]=s;cen[f]=s>0?w/s:0}
  // prefix sums for local means
  const ps=new Float64Array(nF+1);for(let i=0;i<nF;i++)ps[i+1]=ps[i]+on[i];
  const mean=(a,b)=>{a=Math.max(0,a);b=Math.min(nF-1,b);return (ps[b+1]-ps[a])/(b-a+1)};
  let sd=0;const gm=ps[nF]/nF;for(let i=0;i<nF;i++)sd+=(on[i]-gm)**2;sd=Math.sqrt(sd/nF)||1;
  const hw=Math.round(fps*.4),oh=new Float32Array(nF);
  for(let i=0;i<nF;i++)oh[i]=Math.max(0,on[i]-mean(i-hw,i+hw))/sd;
  await tick();
  // tempo: weighted autocorrelation
  prog(.38,'Tempo estimation');
  const minL=Math.floor(fps*60/210),maxL=Math.ceil(fps*60/55),acw=[];
  let bestL=minL,bv=-1;
  for(let L=minL;L<=maxL;L++){let s=0;for(let t=L;t<nF;t++)s+=oh[t]*oh[t-L];s/=(nF-L);
    const bpm=60*fps/L,w=Math.exp(-.5*((Math.log2(bpm/120)/.9)**2));acw[L]=s*w;if(s*w>bv){bv=s*w;bestL=L}}
  let per=bestL;
  if(bestL>minL&&bestL<maxL){const a=acw[bestL-1],b=acw[bestL],c=acw[bestL+1],den=a-2*b+c;if(den<0)per=bestL+.5*(a-c)/den}
  // beat tracking: dynamic programming
  prog(.4,'Beat tracking');await tick();
  const dur=buffer.duration,lat=N/(2*SR)+.005,track=per=>{
  const sc=new Float32Array(nF),bk=new Int32Array(nF).fill(-1),tight=80;
  for(let t=0;t<nF;t++){
    const lo=Math.max(0,Math.round(t-2*per)),hi=t-Math.round(per/2);let bs=-1e9,bi=-1;
    for(let p=lo;p<=hi;p++){const v=sc[p]-tight*(Math.log((t-p)/per)**2);if(v>bs){bs=v;bi=p}}
    if(bi>=0&&bs>0){sc[t]=oh[t]+bs;bk[t]=bi}else sc[t]=oh[t]}
  let end=nF-1,em=-1;for(let t=Math.max(0,nF-Math.round(per));t<nF;t++)if(sc[t]>em){em=sc[t];end=t}
  let bf=[];for(let t=end;t>=0;t=bk[t])bf.push(t);bf.reverse();
  const ps2=per/fps;let beats=bf.map(f=>f/fps+lat);
  if(beats.length<4){beats=[];for(let t=0;t<dur;t+=ps2)beats.push(t)}
  while(beats[0]-ps2>-ps2*.5)beats.unshift(beats[0]-ps2);
  while(beats[beats.length-1]+ps2<dur+ps2)beats.push(beats[beats.length-1]+ps2);
  return beats};
  let beats=track(per);
  // peak picking
  prog(.44,'Picking notes');
  const mw=Math.round(fps*.5),peaks=[];
  for(let t=3;t<nF-3;t++){
    const v=on[t];let mx=true;for(let k=-3;k<=3;k++)if(on[t+k]>v){mx=false;break}
    if(!mx)continue;const m=mean(t-mw,t+mw),s=v-m*1.1;if(s<=.15*sd)continue;
    let cw=0,cs=0;for(let k=0;k<3;k++){cw+=on[t+k];cs+=on[t+k]*cen[t+k]}
    peaks.push({t:t/fps+lat,s:s/sd,c:cw?cs/cw:cen[t]});
  }
  // drum transients from band groups
  const bandHz=b=>40*Math.pow(250,(b+.5)/NB),grp=(lo,hi)=>{const a=[];for(let b=0;b<NB;b++){const f=bandHz(b);if(f>=lo&&f<hi)a.push(b)}return a};
  const GL=grp(35,120),GSN=[...grp(150,350),...grp(1500,5000)],GH=grp(6000,11000);
  const gflux=g=>{const o=new Float32Array(nF);for(let f=1;f<nF;f++){let s=0;for(const b of g){const d=bands[f*NB+b]-bands[(f-1)*NB+b];if(d>0)s+=d}o[f]=s/g.length}return o};
  const dpk=(o,thr)=>{const ps=new Float64Array(nF+1);let m=0;for(let i=0;i<nF;i++){ps[i+1]=ps[i]+o[i];m+=o[i]}m/=nF;let v=0;for(let i=0;i<nF;i++)v+=(o[i]-m)**2;const sd=Math.sqrt(v/nF)||1,w=Math.round(fps*.3),out=[];
    for(let t=2;t<nF-2;t++){const x=o[t];if(x<o[t-1]||x<o[t-2]||x<o[t+1]||x<o[t+2])continue;const a=Math.max(0,t-w),b=Math.min(nF-1,t+w),z=(x-(ps[b+1]-ps[a])/(b-a+1))/sd;if(z>thr)out.push({f:t,z})}return out};
  const drums=[],hE=f=>{let s=0;f=Math.min(nF-1,f);for(const b of GH)s+=bands[f*NB+b];return s/GH.length};
  const DT=window.__DTHR||{k:2.2,s:1.6,h:1.4,br:.6};
  for(const p of dpk(gflux(GL),DT.k))drums.push({t:p.f/fps+lat,lane:0,kind:'kick',s:p.z});
  const snf=new Set();
  for(const p of dpk(gflux(GSN),DT.s)){let br=0,tot=0;for(let b=0;b<NB;b++){if(bandHz(b)<150)continue;tot++;if(bands[p.f*NB+b]-bands[(p.f-1)*NB+b]>.25)br++}
    if(br>=tot*DT.br){drums.push({t:p.f/fps+lat,lane:1,kind:'snare',s:p.z});snf.add(p.f)}}
  for(const p of dpk(gflux(GH),DT.h)){let near=false;for(let k=-2;k<=2;k++)if(snf.has(p.f+k))near=true;
    const dec=hE(p.f+Math.round(fps*.3))/Math.max(1e-6,hE(p.f+1));
    if(dec>.85&&p.z>1.8)drums.push({t:p.f/fps+lat,lane:4,kind:'crash',s:p.z});else if(!near)drums.push({t:p.f/fps+lat,lane:2,kind:'hat',s:p.z})}
  drums.sort((a,b)=>a.t-b.t);
  const hiE=new Float32Array(nF);for(let f=0;f<nF;f++)hiE[f]=hE(f);
  // overview envelope
  const ovN=600,ov=new Float32Array(ovN);let om=1e-6;
  for(let i=0;i<ovN;i++){const a=Math.floor(i*nF/ovN),b=Math.max(a+1,Math.floor((i+1)*nF/ovN));let m=0;for(let k=a;k<b;k++)m=Math.max(m,rms[k]);ov[i]=m;om=Math.max(om,m)}
  for(let i=0;i<ovN;i++)ov[i]/=om;
  const sst=Math.max(1,Math.round(fps/4)),sn=Math.floor(nF/sst),sf=new Float32Array(sn*NB);
  for(let i=0;i<sn;i++)for(let f=i*sst;f<(i+1)*sst;f++)for(let b=0;b<NB;b++)sf[i*NB+b]+=bands[f*NB+b]/sst;
  const g=lite?null:await guitarFeatures(x,SR,p=>prog(.46+.54*p,'Isolating guitar layer'));
  if(g){const p=barPeriod(g,oh,fps,lat,per/fps,dur);if(p){per=p*fps;beats=track(per)}}
  prog(1,'Done');
  return {dur,fps,rms,beats,bpm:60*fps/per,peaks,ov,g,oh,drums,hiE,lat,sf,sfps:fps/sst};
}

