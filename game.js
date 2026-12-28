const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const $ = id => document.getElementById(id);

let W = 0, H = 0, dpr = 1, running = false, last = 0;
let score = 0, wave = 1, shake = 0, cameraFlash = 0;
let mouse = {x:0,y:0,down:false};
let keys = {};
let player, bullets=[], enemies=[], particles=[], obstacles=[];

function resize(){
  dpr=Math.min(devicePixelRatio||1,2); W=innerWidth; H=innerHeight;
  canvas.width=W*dpr; canvas.height=H*dpr; canvas.style.width=W+'px'; canvas.style.height=H+'px';
  ctx.setTransform(dpr,0,0,dpr,0,0);
}
addEventListener('resize',resize); resize();

function makeObstacles(){
  obstacles=[];
  const count=Math.max(5,Math.floor(W*H/90000));
  for(let i=0;i<count;i++){
    let x=80+Math.random()*Math.max(100,W-160), y=100+Math.random()*Math.max(100,H-180);
    if(player && Math.hypot(x-player.x,y-player.y)<180){i--;continue}
    const type=Math.random()<.55?'wall':'crate';
    obstacles.push({x,y,w:type==='wall'?130:65,h:type==='wall'?38:65,type,alive:true});
  }
}

function resetGame(){
  score=0; wave=1; bullets=[]; particles=[]; enemies=[];
  player={x:W*.5,y:H*.72,r:22,angle:-Math.PI/2,hp:100,maxHp:100,fireCd:0,ammo:6,reload:0};
  makeObstacles(); spawnWave(); updateHud(); running=true; $('startScreen').classList.remove('active'); $('gameOver').classList.remove('active');
}

function spawnWave(){
  enemies=[];
  const count=3+wave*2;
  for(let i=0;i<count;i++){
    let x,y,tries=0;
    do{x=70+Math.random()*(W-140); y=95+Math.random()*(H*.48); tries++}
    while(player&&Math.hypot(x-player.x,y-player.y)<260&&tries<20);
    enemies.push({x,y,r:21,angle:0,hp:2+Math.floor(wave/3),maxHp:2+Math.floor(wave/3),cd:1+Math.random()*2,turn:Math.random()*6,speed:22+wave*3});
  }
  updateHud();
}

function updateHud(){
  $('wave').textContent=String(wave).padStart(2,'0');
  $('score').textContent=String(score).padStart(6,'0');
  $('remaining').textContent=enemies.length;
  $('healthBar').style.width=Math.max(0,player?player.hp/player.maxHp*100:0)+'%';
  $('ammoDots').innerHTML=Array.from({length:6},(_,i)=>`<i class="${i>=player.ammo?'empty':''}"></i>`).join('');
}

function circleRect(cx,cy,r,o){
  let x=Math.max(o.x-o.w/2,Math.min(cx,o.x+o.w/2)); let y=Math.max(o.y-o.h/2,Math.min(cy,o.y+o.h/2));
  return Math.hypot(cx-x,cy-y)<r;
}

function canMove(x,y,r){
  if(x-r<8||x+r>W-8||y-r<82||y+r>H-8)return false;
  return !obstacles.some(o=>o.alive&&circleRect(x,y,r,o));
}

function shootTank(t,enemy=false){
  const a=t.angle;
  bullets.push({x:t.x+Math.cos(a)*30,y:t.y+Math.sin(a)*30,vx:Math.cos(a)*(enemy?300:560),vy:Math.sin(a)*(enemy?300:560),r:5,enemy,life:2.1});
  for(let i=0;i<5;i++)particles.push({x:t.x+Math.cos(a)*34,y:t.y+Math.sin(a)*34,vx:Math.cos(a)*40+(Math.random()-0.5)*80,vy:Math.sin(a)*40+(Math.random()-0.5)*80,life:.25,max:.25,color:'#efffa8',size:2+Math.random()*4});
}

