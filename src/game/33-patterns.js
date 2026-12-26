/* ---------- patterns: repeated bars, steady hands, chord shapes ----------
   Runs last on charts made from audio (never on tabs or drums). Pitch tracking is noisy, so one bar on its own gives scattered lanes.
   Bars that sound alike are grouped; the group votes on one rhythm, one contour and one set of chords, and every bar in it plays that. */
const PTICK=[0,3,4,6,8,9,12]; // 16ths and triplets, in twelfths of a beat
function patGrid(A){ // beats at playing speed, as [start,end]
  const o=[];for(let i=0;i<A.beats.length-1;i++){const a=A.beats[i],b=A.beats[i+1];if(A.bpm<100){const m=(a+b)/2;o.push([a,m],[m,b])}else o.push([a,b])}return o}
/* what each beat sounds like, from four angles: guitar chroma per half beat, onset strength per 16th, tone colour, and bass notes once stems exist.
   Each is taken relative to the song's average beat, so the likeness is about the riff and not the key or the mix. */
function patFeat(A,bt){
  const g=A.g,sp=A.split||A.qsplit,bs=!A.pit&&sp&&sp.ev&&sp.ev.bass,out=[];
  const unit=(v,o,n)=>{let s=1e-9;for(let j=0;j<n;j++)s+=v[o+j]**2;s=Math.sqrt(s);for(let j=0;j<n;j++)v[o+j]/=s};
  const add=fn=>{const F=bt.map(fn),D=F[0].length,mu=new Float32Array(D);for(const f of F)for(let j=0;j<D;j++)mu[j]+=f[j]/F.length;for(const f of F)for(let j=0;j<D;j++)f[j]-=mu[j];out.push(F)};
  if(A.pit){const P=A.pit;add(([a,b])=>{const v=new Float32Array(48);for(let h=0;h<4;h++){const f0=pitF(P,a+(b-a)*h/4),f1=Math.max(f0+1,pitF(P,a+(b-a)*(h+1)/4));
    for(let f=f0;f<f1;f++)for(let p=0;p<PNOTES;p++)v[h*12+p%12]+=P.n[f*PNOTES+p];unit(v,h*12,12)}return v})}
  else if(g){const nc=g.chroma.length/12;add(([a,b])=>{const v=new Float32Array(24);for(let h=0;h<2;h++){const f0=Math.max(0,Math.round((a+(b-a)*h/2-g.lat)*g.fps)),f1=Math.min(nc,Math.round((a+(b-a)*(h+1)/2-g.lat)*g.fps));
    for(let f=f0;f<f1;f++)for(let j=0;j<12;j++)v[h*12+j]+=g.chroma[f*12+j];unit(v,h*12,12)}return v})}
  add(([a,b])=>{const v=new Float32Array(4);for(let q=0;q<4;q++){const f=Math.round((a+(b-a)*q/4-A.lat)*A.fps);let m=0;for(let k=-2;k<=3;k++)m=Math.max(m,A.oh[f+k]||0);v[q]=Math.sqrt(m)}return v});
  if(A.sf&&A.sf.length>=36)add(([a])=>{const i=Math.min(Math.floor(A.sf.length/36)-1,Math.round(a*A.sfps));return Float32Array.from(A.sf.subarray(i*36,i*36+36))});
  if(bs&&bs.length)add(([a,b])=>{const v=new Float32Array(24);for(let h=0;h<2;h++){const x=a+(b-a)*h/2-.04,y=x+(b-a)/2;for(const e of bs)if(e.t>=x&&e.t<y)v[h*12+((Math.round(e.c)%12)+12)%12]+=e.pk;unit(v,h*12,12)}return v});
  return out}
/* likeness of every pair of bars (first beat ph, then every fourth). Neighbouring bars count too: a riff that comes back brings its surroundings along. */
function patSim(X,n,ph){
  const st=[];for(let i=ph;i+3<n;i+=4)st.push(i);const N=st.length,R=new Float32Array(N*N),M=new Float32Array(N*N);
  for(const F of X){const D=F[0].length,nr=st.map(a=>{let s=1e-9;for(let k=0;k<4;k++)for(let j=0;j<D;j++)s+=F[a+k][j]**2;return Math.sqrt(s)});
    for(let x=0;x<N;x++)for(let y=x+1;y<N;y++){let s=0;for(let k=0;k<4;k++){const p=F[st[x]+k],q=F[st[y]+k];for(let j=0;j<D;j++)s+=p[j]*q[j]}R[x*N+y]+=s/(nr[x]*nr[y]*X.length)}}
  for(let x=0;x<N;x++)for(let y=x+1;y<N;y++){let s=0,c=0;for(let k=-2;k<=2;k++){const a=x+k,b=y+k;if(a<0||b>=N)continue;const w=k?.5:1;s+=w*R[a*N+b];c+=w}M[x*N+y]=M[y*N+x]=s/c}
  return {st,N,M}}
