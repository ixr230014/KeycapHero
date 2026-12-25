/* ---------- Guitar Pro tab import ---------- */
let TAB=null,atP=null;
const loadAT=()=>atP||(atP=new Promise((res,rej)=>{const s=document.createElement('script');
  s.src='https://cdn.jsdelivr.net/npm/@coderline/alphatab@1.9.0/dist/alphaTab.min.js';
  s.onload=()=>window.alphaTab?res(window.alphaTab):rej(new Error('Tab reader missing'));s.onerror=()=>{atP=null;rej(new Error('Could not load the tab reader'))};document.head.append(s)}));
function tabExtract(at,bytes){
  const st=new at.Settings(),score=at.importer.ScoreLoader.loadScoreFromBytes(bytes,st);
  const mf=new at.midi.MidiFile(),gen=new at.midi.MidiFileGenerator(score,st,new at.midi.AlphaSynthMidiFileHandler(mf));gen.generate();
  const tempos=mf.events.filter(e=>e instanceof at.midi.TempoChangeEvent).map(e=>({tick:e.tick,bpm:e.beatsPerMinute})).sort((a,b)=>a.tick-b.tick);
  if(!tempos.length||tempos[0].tick>0)tempos.unshift({tick:0,bpm:score.tempo||120});
  const div=mf.division||960;let acc=0;
  const tm=tempos.map((t,i)=>{if(i)acc+=(t.tick-tempos[i-1].tick)/div*60/tempos[i-1].bpm;return {tick:t.tick,bpm:t.bpm,sec:acc}});
  const sec=tick=>{let i=tm.length-1;while(i>0&&tm[i].tick>tick)i--;return tm[i].sec+(tick-tm[i].tick)/div*60/tm[i].bpm};
  const list=gen.tickLookup.masterBars;
  const tracks=score.tracks.map((tr,ti)=>{const notes=[];const perc=tr.staves.some(s=>s.isPercussion);
    if(!perc)for(const mb of list){const idx=mb.masterBar.index;
      for(const staff of tr.staves){const bar=staff.bars[idx];if(!bar)continue;
        for(const v of bar.voices)for(const b of v.beats){if(b.isRest||!b.notes.length||b.graceType)continue;
          const t0=mb.start+b.playbackStart,ns=b.notes.filter(n=>!n.isTieDestination);
          if(!ns.length){const p=notes[notes.length-1];if(p)p.e=t0+b.playbackDuration;continue}
          const ps=ns.filter(n=>!n.isDead).map(n=>n.realValue).sort((x,y)=>x-y);
          const inBar=(t0-mb.start)/div,q=inBar%1;
          notes.push({k:t0,e:t0+b.playbackDuration,p:ps,pm:ns.some(n=>n.isPalmMute)||!ps.length,
            m:inBar<1e-6?4:q<1e-6?3:Math.abs(q-.5)<1e-6?2:(Math.abs(q-.25)<1e-6||Math.abs(q-.75)<1e-6)?1:.5})}}}
    notes.sort((a,b)=>a.k-b.k);
    const out=notes.map(n=>({t:sec(n.k),d:sec(n.e)-sec(n.k),p:n.p,pm:n.pm,m:n.m}));
    const prog=tr.playbackInfo?tr.playbackInfo.program:25,ps=out.flatMap(n=>n.p).sort((a,b)=>a-b),med=ps.length?ps[ps.length>>1]:0;
    const nm=tr.name||('Track '+(ti+1));
    const kind=perc?'drums':/vocal|voice|vox|sing/i.test(nm)||(prog>=52&&prog<=54)||prog===85?'vocals':/bass/i.test(nm)||(prog>=32&&prog<=39)?'bass':'guitar';
    return {name:nm,kind,med,prog,notes:out}});
  const beats=[],end=list.length?list[list.length-1].end:0;for(let k=0;k<=end;k+=div)beats.push(sec(k));
  const dt=score.tracks.find(t=>t.staves.some(s=>s.isPercussion)),drums=[];
  if(dt){const chn=dt.playbackInfo.primaryChannel,KM={35:5,36:5,37:0,38:0,39:0,40:0,42:1,44:1,46:1,48:2,50:2,47:2,45:3,43:3,41:3,49:4,57:4,52:4,55:4,51:4,59:4,53:4},starts=list.map(m=>m.start);
    for(const e of mf.events){if(!(e instanceof at.midi.NoteOnEvent)||e.channel!==chn||!e.noteVelocity)continue;if(KM[e.noteKey]==null)continue;const lane=e.noteKey;
      let lo=0,hi=starts.length-1;while(lo<hi){const m=(lo+hi+1)>>1;if(starts[m]<=e.tick)lo=m;else hi=m-1}
      const inBar=(e.tick-(starts[lo]||0))/div,q=inBar%1;
      drums.push({t:sec(e.tick),key:lane,s:e.noteVelocity/127,metric:inBar<1e-6?4:q<1e-6?3:Math.abs(q-.5)<1e-6?2:1})}
    drums.sort((a,b)=>a.t-b.t)}
  return {title:score.title||'',artist:score.artist||'',tracks,beats,drums,bars:list.map(m=>sec(m.start))};
}
// Drum-track alignment for tabs with a drum part: tab kicks/snares against the audio's detected kicks/snares, piecewise per
// tab tempo marking (tabbers often mark tempo changes wrong; dense metal mixes give the onset and chroma matchers nothing to hold).
function drumPick(T,A,R,mkWarp,pts,val){try{
  const dr=T.drums||[],tk=dr.filter(e=>e.key===35||e.key===36).map(e=>e.t),ts=dr.filter(e=>e.key===37||e.key===38||e.key===40).map(e=>e.t),ad=A.drums||[];
  if(tk.length+ts.length<60||ad.filter(e=>e.kind==='kick'||e.kind==='snare').length<40)return R;
  const fps=A.fps,n=Math.ceil(A.dur*fps)+4,ek=new Float32Array(n),es=new Float32Array(n);
  for(const e of ad){const E=e.kind==='kick'?ek:e.kind==='snare'?es:null;if(!E)continue;const f=Math.round(e.t*fps),w=Math.min(3,Math.max(.5,e.s||1));for(let k=-3;k<=3;k++){const i=f+k;if(i>=0&&i<n)E[i]=Math.max(E[i],w*(1-Math.abs(k)/4))}}
  const ev=(E,t)=>{const x=t*fps,f=Math.floor(x);if(f<0||f>=n-1)return 0;const r=x-f;return E[f]*(1-r)+E[f+1]*r};
  const sc=(fk,K,S)=>{let a=0,b=0;for(const t of K)a+=ev(ek,fk(t));for(const t of S)b+=ev(es,fk(t));return (K.length?a/K.length:0)+(S.length?b/S.length:0)};
  const bt=T.beats||[],bnd=[0];for(let i=2;i<bt.length;i++){const d0=bt[i-1]-bt[i-2],d1=bt[i]-bt[i-1];if(Math.abs(d1-d0)>.003&&bt[i-1]-bnd[bnd.length-1]>2)bnd.push(bt[i-1])}
  const lastT=Math.max(tk[tk.length-1]||0,ts[ts.length-1]||0,pts[pts.length-1]||0)+1;bnd.push(lastT);
  const inS=(L,a,b)=>L.filter(t=>t>=a&&t<b);
  let u=0,bv=-1;{const K=inS(tk,0,bnd[1]),S=inS(ts,0,bnd[1]);for(let a=-15;a<=30;a+=1/fps){const v=sc(t=>a+t,K,S);if(v>bv){bv=v;u=a}}}
  const sg=[];for(let i=0;i<bnd.length-1;i++){const b0=bnd[i],b1=bnd[i+1],K=inS(tk,b0,b1),S=inS(ts,b0,b1);
    if(K.length+S.length<4){sg.push({b0,u,s:1});u+=b1-b0;continue}let bb={v:-1,s:1,d:0};
    for(let s=.7;s<=1.4001;s+=.002)for(let d=i?-.3:0;d<=(i?.3001:0);d+=.01){const v=sc(t=>u+d+s*(t-b0),K,S);if(v>bb.v)bb={v,s,d}}
    sg.push({b0,u:u+bb.d,s:bb.s});u=u+bb.d+bb.s*(b1-b0)}
  const pw=t=>{let g=sg[0];for(const x of sg)if(t>=x.b0)g=x;return g.u+g.s*(t-g.b0)};
  const step=2,sm=[];for(let i=0;i*step<=lastT+step;i++)sm.push(pw(i*step)-i*step);
  const D={a:0,s:1,sm,seg:step,lf:1,path:1,av2:1,av3:1,av4:1,drum:1},Wd=mkWarp(D),Wr=mkWarp(R);
  const dR=sc(Wr,tk,ts),dD=sc(Wd,tk,ts),lat=A.lat||0,ons=W=>{let v=0;for(const t of pts)v+=val(W(t)-lat);return v/Math.max(1,pts.length)},oR=ons(Wr),oD=ons(Wd);
  R.dcand={dR:+dR.toFixed(3),dD:+dD.toFixed(3),oR:+oR.toFixed(3),oD:+oD.toFixed(3)};
  if((dD>dR*1.25&&oD>=oR*.9)||(dD>dR*1.6&&oD>=oR*.8)){D.conf=R.conf;D.cand=R.cand;D.dcand=R.dcand;return D}
  return R}catch(e){console.warn('drum align',e);return R}}
