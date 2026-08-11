const TOKEN = Deno.env.get("BOT_TOKEN");
if (!TOKEN) throw new Error("BOT_TOKEN не найден");
const API = `https://api.telegram.org/bot${TOKEN}`;

async function tg(method: string, body: Record<string, unknown>) {
  const r = await fetch(`${API}/${method}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  return await r.json();
}

function appHtml() {
  return `<!doctype html>
<html lang="ru">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover,user-scalable=no">
<title>NOVA SNAKE</title>
<script src="https://telegram.org/js/telegram-web-app.js"></script>
<style>
*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
body{margin:0;background:radial-gradient(circle at top,#12364a 0,#0a1020 35%,#050811 75%);color:#fff;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Arial,sans-serif;min-height:100vh}
.app{max-width:560px;margin:auto;padding:16px;min-height:100vh}
.hidden{display:none!important}.card{background:linear-gradient(180deg,#141b2e,#0c1221);border:1px solid #28334e;border-radius:24px;box-shadow:0 20px 60px #0007}
.top{display:flex;justify-content:space-between;align-items:center;margin-bottom:14px}.brand{font-weight:1000;font-size:23px}.brand span{color:#70ff99}.coins{background:#11192b;border:1px solid #2a3550;border-radius:14px;padding:9px 12px;color:#ffd25f;font-weight:900}
.hero{text-align:center;padding:25px 18px}.hero .snake{font-size:90px;filter:drop-shadow(0 0 24px #63ff9a55)}h1{font-size:38px;margin:4px 0}.sub{color:#96a2bc}.badge{display:inline-block;padding:7px 11px;background:#12251a;border:1px solid #2e6844;color:#88ffad;border-radius:999px;font-size:12px;font-weight:900}
.input{width:100%;margin-top:16px;padding:14px;border-radius:14px;border:1px solid #2a3551;background:#080e19;color:#fff;font-size:16px}.btn{width:100%;margin-top:12px;padding:15px;border:0;border-radius:15px;background:linear-gradient(#8cffad,#53df7b);font-weight:1000;font-size:17px}
.profile{display:flex;gap:12px;padding:15px;margin-bottom:12px}.avatar{width:56px;height:56px;border-radius:17px;background:linear-gradient(145deg,#4cff86,#3473f2);display:grid;place-items:center;font-size:30px}.pmain{flex:1}.pmain small{display:block;color:#96a1b9;margin-top:3px}.xp{height:9px;background:#080d17;border-radius:99px;margin-top:8px;overflow:hidden}.xpf{height:100%;background:linear-gradient(90deg,#53e47c,#64d9ff)}
.grid{display:grid;grid-template-columns:1fr 1fr;gap:10px}.menu{padding:16px;min-height:105px;border-radius:19px;border:1px solid #29334d;background:#11192b;color:#fff;text-align:left}.menu .i{font-size:28px}.menu b{display:block;margin-top:8px;font-size:17px}.menu small{color:#909bb4}
.notice{margin-top:12px;padding:13px;border-radius:15px;background:#101728;border:1px solid #29344f;color:#9da9c2;font-size:13px;line-height:1.45}
.back{border:1px solid #2a3550;background:#11192b;color:#fff;border-radius:12px;padding:9px 12px}.skin-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px}.skin{position:relative;padding:12px;border:1px solid #29334e;border-radius:18px;background:#101728;color:#fff;text-align:left}.skin.sel{outline:2px solid #6dff98}.preview{height:68px;border-radius:13px;background:#070c15;display:flex;justify-content:center;align-items:center;gap:4px}.dot{width:17px;height:17px;border-radius:50%;box-shadow:0 0 12px currentColor}.lock{position:absolute;right:9px;top:9px;background:#090d16dd;border:1px solid #31394e;border-radius:8px;padding:4px 6px;font-size:11px}
.gamebox{overflow:hidden}.gamehead{padding:10px 12px;display:flex;justify-content:space-between;align-items:center;background:#0d1423;border-bottom:1px solid #26314b}canvas{display:block;width:100%;height:min(62vh,540px);background:#071019;touch-action:none}.stats{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;padding:12px}.stat{background:#0b1220;border:1px solid #26314a;border-radius:13px;padding:9px;text-align:center}.stat b{display:block;font-size:18px}.stat small{color:#8f9ab2}
</style>
</head>
<body>
<div class="app">
<section id="login">
  <div class="card hero">
    <div class="badge">● NOVA WORLD</div>
    <div class="snake">🐍</div>
    <h1>NOVA SNAKE</h1>
    <p class="sub">Расти • открывай скины • повышай уровень</p>
    <input id="name" class="input" maxlength="16" placeholder="Твой ник">
    <button id="enter" class="btn">ВОЙТИ В ИГРУ</button>
  </div>
</section>

<section id="home" class="hidden">
  <div class="top"><div class="brand">NOVA <span>SNAKE</span></div><div class="coins">🪙 <span id="coins">250</span></div></div>
  <div class="card profile">
    <div class="avatar">🐍</div>
    <div class="pmain">
      <b id="pname">Player</b>
      <small>Уровень <span id="lvl">1</span> • <span id="sname">Neon Green</span></small>
      <div class="xp"><div id="xpf" class="xpf" style="width:0%"></div></div>
    </div>
  </div>
  <div class="grid">
    <button id="play" class="menu"><div class="i">🌍</div><b>Играть</b><small>Большая карта</small></button>
    <button id="skinsBtn" class="menu"><div class="i">🎨</div><b>Скины</b><small>Редкие расцветки</small></button>
    <button class="menu"><div class="i">🏆</div><b>Рейтинг</b><small>Скоро</small></button>
    <button class="menu"><div class="i">🎁</div><b>Награды</b><small>Скоро</small></button>
  </div>
  <div class="notice">Первая версия: красивый вход, уровни, XP, монеты, скины, шарики, рост змейки и управление пальцем. Настоящий онлайн между игроками подключим следующим этапом.</div>
</section>

<section id="skins" class="hidden">
  <div class="top"><button id="back" class="back">← Назад</button><div class="brand">СКИНЫ</div></div>
  <div id="skinGrid" class="skin-grid"></div>
</section>

<section id="game" class="hidden">
  <div class="card gamebox">
    <div class="gamehead"><b>🌍 NOVA WORLD</b><button id="exit" class="back">Выйти</button></div>
    <canvas id="c" width="900" height="900"></canvas>
    <div class="stats">
      <div class="stat"><b id="score">0</b><small>очки</small></div>
      <div class="stat"><b id="len">8</b><small>длина</small></div>
      <div class="stat"><b id="glvl">1</b><small>уровень</small></div>
    </div>
  </div>
</section>
</div>

<script>
const app=window.Telegram?.WebApp;if(app){app.ready();app.expand()}
const S={name:localStorage.getItem("ns_name")||"",xp:+(localStorage.getItem("ns_xp")||0),coins:+(localStorage.getItem("ns_coins")||250),skin:localStorage.getItem("ns_skin")||"green"};
const skins=[
{id:"green",name:"Neon Green",lvl:1,c:["#7cff9c","#38d96d"]},
{id:"blue",name:"Electric Blue",lvl:3,c:["#7be1ff","#3b78ff"]},
{id:"pink",name:"Cyber Pink",lvl:5,c:["#ff8be8","#c84bff"]},
{id:"fire",name:"Fire",lvl:10,c:["#ffd45d","#ff563f"]},
{id:"ice",name:"Ice",lvl:20,c:["#e5fbff","#51bfff"]},
{id:"gold",name:"Legend Gold",lvl:30,c:["#fff09d","#e8a51d"]}
];
const level=()=>Math.floor(S.xp/100)+1;
function save(){localStorage.setItem("ns_name",S.name);localStorage.setItem("ns_xp",S.xp);localStorage.setItem("ns_coins",S.coins);localStorage.setItem("ns_skin",S.skin)}
function show(id){document.querySelectorAll("section").forEach(s=>s.classList.add("hidden"));document.getElementById(id).classList.remove("hidden")}
function skin(){return skins.find(x=>x.id===S.skin)||skins[0]}
function ui(){document.getElementById("pname").textContent=S.name||"Player";document.getElementById("lvl").textContent=level();document.getElementById("glvl").textContent=level();document.getElementById("coins").textContent=S.coins;document.getElementById("sname").textContent=skin().name;document.getElementById("xpf").style.width=(S.xp%100)+"%"}
function drawSkins(){const g=document.getElementById("skinGrid");g.innerHTML="";skins.forEach(s=>{const open=level()>=s.lvl,b=document.createElement("button");b.className="skin "+(S.skin===s.id?"sel":"");b.innerHTML='<div class="preview">'+[0,1,2,3,4].map(i=>'<i class="dot" style="color:'+s.c[i%2]+';background:'+s.c[i%2]+'"></i>').join("")+'</div><b style="display:block;margin-top:9px">'+s.name+'</b><small style="color:#909bb5">'+(open?"Открыт":"Уровень "+s.lvl)+'</small>'+(open?"":'<span class="lock">🔒</span>');b.onclick=()=>{if(open){S.skin=s.id;save();drawSkins();ui()}};g.appendChild(b)})}
document.getElementById("enter").onclick=()=>{S.name=document.getElementById("name").value.trim()||app?.initDataUnsafe?.user?.first_name||"Player";save();ui();show("home")}
document.getElementById("skinsBtn").onclick=()=>{drawSkins();show("skins")}
document.getElementById("back").onclick=()=>{ui();show("home")}
document.getElementById("play").onclick=()=>{show("game");start()}
document.getElementById("exit").onclick=()=>{running=false;show("home")}
if(S.name){ui();show("home")}else document.getElementById("name").value=app?.initDataUnsafe?.user?.first_name||"";

const c=document.getElementById("c"),x=c.getContext("2d");let snake=[],food=[],target={x:700,y:450},dir={x:1,y:0},running=false,score=0,last=0;
function nf(){return{x:25+Math.random()*850,y:25+Math.random()*850,r:4+Math.random()*4,h:Math.floor(Math.random()*360)}}
function reset(){snake=[];for(let i=0;i<8;i++)snake.push({x:450-i*10,y:450});food=Array.from({length:75},nf);target={x:700,y:450};dir={x:1,y:0};score=0;document.getElementById("score").textContent=0;document.getElementById("len").textContent=8}
function start(){reset();running=true;last=performance.now();requestAnimationFrame(loop)}
function aim(cx,cy){const r=c.getBoundingClientRect();target.x=(cx-r.left)/r.width*900;target.y=(cy-r.top)/r.height*900}
c.addEventListener("pointerdown",e=>aim(e.clientX,e.clientY));c.addEventListener("pointermove",e=>{if(e.buttons||e.pointerType==="touch")aim(e.clientX,e.clientY)});
function over(){running=false;S.xp+=Math.floor(score/2);S.coins+=Math.floor(score/10);save();ui();setTimeout(()=>{alert("Матч окончен! Очки: "+score);show("home")},80)}
function loop(now){if(!running)return;const dt=Math.min((now-last)/16.67,2);last=now;const h=snake[0],a=Math.atan2(target.y-h.y,target.x-h.x),d={x:Math.cos(a),y:Math.sin(a)};dir.x=dir.x*.84+d.x*.16;dir.y=dir.y*.84+d.y*.16;const n=Math.hypot(dir.x,dir.y)||1;dir.x/=n;dir.y/=n;const nh={x:h.x+dir.x*4*dt,y:h.y+dir.y*4*dt};if(nh.x<8||nh.x>892||nh.y<8||nh.y>892){over();return}snake.unshift(nh);let ate=false;for(let i=food.length-1;i>=0;i--){const f=food[i];if(Math.hypot(nh.x-f.x,nh.y-f.y)<15){food.splice(i,1);food.push(nf());score+=10;ate=true;document.getElementById("score").textContent=score;app?.HapticFeedback?.impactOccurred("light")}}if(!ate)snake.pop();else{snake.push({...snake[snake.length-1]});document.getElementById("len").textContent=snake.length}draw();requestAnimationFrame(loop)}
function draw(){x.fillStyle="#071019";x.fillRect(0,0,900,900);x.strokeStyle="#102334";for(let i=0;i<900;i+=45){x.beginPath();x.moveTo(i,0);x.lineTo(i,900);x.stroke();x.beginPath();x.moveTo(0,i);x.lineTo(900,i);x.stroke()}food.forEach(f=>{x.beginPath();x.fillStyle="hsl("+f.h+" 90% 62%)";x.shadowColor=x.fillStyle;x.shadowBlur=12;x.arc(f.x,f.y,f.r,0,Math.PI*2);x.fill();x.shadowBlur=0});const sk=skin();snake.slice().reverse().forEach((p,j)=>{const i=snake.length-1-j;x.beginPath();x.fillStyle=sk.c[i%2];x.shadowColor=sk.c[i%2];x.shadowBlur=i<10?11:4;x.arc(p.x,p.y,i===0?11:8.5,0,Math.PI*2);x.fill();x.shadowBlur=0})}
</script>
</body>
</html>`;
}

async function sendStart(chatId: number, origin: string) {
  await tg("sendMessage", {
    chat_id: chatId,
    text: "🐍 <b>NOVA SNAKE</b>\\n\\nОткрой игру 👇",
    parse_mode: "HTML",
    reply_markup: { inline_keyboard: [[{ text: "🐍 Играть в NOVA SNAKE", web_app: { url: `${origin}/game` } }]] }
  });
}
Deno.serve(async (req) => {
  const url = new URL(req.url);
  if (req.method === "GET" && url.pathname === "/game")
    return new Response(appHtml(), { headers: { "content-type": "text/html; charset=utf-8" } });
  if (req.method === "GET") return new Response("NOVA SNAKE is running ✅");
  if (req.method !== "POST") return new Response("OK");
  try {
    const update = await req.json();
    if (update.message?.text === "/start") await sendStart(update.message.chat.id, url.origin);
    if (update.callback_query?.id) await tg("answerCallbackQuery", { callback_query_id: update.callback_query.id });
  } catch (e) { console.error(e); }
  return new Response("OK");
});
const TOKEN = Deno.env.get("BOT_TOKEN");
if (!TOKEN) throw new Error("BOT_TOKEN не найден");
const API = `https://api.telegram.org/bot${TOKEN}`;

async function tg(method: string, body: Record<string, unknown>) {
  const r = await fetch(`${API}/${method}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  return await r.json();
}

function appHtml() {
  return `<!doctype html>
<html lang="ru">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover,user-scalable=no">
<title>NOVA SNAKE</title>
<script src="https://telegram.org/js/telegram-web-app.js"></script>
<style>
*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
body{margin:0;background:radial-gradient(circle at top,#12364a 0,#0a1020 35%,#050811 75%);color:#fff;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Arial,sans-serif;min-height:100vh}
.app{max-width:560px;margin:auto;padding:16px;min-height:100vh}
.hidden{display:none!important}.card{background:linear-gradient(180deg,#141b2e,#0c1221);border:1px solid #28334e;border-radius:24px;box-shadow:0 20px 60px #0007}
.top{display:flex;justify-content:space-between;align-items:center;margin-bottom:14px}.brand{font-weight:1000;font-size:23px}.brand span{color:#70ff99}.coins{background:#11192b;border:1px solid #2a3550;border-radius:14px;padding:9px 12px;color:#ffd25f;font-weight:900}
.hero{text-align:center;padding:25px 18px}.hero .snake{font-size:90px;filter:drop-shadow(0 0 24px #63ff9a55)}h1{font-size:38px;margin:4px 0}.sub{color:#96a2bc}.badge{display:inline-block;padding:7px 11px;background:#12251a;border:1px solid #2e6844;color:#88ffad;border-radius:999px;font-size:12px;font-weight:900}
.input{width:100%;margin-top:16px;padding:14px;border-radius:14px;border:1px solid #2a3551;background:#080e19;color:#fff;font-size:16px}.btn{width:100%;margin-top:12px;padding:15px;border:0;border-radius:15px;background:linear-gradient(#8cffad,#53df7b);font-weight:1000;font-size:17px}
.profile{display:flex;gap:12px;padding:15px;margin-bottom:12px}.avatar{width:56px;height:56px;border-radius:17px;background:linear-gradient(145deg,#4cff86,#3473f2);display:grid;place-items:center;font-size:30px}.pmain{flex:1}.pmain small{display:block;color:#96a1b9;margin-top:3px}.xp{height:9px;background:#080d17;border-radius:99px;margin-top:8px;overflow:hidden}.xpf{height:100%;background:linear-gradient(90deg,#53e47c,#64d9ff)}
.grid{display:grid;grid-template-columns:1fr 1fr;gap:10px}.menu{padding:16px;min-height:105px;border-radius:19px;border:1px solid #29334d;background:#11192b;color:#fff;text-align:left}.menu .i{font-size:28px}.menu b{display:block;margin-top:8px;font-size:17px}.menu small{color:#909bb4}
.notice{margin-top:12px;padding:13px;border-radius:15px;background:#101728;border:1px solid #29344f;color:#9da9c2;font-size:13px;line-height:1.45}
.back{border:1px solid #2a3550;background:#11192b;color:#fff;border-radius:12px;padding:9px 12px}.skin-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px}.skin{position:relative;padding:12px;border:1px solid #29334e;border-radius:18px;background:#101728;color:#fff;text-align:left}.skin.sel{outline:2px solid #6dff98}.preview{height:68px;border-radius:13px;background:#070c15;display:flex;justify-content:center;align-items:center;gap:4px}.dot{width:17px;height:17px;border-radius:50%;box-shadow:0 0 12px currentColor}.lock{position:absolute;right:9px;top:9px;background:#090d16dd;border:1px solid #31394e;border-radius:8px;padding:4px 6px;font-size:11px}
.gamebox{overflow:hidden}.gamehead{padding:10px 12px;display:flex;justify-content:space-between;align-items:center;background:#0d1423;border-bottom:1px solid #26314b}canvas{display:block;width:100%;height:min(62vh,540px);background:#071019;touch-action:none}.stats{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;padding:12px}.stat{background:#0b1220;border:1px solid #26314a;border-radius:13px;padding:9px;text-align:center}.stat b{display:block;font-size:18px}.stat small{color:#8f9ab2}
</style>
</head>
<body>
<div class="app">
<section id="login">
  <div class="card hero">
    <div class="badge">● NOVA WORLD</div>
    <div class="snake">🐍</div>
    <h1>NOVA SNAKE</h1>
    <p class="sub">Расти • открывай скины • повышай уровень</p>
    <input id="name" class="input" maxlength="16" placeholder="Твой ник">
    <button id="enter" class="btn">ВОЙТИ В ИГРУ</button>
  </div>
</section>

<section id="home" class="hidden">
  <div class="top"><div class="brand">NOVA <span>SNAKE</span></div><div class="coins">🪙 <span id="coins">250</span></div></div>
  <div class="card profile">
    <div class="avatar">🐍</div>
    <div class="pmain">
      <b id="pname">Player</b>
      <small>Уровень <span id="lvl">1</span> • <span id="sname">Neon Green</span></small>
      <div class="xp"><div id="xpf" class="xpf" style="width:0%"></div></div>
    </div>
  </div>
  <div class="grid">
    <button id="play" class="menu"><div class="i">🌍</div><b>Играть</b><small>Большая карта</small></button>
    <button id="skinsBtn" class="menu"><div class="i">🎨</div><b>Скины</b><small>Редкие расцветки</small></button>
    <button class="menu"><div class="i">🏆</div><b>Рейтинг</b><small>Скоро</small></button>
    <button class="menu"><div class="i">🎁</div><b>Награды</b><small>Скоро</small></button>
  </div>
  <div class="notice">Первая версия: красивый вход, уровни, XP, монеты, скины, шарики, рост змейки и управление пальцем. Настоящий онлайн между игроками подключим следующим этапом.</div>
</section>

<section id="skins" class="hidden">
  <div class="top"><button id="back" class="back">← Назад</button><div class="brand">СКИНЫ</div></div>
  <div id="skinGrid" class="skin-grid"></div>
</section>

<section id="game" class="hidden">
  <div class="card gamebox">
    <div class="gamehead"><b>🌍 NOVA WORLD</b><button id="exit" class="back">Выйти</button></div>
    <canvas id="c" width="900" height="900"></canvas>
    <div class="stats">
      <div class="stat"><b id="score">0</b><small>очки</small></div>
      <div class="stat"><b id="len">8</b><small>длина</small></div>
      <div class="stat"><b id="glvl">1</b><small>уровень</small></div>
    </div>
  </div>
</section>
</div>

<script>
const app=window.Telegram?.WebApp;if(app){app.ready();app.expand()}
const S={name:localStorage.getItem("ns_name")||"",xp:+(localStorage.getItem("ns_xp")||0),coins:+(localStorage.getItem("ns_coins")||250),skin:localStorage.getItem("ns_skin")||"green"};
const skins=[
{id:"green",name:"Neon Green",lvl:1,c:["#7cff9c","#38d96d"]},
{id:"blue",name:"Electric Blue",lvl:3,c:["#7be1ff","#3b78ff"]},
{id:"pink",name:"Cyber Pink",lvl:5,c:["#ff8be8","#c84bff"]},
{id:"fire",name:"Fire",lvl:10,c:["#ffd45d","#ff563f"]},
{id:"ice",name:"Ice",lvl:20,c:["#e5fbff","#51bfff"]},
{id:"gold",name:"Legend Gold",lvl:30,c:["#fff09d","#e8a51d"]}
];
const level=()=>Math.floor(S.xp/100)+1;
function save(){localStorage.setItem("ns_name",S.name);localStorage.setItem("ns_xp",S.xp);localStorage.setItem("ns_coins",S.coins);localStorage.setItem("ns_skin",S.skin)}
function show(id){document.querySelectorAll("section").forEach(s=>s.classList.add("hidden"));document.getElementById(id).classList.remove("hidden")}
function skin(){return skins.find(x=>x.id===S.skin)||skins[0]}
function ui(){document.getElementById("pname").textContent=S.name||"Player";document.getElementById("lvl").textContent=level();document.getElementById("glvl").textContent=level();document.getElementById("coins").textContent=S.coins;document.getElementById("sname").textContent=skin().name;document.getElementById("xpf").style.width=(S.xp%100)+"%"}
function drawSkins(){const g=document.getElementById("skinGrid");g.innerHTML="";skins.forEach(s=>{const open=level()>=s.lvl,b=document.createElement("button");b.className="skin "+(S.skin===s.id?"sel":"");b.innerHTML='<div class="preview">'+[0,1,2,3,4].map(i=>'<i class="dot" style="color:'+s.c[i%2]+';background:'+s.c[i%2]+'"></i>').join("")+'</div><b style="display:block;margin-top:9px">'+s.name+'</b><small style="color:#909bb5">'+(open?"Открыт":"Уровень "+s.lvl)+'</small>'+(open?"":'<span class="lock">🔒</span>');b.onclick=()=>{if(open){S.skin=s.id;save();drawSkins();ui()}};g.appendChild(b)})}
document.getElementById("enter").onclick=()=>{S.name=document.getElementById("name").value.trim()||app?.initDataUnsafe?.user?.first_name||"Player";save();ui();show("home")}
document.getElementById("skinsBtn").onclick=()=>{drawSkins();show("skins")}
document.getElementById("back").onclick=()=>{ui();show("home")}
document.getElementById("play").onclick=()=>{show("game");start()}
document.getElementById("exit").onclick=()=>{running=false;show("home")}
if(S.name){ui();show("home")}else document.getElementById("name").value=app?.initDataUnsafe?.user?.first_name||"";

const c=document.getElementById("c"),x=c.getContext("2d");let snake=[],food=[],target={x:700,y:450},dir={x:1,y:0},running=false,score=0,last=0;
function nf(){return{x:25+Math.random()*850,y:25+Math.random()*850,r:4+Math.random()*4,h:Math.floor(Math.random()*360)}}
function reset(){snake=[];for(let i=0;i<8;i++)snake.push({x:450-i*10,y:450});food=Array.from({length:75},nf);target={x:700,y:450};dir={x:1,y:0};score=0;document.getElementById("score").textContent=0;document.getElementById("len").textContent=8}
function start(){reset();running=true;last=performance.now();requestAnimationFrame(loop)}
function aim(cx,cy){const r=c.getBoundingClientRect();target.x=(cx-r.left)/r.width*900;target.y=(cy-r.top)/r.height*900}
c.addEventListener("pointerdown",e=>aim(e.clientX,e.clientY));c.addEventListener("pointermove",e=>{if(e.buttons||e.pointerType==="touch")aim(e.clientX,e.clientY)});
function over(){running=false;S.xp+=Math.floor(score/2);S.coins+=Math.floor(score/10);save();ui();setTimeout(()=>{alert("Матч окончен! Очки: "+score);show("home")},80)}
function loop(now){if(!running)return;const dt=Math.min((now-last)/16.67,2);last=now;const h=snake[0],a=Math.atan2(target.y-h.y,target.x-h.x),d={x:Math.cos(a),y:Math.sin(a)};dir.x=dir.x*.84+d.x*.16;dir.y=dir.y*.84+d.y*.16;const n=Math.hypot(dir.x,dir.y)||1;dir.x/=n;dir.y/=n;const nh={x:h.x+dir.x*4*dt,y:h.y+dir.y*4*dt};if(nh.x<8||nh.x>892||nh.y<8||nh.y>892){over();return}snake.unshift(nh);let ate=false;for(let i=food.length-1;i>=0;i--){const f=food[i];if(Math.hypot(nh.x-f.x,nh.y-f.y)<15){food.splice(i,1);food.push(nf());score+=10;ate=true;document.getElementById("score").textContent=score;app?.HapticFeedback?.impactOccurred("light")}}if(!ate)snake.pop();else{snake.push({...snake[snake.length-1]});document.getElementById("len").textContent=snake.length}draw();requestAnimationFrame(loop)}
function draw(){x.fillStyle="#071019";x.fillRect(0,0,900,900);x.strokeStyle="#102334";for(let i=0;i<900;i+=45){x.beginPath();x.moveTo(i,0);x.lineTo(i,900);x.stroke();x.beginPath();x.moveTo(0,i);x.lineTo(900,i);x.stroke()}food.forEach(f=>{x.beginPath();x.fillStyle="hsl("+f.h+" 90% 62%)";x.shadowColor=x.fillStyle;x.shadowBlur=12;x.arc(f.x,f.y,f.r,0,Math.PI*2);x.fill();x.shadowBlur=0});const sk=skin();snake.slice().reverse().forEach((p,j)=>{const i=snake.length-1-j;x.beginPath();x.fillStyle=sk.c[i%2];x.shadowColor=sk.c[i%2];x.shadowBlur=i<10?11:4;x.arc(p.x,p.y,i===0?11:8.5,0,Math.PI*2);x.fill();x.shadowBlur=0})}
</script>
</body>
</html>`;
}

async function sendStart(chatId: number, origin: string) {
  await tg("sendMessage", {
    chat_id: chatId,
    text: "🐍 <b>NOVA SNAKE</b>\\n\\nОткрой игру 👇",
    parse_mode: "HTML",
    reply_markup: { inline_keyboard: [[{ text: "🐍 Играть в NOVA SNAKE", web_app: { url: `${origin}/game` } }]] }
  });
}

Deno.serve(async (req) => {
  const url = new URL(req.url);
  if (req.method === "GET" && url.pathname === "/game")
    return new Response(appHtml(), { headers: { "content-type": "text/html; charset=utf-8" } });
  if (req.method === "GET") return new Response("NOVA SNAKE is running ✅");
  if (req.method !== "POST") return new Response("OK");
  try {
    const update = await req.json();
    if (update.message?.text === "/start") await sendStart(update.message.chat.id, url.origin);
    if (update.callback_query?.id) await tg("answerCallbackQuery", { callback_query_id: update.callback_query.id });
  } catch (e) { console.error(e); }
  return new Response("OK");
});
const TOKEN = Deno.env.get("BOT_TOKEN");
if (!TOKEN) throw new Error("BOT_TOKEN не найден");
const API = `https://api.telegram.org/bot${TOKEN}`;

async function tg(method: string, body: Record<string, unknown>) {
  const r = await fetch(`${API}/${method}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  return await r.json();
}

function appHtml() {
  return `<!doctype html>
<html lang="ru">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover,user-scalable=no">
<title>NOVA SNAKE</title>
<script src="https://telegram.org/js/telegram-web-app.js"></script>
<style>
*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
body{margin:0;background:radial-gradient(circle at top,#12364a 0,#0a1020 35%,#050811 75%);color:#fff;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Arial,sans-serif;min-height:100vh}
.app{max-width:560px;margin:auto;padding:16px;min-height:100vh}
.hidden{display:none!important}.card{background:linear-gradient(180deg,#141b2e,#0c1221);border:1px solid #28334e;border-radius:24px;box-shadow:0 20px 60px #0007}
.top{display:flex;justify-content:space-between;align-items:center;margin-bottom:14px}.brand{font-weight:1000;font-size:23px}.brand span{color:#70ff99}.coins{background:#11192b;border:1px solid #2a3550;border-radius:14px;padding:9px 12px;color:#ffd25f;font-weight:900}
.hero{text-align:center;padding:25px 18px}.hero .snake{font-size:90px;filter:drop-shadow(0 0 24px #63ff9a55)}h1{font-size:38px;margin:4px 0}.sub{color:#96a2bc}.badge{display:inline-block;padding:7px 11px;background:#12251a;border:1px solid #2e6844;color:#88ffad;border-radius:999px;font-size:12px;font-weight:900}
.input{width:100%;margin-top:16px;padding:14px;border-radius:14px;border:1px solid #2a3551;background:#080e19;color:#fff;font-size:16px}.btn{width:100%;margin-top:12px;padding:15px;border:0;border-radius:15px;background:linear-gradient(#8cffad,#53df7b);font-weight:1000;font-size:17px}
.profile{display:flex;gap:12px;padding:15px;margin-bottom:12px}.avatar{width:56px;height:56px;border-radius:17px;background:linear-gradient(145deg,#4cff86,#3473f2);display:grid;place-items:center;font-size:30px}.pmain{flex:1}.pmain small{display:block;color:#96a1b9;margin-top:3px}.xp{height:9px;background:#080d17;border-radius:99px;margin-top:8px;overflow:hidden}.xpf{height:100%;background:linear-gradient(90deg,#53e47c,#64d9ff)}
.grid{display:grid;grid-template-columns:1fr 1fr;gap:10px}.menu{padding:16px;min-height:105px;border-radius:19px;border:1px solid #29334d;background:#11192b;color:#fff;text-align:left}.menu .i{font-size:28px}.menu b{display:block;margin-top:8px;font-size:17px}.menu small{color:#909bb4}
.notice{margin-top:12px;padding:13px;border-radius:15px;background:#101728;border:1px solid #29344f;color:#9da9c2;font-size:13px;line-height:1.45}
.back{border:1px solid #2a3550;background:#11192b;color:#fff;border-radius:12px;padding:9px 12px}.skin-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px}.skin{position:relative;padding:12px;border:1px solid #29334e;border-radius:18px;background:#101728;color:#fff;text-align:left}.skin.sel{outline:2px solid #6dff98}.preview{height:68px;border-radius:13px;background:#070c15;display:flex;justify-content:center;align-items:center;gap:4px}.dot{width:17px;height:17px;border-radius:50%;box-shadow:0 0 12px currentColor}.lock{position:absolute;right:9px;top:9px;background:#090d16dd;border:1px solid #31394e;border-radius:8px;padding:4px 6px;font-size:11px}
.gamebox{overflow:hidden}.gamehead{padding:10px 12px;display:flex;justify-content:space-between;align-items:center;background:#0d1423;border-bottom:1px solid #26314b}canvas{display:block;width:100%;height:min(62vh,540px);background:#071019;touch-action:none}.stats{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;padding:12px}.stat{background:#0b1220;border:1px solid #26314a;border-radius:13px;padding:9px;text-align:center}.stat b{display:block;font-size:18px}.stat small{color:#8f9ab2}
</style>
</head>
<body>
<div class="app">
<section id="login">
  <div class="card hero">
    <div class="badge">● NOVA WORLD</div>
    <div class="snake">🐍</div>
    <h1>NOVA SNAKE</h1>
    <p class="sub">Расти • открывай скины • повышай уровень</p>
    <input id="name" class="input" maxlength="16" placeholder="Твой ник">
    <button id="enter" class="btn">ВОЙТИ В ИГРУ</button>
  </div>
</section>

<section id="home" class="hidden">
  <div class="top"><div class="brand">NOVA <span>SNAKE</span></div><div class="coins">🪙 <span id="coins">250</span></div></div>
  <div class="card profile">
    <div class="avatar">🐍</div>
    <div class="pmain">
      <b id="pname">Player</b>
      <small>Уровень <span id="lvl">1</span> • <span id="sname">Neon Green</span></small>
      <div class="xp"><div id="xpf" class="xpf" style="width:0%"></div></div>
    </div>
  </div>
  <div class="grid">
    <button id="play" class="menu"><div class="i">🌍</div><b>Играть</b><small>Большая карта</small></button>
    <button id="skinsBtn" class="menu"><div class="i">🎨</div><b>Скины</b><small>Редкие расцветки</small></button>
    <button class="menu"><div class="i">🏆</div><b>Рейтинг</b><small>Скоро</small></button>
    <button class="menu"><div class="i">🎁</div><b>Награды</b><small>Скоро</small></button>
  </div>
  <div class="notice">Первая версия: красивый вход, уровни, XP, монеты, скины, шарики, рост змейки и управление пальцем. Настоящий онлайн между игроками подключим следующим этапом.</div>
</section>

<section id="skins" class="hidden">
  <div class="top"><button id="back" class="back">← Назад</button><div class="brand">СКИНЫ</div></div>
  <div id="skinGrid" class="skin-grid"></div>
</section>

<section id="game" class="hidden">
  <div class="card gamebox">
    <div class="gamehead"><b>🌍 NOVA WORLD</b><button id="exit" class="back">Выйти</button></div>
    <canvas id="c" width="900" height="900"></canvas>
    <div class="stats">
      <div class="stat"><b id="score">0</b><small>очки</small></div>
      <div class="stat"><b id="len">8</b><small>длина</small></div>
      <div class="stat"><b id="glvl">1</b><small>уровень</small></div>
    </div>
  </div>
</section>
</div>

<script>
const app=window.Telegram?.WebApp;if(app){app.ready();app.expand()}
const S={name:localStorage.getItem("ns_name")||"",xp:+(localStorage.getItem("ns_xp")||0),coins:+(localStorage.getItem("ns_coins")||250),skin:localStorage.getItem("ns_skin")||"green"};
const skins=[
{id:"green",name:"Neon Green",lvl:1,c:["#7cff9c","#38d96d"]},
{id:"blue",name:"Electric Blue",lvl:3,c:["#7be1ff","#3b78ff"]},
{id:"pink",name:"Cyber Pink",lvl:5,c:["#ff8be8","#c84bff"]},
{id:"fire",name:"Fire",lvl:10,c:["#ffd45d","#ff563f"]},
{id:"ice",name:"Ice",lvl:20,c:["#e5fbff","#51bfff"]},
{id:"gold",name:"Legend Gold",lvl:30,c:["#fff09d","#e8a51d"]}
];
const level=()=>Math.floor(S.xp/100)+1;
function save(){localStorage.setItem("ns_name",S.name);localStorage.setItem("ns_xp",S.xp);localStorage.setItem("ns_coins",S.coins);localStorage.setItem("ns_skin",S.skin)}
function show(id){document.querySelectorAll("section").forEach(s=>s.classList.add("hidden"));document.getElementById(id).classList.remove("hidden")}
function skin(){return skins.find(x=>x.id===S.skin)||skins[0]}
function ui(){document.getElementById("pname").textContent=S.name||"Player";document.getElementById("lvl").textContent=level();document.getElementById("glvl").textContent=level();document.getElementById("coins").textContent=S.coins;document.getElementById("sname").textContent=skin().name;document.getElementById("xpf").style.width=(S.xp%100)+"%"}
function drawSkins(){const g=document.getElementById("skinGrid");g.innerHTML="";skins.forEach(s=>{const open=level()>=s.lvl,b=document.createElement("button");b.className="skin "+(S.skin===s.id?"sel":"");b.innerHTML='<div class="preview">'+[0,1,2,3,4].map(i=>'<i class="dot" style="color:'+s.c[i%2]+';background:'+s.c[i%2]+'"></i>').join("")+'</div><b style="display:block;margin-top:9px">'+s.name+'</b><small style="color:#909bb5">'+(open?"Открыт":"Уровень "+s.lvl)+'</small>'+(open?"":'<span class="lock">🔒</span>');b.onclick=()=>{if(open){S.skin=s.id;save();drawSkins();ui()}};g.appendChild(b)})}
document.getElementById("enter").onclick=()=>{S.name=document.getElementById("name").value.trim()||app?.initDataUnsafe?.user?.first_name||"Player";save();ui();show("home")}
document.getElementById("skinsBtn").onclick=()=>{drawSkins();show("skins")}
document.getElementById("back").onclick=()=>{ui();show("home")}
document.getElementById("play").onclick=()=>{show("game");start()}
document.getElementById("exit").onclick=()=>{running=false;show("home")}
if(S.name){ui();show("home")}else document.getElementById("name").value=app?.initDataUnsafe?.user?.first_name||"";

const c=document.getElementById("c"),x=c.getContext("2d");let snake=[],food=[],target={x:700,y:450},dir={x:1,y:0},running=false,score=0,last=0;
function nf(){return{x:25+Math.random()*850,y:25+Math.random()*850,r:4+Math.random()*4,h:Math.floor(Math.random()*360)}}
function reset(){snake=[];for(let i=0;i<8;i++)snake.push({x:450-i*10,y:450});food=Array.from({length:75},nf);target={x:700,y:450};dir={x:1,y:0};score=0;document.getElementById("score").textContent=0;document.getElementById("len").textContent=8}
function start(){reset();running=true;last=performance.now();requestAnimationFrame(loop)}
function aim(cx,cy){const r=c.getBoundingClientRect();target.x=(cx-r.left)/r.width*900;target.y=(cy-r.top)/r.height*900}
c.addEventListener("pointerdown",e=>aim(e.clientX,e.clientY));c.addEventListener("pointermove",e=>{if(e.buttons||e.pointerType==="touch")aim(e.clientX,e.clientY)});
function over(){running=false;S.xp+=Math.floor(score/2);S.coins+=Math.floor(score/10);save();ui();setTimeout(()=>{alert("Матч окончен! Очки: "+score);show("home")},80)}
function loop(now){if(!running)return;const dt=Math.min((now-last)/16.67,2);last=now;const h=snake[0],a=Math.atan2(target.y-h.y,target.x-h.x),d={x:Math.cos(a),y:Math.sin(a)};dir.x=dir.x*.84+d.x*.16;dir.y=dir.y*.84+d.y*.16;const n=Math.hypot(dir.x,dir.y)||1;dir.x/=n;dir.y/=n;const nh={x:h.x+dir.x*4*dt,y:h.y+dir.y*4*dt};if(nh.x<8||nh.x>892||nh.y<8||nh.y>892){over();return}snake.unshift(nh);let ate=false;for(let i=food.length-1;i>=0;i--){const f=food[i];if(Math.hypot(nh.x-f.x,nh.y-f.y)<15){food.splice(i,1);food.push(nf());score+=10;ate=true;document.getElementById("score").textContent=score;app?.HapticFeedback?.impactOccurred("light")}}if(!ate)snake.pop();else{snake.push({...snake[snake.length-1]});document.getElementById("len").textContent=snake.length}draw();requestAnimationFrame(loop)}
function draw(){x.fillStyle="#071019";x.fillRect(0,0,900,900);x.strokeStyle="#102334";for(let i=0;i<900;i+=45){x.beginPath();x.moveTo(i,0);x.lineTo(i,900);x.stroke();x.beginPath();x.moveTo(0,i);x.lineTo(900,i);x.stroke()}food.forEach(f=>{x.beginPath();x.fillStyle="hsl("+f.h+" 90% 62%)";x.shadowColor=x.fillStyle;x.shadowBlur=12;x.arc(f.x,f.y,f.r,0,Math.PI*2);x.fill();x.shadowBlur=0});const sk=skin();snake.slice().reverse().forEach((p,j)=>{const i=snake.length-1-j;x.beginPath();x.fillStyle=sk.c[i%2];x.shadowColor=sk.c[i%2];x.shadowBlur=i<10?11:4;x.arc(p.x,p.y,i===0?11:8.5,0,Math.PI*2);x.fill();x.shadowBlur=0})}
</script>
</body>
</html>`;
}

async function sendStart(chatId: number, origin: string) {
  await tg("sendMessage", {
    chat_id: chatId,
    text: "🐍 <b>NOVA SNAKE</b>\\n\\nОткрой игру 👇",
    parse_mode: "HTML",
    reply_markup: { inline_keyboard: [[{ text: "🐍 Играть в NOVA SNAKE", web_app: { url: `${origin}/game` } }]] }
  });
}

Deno.serve(async (req) => {
  const url = new URL(req.url);
  if (req.method === "GET" && url.pathname === "/game")
    return new Response(appHtml(), { headers: { "content-type": "text/html; charset=utf-8" } });
  if (req.method === "GET") return new Response("NOVA SNAKE is running ✅");
  if (req.method !== "POST") return new Response("OK");
  try {
    const update = await req.json();
    if (update.message?.text === "/start") await sendStart(update.message.chat.id, url.origin);
    if (update.callback_query?.id) await tg("answerCallbackQuery", { callback_query_id: update.callback_query.id });
  } catch (e) { console.error(e); }
  return new Response("OK");
});