function patBars(A){ // cached per analysis; stems arriving later add the bass angle
  const key=A.pit?'p':A.split?'s':A.qsplit?'q':'m';if(A.patC&&A.patC.key===key)return A.patC;
  const bt=patGrid(A),X=patFeat(A,bt);let best=null;
  // bar line: the offset whose bars find the closest matches elsewhere
  for(let ph=0;ph<4;ph++){const S=patSim(X,bt.length,ph);let s=0;for(let x=0;x<S.N;x++){let m=0;for(let y=0;y<S.N;y++)if(y!==x)m=Math.max(m,S.M[x*S.N+y]);s+=m}s/=S.N||1;if(!best||s>best.s+.004)best={...S,s,ph}}
  const c={key,bt,...best};Object.defineProperty(A,'patC',{value:c,configurable:true,writable:true,enumerable:false});return c}
const patMed=a=>{const s=[...a].sort((x,y)=>x-y);return s[s.length>>1]};
/* lanes for one bar: the cheapest path that follows the direction of the pitch, gives one pitch one lane, and keeps the hand in place */
function patLanes(ns,L,from,home,ex){
  if(!ns.length)return;const step=dc=>{let d=dc;if(!ex){while(d>9)d-=12;while(d<-9)d+=12}const a=Math.abs(d);return a<1?0:Math.sign(d)*(a<6?1:2)};
  const mid=(L-1)/2,V=[],B=[];
  ns.forEach((n,i)=>{const row=[],bk=[];
    for(let l=0;l<L;l++){const stay=.12*Math.abs(l-home)+(Math.abs(l-home)>2?.6:0)+(Math.abs(l-mid)>mid-.1?.08:0);
      if(!i){row.push(stay+(from==null?0:.3*Math.abs(l-from)));bk.push(0);continue}
      let bv=1e9,bj=0;const want=step(n.c-ns[i-1].c);
      for(let k=0;k<L;k++){const d=l-k,v=V[i-1][k]+.25*Math.abs(d)+Math.abs(d-want)*.7+(want&&Math.sign(d)!==Math.sign(want)?.5:0)+(!want&&d?.8:0);if(v<bv){bv=v;bj=k}}
      row.push(bv+stay);bk.push(bj)}
    V.push(row);B.push(bk)});
  let l=V[V.length-1].indexOf(Math.min(...V[V.length-1]));for(let i=ns.length-1;i>=0;i--){ns[i].lane=l;l=B[i][l]}
  // one pitch, one lane inside the bar
  const by=new Map();for(const n of ns){const p=ex?Math.round(n.c):Math.round(n.c)%12;(by.get(p)||by.set(p,[]).get(p)).push(n)}
  for(const g of by.values()){const m=patMed(g.map(n=>n.lane));for(const n of g)n.lane=m}
}
function patShape(n,L,dk,room){ // two-key shapes by default, three keys only on strong beats with room around them
  if(n.size<2||L<5||dk==='easy')return [n.lane];
  const p=((Math.round(n.c)%12)+12)%12,l=n.lane,wide=p%3===1;
  if(dk==='expert'&&n.size>2&&n.tk%12===0&&room>.3){const s=Math.min(l,L-(wide?4:3));return wide?[s,s+1,s+3]:[s,s+1,s+2]}
  const w=wide?2:1;return l+w<L?[l,l+w]:[l-w,l]}
