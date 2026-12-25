(() => {
'use strict';

const $ = s => document.querySelector(s);
const screens = [...document.querySelectorAll('.screen')];
const canvas = $('#gameCanvas'), ctx = canvas.getContext('2d');
const LS = 'chameleonHeliostat';
const defaults = {music:35,sfx:55,difficulty:'normal',quality:'high',muted:false,highScore:0,bestScores:{},progress:{},achievements:{},scores:[],collectorsIlluminated:0};
let store;
try {
  const saved=JSON.parse(localStorage.getItem(LS)||'{}');
  store=Object.assign(structuredClone(defaults),saved);
  store.progress=store.progress&&typeof store.progress==='object'?store.progress:{};
  store.achievements=store.achievements&&typeof store.achievements==='object'?store.achievements:{};
  store.scores=Array.isArray(store.scores)?store.scores:[];
} 
catch (_) { store = structuredClone(defaults); }
const save = () => localStorage.setItem(LS, JSON.stringify(store));
const colors = {cyan:'#55f2df',magenta:'#ef64d1',gold:'#ffd66b',green:'#73ef88'};

let audioCtx=null, ambience=null, ambienceGain=null;
function audio(){ if(!audioCtx) audioCtx=new(window.AudioContext||window.webkitAudioContext)(); if(audioCtx.state==='suspended') audioCtx.resume(); }
function startAmbience(){
  if(ambience||store.muted)return;
  audio();
  ambienceGain=audioCtx.createGain();
  ambienceGain.gain.value=(store.music/100)*.018;
  ambienceGain.connect(audioCtx.destination);
  [55,82].forEach((freq,i)=>{
    const osc=audioCtx.createOscillator(), gain=audioCtx.createGain();
    osc.type=i?'sine':'triangle';osc.frequency.value=freq;
    gain.gain.value=i?.18:.12;osc.connect(gain).connect(ambienceGain);osc.start();
  });
  ambience=true;
}
function updateAmbience(){
  if(ambienceGain&&audioCtx)ambienceGain.gain.setTargetAtTime(store.muted?0:(store.music/100)*.018,audioCtx.currentTime,.08);
}
function tone(freq=440,duration=.12,type='sine',volume=.12){
  if(store.muted) return; audio();
  const o=audioCtx.createOscillator(), g=audioCtx.createGain();
  o.type=type;o.frequency.setValueAtTime(freq,audioCtx.currentTime);
  g.gain.setValueAtTime(volume*store.sfx/100,audioCtx.currentTime);
  g.gain.exponentialRampToValueAtTime(.001,audioCtx.currentTime+duration);
  o.connect(g).connect(audioCtx.destination);o.start();o.stop(audioCtx.currentTime+duration);
}
function click(){tone(420,.07,'triangle',.08)}
function setMenuSound(){
  $('#soundToggle').textContent='Sound: '+(store.muted?'Off':'On');
  updateAmbience();
}

const particles=$('#particles');
for(let i=0;i<45;i++){const p=document.createElement('i');p.className='particle';p.style.left=(Math.random()*100)+'%';p.style.animationDelay=(-Math.random()*7)+'s';p.style.animationDuration=(4+Math.random()*7)+'s';particles.appendChild(p);}

function showScreen(id){
  screens.forEach(s=>s.classList.remove('active'));
  const el=$('#'+id);if(el)el.classList.add('active');
}
function openPanel(name){
  showScreen('panelScreen');
  const content=$('#panelContent');
  const panels={
    levels:`<h2>Level Selection</h2><div class="panel-grid">
      <button class="card" data-start="1"><b>1 — Jungle Training</b><br><small>Learn chromatic mirror alignment</small></button>
      <button class="card" data-start="2"><b>2 — Predator's Domain</b><br><small>Guard the light. Evade sentries.</small></button></div>`,
    help:`<h2>How to Play</h2><div class="steps">
      <div class="step"><div class="step-icon">◉</div><h3>1. Select</h3><p>Tap a mirror or use arrow keys to select the network node.</p></div>
      <div class="step"><div class="step-icon">↻</div><h3>2. Rotate</h3><p>Drag a mirror or use the on-screen arrows / [ and ] keys.</p></div>
      <div class="step"><div class="step-icon">☀</div><h3>3. Illuminate</h3><p>Match the beam and collector colours. Follow the mirror guides.</p></div></div>
      <p><b>Goal:</b> Direct every source beam into its collector before time expires. Predator sentries react to noisy adjustments in Level 2.</p>
      <p><b>Desktop:</b> Click/drag mirrors · Arrow keys · [ / ] rotate · Space pause · R restart · Esc pause/menu.</p>
      <p><b>Mobile:</b> Tap a mirror, then use the large rotate controls.</p>`,
    settings:`<h2>Settings</h2>
      <div class="setting-row"><label>Music volume</label><input id="musicVol" type="range" min="0" max="100" value="${store.music}"></div>
      <div class="setting-row"><label>Effects volume</label><input id="sfxVol" type="range" min="0" max="100" value="${store.sfx}"></div>
      <div class="setting-row"><label>Muted</label><button id="muteSetting">${store.muted?'Muted':'Sound On'}</button></div>
      <div class="setting-row"><label>Difficulty</label><select id="difficulty"><option ${store.difficulty==='easy'?'selected':''}>easy</option><option ${store.difficulty==='normal'?'selected':''}>normal</option><option ${store.difficulty==='hard'?'selected':''}>hard</option></select></div>
      <div class="setting-row"><label>Graphics</label><select id="quality"><option ${store.quality==='low'?'selected':''}>low</option><option ${store.quality==='high'?'selected':''}>high</option></select></div>
      <button id="resetProgress" style="background:#81323b">Reset Saved Progress</button>`,
    achievements:`<h2>Achievements</h2><div id="achievementGrid" class="panel-grid"></div>`,
    scores:`<h2>High Scores</h2><div class="card">${(store.scores||[]).slice(0,10).map((s,i)=>`<div>${i+1}. Level ${s.level} — ${s.score}</div>`).join('')||'No scores yet. Illuminate the jungle!'}</div>`,
    credits:`<h2>Credits</h2><div class="card"><b>CHAMELEON HELIOSTAT</b><p>An original HTML5 canvas game concept.<br>Code, animation and generated audio created for this project.</p></div>`
  };
  content.innerHTML=panels[name]||panels.help;
  if(name==='achievements') renderAchievements();
  content.querySelectorAll('[data-start]').forEach(b=>b.onclick=()=>startLevel(+b.dataset.start));
  $('#musicVol')&&($('#musicVol').oninput=e=>{store.music=+e.target.value;save();updateAmbience();});
  $('#sfxVol')&&($('#sfxVol').oninput=e=>{store.sfx=+e.target.value;save();});
  $('#muteSetting')&&($('#muteSetting').onclick=()=>{store.muted=!store.muted;save();openPanel('settings');setMenuSound();if(!store.muted)startAmbience();});
  $('#difficulty')&&($('#difficulty').onchange=e=>{store.difficulty=e.target.value;save();});
  $('#quality')&&($('#quality').onchange=e=>{store.quality=e.target.value;save();});
  $('#resetProgress')&&($('#resetProgress').onclick=()=>{if(confirm('Reset all scores, achievements and progress?')){store=structuredClone(defaults);save();openPanel('settings');}});
}

const achievements=[
 ['first','First Light','Illuminate your first collector'],
 ['explorer','Jungle Explorer','Complete Jungle Training'],
 ['perfect','Perfect Alignment','Complete a level without mistakes'],
 ['master','Collector Master','Illuminate 10 collectors'],
 ['speed','Speed Runner','Finish with over 30 seconds left'],
 ['survivor','Predator Survivor','Complete Predator’s Domain']
];
function unlock(id){if(!store.achievements[id]){store.achievements[id]=true;save();tone(880,.25,'triangle',.15);setTimeout(()=>tone(1320,.22,'triangle',.12),120);}}
function renderAchievements(){
  $('#achievementGrid').innerHTML=achievements.map(([id,name,desc])=>`<div class="card ${store.achievements[id]?'':'locked'}"><b>${store.achievements[id]?'✦ ':'◇ '}${name}</b><p>${desc}</p></div>`).join('');
}

document.querySelectorAll('[data-panel]').forEach(b=>b.onclick=()=>{click();openPanel(b.dataset.panel)});
document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>{showScreen(state.running?(state.paused?'pauseScreen':'game'):'menu')});
$('[data-action="levels"]').onclick=()=>{click();openPanel('levels')};
$('#soundToggle').onclick=()=>{store.muted=!store.muted;save();setMenuSound();tone(500,.08)};
document.addEventListener('pointerdown',()=>startAmbience(),{once:true});
setMenuSound();

let state={mode:'menu',level:1,running:false,paused:false,score:0,high:0,lives:3,time:60,combo:0,mistakes:0,badAdjustments:0,danger:0,mirrors:[],sources:[],collectors:[],illuminated:new Set(),last:0,selected:0};

function makeLevel(n){
  const l=n===1?{
    time:70,sources:[{x:55,y:155,angle:0,color:'cyan'},{x:55,y:385,angle:0,color:'magenta'}],
    mirrors:[
      {id:0,chain:0,idx:0,x:310,y:155,angle:0,target:0},
      {id:1,chain:0,idx:1,x:575,y:155,angle:-.55,target:0},
      {id:2,chain:1,idx:0,x:310,y:385,angle:.15,target:0},
      {id:3,chain:1,idx:1,x:575,y:385,angle:-.15,target:0}
    ],
    collectors:[{x:850,y:155,color:'cyan',baseY:155,amp:18,speed:.0018,phase:0},{x:850,y:385,color:'magenta',baseY:385,amp:18,speed:.0015,phase:2}]
  }:{
    time:65,sources:[{x:55,y:115,angle:0,color:'cyan'},{x:55,y:270,angle:0,color:'gold'},{x:55,y:425,angle:0,color:'magenta'}],
    mirrors:[
      {id:0,chain:0,idx:0,x:270,y:115,angle:.2,target:0},{id:1,chain:0,idx:1,x:540,y:115,angle:-.5,target:0},
      {id:2,chain:1,idx:0,x:270,y:270,angle:-.15,target:0},{id:3,chain:1,idx:1,x:540,y:270,angle:.55,target:0},
      {id:4,chain:2,idx:0,x:270,y:425,angle:.35,target:0},{id:5,chain:2,idx:1,x:540,y:425,angle:-.2,target:0}
    ],
    collectors:[{x:855,y:115,color:'cyan',baseY:115,amp:28,speed:.0023,phase:1},{x:855,y:270,color:'gold',baseY:270,amp:35,speed:.0021,phase:3},{x:855,y:425,color:'magenta',baseY:425,amp:28,speed:.0025,phase:5}]
  };
  return l;
}

function startLevel(n){
  click();const l=makeLevel(n);
  state={...state,mode:'playing',level:n,running:true,paused:false,score:0,high:store.highScore||0,lives:3,time:l.time,combo:0,mistakes:0,badAdjustments:0,danger:0,mirrors:structuredClone(l.mirrors),sources:structuredClone(l.sources),collectors:structuredClone(l.collectors),illuminated:new Set(),selected:0,last:performance.now()};
  state.high=store.highScore||0;
  showScreen('game');$('#levelHud').textContent=n;$('#livesHud').textContent=3;
  updateHud();
  const tut=n===1?'Select the first mirror, then rotate it toward the next node. The dotted rings show alignment.':'Predator eyes are listening. Fast, random adjustments raise danger.';
  $('#tutorial').textContent=tut;$('#tutorial').classList.remove('hidden');
  setTimeout(()=>$('#tutorial').classList.add('hidden'),5500);
  requestAnimationFrame(loop);
}

function updateHud(){
  $('#scoreHud').textContent=state.score;$('#bestHud').textContent=Math.max(store.highScore||0,state.score);
  $('#timeHud').textContent=Math.ceil(state.time);$('#livesHud').textContent=state.lives;$('#levelHud').textContent=state.level;
  $('#missionText').textContent=`${state.illuminated.size} / ${state.collectors.length} illuminated`;
  $('#missionFill').style.width=(100*state.illuminated.size/state.collectors.length)+'%';
}

function pause(toggle=true){
  if(!state.running)return;
  state.paused=!state.paused;
  if(state.paused){showScreen('pauseScreen');tone(220,.1)}else{showScreen('game');state.last=performance.now();requestAnimationFrame(loop);}
}
$('#pauseBtn').onclick=()=>pause();
$('#resumeBtn').onclick=()=>pause();
$('#restartPauseBtn').onclick=()=>startLevel(state.level);
$('#pauseMenuBtn').onclick=()=>{state.running=false;showScreen('menu')};
$('#helpBtn').onclick=()=>openPanel('help');

function finish(victory){
  if(!state.running)return;state.running=false;
  if(victory){
    const bonus=Math.ceil(state.time)*10*(state.level===2?2:1);
    state.score+=bonus;
    unlock('first');
    if(state.level===1){unlock('explorer');}
    if(state.level===2)unlock('survivor');
    if(state.mistakes===0)unlock('perfect');
    if(state.time>30)unlock('speed');
  }
  if(state.score>(store.highScore||0)){store.highScore=state.score;}
  store.scores=(store.scores||[]).concat([{level:state.level,score:state.score}]).sort((a,b)=>b.score-a.score).slice(0,10);
  store.progress[state.level]=Math.max(store.progress[state.level]||0,victory?3:0);save();
  const modal=$('#resultModal');
  const stars=victory?(state.time>40?3:state.time>20?2:1):0;
  modal.innerHTML=`<h2>${victory?(state.level===2?'Victory!':'Level Complete!'):'Mission Failed'}</h2>
    <p>${victory?'★'.repeat(stars)+'☆'.repeat(3-stars):'The jungle light faded.'}</p><h3>${state.score} points</h3>
    ${victory&&state.level<2?'<button class="primary" id="nextBtn">Next Level</button>':''}
    ${victory&&state.level===2?'<button class="primary" id="victoryMenu">Return to Main Menu</button>':''}
    <button id="replayBtn">Replay</button><button id="resultMenuBtn">Main Menu</button>`;
  showScreen('resultScreen');
  $('#nextBtn')&&($('#nextBtn').onclick=()=>startLevel(2));
  $('#victoryMenu')&&($('#victoryMenu').onclick=()=>showScreen('menu'));
  $('#replayBtn').onclick=()=>startLevel(state.level);
  $('#resultMenuBtn').onclick=()=>showScreen('menu');
  tone(victory?660:130,victory?.35:.5,victory?'triangle':'sawtooth',.16);
}

function angleDelta(a,b){let d=((a-b+Math.PI)%(Math.PI*2))-Math.PI;return d< -Math.PI?d+Math.PI*2:d;}
function getNode(chain,idx,mirror){
  const ms=state.mirrors.filter(m=>m.chain===chain).sort((a,b)=>a.idx-b.idx);
  if(idx<ms.length-1)return ms[idx+1];
  return state.collectors[chain];
}
function updateTargets(){
  state.collectors.forEach((c,i)=>c.y=c.baseY+Math.sin(performance.now()*c.speed+c.phase)*c.amp);
  state.mirrors.forEach(m=>{
    const chainMirrors=state.mirrors.filter(x=>x.chain===m.chain).sort((a,b)=>a.idx-b.idx);
    const next=m.idx<chainMirrors.length-1?chainMirrors[m.idx+1]:state.collectors[m.chain];
    m.target=Math.atan2(next.y-m.y,next.x-m.x);
  });
}

function rotateMirror(delta){
  if(!state.running||state.paused)return;
  const m=state.mirrors[state.selected];if(!m)return;
  const before=Math.abs(angleDelta(m.angle,m.target));
  m.angle=(m.angle+delta+Math.PI*2)%(Math.PI*2);
  const after=Math.abs(angleDelta(m.angle,m.target));
  if(after>before+.08&&after>.32){
    state.mistakes++;state.badAdjustments++;
    state.score=Math.max(0,state.score-5);
    if(state.badAdjustments>=3){
      state.lives=Math.max(0,state.lives-1);
      state.badAdjustments=0;
      if(state.lives===0){updateHud();finish(false);return;}
    }
  }
  tone(280+state.selected*30,.05,'sine',.05);
  if(state.level===2&&Math.abs(angleDelta(m.angle,m.target))>.28)state.danger+=4*({easy:.5,normal:1,hard:1.5}[store.difficulty||'normal']);
  updateHud();
}
$('#rotateLeft').onclick=()=>rotateMirror(-.12);
$('#rotateRight').onclick=()=>rotateMirror(.12);

function rayCircle(px,py,dx,dy,cx,cy,r){
  const fx=px-cx,fy=py-cy,a=dx*dx+dy*dy,b=2*(fx*dx+fy*dy),cc=fx*fx+fy*fy-r*r;
  const disc=b*b-4*a*cc;if(disc<0)return null;
  const roots=[(-b-Math.sqrt(disc))/(2*a),(-b+Math.sqrt(disc))/(2*a)].filter(t=>t>=0);
  if(!roots.length)return null;
  const t=Math.min(...roots);return {t,x:px+t*dx,y:py+t*dy};
}

function draw(){
  const w=canvas.width,h=canvas.height;
  ctx.clearRect(0,0,w,h);
  const grad=ctx.createLinearGradient(0,0,0,h);grad.addColorStop(0,'#173f57');grad.addColorStop(.55,'#123a3a');grad.addColorStop(1,'#09282b');ctx.fillStyle=grad;ctx.fillRect(0,0,w,h);
  ctx.globalAlpha=.18;ctx.fillStyle='#77eeb8';for(let i=0;i<14;i++){ctx.beginPath();ctx.ellipse((i*83+40)%w,(i*47+100)%h,70,18,i*.4,0,Math.PI*2);ctx.fill()}ctx.globalAlpha=1;
  drawPredators();
  state.sources.forEach(s=>{ctx.fillStyle=colors[s.color];ctx.beginPath();ctx.arc(s.x,s.y,16,0,Math.PI*2);ctx.fill();ctx.shadowBlur=20;ctx.shadowColor=colors[s.color];ctx.fill();ctx.shadowBlur=0});
  state.mirrors.forEach((m,i)=>{
    ctx.save();ctx.translate(m.x,m.y);ctx.rotate(m.angle);
    ctx.strokeStyle=i===state.selected?'#fff':'#8fffe5';ctx.lineWidth=i===state.selected?7:5;ctx.beginPath();ctx.moveTo(-22,0);ctx.lineTo(22,0);ctx.stroke();
    ctx.fillStyle='#152f3a';ctx.beginPath();ctx.arc(0,0,9,0,Math.PI*2);ctx.fill();ctx.restore();
    ctx.strokeStyle='#ffffff55';ctx.setLineDash([5,7]);ctx.beginPath();ctx.moveTo(m.x,m.y);ctx.lineTo(m.x+Math.cos(m.target)*45,m.y+Math.sin(m.target)*45);ctx.stroke();ctx.setLineDash([]);
  });
  state.collectors.forEach((c,i)=>{
    ctx.save();ctx.translate(c.x,c.y);ctx.rotate(performance.now()/1500+i);
    ctx.fillStyle=state.illuminated.has(i)?'#fff':colors[c.color];ctx.globalAlpha=state.illuminated.has(i)?.95:.55;
    for(let k=0;k<6;k++){ctx.rotate(Math.PI/3);ctx.beginPath();ctx.ellipse(0,22,9,25,0,0,Math.PI*2);ctx.fill()}ctx.globalAlpha=1;ctx.restore();
  });
  drawBeams();
}

function drawPredators(){
  if(state.level!==2)return;
  ctx.save();
  for(let i=0;i<3;i++){const x=120+i*330,y=75+(i%2)*380;ctx.fillStyle=`rgba(255,74,91,${.25+state.danger/250})`;ctx.beginPath();ctx.ellipse(x,y,30,16,0,0,Math.PI*2);ctx.fill();ctx.fillStyle='#ffd';ctx.beginPath();ctx.arc(x-8,y-2,4,0,Math.PI*2);ctx.arc(x+8,y-2,4,0,Math.PI*2);ctx.fill();}
  ctx.fillStyle='#ff6655';ctx.fillRect(12,12,200,10);ctx.fillStyle='#ffdc67';ctx.fillRect(12,12,200*Math.max(0,1-state.danger/100),10);
  ctx.fillStyle='#fff';ctx.font='12px Nunito';ctx.fillText('SENTRY ALERT',12,38);
  ctx.restore();
}

function segmentBeam(px,py,dx,dy,length,color){
  ctx.save();ctx.globalCompositeOperation='lighter';ctx.strokeStyle=color;ctx.shadowColor=color;ctx.shadowBlur=12;ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(px,py);ctx.lineTo(px+dx*length,py+dy*length);ctx.stroke();ctx.globalAlpha=.25;ctx.lineWidth=12;ctx.stroke();ctx.restore();
}
function getBeams(){
  updateTargets();
  const hitData=[];
  state.sources.forEach((s,chain)=>{
    let px=s.x,py=s.y,dir=s.angle;let angle=dir;
    const chainMirrors=state.mirrors.filter(m=>m.chain===chain).sort((a,b)=>a.idx-b.idx);
    for(let i=0;i<=chainMirrors.length;i++){
      let end=null,best=Infinity;
      if(i<chainMirrors.length){
        const cx=chainMirrors[i].x,cy=chainMirrors[i].y;
        const dx=Math.cos(dir),dy=Math.sin(dir);
        const hit=rayCircle(px,py,dx,dy,cx,cy,22);
        if(hit&&hit.t>8&&hit.t<best){best=hit.t;end={x:cx,y:cy};}
      }
      if(i<chainMirrors.length&&end){segmentBeam(px,py,Math.cos(dir),Math.sin(dir),Math.min(best,1100),colors[s.color]);dir=chainMirrors[i].angle;px=end.x;py=end.y;}
      else{
        const collector=state.collectors[chain];const dx=Math.cos(dir),dy=Math.sin(dir);
        const dist=((collector.x-px)*(-dy)+(collector.y-py)*dx); // unused, ray collector check below
        const len=1200;segmentBeam(px,py,dx,dy,len,colors[s.color]);
        const a=rayCircle(px,py,dx,dy,collector.x,collector.y,24);
        hitData.push({chain,hit:a&&a.t>0,source:s});
        break;
      }
    }
  });
  return hitData;
}
function drawBeams(){getBeams();}

let wrongTime=0;
function checkIllumination(hits){
  hits.forEach(h=>{
    if(state.illuminated.has(h.chain)||!h.hit)return;
    const mirrors=state.mirrors.filter(m=>m.chain===h.chain).sort((a,b)=>a.idx-b.idx);
    const aligned=mirrors.every(m=>Math.abs(angleDelta(m.angle,m.target))<.16);
    const expected=h.source.color===state.collectors[h.chain].color;
    if(aligned&&expected){
      state.illuminated.add(h.chain);state.combo++;state.score+=100*state.combo;tone(520+h.chain*180,.18,'triangle',.16);
      store.collectorsIlluminated=(store.collectorsIlluminated||0)+1;
      if(store.collectorsIlluminated>=10)unlock('master');
      save();
      unlock('first');
      updateHud();
    }
  });
  if(state.illuminated.size===state.collectors.length){finish(true);}
}

let lastHud=0;
function loop(now){
  if(!state.running||state.paused)return;
  const dt=Math.min(.05,(now-state.last)/1000||0);state.last=now;
  state.time-=dt;
  if(state.level===2){state.danger=Math.max(0,state.danger-dt*1.5);if(state.danger>=100){finish(false);return;}}
  if(state.time<=0){finish(false);return;}
  const hits=getBeams();
  checkIllumination(hits);
  if(now-lastHud>150){updateHud();lastHud=now;}
  draw();
  requestAnimationFrame(loop);
}

canvas.addEventListener('pointerdown',e=>{
  if(!state.running)return;
  const r=canvas.getBoundingClientRect(),x=(e.clientX-r.left)*canvas.width/r.width,y=(e.clientY-r.top)*canvas.height/r.height;
  let best=-1,bestD=35;
  state.mirrors.forEach((m,i)=>{const d=Math.hypot(m.x-x,m.y-y);if(d<bestD){best=i;bestD=d}});
  if(best>=0){state.selected=best;canvas.setPointerCapture(e.pointerId);canvas._drag=true;}
});
canvas.addEventListener('pointermove',e=>{
  if(!canvas._drag||!state.running)return;
  const r=canvas.getBoundingClientRect(),x=(e.clientX-r.left)*canvas.width/r.width,y=(e.clientY-r.top)*canvas.height/r.height;
  const m=state.mirrors[state.selected];m.angle=Math.atan2(y-m.y,x-m.x);tone(260,.025,'sine',.03);
});
canvas.addEventListener('pointerup',()=>canvas._drag=false);

document.addEventListener('keydown',e=>{
  if(e.key===' '&&!state.running){e.prevent;return}
  if(e.key===' '&&state.running){e.preventDefault();pause();return}
  if(e.key.toLowerCase()==='r'&&state.running){startLevel(state.level);return}
  if(e.key==='Escape'){if(state.running)pause();else if($('#panelScreen').classList.contains('active'))showScreen('menu');return}
  if(!state.running||state.paused)return;
  if(e.key==='ArrowLeft'||e.key==='[')rotateMirror(-.12);
  if(e.key==='ArrowRight'||e.key===']')rotateMirror(.12);
  if(e.key==='ArrowUp')state.selected=(state.selected-1+state.mirrors.length)%state.mirrors.length;
  if(e.key==='ArrowDown')state.selected=(state.selected+1)%state.mirrors.length;
});

window.addEventListener('resize',()=>{});
})();