// Whole-song offset search. The matchers above commit to one straight line or to the opening section, so when the tab's tempo is off
// by a fraction of a percent in only part of the song, a repeat of the riff a few bars away can win. Here every offset stays open:
// kick, snare and onset evidence adds up along slowly drifting paths over the full song, and only the true offset scores throughout.
const WSC=[.955,.97,.985,1,1.015,1.03,1.045],WSC2=Array.from({length:17},(_,i)=>+(1.03**(i-8)).toFixed(4));
function widePick(T,A,R,mkWarp,pts,dt,SC){try{const chr=dt&&dt.cs;
  const fps=A.fps,lat=A.lat||0,n=A.oh.length,step=2,dr=T.drums||[],inK=(...k)=>dr.filter(e=>k.includes(e.key)).map(e=>e.t);
  const norm=E=>{let m=0,v=0;for(const x of E)m+=x;m/=n;for(const x of E)v+=(x-m)**2;const sd=Math.sqrt(v/n)||1;return E.map(x=>Math.min(4,(x-m)/sd))};
  const imp=kind=>{const E=new Float32Array(n);for(const e of A.drums||[]){if(e.kind!==kind)continue;const f=Math.round((e.t-lat)*fps),w=Math.min(3,e.s||1);
    for(let k=-3;k<=3;k++)if(f+k>=0&&f+k<n)E[f+k]=Math.max(E[f+k],w*(1-Math.abs(k)/4))}return norm(E)};
  const src=[[pts,norm(Float32Array.from(A.oh))],[inK(35,36),imp('kick')],[inK(37,38,40),imp('snare')]].filter(([P])=>P.length>=20);
  const last=Math.max(...src.map(([P])=>P[P.length-1])),nA=Math.ceil(last/step)+1;if(!src.length||nA<8)return R;
  const win=src.map(([P])=>Array.from({length:nA},(_,i)=>P.filter(t=>t>=(i-1)*step&&t<(i+1)*step)));
  // evidence for window i when tab time t sits at audio time s*t+o; notes outside the recording cost a little
  // the search uses at most 20 notes per source and window to stay quick; the refinement below uses them all
  const thin=win.map(w=>w.map(P=>{const k=Math.ceil(P.length/20);return k>1?P.filter((_,i)=>i%k===0):P}));
  const ev=(i,s,o,wn=win)=>{let v=0;for(let q=0;q<src.length;q++){const P=wn[q][i],E=src[q][1];if(!P.length)continue;let a=0;
    for(const t of P){const x=(s*t+o)*fps,k=Math.floor(x);a+=k<0||k>=n-1?-.3:E[k]+(E[k+1]-E[k])*(x-k)}v+=a/Math.sqrt(P.length)}return v};
  // windows squeezed or stretched beyond reason (notes piled on one loud hit) count against a pick
  const evS=(i,s,o)=>s<.6||s>1.6?-1:ev(i,s,o);
  const total=f=>{let v=0;for(let i=0;i<nA;i++){const a=(i-1)*step,b=(i+1)*step,s=(f(b)-f(a))/(b-a);v+=evS(i,s,f(a)-s*a)}return v/nA};
  // a tab can leave out a repeat the recording plays: at a high cost the path may skip ahead, never back.
  // state: offset at the window centre x local tempo ratio. Offsets follow the ratio, may wobble a few frames, and the ratio may change at a cost
  const nS=SC.length,lo=-15,nD=Math.ceil(60*fps),jmp=30+5*src.length,K=3,pen=.2,swc=3,off=j=>lo+j/fps,bk=[];let cur=null;
  for(let i=0;i<nA;i++){const c=i*step,nx=new Float32Array(nS*nD),b=new Int32Array(nS*nD);let top=null,tk=null,far=null,fk=null;
    if(cur){top=new Float32Array(nD).fill(-1e9);tk=new Uint8Array(nD);for(let q=0;q<nS;q++)for(let j=0;j<nD;j++)if(cur[q*nD+j]>top[j]){top[j]=cur[q*nD+j];tk[j]=q}
      far=new Float32Array(nD);fk=new Int32Array(nD);let m=-1e9,mk=0;for(let j=0;j<nD;j++){far[j]=m-jmp;fk[j]=mk;if(top[j]>m){m=top[j];mk=tk[j]*nD+j}}}
    for(let q=0;q<nS;q++){const s=SC[q],sh=Math.round((s-1)*step*fps);
      for(let j=0;j<nD;j++){let bv=0,bj=0;
        if(cur){bv=-1e9;for(let d=-K;d<=K;d++){const k=j-sh+d;if(k<0||k>=nD)continue;const p=pen*Math.abs(d),v=cur[q*nD+k]-p,w=top[k]-swc-p;if(v>bv){bv=v;bj=q*nD+k}if(w>bv){bv=w;bj=tk[k]*nD+k}}if(far[j]>bv){bv=far[j];bj=fk[j]}}
        nx[q*nD+j]=bv+ev(i,s,off(j)+c-s*c,thin);b[q*nD+j]=bj}}
    cur=nx;bk.push(b)}
  let j=0;for(let k=1;k<cur.length;k++)if(cur[k]>cur[j])j=k;const path=new Array(nA),sp=new Array(nA);
  for(let i=nA-1;i>=0;i--){path[i]=off(j%nD);sp[i]=SC[Math.floor(j/nD)];j=bk[i][j]}
  // sub-frame refinement, then a running median so one noisy window can't bend the beat
  const fine=path.map((o,i)=>{let bv=-1e9,bo=o;for(let e=-.04;e<=.0401;e+=.004){const v=ev(i,sp[i],o+e+(1-sp[i])*i*step)-Math.abs(e)*5;if(v>bv){bv=v;bo=o+e}}return bo});
  const sm=fine.map((_,i)=>{const w=[];for(let k=Math.max(0,i-2);k<=Math.min(nA-1,i+2);k++)w.push(fine[k]-(k-i)*step*(sp[i]-1));w.sort((a,b)=>a-b);return w[w.length>>1]});
  const Wd={a:lat,s:1,sm,seg:step,lf:1,path:1,av2:1,av3:1,av4:1,wide:1},f=al=>{const W=mkWarp(al);return t=>W(t)-lat};
  const eR=total(f(R)),eW=total(f(Wd)),cR=chr?chr(f(R)):0,cW=chr?chr(f(Wd)):0;
  // match report for a pick: timing evidence overall and per 24 s block, and how far its harmony beats the same tab at wrong offsets
  const rep=al=>{const W=f(al),bl=[],m=[],inA=t=>W(t)>=0&&W(t)<=A.dur;let e=0,n0=0,out=0;
    for(let i=0;i+4<=nA;i+=12){let v=0,c=0;for(let k=i;k<Math.min(nA,i+12);k++){if(!inA(k*step))continue;const a=(k-1)*step,b=(k+1)*step,s=(W(b)-W(a))/(b-a);v+=evS(k,s,W(a)-s*a);c++}
      if(c>=4){bl.push(+(v/c).toFixed(2));e+=v;n0+=c}else out++}
    let z=0;if(chr){for(let k=1;k<=24;k++){const o=(k<13?-1:1)*((k%12)*3.37+5);m.push(chr(t=>((W(t)+o)%A.dur+A.dur)%A.dur,inA))}const u=m.reduce((a,b)=>a+b)/24,sd=Math.sqrt(m.reduce((a,b)=>a+(b-u)**2,0)/24)||1;z=(chr(W,inA)-u)/sd}
    return {e:+(n0?e/n0:0).toFixed(2),z:+z.toFixed(1),bl,out}};
  R.wcand=Wd.wcand={eR:+eR.toFixed(3),eW:+eW.toFixed(3),cR:+cR.toFixed(3),cW:+cW.toFixed(3)};
  // replace the earlier pick only on clearly better timing, or somewhat better timing that the harmony confirms
  if((eR<=0&&eW>.5)||(eW>eR*1.15&&cW>=cR-.02)||(eW>eR*1.04&&cW>=cR+.02)){Wd.conf=R.conf;Wd.cand=R.cand;Wd.dcand=R.dcand;Wd.m=rep(Wd);return Wd}
  R.m=rep(R);return R}catch(e){console.warn('wide align',e);return R}}
