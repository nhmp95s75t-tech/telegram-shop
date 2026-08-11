const TOKEN = Deno.env.get("BOT_TOKEN");
if (!TOKEN) throw new Error("BOT_TOKEN не найден");

const API = `https://api.telegram.org/bot${TOKEN}`;

async function tg(method: string, body: Record<string, unknown>) {
  const response = await fetch(`${API}/${method}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  return await response.json();
}

function gameHtml() {
  return `<!doctype html>
<html lang="ru">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
<title>NOVA SNAKE</title>
<style>
*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
html,body{margin:0;width:100%;height:100%;overflow:hidden;background:#050816;color:#fff;font-family:Arial,sans-serif}
button,input{font:inherit}
.screen{position:fixed;inset:0}
#menu{overflow-y:auto;padding:18px;background:
radial-gradient(circle at 15% 15%,rgba(49,90,255,.26),transparent 35%),
radial-gradient(circle at 85% 20%,rgba(255,65,186,.18),transparent 30%),
linear-gradient(160deg,#07101f,#02050d 70%)}
.card{width:min(94vw,540px);margin:0 auto 30px;background:rgba(8,15,31,.92);border:1px solid rgba(255,255,255,.08);border-radius:28px;padding:22px;box-shadow:0 25px 80px rgba(0,0,0,.45)}
.brand{text-align:center;font-size:36px;font-weight:950;letter-spacing:2px;margin-bottom:4px}
.brand span{color:#52ff8c;text-shadow:0 0 24px rgba(82,255,140,.55)}
.tag{text-align:center;color:#94a3c6;margin-bottom:16px}
.profile{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:14px}
.stat{background:#081224;border:1px solid #213453;border-radius:14px;padding:10px;text-align:center}
.stat small{display:block;color:#8193b3;font-size:10px;margin-bottom:4px}.stat b{font-size:18px}
.progress{height:10px;background:#07101e;border-radius:99px;overflow:hidden;border:1px solid #213453;margin-top:6px}
.progress>div{height:100%;width:0;background:linear-gradient(90deg,#4cff8a,#64c7ff)}
.label{font-size:13px;color:#9badc8;margin:14px 0 7px}
#name{width:100%;padding:14px;border-radius:14px;border:1px solid #25385a;background:#07101e;color:#fff;outline:none}
.grid{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}
.pick{border:1px solid #2d4166;background:#0a1426;color:#fff;border-radius:14px;padding:10px 5px;font-size:12px;min-height:68px}
.pick.active{border-color:#52ff8c;box-shadow:0 0 0 1px #52ff8c inset}
.pick.locked{opacity:.74}
.skin-dot{display:block;width:27px;height:27px;border-radius:50%;margin:0 auto 5px;border:3px solid rgba(255,255,255,.3)}
.price{display:block;color:#ffd95b;font-size:10px;margin-top:3px}
.play{width:100%;margin-top:18px;border:0;border-radius:17px;padding:16px;background:linear-gradient(135deg,#4cff8a,#1edb68);color:#03120a;font-size:19px;font-weight:950;box-shadow:0 10px 35px rgba(76,255,138,.24)}
.shopTitle{display:flex;align-items:center;justify-content:space-between;margin-top:18px}
.shopTitle h3{margin:0}.coinsPill{background:#151b29;border:1px solid #39445d;border-radius:999px;padding:7px 11px;color:#ffd95b;font-weight:800}
.notice{display:none;margin-top:10px;padding:10px;border-radius:12px;background:#0c1b2c;border:1px solid #254262;color:#dce8f7;text-align:center;font-size:13px}
.mini{margin-top:12px;text-align:center;color:#7585a8;font-size:12px}
#gameScreen{display:none;background:#08101c}
#c{position:absolute;inset:0;width:100%;height:100%;touch-action:none}
.hud{position:absolute;z-index:5;left:12px;top:12px;display:flex;gap:7px;pointer-events:none;flex-wrap:wrap;max-width:58vw}
.badge{background:rgba(4,8,18,.75);border:1px solid rgba(255,255,255,.1);border-radius:13px;padding:8px 10px;backdrop-filter:blur(10px)}
.badge small{display:block;color:#91a1bd;font-size:9px}.badge b{font-size:15px}
#leader{position:absolute;z-index:5;right:10px;top:10px;width:132px;background:rgba(4,8,18,.72);border:1px solid rgba(255,255,255,.1);border-radius:15px;padding:9px;backdrop-filter:blur(10px);font-size:10px}
#leader h4{margin:0 0 7px;font-size:11px}.row{display:flex;justify-content:space-between;gap:7px;margin:4px 0;color:#dfe8f8}
#joy{position:absolute;z-index:6;left:20px;bottom:24px;width:126px;height:126px;border-radius:50%;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.14);touch-action:none}
#knob{position:absolute;width:54px;height:54px;border-radius:50%;left:36px;top:36px;background:rgba(255,255,255,.22);border:2px solid rgba(255,255,255,.28);box-shadow:0 8px 20px rgba(0,0,0,.3)}
#boost{position:absolute;z-index:6;right:24px;bottom:36px;width:82px;height:82px;border-radius:50%;border:0;background:linear-gradient(145deg,#ffcd4a,#ff7b34);font-size:30px;box-shadow:0 12px 30px rgba(255,136,44,.28)}
#dead,#levelup{display:none;position:absolute;z-index:10;inset:0;background:rgba(2,5,12,.74);align-items:center;justify-content:center;padding:20px}
.pop{width:min(92vw,390px);background:#0a1325;border:1px solid #283b5c;border-radius:22px;padding:22px;text-align:center;box-shadow:0 30px 80px #0008}
.pop h2{margin:0 0 8px}.pop p{color:#9db0cb}.pop .reward{font-size:34px;color:#ffd95b;font-weight:900;margin:10px 0}
.pop button{width:100%;border:0;border-radius:14px;padding:13px;margin-top:9px;font-weight:800}
#again,#continueBtn{background:#4cff8a;color:#041108}#home{background:#18253b;color:#fff}
</style>
</head>
<body>
<div id="menu" class="screen">
  <div class="card">
    <div class="brand">NOVA <span>SNAKE</span></div>
    <div class="tag">Уровни • монеты • магазин скинов • боты</div>

    <div class="profile">
      <div class="stat"><small>УРОВЕНЬ</small><b id="menuLevel">1</b></div>
      <div class="stat"><small>МОНЕТЫ</small><b id="menuCoins">0</b></div>
      <div class="stat"><small>XP</small><b id="menuXp">0/20</b></div>
    </div>
    <div class="progress"><div id="menuProgress"></div></div>

    <div class="label">Твой ник</div>
    <input id="name" maxlength="14" value="Player">

    <div class="label">Карта</div>
    <div class="grid" id="maps">
      <button class="pick active" data-map="space">🌌<br>Космос</button>
      <button class="pick" data-map="neon">🌃<br>Неон</button>
      <button class="pick" data-map="ice">❄️<br>Лёд</button>
      <button class="pick" data-map="lava">🌋<br>Лава</button>
    </div>

    <div class="shopTitle">
      <h3>🛍 Магазин скинов</h3>
      <div class="coinsPill">🪙 <span id="shopCoins">0</span></div>
    </div>

    <div class="grid" id="skins">
      <button class="pick" data-skin="nova"><span class="skin-dot" style="background:#52ff8c"></span>Nova<span class="price">Бесплатно</span></button>
      <button class="pick" data-skin="ice"><span class="skin-dot" style="background:#4bb8ff"></span>Ice<span class="price">🪙 100</span></button>
      <button class="pick" data-skin="pink"><span class="skin-dot" style="background:#ff59c7"></span>Pink<span class="price">🪙 180</span></button>
      <button class="pick" data-skin="gold"><span class="skin-dot" style="background:#ffb347"></span>Gold<span class="price">🪙 250</span></button>
      <button class="pick" data-skin="violet"><span class="skin-dot" style="background:#b475ff"></span>Violet<span class="price">🪙 320</span></button>
      <button class="pick" data-skin="aqua"><span class="skin-dot" style="background:#57e3d0"></span>Aqua<span class="price">🪙 400</span></button>
      <button class="pick" data-skin="fire"><span class="skin-dot" style="background:#ff6147"></span>Fire<span class="price">🪙 500</span></button>
      <button class="pick" data-skin="royal"><span class="skin-dot" style="background:#f4f06a"></span>Royal<span class="price">🪙 700</span></button>
    </div>

    <div id="notice" class="notice"></div>
    <button id="play" class="play">🐍 ИГРАТЬ</button>
    <div class="mini">За каждый новый уровень ты получаешь монеты. Прогресс и купленные скины сохраняются на телефоне.</div>
  </div>
</div>

<div id="gameScreen" class="screen">
  <canvas id="c"></canvas>
  <div class="hud">
    <div class="badge"><small>СЧЁТ</small><b id="score">0</b></div>
    <div class="badge"><small>ДЛИНА</small><b id="length">0</b></div>
    <div class="badge"><small>УРОВЕНЬ</small><b id="level">1</b></div>
    <div class="badge"><small>МОНЕТЫ</small><b id="coins">0</b></div>
  </div>
  <div id="leader"><h4>🏆 Лидеры</h4><div id="leaderRows"></div></div>
  <div id="joy"><div id="knob"></div></div>
  <button id="boost">⚡</button>

  <div id="dead">
    <div class="pop">
      <h2>Игра окончена</h2>
      <p id="deadText">Счёт: 0</p>
      <button id="again">Играть снова</button>
      <button id="home">В меню</button>
    </div>
  </div>

  <div id="levelup">
    <div class="pop">
      <h2>🎉 Новый уровень!</h2>
      <p id="levelText">Уровень 2</p>
      <div class="reward">+50 🪙</div>
      <p>Монеты можно потратить на новые скины.</p>
      <button id="continueBtn">Продолжить</button>
    </div>
  </div>
</div>

<script>
const canvas=document.getElementById('c'),ctx=canvas.getContext('2d');
const menu=document.getElementById('menu'),gameScreen=document.getElementById('gameScreen');
const scoreEl=document.getElementById('score'),lengthEl=document.getElementById('length');
const levelEl=document.getElementById('level'),coinsEl=document.getElementById('coins');
const leaderRows=document.getElementById('leaderRows'),dead=document.getElementById('dead');
const deadText=document.getElementById('deadText'),levelup=document.getElementById('levelup');
const levelText=document.getElementById('levelText'),notice=document.getElementById('notice');

const SKINS={
 nova:{color:'#52ff8c',price:0},
 ice:{color:'#4bb8ff',price:100},
 pink:{color:'#ff59c7',price:180},
 gold:{color:'#ffb347',price:250},
 violet:{color:'#b475ff',price:320},
 aqua:{color:'#57e3d0',price:400},
 fire:{color:'#ff6147',price:500},
 royal:{color:'#f4f06a',price:700}
};

let save;
try{save=JSON.parse(localStorage.getItem('nova_save')||'null')}catch(e){save=null}
if(!save)save={xp:0,coins:0,owned:['nova'],selected:'nova'};
if(!Array.isArray(save.owned))save.owned=['nova'];
if(!save.owned.includes('nova'))save.owned.push('nova');
if(!SKINS[save.selected])save.selected='nova';

function levelFromXp(xp){return Math.floor(xp/20)+1}
function xpInLevel(xp){return xp%20}
function saveGame(){localStorage.setItem('nova_save',JSON.stringify(save))}
function refreshMenu(){
 const lv=levelFromXp(save.xp),inLv=xpInLevel(save.xp);
 document.getElementById('menuLevel').textContent=lv;
 document.getElementById('menuCoins').textContent=save.coins;
 document.getElementById('shopCoins').textContent=save.coins;
 document.getElementById('menuXp').textContent=inLv+'/20';
 document.getElementById('menuProgress').style.width=(inLv/20*100)+'%';
 document.querySelectorAll('#skins .pick').forEach(function(b){
   const key=b.dataset.skin,owned=save.owned.includes(key);
   b.classList.toggle('active',save.selected===key);
   b.classList.toggle('locked',!owned);
   const p=b.querySelector('.price');
   if(owned)p.textContent=save.selected===key?'✓ Выбран':'Куплено';
   else p.textContent='🪙 '+SKINS[key].price;
 });
}
refreshMenu();

document.querySelectorAll('#skins .pick').forEach(function(b){
 b.onclick=function(){
   const key=b.dataset.skin,item=SKINS[key];
   if(save.owned.includes(key)){
     save.selected=key;saveGame();refreshMenu();showNotice('Скин выбран ✅');
     return;
   }
   if(save.coins<item.price){
     showNotice('Не хватает монет. Нужно ещё '+(item.price-save.coins)+' 🪙');
     return;
   }
   save.coins-=item.price;save.owned.push(key);save.selected=key;saveGame();refreshMenu();
   showNotice('Скин куплен! 🎉');
 };
});

function showNotice(text){
 notice.textContent=text;notice.style.display='block';
 clearTimeout(showNotice.t);showNotice.t=setTimeout(function(){notice.style.display='none'},1800);
}

let DPR=Math.min(devicePixelRatio||1,2),W=innerWidth,H=innerHeight;
function resize(){W=innerWidth;H=innerHeight;canvas.width=W*DPR;canvas.height=H*DPR;canvas.style.width=W+'px';canvas.style.height=H+'px';ctx.setTransform(DPR,0,0,DPR,0,0)}
addEventListener('resize',resize);resize();

const MAP=3200;
const themes={
 space:{bg:'#07101b',grid:'#102237',food:['#6cf','#f6c','#7f8','#ffd95b']},
 neon:{bg:'#14071c',grid:'#2d123b',food:['#ff45db','#54f5ff','#adff5c','#ffef56']},
 ice:{bg:'#071b28',grid:'#123c52',food:['#e9fbff','#77d9ff','#9fffd5','#a8b9ff']},
 lava:{bg:'#220a07',grid:'#4b1b13',food:['#ffb52d','#ff5b38','#ffd06a','#ff7b47']}
};
const botColors=['#ff5c7a','#4bb8ff','#b475ff','#ffb347','#57e3d0','#f062d0','#f1ef5a','#8dff6a'];
const botNames=['Blaze','Viper','Ghost','Luna','Zero','Khan','Bolt','Mira','Rex','NovaX','Akira','Pixel'];

let mapKey='space',playerName='Player';
let foods=[],snakes=[],player=null,last=0,cam={x:0,y:0};
let joyAngle=0,boosting=false,running=false,raf=0;
let levelPause=false;

function rand(a,b){return a+Math.random()*(b-a)}
function dist(a,b){return Math.hypot(a.x-b.x,a.y-b.y)}
function clamp(v,a,b){return Math.max(a,Math.min(b,v))}
function spawnFood(n=1,x=null,y=null){
 for(let i=0;i<n;i++){
   const t=themes[mapKey];
   foods.push({x:x===null?rand(60,MAP-60):x,y:y===null?rand(60,MAP-60):y,r:rand(3.5,7.5),c:t.food[(Math.random()*t.food.length)|0],v:1+Math.random()*2});
 }
}
function makeSnake(name,color,isBot,x=rand(300,MAP-300),y=rand(300,MAP-300)){
 const pts=[];for(let i=0;i<28;i++)pts.push({x:x-i*8,y:y});
 return {name:name,color:color,isBot:isBot,x:x,y:y,a:rand(0,Math.PI*2),targetA:0,speed:150,pts:pts,length:220,score:0,alive:true,think:0};
}
function resetWorld(){
 foods=[];snakes=[];
 for(let i=0;i<520;i++)spawnFood();
 player=makeSnake(playerName,SKINS[save.selected].color,false,MAP/2,MAP/2);player.a=0;snakes.push(player);
 for(let i=0;i<12;i++)snakes.push(makeSnake(botNames[i%botNames.length],botColors[i%botColors.length],true));
 cam.x=player.x;cam.y=player.y;dead.style.display='none';levelup.style.display='none';
 running=true;levelPause=false;last=performance.now();cancelAnimationFrame(raf);raf=requestAnimationFrame(loop);
}
function awardXp(amount){
 const before=levelFromXp(save.xp);
 save.xp+=amount;
 const after=levelFromXp(save.xp);
 if(after>before){
   const gained=50*(after-before);
   save.coins+=gained;
   saveGame();
   levelText.textContent='Уровень '+after;
   levelup.querySelector('.reward').textContent='+'+gained+' 🪙';
   levelup.style.display='flex';
   levelPause=true;
 }else saveGame();
}
function updateSnake(s,dt){
 if(!s.alive)return;
 if(s.isBot){
   s.think-=dt;
   if(s.think<=0){
     s.think=rand(.25,.8);
     let target=null,best=99999;
     for(let i=0;i<foods.length;i+=8){
       const f=foods[i],d=dist(s,f);
       if(d<best){best=d;target=f}
     }
     if(target)s.targetA=Math.atan2(target.y-s.y,target.x-s.x)+rand(-.35,.35);
     if(Math.random()<.18)s.targetA+=rand(-1.1,1.1);
   }
   let da=((s.targetA-s.a+Math.PI*3)%(Math.PI*2))-Math.PI;
   s.a+=clamp(da,-2.1*dt,2.1*dt);
 }
 const sp=s.isBot?s.speed:(boosting?225:165);
 s.x+=Math.cos(s.a)*sp*dt;s.y+=Math.sin(s.a)*sp*dt;
 if(s.x<20||s.x>MAP-20||s.y<20||s.y>MAP-20){
   s.targetA=Math.atan2(MAP/2-s.y,MAP/2-s.x);
   s.x=clamp(s.x,20,MAP-20);s.y=clamp(s.y,20,MAP-20);
 }
 s.pts.unshift({x:s.x,y:s.y});
 let total=0,kept=[s.pts[0]];
 for(let i=1;i<s.pts.length;i++){
   const p=s.pts[i],q=kept[kept.length-1],d=dist(p,q);
   if(d>=7){kept.push(p);total+=d}
   if(total>=s.length)break;
 }
 s.pts=kept;
 for(let i=foods.length-1;i>=0;i--){
   const f=foods[i];
   if(Math.hypot(s.x-f.x,s.y-f.y)<16){
     s.length+=f.v*5;s.score+=Math.ceil(f.v);foods.splice(i,1);spawnFood();
     if(s===player)awardXp(1);
   }
 }
}
function collide(){
 for(const s of snakes){
   if(!s.alive)continue;
   for(const o of snakes){
     if(!o.alive||o===s)continue;
     for(let i=5;i<o.pts.length;i+=3){
       if(Math.hypot(s.x-o.pts[i].x,s.y-o.pts[i].y)<12){killSnake(s);break}
     }
     if(!s.alive)break;
   }
 }
}
function killSnake(s){
 if(!s.alive)return;s.alive=false;
 for(let i=0;i<s.pts.length;i+=3)spawnFood(1,s.pts[i].x+rand(-10,10),s.pts[i].y+rand(-10,10));
 if(s===player){
   running=false;deadText.textContent='Счёт: '+player.score+' • Длина: '+Math.round(player.length);
   dead.style.display='flex';
 }else{
   setTimeout(function(){
     const idx=snakes.indexOf(s);
     if(idx>=0)snakes[idx]=makeSnake(botNames[(Math.random()*botNames.length)|0],botColors[(Math.random()*botColors.length)|0],true);
   },1200);
 }
}
function worldToScreen(x,y){return{x:x-cam.x+W/2,y:y-cam.y+H/2}}
function drawGrid(theme){
 ctx.fillStyle=theme.bg;ctx.fillRect(0,0,W,H);
 const step=80,ox=(-cam.x+W/2)%step,oy=(-cam.y+H/2)%step;
 ctx.strokeStyle=theme.grid;ctx.lineWidth=1;
 for(let x=ox;x<W;x+=step){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,H);ctx.stroke()}
 for(let y=oy;y<H;y+=step){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(W,y);ctx.stroke()}
 const tl=worldToScreen(0,0),br=worldToScreen(MAP,MAP);
 ctx.strokeStyle='rgba(255,255,255,.18)';ctx.lineWidth=4;ctx.strokeRect(tl.x,tl.y,br.x-tl.x,br.y-tl.y);
}
function drawFood(){
 for(const f of foods){
   const p=worldToScreen(f.x,f.y);
   if(p.x<-20||p.x>W+20||p.y<-20||p.y>H+20)continue;
   ctx.shadowBlur=12;ctx.shadowColor=f.c;ctx.fillStyle=f.c;ctx.beginPath();ctx.arc(p.x,p.y,f.r,0,Math.PI*2);ctx.fill();
 }
 ctx.shadowBlur=0;
}
function drawSnake(s){
 if(!s.alive)return;
 const radius=8+Math.min(8,s.length/400);
 ctx.lineCap='round';ctx.lineJoin='round';ctx.shadowBlur=12;ctx.shadowColor=s.color;ctx.strokeStyle=s.color;ctx.lineWidth=radius*2;
 ctx.beginPath();
 for(let i=s.pts.length-1;i>=0;i--){
   const p=worldToScreen(s.pts[i].x,s.pts[i].y);
   if(i===s.pts.length-1)ctx.moveTo(p.x,p.y);else ctx.lineTo(p.x,p.y);
 }
 ctx.stroke();ctx.shadowBlur=0;
 const h=worldToScreen(s.x,s.y);
 ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(h.x+Math.cos(s.a+.55)*7,h.y+Math.sin(s.a+.55)*7,2.2,0,Math.PI*2);ctx.fill();
 ctx.beginPath();ctx.arc(h.x+Math.cos(s.a-.55)*7,h.y+Math.sin(s.a-.55)*7,2.2,0,Math.PI*2);ctx.fill();
 ctx.fillStyle='rgba(255,255,255,.85)';ctx.font='11px Arial';ctx.textAlign='center';ctx.fillText(s.name,h.x,h.y-radius-10);
}
function draw(){
 const theme=themes[mapKey];drawGrid(theme);drawFood();
 const ordered=[...snakes].sort(function(a,b){return a===player?1:b===player?-1:0});ordered.forEach(drawSnake);
}
function updateLeaderboard(){
 const top=[...snakes].filter(function(s){return s.alive}).sort(function(a,b){return b.length-a.length}).slice(0,6);
 leaderRows.innerHTML=top.map(function(s,i){return '<div class="row"><span>'+(i+1)+'. '+s.name+'</span><b>'+Math.round(s.length)+'</b></div>'}).join('');
}
function loop(t){
 const dt=Math.min(.033,(t-last)/1000);last=t;
 if(running&&!levelPause){
   if(player&&player.alive)player.a=joyAngle;
   snakes.forEach(function(s){updateSnake(s,dt)});
   collide();
   cam.x+=(player.x-cam.x)*Math.min(1,dt*5);cam.y+=(player.y-cam.y)*Math.min(1,dt*5);
 }
 if(player){
   scoreEl.textContent=player.score;lengthEl.textContent=Math.round(player.length);
 }
 levelEl.textContent=levelFromXp(save.xp);coinsEl.textContent=save.coins;
 updateLeaderboard();draw();raf=requestAnimationFrame(loop);
}

document.querySelectorAll('#maps .pick').forEach(function(b){
 b.onclick=function(){
   document.querySelectorAll('#maps .pick').forEach(function(x){x.classList.remove('active')});
   b.classList.add('active');mapKey=b.dataset.map;
 };
});

document.getElementById('play').onclick=function(){
 playerName=(document.getElementById('name').value.trim()||'Player').slice(0,14);
 menu.style.display='none';gameScreen.style.display='block';resetWorld();
};
document.getElementById('again').onclick=resetWorld;
document.getElementById('home').onclick=function(){
 running=false;dead.style.display='none';gameScreen.style.display='none';menu.style.display='block';refreshMenu();
};
document.getElementById('continueBtn').onclick=function(){
 levelup.style.display='none';levelPause=false;last=performance.now();
};

const joy=document.getElementById('joy'),knob=document.getElementById('knob');
function joyMove(clientX,clientY){
 const r=joy.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2;
 let dx=clientX-cx,dy=clientY-cy,d=Math.hypot(dx,dy),max=38;
 if(d>max){dx=dx/d*max;dy=dy/d*max}
 knob.style.transform='translate('+dx+'px,'+dy+'px)';
 if(Math.hypot(dx,dy)>8)joyAngle=Math.atan2(dy,dx);
}
joy.addEventListener('touchstart',function(e){e.preventDefault();const t=e.touches[0];joyMove(t.clientX,t.clientY)},{passive:false});
joy.addEventListener('touchmove',function(e){e.preventDefault();const t=e.touches[0];joyMove(t.clientX,t.clientY)},{passive:false});
joy.addEventListener('touchend',function(){knob.style.transform='translate(0,0)'});
joy.addEventListener('mousedown',function(e){
 joyMove(e.clientX,e.clientY);
 const mm=function(x){joyMove(x.clientX,x.clientY)};
 const up=function(){removeEventListener('mousemove',mm);removeEventListener('mouseup',up);knob.style.transform='translate(0,0)'};
 addEventListener('mousemove',mm);addEventListener('mouseup',up);
});
const boost=document.getElementById('boost');
['touchstart','mousedown'].forEach(function(ev){boost.addEventListener(ev,function(e){e.preventDefault();boosting=true})});
['touchend','touchcancel','mouseup','mouseleave'].forEach(function(ev){boost.addEventListener(ev,function(){boosting=false})});
canvas.addEventListener('touchmove',function(e){
 if(e.touches.length){
   const t=e.touches[0],r=canvas.getBoundingClientRect();
   joyAngle=Math.atan2(t.clientY-r.height/2,t.clientX-r.width/2);
 }
},{passive:true});
</script>
</body>
</html>`;
}

async function sendStart(chatId: number, origin: string) {
  await tg("sendMessage", {
    chat_id: chatId,
    text:
      "🐍 <b>NOVA SNAKE</b>\\n\\n" +
      "Играй, повышай уровень, получай монеты и открывай новые скины 👇",
    parse_mode: "HTML",
    reply_markup: {
      inline_keyboard: [[
        {
          text: "🐍 Играть в NOVA SNAKE",
          web_app: { url: origin + "/game" }
        }
      ]]
    }
  });
}

Deno.serve(async (req) => {
  const url = new URL(req.url);

  if (req.method === "GET" && url.pathname === "/game") {
    return new Response(gameHtml(), {
      headers: { "content-type": "text/html; charset=utf-8" }
    });
  }

  if (req.method === "GET") {
    return new Response("NOVA SNAKE работает 🐍");
  }

  if (req.method !== "POST") {
    return new Response("OK");
  }

  try {
    const update = await req.json();

    if (update.message?.text === "/start") {
      await sendStart(update.message.chat.id, url.origin);
    }

    if (update.callback_query?.id) {
      await tg("answerCallbackQuery", {
        callback_query_id: update.callback_query.id
      });
    }
  } catch (error) {
    console.error(error);
  }

  return new Response("OK");
});