function update(dt){
  if(!running)return;
  player.fireCd-=dt; player.reload-=dt;
  if(player.reload<=0 && player.ammo<6){player.ammo++; player.reload=.28; updateHud()}

  let mx=(keys.KeyD||keys.ArrowRight?1:0)-(keys.KeyA||keys.ArrowLeft?1:0);
  let my=(keys.KeyS||keys.ArrowDown?1:0)-(keys.KeyW||keys.ArrowUp?1:0);
  if(touchMove.x||touchMove.y){mx=touchMove.x;my=touchMove.y}
  const len=Math.hypot(mx,my)||1; mx/=len;my/=len;
  const sp=155;
  let nx=player.x+mx*sp*dt, ny=player.y+my*sp*dt;
  if(canMove(nx,player.y,player.r))player.x=nx;
  if(canMove(player.x,ny,player.r))player.y=ny;
  player.angle=Math.atan2(mouse.y-player.y,mouse.x-player.x);
  if(touchMove.aiming){} 

  if(mouse.down && player.fireCd<=0 && player.ammo>0){
    player.ammo--; player.fireCd=.18; shootTank(player,false); updateHud();
  }

  for(const e of enemies){
    const dx=player.x-e.x,dy=player.y-e.y,dist=Math.hypot(dx,dy); e.angle=Math.atan2(dy,dx);
    e.cd-=dt;
    if(dist>270){let nx=e.x+Math.cos(e.angle)*e.speed*dt,ny=e.y+Math.sin(e.angle)*e.speed*dt;if(canMove(nx,ny,e.r))e.x=nx;}
    else if(dist<160){let nx=e.x-Math.cos(e.angle)*e.speed*.55*dt,ny=e.y-Math.sin(e.angle)*e.speed*.55*dt;if(canMove(nx,ny,e.r))e.x=nx;}
    if(e.cd<=0&&dist<520){e.cd=Math.max(.65,1.8-wave*.08+Math.random()*1);shootTank(e,true)}
  }

  for(let i=bullets.length-1;i>=0;i--){
    const b=bullets[i]; b.x+=b.vx*dt;b.y+=b.vy*dt;b.life-=dt;
    if(b.life<=0){bullets.splice(i,1);continue}
    if(b.enemy){
      if(Math.hypot(b.x-player.x,b.y-player.y)<player.r){player.hp-=12;shake=8;b.life=0;bullets.splice(i,1);updateHud();if(player.hp<=0)endGame(false);continue}
    }else{
      let hit=-1;
      for(let j=0;j<enemies.length;j++)if(Math.hypot(b.x-enemies[j].x,b.y-enemies[j].y)<enemies[j].r){hit=j;break}
      if(hit>=0){const e=enemies[hit];e.hp--;bullets.splice(i,1);spawnBurst(b.x,b.y,'#d9ff43',8);if(e.hp<=0){spawnBurst(e.x,e.y,'#f1a72b',22);shake=12;score+=250;enemies.splice(hit,1);updateHud();if(!enemies.length){wave++;score+=500;updateHud();setTimeout(()=>{if(running){makeObstacles();spawnWave()}},800)}}continue}
    }
    if(obstacles.some(o=>o.alive&&circleRect(b.x,b.y,b.r,o))){bullets.splice(i,1);spawnBurst(b.x,b.y,'#a4a98e',5)}
  }
  for(let i=particles.length-1;i>=0;i--){let p=particles[i];p.x+=p.vx*dt;p.y+=p.vy*dt;p.life-=dt;if(p.life<=0)particles.splice(i,1)}
  shake*=.86;
}

function spawnBurst(x,y,color,n){for(let i=0;i<n;i++){let a=Math.random()*6.28,s=30+Math.random()*150;particles.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,life:.3+Math.random()*.5,max:.8,color,size:2+Math.random()*5})}}

function drawTank(t,enemy=false){
  ctx.save();ctx.translate(t.x,t.y);ctx.rotate(t.angle);
  ctx.fillStyle='rgba(0,0,0,.28)';ctx.beginPath();ctx.ellipse(2,8,26,18,0,0,7);ctx.fill();
  ctx.fillStyle=enemy?'#6b3d32':'#aebc72';ctx.fillRect(-19,-17,38,34);
  ctx.fillStyle=enemy?'#4f3029':'#7e8d58';ctx.fillRect(-23,-20,46,8);ctx.fillRect(-23,12,46,8);
  ctx.strokeStyle=enemy?'#2d211d':'#4f5a3d';ctx.lineWidth=2;for(let y=-16;y<=16;y+=8){ctx.beginPath();ctx.moveTo(-22,y);ctx.lineTo(22,y);ctx.stroke()}
  ctx.rotate(-t.angle);ctx.save();ctx.rotate(t.angle);ctx.fillStyle=enemy?'#7d4a3b':'#c3cf8c';ctx.beginPath();ctx.arc(0,0,15,0,7);ctx.fill();ctx.strokeStyle=enemy?'#33251f':'#596348';ctx.lineWidth=3;ctx.stroke();ctx.fillStyle=enemy?'#9b6047':'#d8e0a0';ctx.fillRect(4,-4,29,8);ctx.restore();ctx.restore();
  if(enemy){ctx.fillStyle='#f1bd56';ctx.fillRect(t.x-t.r,t.y-t.r-10,t.r*2*(t.hp/t.maxHp),3)}
}

