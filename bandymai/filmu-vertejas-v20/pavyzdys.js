
const player=document.querySelector('#scene-player');
const button=document.querySelector('#palyginti');
const status=document.querySelector('[data-scene-status]');
const ltAt=4.87;
const gapAt=4.32;
let finished=false;
button.hidden=false;
function refresh() {
  if(player.paused) return;
  button.textContent='Pristabdyti pavyzdį';
  const t=player.currentTime;
  const phase=t>=ltAt?'Groja lietuviškas įgarsinimas (2 iš 2).':t>=gapAt?'Toliau – lietuviškai.':'Groja angliškas originalas (1 iš 2).';
  if(status.textContent!==phase) status.textContent=phase;
}
button.addEventListener('click',async()=>{
  if(!player.paused){player.pause();return;}
  if(player.error)player.load();
  if(finished){player.currentTime=0;finished=false;}
  try{await player.play();refresh();}
  catch{button.textContent='Bandyti dar kartą';status.textContent='Garso paleisti nepavyko. Paspausk dar kartą.';}
});
player.addEventListener('playing',refresh);
player.addEventListener('timeupdate',refresh);
player.addEventListener('pause',()=>{
  if(player.ended)return;
  button.textContent='Tęsti klausymą';
  status.textContent='Pavyzdys pristabdytas.';
});
player.addEventListener('ended',()=>{
  finished=true;
  button.textContent='Išgirsti dar kartą';
  status.textContent='Išgirdai abi to paties dialogo versijas.';
});