function patternize(ch,dk,A){
  if(!ch||!ch.notes||ch.notes.length<8||ch.pat||!A||!A.beats||A.beats.length<9||!A.oh)return ch;
  const L=ch.lanes,{bt,ph,N,M}=patBars(A),beat=ch.beat||60/A.bpm,gap=dk==='easy'?.3:(GAPB[dk]||0)*beat*.98;
  const at=Array.from(bt,()=>[]);let bi=0;
  for(const n of ch.notes){while(bi<bt.length-1&&n.t>=bt[bi][1]-.02)bi++;const [a,b]=bt[bi],u=(n.t-a)/(b-a)*12;let q=PTICK.reduce((m,x)=>Math.abs(x-u)<Math.abs(m-u)?x:m,0),i=bi;
    if(q===12){q=0;i++;if(i>=bt.length)continue}at[i].push({...n,q})}
  const bars=[];for(let i=ph-4;i<bt.length;i+=4){const ns=[],seen=new Set();for(let k=0;k<4;k++)for(const n of at[i+k]||[]){const tk=k*12+n.q;if(!seen.has(tk)){seen.add(tk);ns.push({...n,tk})}}bars.push({i,ns:ns.sort((a,b)=>a.tk-b.tk)})}
  // group bars that sound alike and already share part of their rhythm
  const G=[];for(const b of bars){if(!b.ns.length||b.i<0)continue;let best=null,bs=.3;const s1=new Set(b.ns.map(n=>n.tk));
    for(const g of G){let s=0;for(const x of g.m)s+=M[(x.i-ph)/4*N+(b.i-ph)/4]/g.m.length;if(!(s>bs))continue;const h=g.m[0].ns;let c=0;for(const n of h)if(s1.has(n.tk))c++;if(c/(h.length+s1.size-c)<.1)continue;bs=s;best=g}
    if(best){best.m.push(b);b.g=best}else{b.g={m:[b]};G.push(b.g)}}
  for(const b of bars)if(b.ns.length&&!b.g)b.g={m:[b]};
  // each group gets a hand position by how high it sits among the groups, so the hand moves when the riff changes and not inside it
  const all=[...new Set(bars.filter(b=>b.g).map(b=>b.g))];for(const g of all)g.h=patMed(g.m.flatMap(m=>m.ns.map(n=>n.c??60)));[...all].sort((a,b)=>a.h-b.h).forEach((g,i,o)=>{g.home=.4+(L-1.8)*(o.length>1?i/(o.length-1):.5)});
  let from=null;const out=[];
  for(const b of bars){if(!b.g)continue;const g=b.g;
    if(!g.p){ // the vote
      const V=new Map();for(const m of g.m)for(const n of m.ns)(V.get(n.tk)||V.set(n.tk,[]).get(n.tk)).push(n);
      const two=g.m.length===2,need=two?2:g.m.length/2,tb=bt[Math.max(0,b.i)],bl=tb[1]-tb[0];let p=[...V].filter(([tk,v])=>v.length>=need||(two&&g.m[0].ns.some(n=>n.tk===tk))).map(([tk,v])=>({tk,w:v.length+(tk%12===0?.6:tk%6===0?.3:0),c:patMed(v.map(n=>n.c??60)),size:(z=>z<1.34?1:z<1.9?2:3)(v.reduce((x,n)=>x+(n.size||n.lanes.length||1),0)/v.length),len:patMed(v.map(n=>n.len||0)),pit:v.filter(n=>n.pit??ch.pit).length*2>v.length}));
      const keep=[];for(const n of [...p].sort((x,y)=>y.w-x.w||x.tk-y.tk))if(!keep.some(k=>Math.abs(k.tk-n.tk)*bl/12<Math.max(gap,.06)))keep.push(n);p=keep.sort((x,y)=>x.tk-y.tk);
      // a bar that is mostly chords is a chord riff all the way through
      if(p.length>2&&dk!=='easy'&&dk!=='medium'&&p.filter(n=>n.size>1).length>=p.length*.45)for(const n of p)n.size=Math.max(2,n.size);
      // guitar: listen to every bar of the group at once, so one unclear hit does not bend the line
      const hp=A.pit?p.filter(n=>n.pit):[];
      if(hp.length){const ts=hp.map(n=>({t:n.tk*bl/12}));
        pitPath(ts,hp.map((n,i)=>{const V=new Float32Array(PNOTES),room=hp[i+1]?(hp[i+1].tk-n.tk)*bl/12:1;
          for(const m of g.m){const k=bt[m.i+Math.floor(n.tk/12)];if(k)pitAt(A.pit,k[0]+(k[1]-k[0])*(n.tk%12)/12,room,V)}return V.map(v=>v/g.m.length)}));
        hp.forEach((n,i)=>{n.c=ts[i].c;if(dk!=='easy')n.size=ts[i].size})}
      patLanes(p,L,from,g.home,hp.length===p.length);
      p.forEach((n,i)=>{const room=Math.min(i?(n.tk-p[i-1].tk)*bl/12:9,p[i+1]?(p[i+1].tk-n.tk)*bl/12:9);n.lanes=(room<.15||(dk==='medium'&&n.tk%12))?[n.lane]:patShape(n,L,dk,room)});g.p=p}
    for(const n of g.p){const k=b.i+Math.floor(n.tk/12);if(!bt[k])continue;const [a,e]=bt[k],t=a+(e-a)*(n.tk%12)/12;if(t<.25||t>A.dur-.1)continue;out.push({t,lanes:[...n.lanes],len:n.len,c:n.c,size:n.size,pit:n.pit})}
    if(g.p.length)from=g.p[g.p.length-1].lane}
  const ns=[];for(const n of out){const l=ns[ns.length-1];if(l&&n.t-l.t<Math.max(gap,.06))continue;if(l&&l.len)l.len=Math.min(l.len,n.t-l.t-beat*.25);ns.push(n)}
  for(const n of ns)if(n.len<beat*.5)n.len=0;
  return {...ch,notes:ns,pat:{groups:G.length,bars:bars.filter(b=>b.g).length}}}
