'use strict';

const $ = id => document.getElementById(id);
const canvas = $('sky');
const ctx = canvas.getContext('2d', { alpha: false });
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const clamp = (x, low, high) => Math.min(high, Math.max(low, x));
const rand = (a,b) => a + Math.random() * (b-a);
const art = {};
const points = [], sparks = [], stars = [];
const player = {x:0, y:0, tx:0, ty:0};
const keys = new Set();
const duration = 30, goal = 18;
let mode = 'intro', time = 0, elapsed = 0, score = 0, best = 0, light = .52;
let nextStar = 0, lastTick = 0, audio, sound = false, dragId = null;
let width, height, shore, skyline, sky, reflections, cloudSize;

function dot(g,x,y,w,h,color) {
  g.fillStyle = color;
  g.fillRect(Math.round(x), Math.round(y), w, h);
}
function halo(g,x,y,r,color) {
  const bloom = g.createRadialGradient(x,y,0,x,y,r);
  bloom.addColorStop(0,color);
  bloom.addColorStop(1,'transparent');
  g.fillStyle = bloom;
  g.fillRect(x-r,y-r,2*r,2*r);
}
function disc(g,x,y,r,color) {
  for (let j=-r;j<=r;j++) {
    const dx = Math.round(Math.sqrt(r*r-j*j));
    dot(g,x-dx,y+j,2*dx+1,1,color);
  }
}
function layer(w,h) {
  const c = document.createElement('canvas');
  c.width=w; c.height=h;
  const g=c.getContext('2d');
  g.imageSmoothingEnabled=false;
  return g;
}
function resize() {
  const aspect=innerWidth/innerHeight;
  const portrait=aspect<=1;
  const oldW=width, oldH=height;
  skyline=portrait ? 'portrait' : 'london';
  width=portrait ? 288 : 640;
  height=clamp(Math.round(width/aspect),240,780);
  shore=Math.round(height*.835);
  cloudSize=Math.round(clamp(Math.min(width*.106,height*.115),26,48));
  canvas.width=width; canvas.height=height;
  ctx.imageSmoothingEnabled=false;
  if (oldW) {
    for (const p of [player,...stars]) {
      p.x*=width/oldW; p.y*=height/oldH;
    }
    player.tx=player.x; player.ty=player.y;
    sparks.length=0;
  }
  // Keep sky details fixed on resize, independently of the moving game objects.
  let seed=1467;
  function random() {
    seed=(seed*16807)%2147483647;
    return seed/2147483647;
  }
  sky=layer(width,height);
  const grad=sky.createLinearGradient(0,0,0,shore);
  for (const [at,color] of [[0,'#0c112a'],[.27,'#1d2952'],[.49,'#354789'],[.67,'#895c93'],[.81,'#eb887a'],[.93,'#ffc077'],[1,'#ffdda5']]) grad.addColorStop(at,color);
  sky.fillStyle=grad; sky.fillRect(0,0,width,height);
  const moonX=Math.round(width*.807), moonY=Math.round(shore*(portrait ? .182 : .232));
  const radius=Math.round(clamp(.036*height,10,17));
  halo(sky,moonX,moonY,radius*4,'#ffe0a830');
  const moon=layer(radius*2+2,radius*2+2);
  disc(moon,radius,radius,radius,'#ffe5ac');
  moon.globalCompositeOperation='destination-out';
  disc(moon,radius-4,radius-4,radius-1,'#000');
  sky.drawImage(moon.canvas,moonX-radius,moonY-radius);
  for (let i=0;i<54;i++) {
    const x=Math.round(random()*width);
    const y=Math.round((.56+.34*random())*shore);
    const w=Math.round((18+random()*109)*width/640);
    const tall=2+Math.round(10*random());
    sky.globalAlpha=.14+random()*.22;
    const color=i%3===0 ? '#ffb279' : '#504279';
    for (let s=0;s<6;s++) {
      const size=Math.round(w*(.3+random()*.63));
      dot(sky,x+random()*(w-size),y-Math.floor(tall*s/7),size,2,color);
    }
    dot(sky,x-5,y+2,w+10,1,i%2 ? '#ffd491' : '#ff8a79');
  }
  sky.globalAlpha=1;
  points.length=0;
  for (let i=0;i<width*height/970;i++) {
    const x=Math.floor(random()*width), y=Math.floor(random()*shore*.76);
    if (Math.hypot(x-moonX,y-moonY)<radius*1.5) continue;
    const center=Math.abs(x/width-.5)<.235 && y/height>.11 && y/height<.55;
    if (center && random()<.7) continue;
    points.push({x,y,phase:random()*7,accent:!center && random()<.052});
  }
  reflections=layer(width,height-shore);
}

