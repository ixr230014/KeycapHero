"""Multiplayer hooks for the Pages build (was kh-mp-src/patch_mp.py). Each anchor must occur exactly once in the
game; if a game change breaks an anchor, the build fails here. mp.js reaches the game through window.__khMP."""
def patch(src):
    global s
    s=src
    def rep(a,b):
        global s
        assert s.count(a)==1,('anchor not unique/missing',a[:80],s.count(a))
        s=s.replace(a,b)
    rep("async function loadBuffer(buf,name){\n","async function loadBuffer(buf,name){\n  if(window.MP&&MP.onLoad)MP.onLoad(buf,name);/*MP: keep the original bytes for sharing*/\n")
    rep("function rechart(){\n  updateControls();","function rechart(){\n  if(window.MP&&MP.rechart&&MP.rechart())return;/*MP*/\n  updateControls();")
    rep("function start(){\n  if(!chart)return;stopSong();","function start(at,skip){\n  if(window.MP&&MP.gate&&MP.gate(at))return;/*MP*/\n  if(!chart)return;stopSong();")
    rep("const sk=introSkip(chart.notes),t0=c.currentTime+LEAD;src.start(t0,sk);","const mp=typeof at==='number',sk=mp?skip||0:introSkip(chart.notes),t0=mp?Math.max(at,c.currentTime+.05):c.currentTime+LEAD;src.start(t0,sk);/*MP: at = synced start, skip = the band's shared intro skip*/")
    rep("function pause(){if(state!=='play')return;","function pause(){if(state!=='play'||(window.MP&&MP.inSong&&!MP.vPause))return;/*MP: band songs pause only by a band vote*/")
    rep("  show('#results');drawHist();\n}","  show('#results');drawHist();\n  if(window.MP&&MP.onFinish)MP.onFinish({score:sc,acc,rank:rk,lamp,best:G.best,failed,miss});/*MP*/\n}")
    i=s.index('<script>',s.index('</main>'))
    s=s[:i]+'<script src="trystero.js"></script>\n<script src="mp.js"></script>\n'+s[i:]
    api="""/* ---------- multiplayer bridge (mp.js) ---------- */
window.__khMP&&window.__khMP({get S(){return S},get A(){return A},get song(){return song},get chart(){return chart},set chart(v){chart=v},get state(){return state},set state(v){state=v},get G(){return G},set G(v){G=v},
  get TAB(){return TAB},get splitRun(){return splitRun},get aiRun(){return aiRun},get ctx(){return ctx},SPARTS,
  getCtx,start,introSkip,stopSong,finish,pause,resume,sections:()=>sections(),fullA,loadBuffer,rechart,hud,fmtT,effFocus,splitChart,tabChart,tabDrumChart,audioDrumChart,buildChart,trillify:typeof trillify==="function"?trillify:null,songTime:p=>songTime(p),held,strum,drumHit,reelChart:typeof reelChart==="function"?reelChart:null});
"""
    rep("window.__kh={",api+"window.__kh={")

    return s
