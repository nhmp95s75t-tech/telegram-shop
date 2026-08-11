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
  return `<!DOCTYPE html>
<html lang="ru">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
<title>NOVA SNAKE</title>

<style>
*{
  box-sizing:border-box;
  -webkit-tap-highlight-color:transparent;
}

body{
  margin:0;
  min-height:100vh;
  background:
    radial-gradient(circle at 50% 0%,#172b59,#070b17 55%,#02040a);
  color:white;
  font-family:Arial,sans-serif;
  overflow-x:hidden;
}

.app{
  width:min(100%,520px);
  margin:auto;
  padding:18px;
}

.logo{
  text-align:center;
  font-size:34px;
  font-weight:900;
  letter-spacing:2px;
  margin-top:5px;
}

.logo span{
  color:#4cff91;
}

.sub{
  text-align:center;
  color:#8fa4c8;
  margin:5px 0 18px;
}

.panel{
  background:rgba(15,25,48,.88);
  border:1px solid #26385f;
  border-radius:20px;
  padding:14px;
  box-shadow:0 15px 40px #0008;
}

.top{
  display:flex;
  justify-content:space-between;
  gap:10px;
  margin-bottom:12px;
}

.stat{
  flex:1;
  background:#0a1122;
  border-radius:14px;
  padding:10px;
  text-align:center;
}

.stat small{
  color:#8497ba;
  display:block;
  margin-bottom:4px;
}

.stat b{
  font-size:19px;
}

canvas{
  display:block;
  width:100%;
  aspect-ratio:1/1;
  border-radius:17px;
  background:#07111b;
  border:2px solid #273c60;
  touch-action:none;
}

h3{
  margin:16px 0 8px;
}

.options{
  display:grid;
  grid-template-columns:repeat(3,1fr);
  gap:8px;
}

.option{
  border:1px solid #30466c;
  background:#0b1528;
  color:white;
  border-radius:12px;
  padding:10px 5px;
  font-weight:700;
}

.option.active{
  border-color:#4cff91;
  box-shadow:0 0 0 1px #4cff91 inset;
}

.play{
  width:100%;
  margin-top:14px;
  border:0;
  border-radius:15px;
  padding:15px;
  font-size:18px;
  font-weight:900;
  background:linear-gradient(135deg,#39f57b,#20b85b);
  color:#031109;
}

.controls{
  width:220px;
  margin:18px auto 4px;
  display:grid;
  grid-template-columns:repeat(3,1fr);
  gap:8px;
}

.ctrl{
  height:58px;
  border:1px solid #344c75;
  border-radius:14px;
  background:#111d34;
  color:white;
  font-size:25px;
  font-weight:bold;
  touch-action:manipulation;
}

.ctrl:active{
  transform:scale(.95);
  background:#1b2d4d;
}

.empty{
  visibility:hidden;
}

.note{
  text-align:center;
  color:#7085aa;
  font-size:12px;
  margin-top:12px;
}
</style>
</head>

<body>

<div class="app">

<div class="logo">NOVA <span>SNAKE</span></div>
<div class="sub">🐍 Ешь сферы • расти • набирай рекорд</div>

<div class="panel">

<div class="top">
  <div class="stat">
    <small>СЧЁТ</small>
    <b id="score">0</b>
  </div>

  <div class="stat">
    <small>РЕКОРД</small>
    <b id="best">0</b>
  </div>

  <div class="stat">
    <small>УРОВЕНЬ</small>
    <b id="level">1</b>
  </div>
</div>

<canvas id="game" width="360" height="360"></canvas>

<h3>🗺 Карта</h3>

<div class="options" id="maps">
  <button class="option active" data-map="space">🌌 Космос</button>
  <button class="option" data-map="neon">🌃 Неон</button>
  <button class="option" data-map="ice">❄️ Лёд</button>
</div>

<h3>🎨 Скин</h3>

<div class="options" id="skins">
  <button class="option active" data-skin="#43ff83">💚 Nova</button>
  <button class="option" data-skin="#38bdf8">💙 Ice</button>
  <button class="option" data-skin="#f472b6">💗 Pink</button>
</div>

<button class="play" id="play">▶ ИГРАТЬ</button>

<div class="controls">
  <div class="empty"></div>
  <button class="ctrl" data-dir="up">▲</button>
  <div class="empty"></div>

  <button class="ctrl" data-dir="left">◀</button>
  <button class="ctrl" data-dir="down">▼</button>
  <button class="ctrl" data-dir="right">▶</button>
</div>

<div class="note">Можно управлять кнопками или свайпами по игровому полю</div>

</div>
</div>

<script>
const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");

const SIZE = 18;
const CELL = canvas.width / SIZE;

let snake;
let food;
let dir;
let nextDir;
let timer;
let playing = false;
let score = 0;
let level = 1;

let best = Number(localStorage.getItem("nova_best") || 0);
document.getElementById("best").textContent = best;

let skin = "#43ff83";
let map = "space";

const maps = {
  space: {
    bg:"#07111b",
    grid:"#102334",
    food:"#ffd43b"
  },
  neon: {
    bg:"#13071b",
    grid:"#321344",
    food:"#ff4fd8"
  },
  ice: {
    bg:"#071a26",
    grid:"#12364b",
    food:"#dff8ff"
  }
};

function reset(){
  snake = [
    {x:9,y:9},
    {x:8,y:9},
    {x:7,y:9}
  ];

  dir = {x:1,y:0};
  nextDir = {x:1,y:0};

  score = 0;
  level = 1;

  document.getElementById("score").textContent = score;
  document.getElementById("level").textContent = level;

  spawnFood();
  draw();
}

function spawnFood(){
  do{
    food = {
      x:Math.floor(Math.random()*SIZE),
      y:Math.floor(Math.random()*SIZE)
    };
  }while(snake.some(p => p.x===food.x && p.y===food.y));
}

function roundedRect(x,y,w,h,r){
  ctx.beginPath();
  ctx.roundRect(x,y,w,h,r);
}

function draw(){
  const theme = maps[map];

  ctx.fillStyle = theme.bg;
  ctx.fillRect(0,0,canvas.width,canvas.height);

  ctx.strokeStyle = theme.grid;
  ctx.lineWidth = 1;

  for(let i=0;i<=SIZE;i++){
    ctx.beginPath();
    ctx.moveTo(i*CELL,0);
    ctx.lineTo(i*CELL,canvas.height);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0,i*CELL);
    ctx.lineTo(canvas.width,i*CELL);
    ctx.stroke();
  }

  ctx.shadowBlur = 18;
  ctx.shadowColor = theme.food;
  ctx.fillStyle = theme.food;

  ctx.beginPath();
  ctx.arc(
    food.x*CELL+CELL/2,
    food.y*CELL+CELL/2,
    CELL*.28,
    0,
    Math.PI*2
  );
  ctx.fill();

  ctx.shadowBlur = 10;
  ctx.shadowColor = skin;

  snake.forEach((p,i)=>{
    ctx.fillStyle = i===0 ? "#ffffff" : skin;

    roundedRect(
      p.x*CELL+2,
      p.y*CELL+2,
      CELL-4,
      CELL-4,
      6
    );

    ctx.fill();
  });

  ctx.shadowBlur = 0;
}

function step(){
  dir = nextDir;

  const head = {
    x:snake[0].x + dir.x,
    y:snake[0].y + dir.y
  };

  if(
    head.x < 0 ||
    head.y < 0 ||
    head.x >= SIZE ||
    head.y >= SIZE ||
    snake.some(p=>p.x===head.x && p.y===head.y)
  ){
    gameOver();
    return;
  }

  snake.unshift(head);

  if(head.x===food.x && head.y===food.y){
    score++;

    level = Math.floor(score/5)+1;

    document.getElementById("score").textContent = score;
    document.getElementById("level").textContent = level;

    if(score > best){
      best = score;
      localStorage.setItem("nova_best",best);
      document.getElementById("best").textContent = best;
    }

    spawnFood();

    if(score % 5 === 0){
      startTimer();
    }

  }else{
    snake.pop();
  }

  draw();
}

function startTimer(){
  clearInterval(timer);

  const speed = Math.max(70,150-(level-1)*10);
  timer = setInterval(step,speed);
}

function start(){
  reset();
  playing = true;
  document.getElementById("play").textContent = "↻ НАЧАТЬ ЗАНОВО";
  startTimer();
}

function gameOver(){
  clearInterval(timer);
  playing = false;

  draw();

  ctx.fillStyle = "#000a";
  ctx.fillRect(0,0,canvas.width,canvas.height);

  ctx.fillStyle = "white";
  ctx.textAlign = "center";
  ctx.font = "bold 30px Arial";
  ctx.fillText("ИГРА ОКОНЧЕНА",canvas.width/2,160);

  ctx.font = "18px Arial";
  ctx.fillText("Счёт: "+score,canvas.width/2,195);
}

function changeDirection(name){
  if(!playing) return;

  if(name==="up" && dir.y!==1)
    nextDir={x:0,y:-1};

  if(name==="down" && dir.y!==-1)
    nextDir={x:0,y:1};

  if(name==="left" && dir.x!==1)
    nextDir={x:-1,y:0};

  if(name==="right" && dir.x!==-1)
    nextDir={x:1,y:0};
}

document.querySelectorAll(".ctrl").forEach(btn=>{
  btn.addEventListener("click",()=>{
    changeDirection(btn.dataset.dir);
  });
});

document.getElementById("play").onclick=start;

document.querySelectorAll("#maps .option").forEach(btn=>{
  btn.onclick=()=>{
    document.querySelectorAll("#maps .option")
      .forEach(x=>x.classList.remove("active"));

    btn.classList.add("active");
    map=btn.dataset.map;
    draw();
  };
});

document.querySelectorAll("#skins .option").forEach(btn=>{
  btn.onclick=()=>{
    document.querySelectorAll("#skins .option")
      .forEach(x=>x.classList.remove("active"));

    btn.classList.add("active");
    skin=btn.dataset.skin;
    draw();
  };
});

document.addEventListener("keydown",e=>{
  const keys={
    ArrowUp:"up",
    ArrowDown:"down",
    ArrowLeft:"left",
    ArrowRight:"right"
  };

  if(keys[e.key])
    changeDirection(keys[e.key]);
});

let sx=0;
let sy=0;

canvas.addEventListener("touchstart",e=>{
  const t=e.touches[0];
  sx=t.clientX;
  sy=t.clientY;
},{passive:true});

canvas.addEventListener("touchend",e=>{
  const t=e.changedTouches[0];

  const dx=t.clientX-sx;
  const dy=t.clientY-sy;

  if(Math.abs(dx)<20 && Math.abs(dy)<20) return;

  if(Math.abs(dx)>Math.abs(dy)){
    changeDirection(dx>0 ? "right" : "left");
  }else{
    changeDirection(dy>0 ? "down" : "up");
  }
},{passive:true});

reset();
</script>

</body>
</html>`;
}

async function sendStart(chatId: number, origin: string) {
  await tg("sendMessage", {
    chat_id: chatId,
    text:
      "🐍 <b>NOVA SNAKE</b>\\n\\n" +
      "Съедай сферы, увеличивай змейку и устанавливай рекорды! 👇",
    parse_mode: "HTML",
    reply_markup: {
      inline_keyboard: [[
        {
          text: "🐍 Играть в NOVA SNAKE",
          web_app: {
            url: origin + "/game"
          }
        }
      ]]
    }
  });
}

Deno.serve(async (req) => {
  const url = new URL(req.url);

  if (req.method === "GET" && url.pathname === "/game") {
    return new Response(gameHtml(), {
      headers: {
        "content-type": "text/html; charset=utf-8"
      }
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
      await sendStart(
        update.message.chat.id,
        url.origin
      );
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
