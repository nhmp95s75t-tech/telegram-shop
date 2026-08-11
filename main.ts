// Nova Play — single-file Deno Telegram Mini App demo
// Run: deno run --allow-net --allow-env --unstable-kv nova_play_demo.ts
//
// ENV:
// BOT_TOKEN=123456:ABC...          Telegram bot token (for Mini App initData verification)
// ADMIN_KEY=change-me             Secret key for admin panel/API
// DEMO_MODE=true                 true = demo top-ups; false = disables mock top-up
//
// IMPORTANT:
// - Telegram Stars purchased through a bot are not implemented here as a cash-out gambling flow.
// - This demo separates PAID CREDITS (non-withdrawable) from PRIZE POINTS.
// - Prize requests are manual admin requests only. There is NO automatic transfer of money/Telegram Stars.

const kv = await Deno.openKv();

const BOT_TOKEN = Deno.env.get("BOT_TOKEN") ?? "";
const ADMIN_KEY = Deno.env.get("ADMIN_KEY") ?? "change-me";
const DEMO_MODE = (Deno.env.get("DEMO_MODE") ?? "true") === "true";

type User = {
  id: number;
  username?: string;
  firstName?: string;
  paidCredits: number;
  prizePoints: number;
  xp: number;
  level: number;
  createdAt: string;
  lastSeenAt: string;
};

type PrizeRequest = {
  id: string;
  userId: number;
  username?: string;
  amount: number;
  destination: string;
  status: "pending" | "approved" | "rejected" | "paid-demo";
  createdAt: string;
  updatedAt: string;
  adminNote?: string;
};

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "access-control-allow-origin": "*",
      "access-control-allow-headers": "content-type,x-admin-key,x-telegram-init-data",
      "access-control-allow-methods": "GET,POST,OPTIONS",
    },
  });
}