// does the tab belong to this recording? A wrong tab can still collect timing evidence on a steady beat, but its harmony then fits no better
// than at random offsets. 'part': right song, but a good share of it does not line up. off: share of 24 s blocks with little evidence
function tabVerdict(al){const m=al.m;if(!m)return {ok:'part',off:1};const s=[...m.bl].sort((a,b)=>a-b),ref=s[Math.floor(s.length*.75)]||0,nb=m.bl.length+m.out,off=nb?(m.bl.filter(v=>v<.25*ref).length+m.out)/nb:1;
  return {ok:m.e<2||m.z<4||m.bl.length<3?'no':off>.2?'part':'yes',off:+off.toFixed(2)}}
function tabAlign(T,A){
  const fps=A.fps,oh=A.oh,n=oh.length,env=new Float32Array(n);
  for(let i=0;i<n;i++)env[i]=Math.max(oh[i],i?oh[i-1]*.7:0,i<n-1?oh[i+1]*.7:0);
  const val=t=>{const x=t*fps,f=Math.floor(x);if(f<0||f>=n-1)return 0;const r=x-f;return env[f]*(1-r)+env[f+1]*r};
  let pts=[];for(const tr of T.tracks)if(tr.kind!=='vocals'&&tr.kind!=='drums')for(const x of tr.notes)pts.push(x.t);
  pts.sort((a,b)=>a-b);pts=pts.filter((t,i)=>!i||t-pts[i-1]>.01);
  const sub=pts.filter((t,i)=>i%Math.max(1,Math.ceil(pts.length/700))===0);
  const score=(a,s,P)=>{let v=0;for(const t of P)v+=val(a+s*t);return v/P.length};
  let best={v:-1,a:0,s:1};const all=[];
  for(let s=.94;s<=1.0601;s+=.0025)for(let a=-15;a<=30;a+=1/fps){const v=score(a,s,sub);all.push(v);if(v>best.v)best={v,a,s}}
  for(let s=best.s-.0025;s<=best.s+.0025;s+=.00025)for(let a=best.a-.03;a<=best.a+.03;a+=.002){const v=score(a,s,pts);if(v>best.v)best={v,a,s}}
  all.sort((x,y)=>x-y);const conf=best.v/(all[all.length>>1]||1e-9);
  // local drift: per 8 s segment, small extra shift
  const seg=8,segs=[],last=pts[pts.length-1]||0;
  for(let c=0;c<=last;c+=seg){const P=pts.filter(t=>t>=c&&t<c+seg);if(P.length<10){segs.push(null);continue}
    let bv=-1,bd=0;for(let d=-.08;d<=.0801;d+=.004){const v=score(best.a+d,best.s,P);if(v>bv){bv=v;bd=d}}segs.push(bd)}
  for(let i=0;i<segs.length;i++)if(segs[i]==null)segs[i]=i?segs[i-1]:(segs.find(x=>x!=null)??0);
  const sm=segs.map((v,i)=>{const w=[segs[i-1],v,segs[i+1]].filter(x=>x!=null).sort((a,b)=>a-b);return w[w.length>>1]});
  // path alignment: Viterbi over local offsets every 2 s of tab time. Repetitive riffs make single windows lock onto the wrong
  // repeat; the smoothness penalty keeps the path continuous while still following tempo drift and edits.
  const step=2,D=[];for(let d=-3;d<=3.0001;d+=.02)D.push(d);const nA=Math.ceil(last/step)+1,em=[];
  for(let i=0;i<nA;i++){const c=i*step,P=pts.filter(t=>t>=c-step&&t<c+step);const row=new Float32Array(D.length);
    if(P.length>=6){let mx=0;for(let j=0;j<D.length;j++){let v=0;for(const t of P)v+=val(best.a+best.s*t+D[j]);row[j]=v/P.length;if(row[j]>mx)mx=row[j]}if(mx>0)for(let j=0;j<D.length;j++)row[j]/=mx}
    em.push(row)}
  const lam=6,vit=[em[0].slice()],bp=[];
  for(let i=1;i<nA;i++){const pv=vit[i-1],cur=new Float32Array(D.length),bk=new Int16Array(D.length);
    for(let j=0;j<D.length;j++){let bv=-1e9,bj=j;for(let k=Math.max(0,j-15);k<=Math.min(D.length-1,j+15);k++){const v=pv[k]-lam*Math.abs(D[j]-D[k]);if(v>bv){bv=v;bj=k}}cur[j]=bv+em[i][j];bk[j]=bj}
    vit.push(cur);bp.push(bk)}
  let j=0;{const lv=vit[nA-1];for(let k=1;k<D.length;k++)if(lv[k]>lv[j])j=k}const path=new Array(nA);path[nA-1]=D[j];for(let i=nA-1;i>0;i--){j=bp[i-1][j];path[i-1]=D[j]}
  // fine refinement per anchor (+-40 ms), then median smoothing
  const fine=path.map((d,i)=>{const c=i*step,P=pts.filter(t=>t>=c-step&&t<c+step);if(P.length<6)return d;let bv=-1,bd=d;for(let e=-.04;e<=.0401;e+=.004){const v=score(best.a+d+e,best.s,P);if(v>bv){bv=v;bd=d+e}}return bd});
  const pth=fine.map((v,i)=>{const w=[fine[i-1],v,fine[i+1]].filter(x=>x!=null).sort((a,b)=>a-b);return w[w.length>>1]});
  const pconf=(()=>{let v=0,c=0;for(const t of pts){const i=Math.min(nA-1,Math.round(t/step));v+=val(best.a+best.s*t+pth[i]);c++}return (v/c)/(all[all.length>>1]||1e-9)})();
  const linA=pconf>conf*1.08?{a:best.a+(A.lat||0),s:best.s,conf:pconf,sm:pth,seg:step,lf:1,path:1,av2:1,av3:1,av4:1}:{a:best.a+(A.lat||0),s:best.s,conf,sm,seg,lf:1,av2:1,av3:1,av4:1};
  // second candidate: chroma DTW gives a coarse map that survives tempo-marking quirks and bar-level onset ambiguity,
  // then the same onset Viterbi refines it within +-0.5 s. Pick whichever agrees better on onsets and harmony.
  let dtc=null;
  const done=al=>{const base=drumPick(T,A,al,mkWarp,pts,val);let r=widePick(T,A,base,mkWarp,pts,dtc,WSC),v=tabVerdict(r);
    // no good match: a section's tempo may be marked far off, so allow much larger tempo ratios before giving up
    if(v.ok!=='yes'||v.off>.1){const r2=widePick(T,A,{...base},mkWarp,pts,dtc,WSC2),v2=tabVerdict(r2),rank={no:0,part:1,yes:2};if(rank[v2.ok]>rank[v.ok]||(v2.ok===v.ok&&v2.off<v.off)){r=r2;v=v2}}
    Object.assign(r,v,{av5:1,av6:1});return r};
  try{const dt=chromaDTW(T,A);if(dt){dtc=dt;const lin=mkWarp(linA),gs=dt.g,om=dt.off,Ref=t=>t+lerpA(gs,om,t);
    const Dd=[];for(let d=-.5;d<=.5001;d+=.02)Dd.push(d);const em2=[];
    for(let i=0;i<nA;i++){const c=i*step,P=pts.filter(t=>t>=c-step&&t<c+step);const row=new Float32Array(Dd.length);
      if(P.length>=6){let mx=0;for(let j=0;j<Dd.length;j++){let v=0;for(const t of P)v+=val(Ref(t)+Dd[j]);row[j]=v/P.length;if(row[j]>mx)mx=row[j]}if(mx>0)for(let j=0;j<Dd.length;j++)row[j]/=mx}
      em2.push(row)}
    const v2=[em2[0].slice()],b2=[];
    for(let i=1;i<nA;i++){const pv=v2[i-1],cur=new Float32Array(Dd.length),bk=new Int16Array(Dd.length);
      for(let j=0;j<Dd.length;j++){let bv=-1e9,bj=j;for(let k=Math.max(0,j-15);k<=Math.min(Dd.length-1,j+15);k++){const v=pv[k]-lam*Math.abs(Dd[j]-Dd[k]);if(v>bv){bv=v;bj=k}}cur[j]=bv+em2[i][j];bk[j]=bj}
      v2.push(cur);b2.push(bk)}
    let q=0;{const lv=v2[nA-1];for(let k=1;k<Dd.length;k++)if(lv[k]>lv[q])q=k}const p2=new Array(nA);p2[nA-1]=Dd[q];for(let i=nA-1;i>0;i--){q=b2[i-1][q];p2[i-1]=Dd[q]}
    const f2=p2.map((d,i)=>{const c=i*step,P=pts.filter(t=>t>=c-step&&t<c+step);if(P.length<6)return d;let bv=-1,bd=d;for(let e=-.04;e<=.0401;e+=.004){let v=0;for(const t of P)v+=val(Ref(t)+d+e);if(v>bv){bv=v;bd=d+e}}return bd});
    const s2=f2.map((v,i)=>{const w=[f2[i-1],v,f2[i+1]].filter(x=>x!=null).sort((a,b)=>a-b);return w[w.length>>1]+lerpA(gs,om,i*step)});
    const dtwA={a:A.lat||0,s:1,sm:s2,seg:step,lf:1,path:1,av2:1,av3:1,av4:1,dtw:1};const dw=mkWarp(dtwA);
    const ons=W=>{let v=0;for(const t of pts)v+=val(W(t)-(A.lat||0));return v/pts.length},ch=W=>dt.cs(t=>W(t)-(A.lat||0));
    const oL=ons(lin),oD=ons(dw),cL=ch(lin),cD=ch(dw),sL=Math.log(oL+1e-9)+8*cL,sD=Math.log(oD+1e-9)+8*cD;
    linA.cand={oL:+oL.toFixed(3),oD:+oD.toFixed(3),cL:+cL.toFixed(3),cD:+cD.toFixed(3)};
    if(sD>sL&&oD>=oL*.97){dtwA.conf=oD/(all[all.length>>1]||1e-9);dtwA.cand=linA.cand;return done(dtwA)}}}catch(e){console.warn('dtw align',e)}
  return done(linA);
}
function lerpA(g,v,t){if(t<=g[0])return v[0];const n=g.length;if(t>=g[n-1])return v[n-1];const st=g[1]-g[0],x=(t-g[0])/st,i=Math.floor(x),r=x-i;return v[i]*(1-r)+v[i+1]*r}
// chroma DTW between tab (pitch classes of sounding notes) and the guitar-band chroma of the audio; open begin and end
function chromaDTW(T,A){
  const G=A.g;if(!G||!G.chroma)return null;const gf=G.fps,nG=G.chroma.length/12,glat=G.lat||0;
  let tEnd=0;for(const tr of T.tracks)for(const x of tr.notes)tEnd=Math.max(tEnd,x.t);if(tEnd<10)return null;
  let H=4;while(tEnd*A.dur*(gf/H)*(gf/H)>1.2e7)H*=2;const fs=gf/H,M=Math.floor(nG/H),N=Math.floor(tEnd*fs)+2;
  const Ca=new Float32Array(M*12);for(let m=0;m<M;m++){let s=0;for(let k=0;k<12;k++){let v=0;for(let h=0;h<H;h++)v+=G.chroma[(m*H+h)*12+k];Ca[m*12+k]=v;s+=v*v}s=Math.sqrt(s);if(s>1e-6)for(let k=0;k<12;k++)Ca[m*12+k]/=s;else for(let k=0;k<12;k++)Ca[m*12+k]=0}
  const tabC=(dt,len)=>{const X=new Float32Array(len*12);for(const tr of T.tracks){if(tr.kind==='drums')continue;const w=tr.kind==='vocals'?.3:tr.kind==='bass'?.5:1;
      for(const x of tr.notes){const a=Math.ceil(x.t/dt),b=Math.max(a+1,Math.ceil((x.t+Math.min(x.d,2))/dt));for(let i=a;i<b&&i<len;i++)for(const q of x.p)X[i*12+(((q%12)+12)%12)]+=w}}
    const ok=new Uint8Array(len);for(let i=0;i<len;i++){let s=0;for(let k=0;k<12;k++)s+=X[i*12+k]**2;s=Math.sqrt(s);if(s>1e-6){ok[i]=1;for(let k=0;k<12;k++)X[i*12+k]/=s}}return {X,ok}};
  const {X,ok}=tabC(1/fs,N);
  const cost=(i,j)=>{if(!ok[i])return .5;let v=0;for(let k=0;k<12;k++)v+=X[i*12+k]*Ca[j*12+k];return 1-v};
  const INF=1e18,P=new Int8Array(N*M);let D2=new Float64Array(M).fill(INF),D1=new Float64Array(M),D0=new Float64Array(M);
  for(let j=0;j<M;j++)D1[j]=cost(0,j);let cPrev=new Float32Array(M);for(let j=0;j<M;j++)cPrev[j]=D1[j];
  for(let i=1;i<N;i++){const c=new Float32Array(M);for(let j=0;j<M;j++)c[j]=cost(i,j);
    for(let j=0;j<M;j++){let b=INF,k=0;if(j>=1){b=D1[j-1]+c[j];if(i>=2&&D2[j-1]+cPrev[j]+c[j]<b){b=D2[j-1]+cPrev[j]+c[j];k=2}}if(j>=2&&D1[j-2]+c[j-1]+c[j]<b){b=D1[j-2]+c[j-1]+c[j];k=1}D0[j]=b;P[i*M+j]=k}
    const t=D2;D2=D1;D1=D0;D0=t;cPrev=c}
  let j=0;for(let k=1;k<M;k++)if(D1[k]<D1[j])j=k;
  const ti=[],aj=[];let i=N-1;while(i>0){ti.push(i);aj.push(j);const k=P[i*M+j];if(k===0){i--;j--}else if(k===1){i--;j-=2}else{i-=2;j--}if(j<0)break}ti.push(Math.max(0,i));aj.push(Math.max(0,j));ti.reverse();aj.reverse();
  // offset on a 1 s grid of tab time, median over +-7 s so repeated sections can't drag it
  const g=[],raw=[];let p=0;for(let t=0;t<=tEnd+1;t+=1){const f=t*fs;while(p<ti.length-1&&ti[p+1]<=f)p++;const a=aj[p]/fs+glat;g.push(t);raw.push(a-t)}
  const off=raw.map((_,k)=>{const w=raw.slice(Math.max(0,k-7),k+8).sort((a,b)=>a-b);return w[w.length>>1]});
  const tq=.1,L=Math.floor(tEnd/tq)+1,{X:Xq,ok:okq}=tabC(tq,L);
  const cs=(W,use)=>{let v=0,c=0;for(let i=0;i<L;i++){if(!okq[i]||(use&&!use(i*tq)))continue;const f=Math.max(0,Math.min(nG-1,Math.round((W(i*tq)-glat)*gf)));let s=0,d=0;for(let k=0;k<12;k++){const y=G.chroma[f*12+k];s+=y*y;d+=Xq[i*12+k]*y}if(s>1e-12)v+=d/Math.sqrt(s);c++}return c?v/c:0};
  return {g,off,cs};
}
function mkWarp(al){const {a,s,sm,seg}=al;
  if(al.pw)return t=>{let o=0;for(const q of al.pw)if(t>=q[0])o=q[1];return a+s*t+o};
  const dAt=t=>{const x=t/seg-(al.path?0:.5),i=Math.floor(x);if(i<0)return sm[0]||0;if(i>=sm.length-1)return sm[sm.length-1]||0;const r=x-i;return sm[i]*(1-r)+sm[i+1]*r};
  return t=>a+s*t+dAt(t)}