function drawCity(t,glow) {
  ctx.drawImage(sky.canvas,0,0);
  for (const p of points) {
    ctx.globalAlpha=.48+.34*Math.sin(t*1.15+p.phase);
    dot(ctx,p.x,p.y,1,1,p.accent ? '#ffdb94' : '#f5def3');
    if (p.accent) {
      dot(ctx,p.x-1,p.y,3,1,'#ffdfaf');
      dot(ctx,p.x,p.y-1,1,3,'#ffdfaf');
    }
  }
  ctx.globalAlpha=1;
  const trail=(t+1.5)%9;
  if (trail<.8) {
    for (let i=0;i<16;i++) {
      ctx.globalAlpha=(1-i/16)*Math.sin(trail/.8*Math.PI);
      dot(ctx,width*.4-trail*105+i,shore*.095+trail*49-i*.48,2,1,'#ffde98');
    }
    ctx.globalAlpha=1;
  }
  const destH=Math.round(Math.min(168,height*.47));
  ctx.drawImage(art[skyline],0,shore-destH,width,destH);
  ctx.globalAlpha=glow;
  ctx.drawImage(art[skyline+'-lights'],0,shore-destH,width,destH);
  ctx.globalAlpha=1;
  const bridge=shore-Math.round(25*destH/168);
  for (let x=17;x<width;x+=48) halo(ctx,x,bridge-9,8,'#ffbc5244');
  const pos=(mode==='playing'||mode==='paused') ? elapsed/duration : (t*.022+.32)%1;
  const bx=Math.round(width-(width+21)*pos), by=bridge-10;
  dot(ctx,bx,by,19,9,'#952b39'); dot(ctx,bx+1,by-1,17,9,'#ef4841');
  for (let j=0;j<2;j++) for (let i=0;i<4;i++) dot(ctx,bx+2+i*4,by+j*4,3,2,'#ffd785');
  dot(ctx,bx,by+7,2,1,'#fffcdf');
  for (const x of [3,14]) dot(ctx,bx+x,by+8,3,2,'#13152a');
  // Reflect the rendered city, bus and lights in broken horizontal bands.
  const h=height-shore;
  reflections.drawImage(canvas,0,shore-h,width,h,0,0,width,h);
  dot(ctx,0,shore,width,h,'#14162f');
  for (let i=0;i<h;i++) {
    const dx=Math.round((Math.sin(t*1.6+i*.78)+Math.sin(t+i*6.11))*(1+i/h*3));
    ctx.globalAlpha=(1-i/h*.9)*.82;
    ctx.drawImage(reflections.canvas,0,h-1-i,width,1,dx,shore+i,width,1);
    if (i%3===0) dot(ctx,0,shore+i,width,1,'#24294d99');
  }
  for (let i=0;i<width;i+=3) {
    const k=i*29;
    ctx.globalAlpha=(.15+glow*.55)*(.55+.45*Math.sin(k+t*1.8));
    dot(ctx,(k*23)%width,shore+Math.floor((k%97)/97*h*.8),2+k%11,1,i%2 ? '#f78e68' : '#b681ae');
  }
  ctx.globalAlpha=1;
}
function star(g,x,y,s) {
  dot(g,x-s,y-5*s,s*3,s*11,'#ffb04a');
  dot(g,x-5*s,y-s,11*s,3*s,'#ffb04a');
  dot(g,x-2*s,y-2*s,5*s,5*s,'#ffe28a');
  dot(g,x,y-5*s,s,11*s,'#fff6bf');
  dot(g,x-5*s,y,11*s,s,'#fff6bf');
  dot(g,x-s,y-s,3*s,3*s,'#fff8d7');
}
function drawPlayer(g,x,y,size) {
  const h=Math.round(size*49/65);
  g.drawImage(art.cloud,Math.round(x-size/2),Math.round(y-h/2),size,h);
}

