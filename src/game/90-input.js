/* ---------- input ---------- */
// Esc belongs to the game: never let it reach the host window (double-tapping it during the resume countdown used to close the app)
addEventListener('keydown',e=>{if(e.key==='Escape'||e.code==='Escape')e.preventDefault()},true);
addEventListener('beforeunload',e=>{if(state==='play'||state==='pause'){e.preventDefault();e.returnValue=''}});
addEventListener('keydown',e=>{
  const li=LANES.findIndex(l=>l.code===e.code);
  if(li>=0&&G&&G.demo&&(state==='play'||state==='pause')){e.preventDefault();return}
  if(li>=0&&(state==='play'||state==='pause')){e.preventDefault();if(!e.repeat){held.add(li);if(state==='play'&&chart&&chart.drums){if(li<chart.lanes)drumHit(e.timeStamp,li)}else if(state==='play'&&S.mode==='tap'&&chart&&li<chart.lanes)strum(e.timeStamp,li)}return}
  if(li>=0&&!e.repeat)held.add(li);
  if(e.code==='Space'){
    if(state==='play'){e.preventDefault();return}
    if(state==='ready'&&!$('#setup').hidden&&!(e.target instanceof HTMLButtonElement)){e.preventDefault();start();return}
  }
  if((e.code==='ShiftLeft'||e.code==='ShiftRight')&&state==='play'){e.preventDefault();if(!e.repeat)surgeGo();return}
  if(e.code==='Escape'){if(state==='play')pause();else if(state==='pause')resume()}
  if(e.code==='KeyR'&&state==='done')start();
});
addEventListener('keyup',e=>{const li=LANES.findIndex(l=>l.code===e.code);if(li>=0)held.delete(li);if(e.code==='Space'&&state==='play')e.preventDefault()});
addEventListener('blur',()=>{held.clear();if(state==='play')pause()});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&state==='play')pause()});