// guitar tracks for the reel: tabs often file synths, keys and FX under a guitar-ish program. Fall back to them only if no real guitar exists
const notGtr=t=>!/guit|gtr/i.test(t.name)&&(/synth|\bkeys?\b|keyboard|piano|organ|\bpad\b|string|\bfx\b|sampler|horn|brass|sax|trumpet|choir|cymbal/i.test(t.name)||(t.prog!=null&&t.prog>=40));
function gtrTracks(T){const all=T.tracks.map((t,i)=>({...t,i})).filter(t=>t.kind==='guitar'&&t.notes.length>=8),g=all.filter(t=>!notGtr(t));return g.length?g:all}
function tabParts(T){
  const g=gtrTracks(T);
  const lead=g.find(t=>/lead|solo/i.test(t.name))||[...g].sort((a,b)=>b.med-a.med)[0];
  const rest=g.filter(t=>t!==lead),rhy=rest.find(t=>/rhythm/i.test(t.name)&&t.notes[0]&&t.notes[0].t<1)||[...rest].sort((a,b)=>b.notes.length-a.notes.length)[0];
  const opts=[];
  if(g.length)opts.push({id:'best',label:'Highlight reel (auto)',best:true});
  if(lead&&rhy)opts.push({id:'blend',label:`${lead.name} + ${rhy.name} fill`,lead:lead.i,rhy:rhy.i});
  T.tracks.forEach((t,i)=>{if(t.kind!=='drums'&&t.notes.length)opts.push({id:'t'+i,label:`${t.name} (${t.kind==='guitar'&&notGtr(t)?'keys':t.kind})`,one:i})});
  return opts;
}