// A single pickup sound, enabled only by the speaker button.
function chime() {
  if (!sound || !audio) return;
  const now=audio.currentTime;
  const tone=audio.createOscillator(), volume=audio.createGain();
  tone.frequency.setValueAtTime(620,now);
  tone.frequency.exponentialRampToValueAtTime(1410,now+.085);
  volume.gain.setValueAtTime(0,now);
  volume.gain.linearRampToValueAtTime(.05,now+.008);
  volume.gain.exponentialRampToValueAtTime(.0001,now+.22);
  tone.connect(volume).connect(audio.destination);
  tone.start(now); tone.stop(now+.23);
}
function burst(x,y,big=false) {
  if (reduced.matches) return;
  for (let i=0;i<(big ? 44 : 11);i++) {
    const a=rand(0,2*Math.PI), v=rand(20,big ? 96 : 51);
    sparks.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-17,
      life:rand(.3,big ? 1.25 : .65),color:['#ffce64','#fff4c2','#ff9881','#ffeb95'][i%4]});
  }
}
function show(next) {
  mode=next;
  document.body.dataset.mode=next;
  $('menu').hidden=next==='playing';
  $('pause').hidden=next!=='playing';
  $('postcard').hidden=next!=='end';
  $('best').hidden=!best || next==='paused';
  $('best').textContent='Personal best  ·  '+best;
  document.querySelector('.meter').hidden=next==='intro'||next==='end';
  $('help').hidden=next==='playing'||next==='end';
  keys.clear(); dragId=null;
  if (next==='playing') {
    lastTick=performance.now();
    $('play').blur();
  } else if (next==='paused') {
    $('title').innerHTML='On <em>pause</em>';
    $('tagline').textContent='Your stars are safe.';
    $('play').querySelector('span').textContent='Resume';
  } else if (next==='end') {
    const won=score>=goal;
    $('title').innerHTML=won ? 'Lights <em>on!</em>' : 'Night<em>fall</em>';
    $('tagline').textContent=won ? 'You lit up London with '+score+' stars.' : score+' of '+goal+' stars caught. Try another night?';
    $('play').querySelector('span').textContent='Play again';
    $('announcement').textContent=$('tagline').textContent;
  }
}
function play() {
  if ($('play').disabled || mode==='playing') return;
  if (mode!=='paused') {
    elapsed=score=light=0;
    nextStar=.38;
    stars.length=sparks.length=0;
    player.x=player.tx=width/2; player.y=player.ty=height*.56;
    stars.push({x:width*.51,y:height*.23,speed:.21,phase:0});
    $('score').textContent='0'; $('seconds').textContent=duration;
    $('announcement').textContent='Catch 18 stars in 30 seconds.';
  }
  show('playing');
}
function pause() {
  if (mode==='playing') show('paused');
}
function step(dt) {
  elapsed=Math.min(duration,elapsed+dt);
  const seconds=Math.ceil(duration-elapsed);
  if (Number($('seconds').textContent)!==seconds) $('seconds').textContent=seconds;
  const dir=(a,b)=>Number(keys.has(a)||keys.has(b));
  const dx=dir('ArrowRight','KeyD')-dir('ArrowLeft','KeyA');
  const dy=dir('ArrowDown','KeyS')-dir('ArrowUp','KeyW');
  const radius=cloudSize*.5;
  if (dx || dy) {
    player.tx=player.x+dx*width*dt*.96;
    player.ty=player.y+dy*height*dt*1.02;
  }
  player.tx=clamp(player.tx,radius,width-radius);
  player.ty=clamp(player.ty,height*.115,shore-radius*.5);
  const follow=dx||dy ? 1 : 1-Math.exp(-19*dt);
  player.x+=(player.tx-player.x)*follow;
  player.y+=(player.ty-player.y)*follow;
  if (elapsed>=nextStar && elapsed<duration-.65) {
    stars.push({x:rand(.085,.915)*width,y:-8,speed:rand(.176,.245)+elapsed*.0017,phase:rand(0,6.28)});
    nextStar+=rand(.53,.72);
  }
  for (let i=stars.length-1;i>=0;i--) {
    const s=stars[i];
    s.y+=s.speed*height*dt;
    if (!reduced.matches) s.x+=dt*width*.036*Math.sin(elapsed*2+s.phase);
    if (Math.hypot((s.x-player.x)*.85,s.y-player.y)<radius+4) {
      stars.splice(i,1); burst(s.x,s.y); chime();
      $('score').textContent=++score;
      if (score===goal) {
        $('announcement').textContent='London is lit! Keep collecting for a high score.';
        burst(width*.22,height*.28,true); burst(width*.8,height*.38,true);
      }
    } else if (s.y>shore) stars.splice(i,1);
  }
  light+=(Math.min(1,score/goal)-light)*(1-Math.exp(-6*dt));
  if (elapsed===duration) {
    best=Math.max(score,best);
    try { localStorage.setItem('nigmat.afterHours.best',String(best)); } catch {}
    light=Math.min(1,score/goal);
    if (score>=goal) {
      burst(width*.15,height*.32,true); burst(width*.84,height*.28,true);
    }
    show('end');
  }
}
function render(dt) {
  drawCity(reduced.matches ? 0 : time,light);
  if (mode==='playing') {
    for (const s of stars) {
      halo(ctx,s.x,s.y,21,'#ffb32aa0');
      star(ctx,s.x,s.y,cloudSize>35 ? 1.5 : 1);
    }
    halo(ctx,player.x,player.y,cloudSize*.82,'#ffb56166');
    drawPlayer(ctx,player.x,player.y,cloudSize);
    dot(ctx,0,height-3,width,3,'#342e47');
    dot(ctx,0,height-3,Math.round(width*(1-elapsed/duration)),3,'#ffcb79');
  }
  for (let i=sparks.length-1;i>=0;i--) {
    const s=sparks[i];
    s.life-=dt; s.x+=s.vx*dt; s.vy+=dt*74; s.y+=s.vy*dt;
    if (s.life<=0) { sparks.splice(i,1); continue; }
    ctx.globalAlpha=Math.min(1,s.life*3);
    dot(ctx,s.x,s.y,2,2,s.color);
  }
  ctx.globalAlpha=1;
}
function frame(now) {
  const dt=Math.max(0,(now-lastTick)/1000);
  if (dt>1 && mode==='playing') pause();
  if (mode!=='playing' && dt<.04) { requestAnimationFrame(frame); return; }
  lastTick=now;
  if (mode!=='paused') time+=dt;
  // Small simulation steps avoid missing collisions on lower refresh rate devices.
  for (let left=dt;mode==='playing' && left>0;left-=1/60) step(Math.min(1/60,left));
  render(mode==='paused' ? 0 : dt);
  requestAnimationFrame(frame);
}