function html(body: string) {
  return new Response(body, {
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}

function b64(bytes: Uint8Array) {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s);
}

async function hmacSha256(key: Uint8Array, data: string) {
  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    key,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return new Uint8Array(await crypto.subtle.sign("HMAC", cryptoKey, new TextEncoder().encode(data)));
}

function hex(bytes: Uint8Array) {
  return [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
}

// Telegram Mini App initData validation:
// secret_key = HMAC_SHA256("WebAppData", bot_token)
// hash = HMAC_SHA256(secret_key, data_check_string)
async function verifyTelegramInitData(initData: string) {
  if (!BOT_TOKEN) return { ok: false as const, error: "BOT_TOKEN is not configured" };
  const p = new URLSearchParams(initData);
  const receivedHash = p.get("hash") ?? "";
  if (!receivedHash) return { ok: false as const, error: "Missing hash" };

  p.delete("hash");
  const pairs: string[] = [];
  for (const [k, v] of [...p.entries()].sort(([a], [b]) => a.localeCompare(b))) {
    pairs.push(`${k}=${v}`);
  }
  const dataCheckString = pairs.join("\n");

  const secret = await hmacSha256(new TextEncoder().encode("WebAppData"), BOT_TOKEN);
  const computed = hex(await hmacSha256(secret, dataCheckString));

  if (computed !== receivedHash.toLowerCase()) {
    return { ok: false as const, error: "Invalid Telegram signature" };
  }

  const authDate = Number(p.get("auth_date") ?? "0");
  if (!Number.isFinite(authDate) || Math.abs(Date.now() / 1000 - authDate) > 86400) {
    return { ok: false as const, error: "Expired initData" };
  }

  let user: any = null;
  try {
    user = JSON.parse(p.get("user") ?? "null");
  } catch {
    return { ok: false as const, error: "Invalid user payload" };
  }
  if (!user?.id) return { ok: false as const, error: "No Telegram user" };

  return { ok: true as const, user };
}

async function getSession(req: Request) {
  const initData = req.headers.get("x-telegram-init-data") ?? "";
  if (DEMO_MODE && !initData) {
    return {
      ok: true as const,
      user: { id: 999000111, username: "demo_player", first_name: "Demo" },
      demo: true,
    };
  }
  const verified = await verifyTelegramInitData(initData);
  if (!verified.ok) return verified;
  return { ...verified, demo: false };
}

async function getOrCreateUser(tg: any): Promise<User> {
  const key = ["users", Number(tg.id)];
  const existing = await kv.get<User>(key);
  const now = new Date().toISOString();

  if (existing.value) {
    const updated: User = {
      ...existing.value,
      username: tg.username ?? existing.value.username,
      firstName: tg.first_name ?? existing.value.firstName,
      lastSeenAt: now,
    };
    await kv.set(key, updated);
    return updated;
  }

  const user: User = {
    id: Number(tg.id),
    username: tg.username,
    firstName: tg.first_name,
    paidCredits: 0,
    prizePoints: 1000, // welcome bonus
    xp: 0,
    level: 1,
    createdAt: now,
    lastSeenAt: now,
  };
  await kv.set(key, user);
  return user;
}

async function saveUser(user: User) {
  await kv.set(["users", user.id], user);
}

function requireAdmin(req: Request) {
  return req.headers.get("x-admin-key") === ADMIN_KEY;
}

function randomInt(min: number, max: number) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

// Free-play reward logic. Does not consume paid credits.
function playGame(game: string) {
  switch (game) {
    case "snake": {
      const score = randomInt(6, 45);
      const reward = Math.min(450, score * 10);
      return { title: "Snake Arena", score, reward, text: `Съедено шариков: ${score}` };
    }
    case "wheel": {
      const rewards = [0, 20, 50, 100, 150, 250, 500];
      const reward = rewards[randomInt(0, rewards.length - 1)];
      return { title: "Колесо", score: reward, reward, text: reward ? `Приз: ${reward} ⭐` : "В этот раз без приза" };
    }
    case "tap": {
      const score = randomInt(15, 120);
      const reward = Math.floor(score / 3);
      return { title: "Tap Rush", score, reward, text: `Тапов: ${score}` };
    }
    case "memory": {
      const moves = randomInt(8, 26);
      const reward = Math.max(10, 130 - moves * 4);
      return { title: "Memory", score: moves, reward, text: `Ходов: ${moves}` };
    }
    default:
      return null;
  }
}

const APP = String.raw`<!doctype html>
<html lang="ru">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover,user-scalable=no">
<title>Nova Play</title>
<script src="https://telegram.org/js/telegram-web-app.js"></script>
<style>
:root{--bg:#08111f;--card:#101c2e;--card2:#13233a;--text:#f6f8ff;--muted:#96a4b9;--accent:#6f6bff;--accent2:#ae61ff;--good:#33d17a;--bad:#ff5c72;--line:#26364d}
*{box-sizing:border-box}body{margin:0;background:radial-gradient(circle at 20% 0,#18264a 0,#08111f 38%);color:var(--text);font:15px/1.35 system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;min-height:100vh}
button,input{font:inherit}.wrap{max-width:680px;margin:auto;padding:14px 14px 88px}.top{display:flex;align-items:center;justify-content:space-between;gap:10px}.brand{font-weight:900;font-size:22px;letter-spacing:.3px}.brand span{color:#9e79ff}.avatar{width:42px;height:42px;border-radius:50%;display:grid;place-items:center;background:linear-gradient(135deg,var(--accent),var(--accent2));font-weight:900}
.balance{margin:15px 0;padding:18px;border:1px solid var(--line);border-radius:22px;background:linear-gradient(135deg,#142642,#0e1a2d);box-shadow:0 15px 45px #0005}.balance h2{margin:0 0 5px;font-size:13px;color:var(--muted);font-weight:650}.num{font-size:32px;font-weight:900}.sub{font-size:12px;color:var(--muted);margin-top:6px}.actions{display:grid;grid-template-columns:1fr 1fr;gap:9px;margin-top:14px}.btn{border:0;border-radius:14px;padding:12px 13px;color:white;font-weight:800;background:linear-gradient(135deg,var(--accent),var(--accent2));cursor:pointer}.btn.secondary{background:#172943;border:1px solid var(--line)}.btn.good{background:#16663d}.btn.bad{background:#642536}.section-title{margin:21px 2px 9px;font-size:18px;font-weight:900}.games{display:grid;grid-template-columns:1fr 1fr;gap:11px}.game{position:relative;overflow:hidden;min-height:148px;border:1px solid var(--line);border-radius:20px;background:linear-gradient(145deg,#142642,#101a2c);padding:15px;cursor:pointer}.game .emoji{font-size:42px;filter:drop-shadow(0 6px 14px #0008)}.game h3{margin:10px 0 2px;font-size:17px}.game p{margin:0;color:var(--muted);font-size:12px}.tag{position:absolute;right:9px;top:9px;padding:4px 8px;border-radius:999px;background:#ffffff12;border:1px solid #ffffff1a;color:#c8d3e4;font-size:10px}.panel{background:var(--card);border:1px solid var(--line);border-radius:20px;padding:15px;margin-top:12px}.row{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:9px 0;border-bottom:1px solid #ffffff0d}.row:last-child{border-bottom:0}.muted{color:var(--muted)}.small{font-size:12px}.nav{position:fixed;bottom:0;left:0;right:0;background:#0b1525eF;backdrop-filter:blur(16px);border-top:1px solid var(--line);padding:8px max(12px,env(safe-area-inset-left)) calc(8px + env(safe-area-inset-bottom));display:grid;grid-template-columns:repeat(4,1fr);z-index:30}.nav button{background:none;border:0;color:#a8b5c8;padding:5px;font-size:11px}.nav b{display:block;font-size:20px;margin-bottom:2px}.modal{position:fixed;inset:0;background:#000a;display:none;align-items:flex-end;z-index:100}.modal.open{display:flex}.sheet{width:100%;max-width:680px;margin:0 auto;background:#0d1829;border-radius:24px 24px 0 0;border:1px solid var(--line);padding:18px 16px calc(20px + env(safe-area-inset-bottom));max-height:86vh;overflow:auto}.sheet h2{margin:0 0 5px}.field{width:100%;margin:7px 0;padding:13px 14px;border-radius:13px;border:1px solid var(--line);background:#0a1321;color:white}.packs{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:12px 0}.pack{padding:15px;border-radius:15px;border:1px solid var(--line);background:#14243a;color:white;text-align:left}.pack b{display:block;font-size:18px}.notice{background:#43331566;border:1px solid #806320;border-radius:13px;padding:11px;font-size:12px;color:#f4d88c;margin:10px 0}.toast{position:fixed;left:50%;bottom:90px;transform:translateX(-50%);background:#101b2c;border:1px solid var(--line);padding:11px 15px;border-radius:999px;z-index:200;display:none;box-shadow:0 8px 30px #0008;white-space:nowrap}.toast.show{display:block}
.admin{display:none}.admin.show{display:block}
@media(min-width:600px){.modal{align-items:center}.sheet{border-radius:24px;max-height:80vh}}
</style>
</head>
<body>
<div class="wrap">
  <div class="top">
    <div><div class="brand">NOVA <span>PLAY</span></div><div class="small muted" id="hello">Telegram Mini App</div></div>
    <div class="avatar" id="avatar">N</div>
  </div>

  <div class="balance">
    <h2>ПРИЗОВОЙ БАЛАНС</h2>
    <div class="num"><span id="prize">0</span> ⭐</div>
    <div class="sub">Платные кредиты: <b id="paid">0</b> • Уровень <b id="level">1</b></div>
    <div class="actions">
      <button class="btn" onclick="openModal('topup')">Пополнить</button>
      <button class="btn secondary" onclick="openModal('withdraw')">Заявка на приз</button>
    </div>
  </div>

  <div class="section-title">Игры</div>
  <div class="games">
    <div class="game" onclick="play('snake')"><span class="tag">FREE</span><div class="emoji">🐍</div><h3>Snake Arena</h3><p>Ешь шарики, расти и получай очки.</p></div>
    <div class="game" onclick="play('wheel')"><span class="tag">DAILY</span><div class="emoji">🎡</div><h3>Колесо</h3><p>Быстрый ежедневный приз.</p></div>
    <div class="game" onclick="play('tap')"><span class="tag">SKILL</span><div class="emoji">⚡</div><h3>Tap Rush</h3><p>Набери максимум за раунд.</p></div>
    <div class="game" onclick="play('memory')"><span class="tag">SKILL</span><div class="emoji">🧠</div><h3>Memory</h3><p>Открой пары за минимум ходов.</p></div>
  </div>

  <div class="section-title">Профиль</div>
  <div class="panel">
    <div class="row"><span class="muted">Telegram</span><b id="username">—</b></div>
    <div class="row"><span class="muted">XP</span><b id="xp">0</b></div>
    <div class="row"><span class="muted">Статус</span><b>Игрок</b></div>
  </div>

  <div id="historyWrap">
    <div class="section-title">Заявки</div>
    <div class="panel" id="history"><div class="muted small">Пока нет заявок.</div></div>
  </div>

  <div id="admin" class="admin">
    <div class="section-title">Админ-панель</div>
    <div class="panel">
      <input class="field" id="adminKey" placeholder="ADMIN_KEY">
      <button class="btn" onclick="loadAdmin()">Загрузить заявки</button>
    </div>
    <div class="panel" id="adminList"><div class="muted small">Введите ключ.</div></div>
  </div>
</div>

<div class="nav">
  <button onclick="scrollTo({top:0,behavior:'smooth'})"><b>🏠</b>Главная</button>
  <button onclick="document.querySelector('.games').scrollIntoView({behavior:'smooth'})"><b>🎮</b>Игры</button>
  <button onclick="openModal('withdraw')"><b>🎁</b>Призы</button>
  <button onclick="toggleAdmin()"><b>⚙️</b>Админ</button>
</div>

<div class="modal" id="topupModal" onclick="backdrop(event,'topup')">
  <div class="sheet">
    <h2>Пополнение</h2>
    <div class="muted small">Платные кредиты используются для цифровых функций и не выводятся.</div>
    <div class="packs">
      <button class="pack" onclick="mockTopup(100)"><b>100 ⭐</b><span class="muted small">Demo credits</span></button>
      <button class="pack" onclick="mockTopup(500)"><b>500 ⭐</b><span class="muted small">Demo credits</span></button>
      <button class="pack" onclick="mockTopup(1000)"><b>1 000 ⭐</b><span class="muted small">Demo credits</span></button>
      <button class="pack" onclick="mockTopup(5000)"><b>5 000 ⭐</b><span class="muted small">Demo credits</span></button>
    </div>
    <div class="notice">Сейчас это тестовое пополнение. Реальные платежи и автоматический денежный/Star cash-out в этот файл не подключены.</div>
    <button class="btn secondary" style="width:100%" onclick="closeModal('topup')">Закрыть</button>
  </div>
</div>

<div class="modal" id="withdrawModal" onclick="backdrop(event,'withdraw')">
  <div class="sheet">
    <h2>Заявка на приз</h2>
    <div class="muted small">Заявка попадёт администратору. Автоматического перевода нет.</div>
    <input class="field" id="wAmount" type="number" inputmode="numeric" placeholder="Количество Prize Points">
    <input class="field" id="wDest" placeholder="@username или описание аккаунта">
    <div class="notice">Доступны только призовые очки, полученные в бесплатных игровых режимах. Платные кредиты не выводятся.</div>
    <button class="btn good" style="width:100%;margin:5px 0" onclick="withdraw()">Отправить заявку</button>
    <button class="btn secondary" style="width:100%" onclick="closeModal('withdraw')">Отмена</button>
  </div>
</div>

<div class="toast" id="toast"></div>

<script>
const tg = window.Telegram?.WebApp;
if(tg){ tg.ready(); tg.expand(); }
const initData = tg?.initData || "";
let state = null;

const H = () => ({ "content-type":"application/json", "x-telegram-init-data":initData });

function toast(t){
  const e=document.getElementById("toast"); e.textContent=t; e.classList.add("show");
  setTimeout(()=>e.classList.remove("show"),2200);
}
function openModal(n){ document.getElementById(n+"Modal").classList.add("open"); }
function closeModal(n){ document.getElementById(n+"Modal").classList.remove("open"); }
function backdrop(e,n){ if(e.target.id===n+"Modal") closeModal(n); }
function toggleAdmin(){ document.getElementById("admin").classList.toggle("show"); document.getElementById("admin").scrollIntoView({behavior:"smooth"}); }

async function api(path, options={}){
  const r=await fetch(path,{...options,headers:{...H(),...(options.headers||{})}});
  const j=await r.json();
  if(!r.ok) throw new Error(j.error||"Ошибка");
  return j;
}
function render(){
  if(!state) return;
  document.getElementById("prize").textContent=state.user.prizePoints.toLocaleString("ru-RU");
  document.getElementById("paid").textContent=state.user.paidCredits.toLocaleString("ru-RU");
  document.getElementById("level").textContent=state.user.level;
  document.getElementById("xp").textContent=state.user.xp;
  const uname=state.user.username ? "@"+state.user.username : "ID "+state.user.id;
  document.getElementById("username").textContent=uname;
  document.getElementById("hello").textContent="Привет, "+(state.user.firstName||state.user.username||"игрок");
  document.getElementById("avatar").textContent=(state.user.firstName||state.user.username||"N")[0].toUpperCase();
  renderHistory(state.requests||[]);
}
function renderHistory(list){
  const el=document.getElementById("history");
  if(!list.length){ el.innerHTML='<div class="muted small">Пока нет заявок.</div>'; return; }
  el.innerHTML=list.map(x=>'<div class="row"><div><b>'+x.amount.toLocaleString("ru-RU")+' ⭐</b><div class="small muted">'+escapeHtml(x.destination)+' • '+new Date(x.createdAt).toLocaleString("ru-RU")+'</div></div><b>'+statusName(x.status)+'</b></div>').join("");
}
function statusName(s){ return ({pending:"⏳ На обработке",approved:"✅ Одобрено",rejected:"❌ Отклонено","paid-demo":"🎁 Выдано (demo)"})[s]||s; }
function escapeHtml(s){ return String(s).replace(/[&<>"']/g,m=>({"&":"&amp;","<":"&lt;",">":"&gt;","\\"":"&quot;","'":"&#039;"}[m])); }

async function refresh(){
  try{ state=await api("/api/me"); render(); }
  catch(e){ toast(e.message); }
}
async function play(game){
  try{
    const r=await api("/api/play",{method:"POST",body:JSON.stringify({game})});
    state.user=r.user; render();
    tg?.HapticFeedback?.notificationOccurred("success");
    toast(r.result.text+" • +"+r.result.reward+" ⭐");
  }catch(e){toast(e.message)}
}
async function mockTopup(amount){
  try{
    const r=await api("/api/mock-topup",{method:"POST",body:JSON.stringify({amount})});
    state.user=r.user; render(); closeModal("topup"); toast("Начислено "+amount+" demo-кредитов");
  }catch(e){toast(e.message)}
}
async function withdraw(){
  const amount=Number(document.getElementById("wAmount").value);
  const destination=document.getElementById("wDest").value.trim();
  if(!amount||amount<100) return toast("Минимум 100 Prize Points");
  if(destination.length<2) return toast("Укажите аккаунт");
  try{
    await api("/api/prize-request",{method:"POST",body:JSON.stringify({amount,destination})});
    document.getElementById("wAmount").value="";
    closeModal("withdraw");
    await refresh();
    toast("Заявка отправлена");
  }catch(e){toast(e.message)}
}
async function loadAdmin(){
  const key=document.getElementById("adminKey").value;
  try{
    const data=await api("/api/admin/requests",{headers:{"x-admin-key":key}});
    const el=document.getElementById("adminList");
    if(!data.requests.length){ el.innerHTML='<div class="muted small">Заявок нет.</div>';return;}
    el.innerHTML=data.requests.map(x=>'<div style="padding:12px 0;border-bottom:1px solid #ffffff0d"><b>#'+x.id.slice(0,8)+' • '+x.amount.toLocaleString("ru-RU")+' ⭐</b><div class="small muted">User '+x.userId+(x.username?" @"+x.username:"")+' → '+escapeHtml(x.destination)+'</div><div class="small" style="margin:6px 0">'+statusName(x.status)+'</div><div style="display:flex;gap:6px"><button class="btn good" onclick="adminStatus(\\''+x.id+'\\',\\'approved\\')">Одобрить</button><button class="btn secondary" onclick="adminStatus(\\''+x.id+'\\',\\'paid-demo\\')">Выдано</button><button class="btn bad" onclick="adminStatus(\\''+x.id+'\\',\\'rejected\\')">Отклонить</button></div></div>').join("");
  }catch(e){toast(e.message)}
}
async function adminStatus(id,status){
  const key=document.getElementById("adminKey").value;
  try{
    await api("/api/admin/status",{method:"POST",headers:{"x-admin-key":key},body:JSON.stringify({id,status})});
    await loadAdmin(); await refresh(); toast("Статус обновлён");
  }catch(e){toast(e.message)}
}
refresh();
</script>
</body>
</html>`;

Deno.serve(async (req) => {
  try {
    if (req.method === "OPTIONS") return json({ ok: true });

    const url = new URL(req.url);

    if (url.pathname === "/" && req.method === "GET") return html(APP);

    if (url.pathname === "/health") return json({ ok: true, demo: DEMO_MODE });

    if (url.pathname === "/api/me" && req.method === "GET") {
      const s = await getSession(req);
      if (!s.ok) return json({ error: s.error }, 401);
      const user = await getOrCreateUser(s.user);

      const requests: PrizeRequest[] = [];
      for await (const e of kv.list<PrizeRequest>({ prefix: ["requestsByUser", user.id] }, { limit: 30, reverse: true })) {
        if (e.value) requests.push(e.value);
      }
      return json({ user, requests, demo: !!s.demo });
    }

    if (url.pathname === "/api/play" && req.method === "POST") {
      const s = await getSession(req);
      if (!s.ok) return json({ error: s.error }, 401);
      const user = await getOrCreateUser(s.user);
      const body = await req.json().catch(() => ({}));
      const result = playGame(String(body.game ?? ""));
      if (!result) return json({ error: "Неизвестная игра" }, 400);

      // Prize Points are generated only from free-play modes in this demo.
      user.prizePoints += result.reward;
      user.xp += Math.max(5, Math.floor(result.reward / 5));
      user.level = Math.max(1, Math.floor(user.xp / 500) + 1);
      await saveUser(user);

      await kv.set(["gameLog", user.id, crypto.randomUUID()], {
        at: new Date().toISOString(),
        game: body.game,
        reward: result.reward,
      });

      return json({ user, result });
    }

    if (url.pathname === "/api/mock-topup" && req.method === "POST") {
      if (!DEMO_MODE) return json({ error: "Demo top-up отключён" }, 403);
      const s = await getSession(req);
      if (!s.ok) return json({ error: s.error }, 401);
      const user = await getOrCreateUser(s.user);
      const body = await req.json().catch(() => ({}));
      const amount = Number(body.amount);
      if (![100, 500, 1000, 5000].includes(amount)) return json({ error: "Недоступный пакет" }, 400);

      user.paidCredits += amount;
      await saveUser(user);

      await kv.set(["topupLog", user.id, crypto.randomUUID()], {
        at: new Date().toISOString(),
        amount,
        mode: "demo",
      });

      return json({ user });
    }

    if (url.pathname === "/api/prize-request" && req.method === "POST") {
      const s = await getSession(req);
      if (!s.ok) return json({ error: s.error }, 401);
      const user = await getOrCreateUser(s.user);
      const body = await req.json().catch(() => ({}));

      const amount = Math.floor(Number(body.amount));
      const destination = String(body.destination ?? "").trim();

      if (!Number.isFinite(amount) || amount < 100) return json({ error: "Минимум 100 Prize Points" }, 400);
      if (amount > user.prizePoints) return json({ error: "Недостаточно Prize Points" }, 400);
      if (destination.length < 2 || destination.length > 100) return json({ error: "Проверьте аккаунт назначения" }, 400);

      // Deduct and lock points while request is pending.
      user.prizePoints -= amount;
      await saveUser(user);

      const now = new Date().toISOString();
      const item: PrizeRequest = {
        id: crypto.randomUUID(),
        userId: user.id,
        username: user.username,
        amount,
        destination,
        status: "pending",
        createdAt: now,
        updatedAt: now,
      };

      await kv.atomic()
        .set(["requests", item.id], item)
        .set(["requestsByUser", user.id, item.id], item)
        .commit();

      return json({ ok: true, request: item });
    }

    if (url.pathname === "/api/admin/requests" && req.method === "GET") {
      if (!requireAdmin(req)) return json({ error: "Неверный ADMIN_KEY" }, 401);
      const requests: PrizeRequest[] = [];
      for await (const e of kv.list<PrizeRequest>({ prefix: ["requests"] }, { limit: 100, reverse: true })) {
        if (e.value) requests.push(e.value);
      }
      requests.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      return json({ requests });
    }

    if (url.pathname === "/api/admin/status" && req.method === "POST") {
      if (!requireAdmin(req)) return json({ error: "Неверный ADMIN_KEY" }, 401);
      const body = await req.json().catch(() => ({}));
      const id = String(body.id ?? "");
      const status = String(body.status ?? "") as PrizeRequest["status"];
      if (!["approved", "rejected", "paid-demo"].includes(status)) return json({ error: "Неверный статус" }, 400);

      const found = await kv.get<PrizeRequest>(["requests", id]);
      if (!found.value) return json({ error: "Заявка не найдена" }, 404);

      const old = found.value;
      const updated: PrizeRequest = { ...old, status, updatedAt: new Date().toISOString() };

      // If admin rejects a pending/approved request, return Prize Points to the user.
      if (status === "rejected" && old.status !== "rejected" && old.status !== "paid-demo") {
        const u = await kv.get<User>(["users", old.userId]);
        if (u.value) {
          u.value.prizePoints += old.amount;
          await saveUser(u.value);
        }
      }

      await kv.atomic()
        .set(["requests", id], updated)
        .set(["requestsByUser", old.userId, id], updated)
        .commit();

      return json({ ok: true, request: updated });
    }

    return json({ error: "Not found" }, 404);
  } catch (err) {
    console.error(err);
    return json({ error: "Server error", detail: String(err?.message ?? err) }, 500);
  }
});