// highlight reel: per 2-bar window pick the guitar track that is most fun at this difficulty.
// low difficulties favour steady power-chord and palm-mute chugs, high ones favour lead lines and intricate rhythm
function tabReel(T,dk){
  const g=gtrTracks(T);if(!g.length)return {notes:[],plan:[]};
  let bars=T.bars&&T.bars.length>1?T.bars:T.beats.filter((_,i)=>i%4===0);const win=[];for(let i=0;i<bars.length;i+=2)win.push([bars[i],bars[i+2]??bars[bars.length-1]+(bars[1]-bars[0])*2]);
  const bpos=t=>{let lo=0,hi=T.beats.length-1;while(lo<hi){const m=(lo+hi+1)>>1;if(T.beats[m]<=t)lo=m;else hi=m-1}const b0=T.beats[lo],b1=T.beats[lo+1]??b0+.5;return lo+(t-b0)/(b1-b0)};
  const feats=(ns,a,b)=>{const N=ns.length;if(!N)return null;const nb=Math.max(1,bpos(b)-bpos(a)),dens=N/nb;
    let pow=0,cho=0,pm=0,single=0,mov=0,sync=0,fast=0;const up=new Set();
    ns.forEach((n,j)=>{const p=n.p;if(p.length>=2){cho++;const r=p[0];if(p.length<=3&&p.every(x=>[0,5,7,12].includes(x-r)))pow++}else if(p.length===1)single++;
      if(n.pm)pm++;if(n.m<1)sync++;p.forEach(x=>up.add(x));
      if(j){const q=ns[j-1];mov+=Math.min(7,Math.abs((p[p.length-1]??0)-(q.p[q.p.length-1]??0)));const bd=bpos(n.t)-bpos(q.t);if(bd<.26)fast++}});
    const f=x=>x/N,act=Math.min(1,dens/2),intr=Math.min(1,.5*f(sync)+.5*f(fast)+(dens>3?.3:0));
    const chug=(f(pow)+.7*f(pm))*Math.min(1,dens/1.5),lead=f(single)*Math.min(1,mov/Math.max(1,N-1)/3)*Math.min(1,up.size/6)*Math.min(1,dens/1.5);
    const hi=.6*chug+1.0*lead+.4*intr*act+.2*act,lo=.9*chug+.4*f(cho)*act+.5*lead*(1-intr)+.2*act-.35*intr;return dk==='expert'?hi:dk==='hard'?.5*(hi+lo):lo};
  const sc=win.map(([a,b])=>g.map(t=>{const ns=t.notes.filter(n=>n.t>=a-.005&&n.t<b-.005);const v=feats(ns,a,b);return v==null?-9:v}));
  // Viterbi with a switching cost so the chart doesn't flip tracks every window
  const K=g.length,SW=.25;let dp=sc[0].slice(),bk=[];
  for(let w=1;w<win.length;w++){const nd=[],bw=[];for(let k=0;k<K;k++){let bv=-1e9,bi=0;for(let j=0;j<K;j++){const v=dp[j]-(j===k||sc[w-1][j]<=-9?0:SW);if(v>bv){bv=v;bi=j}}nd.push(bv+sc[w][k]);bw.push(bi)}dp=nd;bk.push(bw)}
  let k=dp.indexOf(Math.max(...dp));const pick=new Array(win.length);for(let w=win.length-1;w>=0;w--){pick[w]=k;if(w)k=bk[w-1][k]}
  const kx=T.tracks.map((t,i)=>({...t,i})).filter(t=>t.kind==='guitar'&&t.notes.length>=8&&!g.some(x=>x.i===t.i));
  const notes=[],use={};win.forEach(([a,b],w)=>{if(sc[w][pick[w]]<=-9){ // no guitar here (synth intro, breakdown): borrow the busiest keys/synth line
      let bt=null,bn=3;for(const t of kx){const c=t.notes.filter(n=>n.t>=a-.005&&n.t<b-.005).length;if(c>bn){bn=c;bt=t}}
      if(bt){use[bt.name]=(use[bt.name]||0)+1;for(const n of bt.notes)if(n.t>=a-.005&&n.t<b-.005)notes.push(n)}return}const t=g[pick[w]];use[t.name]=(use[t.name]||0)+1;for(const n of t.notes)if(n.t>=a-.005&&n.t<b-.005)notes.push(n)});
  return {notes,use,plan:pick.map(k=>g[k].name)};
}
function tabSource(T,opt,dk){
  if(opt.best){const r=tabReel(T,dk||'medium');TAB.reelUse=r.use;return r.notes}
  if(opt.one!=null)return T.tracks[opt.one].notes;
  const L=T.tracks[opt.lead].notes,R=T.tracks[opt.rhy].notes,iv=[];
  for(const n of L){const l=iv[iv.length-1];if(l&&n.t-l[1]<2)l[1]=n.t+n.d;else iv.push([n.t,n.t+n.d])}
  const inLead=t=>iv.some(([a,b])=>t>=a-.4&&t<=b+.4);
  return [...L,...R.filter(n=>!inLead(n.t))].sort((a,b)=>a.t-b.t);
}