function draw(){
  ctx.save();if(shake){ctx.translate((Math.random()-0.5)*shake,(Math.random()-0.5)*shake)}
  ctx.fillStyle='#171d15';ctx.fillRect(0,0,W,H);
  ctx.fillStyle='#1d2319';
  for(let x=-30;x<W;x+=58){for(let y=82;y<H;y+=58){ctx.fillRect(x+((y/58)%2)*29,y,48,48)}}
  ctx.strokeStyle='rgba(184,196,154,.055)';ctx.lineWidth=1;for(let x=0;x<W;x+=58){ctx.beginPath();ctx.moveTo(x,82);ctx.lineTo(x,H);ctx.stroke()}for(let y=82;y<H;y+=58){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(W,y);ctx.stroke()}
  for(const o of obstacles){
    if(o.type==='wall'){ctx.fillStyle='#4d5547';ctx.fillRect(o.x-o.w/2,o.y-o.h/2,o.w,o.h);ctx.strokeStyle='#727a69';ctx.lineWidth=3;ctx.strokeRect(o.x-o.w/2+3,o.y-o.h/2+3,o.w-6,o.h-6);ctx.fillStyle='#343a32';for(let x=o.x-o.w/2+12;x<o.x+o.w/2;x+=28)ctx.fillRect(x,o.y-o.h/2+5,3,o.h-10)}
    else{ctx.fillStyle='#9a8151';ctx.fillRect(o.x-o.w/2,o.y-o.h/2,o.w,o.h);ctx.strokeStyle='#c1aa72';ctx.lineWidth=3;ctx.strokeRect(o.x-o.w/2+3,o.y-o.h/2+3,o.w-6,o.h-6);ctx.fillStyle='#66583e';ctx.fillRect(o.x-2,o.y-o.h/2,4,o.h)}
  }
  for(const b of bullets){ctx.fillStyle=b.enemy?'#e4a25d':'#efffa8';ctx.beginPath();ctx.arc(b.x,b.y,b.r,0,7);ctx.fill();ctx.strokeStyle='rgba(255,255,200,.45)';ctx.beginPath();ctx.moveTo(b.x-b.vx*.025,b.y-b.vy*.025);ctx.lineTo(b.x,b.y);ctx.stroke()}
  for(const e of enemies)drawTank(e,true);
  if(player)drawTank(player,false);
  for(const p of particles){ctx.globalAlpha=Math.max(0,p.life/p.max);ctx.fillStyle=p.color;ctx.beginPath();ctx.arc(p.x,p.y,p.size,0,7);ctx.fill();ctx.globalAlpha=1}
  ctx.restore();
}

function loop(t){const dt=Math.min(.033,(t-last)/1000||0);last=t;update(dt);draw();requestAnimationFrame(loop)}requestAnimationFrame(loop);

function endGame(won){running=false;$('endTitle').textContent=won?'SECTOR SECURED':'UNIT LOST';$('endText').textContent=`Final score ${String(score).padStart(6,'0')}`;$('gameOver').classList.add('active')}

$('startButton').onclick=resetGame;$('restartButton').onclick=resetGame;
addEventListener('keydown',e=>{keys[e.code]=true;if(e.code==='Space'){mouse.down=true;e.preventDefault()}});
addEventListener('keyup',e=>{keys[e.code]=false;if(e.code==='Space')mouse.down=false});
canvas.onmousemove=e=>{mouse.x=e.clientX;mouse.y=e.clientY};canvas.onmousedown=e=>{mouse.down=true};addEventListener('mouseup',()=>mouse.down=false);canvas.oncontextmenu=e=>e.preventDefault();

const touchMove={x:0,y:0,active:false};const stick=$('stick'),knob=$('stickKnob');
stick.addEventListener('pointerdown',e=>{touchMove.active=true;stick.setPointerCapture(e.pointerId);touchStick(e)});
stick.addEventListener('pointermove',e=>{if(touchMove.active)touchStick(e)});
stick.addEventListener('pointerup',()=>{touchMove.active=false;touchMove.x=0;touchMove.y=0;knob.style.transform='translate(0,0)'});
function touchStick(e){const r=stick.getBoundingRect?stick.getBoundingClientRect():stick.getBoundingClientRect();let x=e.clientX-(r.left+r.width/2),y=e.clientY-(r.top+r.height/2);const m=Math.hypot(x,y),max=34;if(m>max){x=x/m*max;y=y/m*max}knob.style.transform=`translate(${x}px,${y}px)`;touchMove.x=x/max;touchMove.y=y/max;if(player){player.angle=Math.atan2(touchMove.y,touchMove.x)}}
$('fireButton').addEventListener('pointerdown',e=>{e.preventPrevent?e.preventPrevent():e.preventDefault();mouse.down=true});$('fireButton').addEventListener('pointerup',()=>mouse.down=false);$('fireButton').addEventListener('pointercancel',()=>mouse.down=false);

mouse.x=W*.5;mouse.y=H*.5;