function steer(e) {
  if (mode!=='playing' || (e.pointerType!=='mouse' && dragId!==e.pointerId)) return;
  const rect=canvas.getBoundingClientRect();
  player.tx=(e.clientX-rect.left)*width/rect.width;
  player.ty=(e.clientY-rect.top)*height/rect.height;
  if (e.pointerType==='touch') player.ty-=cloudSize*.82;
}
canvas.addEventListener('pointerdown',e=>{
  if (mode!=='playing') return;
  dragId=e.pointerId;
  canvas.setPointerCapture(dragId);
  steer(e);
});
canvas.addEventListener('pointermove',steer);
canvas.addEventListener('lostpointercapture',()=>{dragId=null});
window.addEventListener('keydown',e=>{
  if (e.altKey || e.ctrlKey || e.metaKey) return;
  if (['ArrowDown','ArrowUp','ArrowLeft','ArrowRight','KeyW','KeyA','KeyS','KeyD'].includes(e.code)) {
    keys.add(e.code); e.preventDefault();
  }
  if (e.repeat) return;
  if (e.code==='Escape'||e.code==='KeyP') {
    if (mode==='paused') play(); else pause();
  }
  if (e.code==='Space'||e.code==='Enter') {
    if (e.target.closest('button,a')) return;
    e.preventDefault();
    if (mode==='playing') pause(); else play();
  }
});
window.addEventListener('keyup',e=>keys.delete(e.code));
window.addEventListener('blur',pause);
document.addEventListener('visibilitychange',()=>{if(document.hidden) pause()});
$('pause').onclick=pause;
$('play').onclick=play;
$('sound').onclick=async()=>{
  try {
    audio ||= new AudioContext();
    await audio.resume();
    sound=!sound;
    $('sound').setAttribute('aria-pressed',String(sound));
    chime();
  } catch { $('sound').hidden=true; }
  $('sound').blur();
};

$('postcard').onclick=async()=>{
  await document.fonts.ready;
  if (mode!=='end') return;
  const scale=width===288 ? 4 : 3;
  const w=width*scale, h=height*scale;
  const card=layer(w,h);
  card.drawImage(canvas,0,0,w,h);
  const size=Math.min(w*.14,h*.121);
  const top=h*.32;
  drawPlayer(card,w/2,top-size*1.24,Math.round(size*.85));
  card.textAlign='center';
  card.font='italic 475 '+size+'px Newsreader, Georgia, serif';
  card.fillStyle='#ffdfab';
  card.fillText('After Hours',w/2,top);
  card.font='500 '+Math.round(size*.21)+'px Geist, sans-serif';
  card.fillStyle='#fff8e7';
  card.fillText('LONDON   /   '+score+' STARS   /   30 SECONDS',w/2,top+size*.47);
  const link=document.createElement('a');
  link.download='After-Hours-London-'+score+'.png';
  try {
    link.href=card.canvas.toDataURL('image/png');
  } catch {
    $('tagline').textContent='Open the online game to save a postcard in this browser.';
    return;
  }
  link.click();
};
async function start() {
  try { best=Math.max(0,parseInt(localStorage.getItem('nigmat.afterHours.best'),10)||0); } catch {}
  await Promise.all(['cloud','london','portrait','london-lights','portrait-lights'].map(async key=>{
    const img=new Image();
    img.src='assets/'+key+'.png';
    await img.decode();
    art[key]=img;
  }));
  resize();
  window.addEventListener('resize',resize);
  show('intro');
  render(0);
  lastTick=performance.now();
  $('play').disabled=false;
  requestAnimationFrame(frame);
}
start().catch(()=>{ $('tagline').textContent='The skyline could not load. Please refresh to try again.'; });
