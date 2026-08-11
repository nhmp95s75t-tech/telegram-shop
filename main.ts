const TOKEN = Deno.env.get("BOT_TOKEN");
if (!TOKEN) throw new Error("BOT_TOKEN не найден");

const API = `https://api.telegram.org/bot${TOKEN}`;

type TgResult = { ok: boolean; result?: unknown; description?: string };
type Pack = {
  title: string;
  description: string;
  stars: number;
  coins: number;
  skin?: string;
};

const PACKS: Record<string, Pack> = {
  coins1000: {
    title: "1 000 NOVA Coins",
    description: "1 000 игровых монет для NOVA SNAKE",
    stars: 25,
    coins: 1000,
  },
  coins5000: {
    title: "5 000 NOVA Coins",
    description: "5 000 игровых монет для NOVA SNAKE",
    stars: 99,
    coins: 5000,
  },
  royal: {
    title: "Royal Pack",
    description: "Эксклюзивный Royal-скин и 3 000 NOVA Coins",
    stars: 149,
    coins: 3000,
    skin: "royal",
  },
};

async function tg(method: string, body: Record<string, unknown>): Promise<TgResult> {
  const response = await fetch(`${API}/${method}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  return await response.json();
}

let kvPromise: Promise<Deno.Kv | null> | null = null;

async function getKv(): Promise<Deno.Kv | null> {
  if (!kvPromise) {
    kvPromise = (async () => {
      try {
        return await Deno.openKv();
      } catch (error) {
        console.error("Deno KV не подключён:", error);
        return null;
      }
    })();
  }
  return await kvPromise;
}

async function hmacSha256(key: Uint8Array, data: string): Promise<Uint8Array> {
  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    key,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return new Uint8Array(await crypto.subtle.sign("HMAC", cryptoKey, new TextEncoder().encode(data)));
}

function bytesToHex(bytes: Uint8Array): string {
  return [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function verifyInitData(initData: string): Promise<{ id: number; first_name?: string; username?: string } | null> {
  try {
    const params = new URLSearchParams(initData);
    const hash = params.get("hash");
    if (!hash) return null;

    const authDate = Number(params.get("auth_date") || "0");
    if (!authDate || Math.abs(Date.now() / 1000 - authDate) > 86400) return null;

    const rows: string[] = [];
    for (const [key, value] of params.entries()) {
      if (key !== "hash") rows.push(`${key}=${value}`);
    }
    rows.sort();
    const dataCheckString = rows.join("\n");

    const secretKey = await hmacSha256(new TextEncoder().encode("WebAppData"), TOKEN);
    const calculated = bytesToHex(await hmacSha256(secretKey, dataCheckString));
    if (calculated !== hash) return null;

    const userRaw = params.get("user");
    if (!userRaw) return null;
    const user = JSON.parse(userRaw);
    if (!user?.id) return null;
    return user;
  } catch {
    return null;
  }
}

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}

async function createInvoice(req: Request) {
  const kv = await getKv();
  if (!kv) {
    return json({
      ok: false,
      error: "Для доната нужно один раз подключить Deno KV к приложению.",
    }, 503);
  }

  const body = await req.json().catch(() => null);
  const packId = String(body?.packId || "");
  const pack = PACKS[packId];
  if (!pack) return json({ ok: false, error: "Неизвестный товар" }, 400);

  const user = await verifyInitData(String(body?.initData || ""));
  if (!user) {
    return json({
      ok: false,
      error: "Покупки Telegram Stars работают только внутри Telegram Mini App.",
    }, 401);
  }

  const purchaseId = crypto.randomUUID();
  const payload = `nova|${purchaseId}|${user.id}|${packId}`;

  await kv.set(["purchase", purchaseId], {
    uid: user.id,
    packId,
    status: "pending",
    createdAt: Date.now(),
  }, { expireIn: 1000 * 60 * 60 * 24 * 7 });

  const invoice = await tg("createInvoiceLink", {
    title: pack.title,
    description: pack.description,
    payload,
    currency: "XTR",
    prices: [{ label: pack.title, amount: pack.stars }],
  });

  if (!invoice.ok || typeof invoice.result !== "string") {
    console.error("createInvoiceLink:", invoice);
    return json({ ok: false, error: invoice.description || "Не удалось создать оплату" }, 500);
  }

  return json({ ok: true, url: invoice.result, purchaseId });
}

async function paidProfile(req: Request) {
  const kv = await getKv();
  if (!kv) return json({ ok: true, paidCoinsTotal: 0, skins: [], database: false });

  const body = await req.json().catch(() => null);
  const user = await verifyInitData(String(body?.initData || ""));
  if (!user) return json({ ok: false, error: "Telegram user не подтверждён" }, 401);

  const entry = await kv.get<{ paidCoinsTotal?: number; skins?: string[] }>(["user", user.id]);
  return json({
    ok: true,
    paidCoinsTotal: entry.value?.paidCoinsTotal || 0,
    skins: entry.value?.skins || [],
    database: true,
  });
}

async function purchaseStatus(req: Request) {
  const kv = await getKv();
  if (!kv) return json({ ok: false, error: "Deno KV не подключён" }, 503);

  const body = await req.json().catch(() => null);
  const user = await verifyInitData(String(body?.initData || ""));
  if (!user) return json({ ok: false, error: "Telegram user не подтверждён" }, 401);

  const purchaseId = String(body?.purchaseId || "");
  const entry = await kv.get<{ uid: number; status: string }>(["purchase", purchaseId]);
  if (!entry.value || entry.value.uid !== user.id) return json({ ok: false, error: "Покупка не найдена" }, 404);

  return json({ ok: true, status: entry.value.status });
}

async function processSuccessfulPayment(message: any) {
  const payment = message?.successful_payment;
  if (!payment || payment.currency !== "XTR") return;

  const parts = String(payment.invoice_payload || "").split("|");
  if (parts.length !== 4 || parts[0] !== "nova") return;

  const [, purchaseId, uidRaw, packId] = parts;
  const uid = Number(uidRaw);
  const pack = PACKS[packId];
  if (!uid || !pack) return;

  const kv = await getKv();
  if (!kv) {
    console.error("Оплата получена, но KV не подключён.");
    return;
  }

  const purchaseEntry = await kv.get<any>(["purchase", purchaseId]);
  if (!purchaseEntry.value || purchaseEntry.value.uid !== uid || purchaseEntry.value.packId !== packId) return;
  if (purchaseEntry.value.status === "paid") return;

  const userEntry = await kv.get<any>(["user", uid]);
  const current = userEntry.value || { paidCoinsTotal: 0, skins: [] };
  const skins: string[] = Array.isArray(current.skins) ? [...current.skins] : [];
  if (pack.skin && !skins.includes(pack.skin)) skins.push(pack.skin);

  const updatedUser = {
    paidCoinsTotal: Number(current.paidCoinsTotal || 0) + pack.coins,
    skins,
    updatedAt: Date.now(),
  };

  const updatedPurchase = {
    ...purchaseEntry.value,
    status: "paid",
    paidAt: Date.now(),
    chargeId: payment.telegram_payment_charge_id,
  };

  const atomic = kv.atomic().check(purchaseEntry).set(["purchase", purchaseId], updatedPurchase).set(["user", uid], updatedUser);
  if (userEntry.versionstamp) atomic.check(userEntry);
  const result = await atomic.commit();
  if (!result.ok) {
    console.error("Не удалось сохранить покупку", purchaseId);
    return;
  }

  await tg("sendMessage", {
    chat_id: uid,
    text: `✅ Оплата получена!\n\n${pack.title} добавлен в NOVA SNAKE.`,
  });
}

function gameHtml() {
  return `<!doctype html>
<html lang="ru">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover">
<title>NOVA SNAKE</title>
<script src="https://telegram.org/js/telegram-web-app.js"></script>
<style>
*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
html,body{margin:0;width:100%;height:100%;overflow:hidden;background:#07142d;color:#fff;font-family:Arial,sans-serif}
button,input{font:inherit}
button{cursor:pointer}
.screen{position:fixed;inset:0}
#menu{overflow:auto;padding:calc(12px + env(safe-area-inset-top)) 16px calc(22px + env(safe-area-inset-bottom));
background:
radial-gradient(circle at 50% -10%,#1d78c8 0,#174b89 30%,transparent 55%),
linear-gradient(180deg,#154d86,#0a2e5b 58%,#071d3d)}
.menuCard{width:min(96vw,900px);min-height:calc(100vh - 30px);margin:auto;display:flex;flex-direction:column}
.topbar{display:flex;align-items:center;justify-content:space-between;gap:10px}
.profileBox,.currencyBox{background:rgba(3,17,40,.62);border:2px solid #4aa2e5;border-radius:18px;padding:10px 14px;box-shadow:inset 0 0 0 2px rgba(255,255,255,.07)}
.profileBox{display:flex;align-items:center;gap:10px;min-width:180px}
.avatar{width:48px;height:48px;border-radius:16px;background:linear-gradient(#ffe25a,#ff9e24);display:grid;place-items:center;font-size:30px}
.profileText small{display:block;color:#b8d8f4}.profileText b{font-size:18px}
.currencyBox{font-size:18px;font-weight:900;color:#ffd74d}
.logo{text-align:center;margin:12px 0 8px;font-weight:1000;font-size:clamp(34px,7vw,62px);letter-spacing:2px;color:#ffdd37;text-shadow:0 5px 0 #a55200,0 9px 18px #001a3c}
.logo span{display:block;color:#51d9ff;font-size:.68em;text-shadow:0 4px 0 #075a9d}
.center{flex:1;display:flex;align-items:center;justify-content:center;flex-direction:column;gap:12px}
.previewWorm{width:220px;height:78px;position:relative}
.seg{position:absolute;width:55px;height:55px;border-radius:50%;background:#fff;box-shadow:0 6px 14px #001a3c66}
.seg:nth-child(1){left:30px;top:12px}.seg:nth-child(2){left:65px;top:14px}.seg:nth-child(3){left:100px;top:15px}.seg:nth-child(4){left:135px;top:14px}
.head{position:absolute;left:155px;top:7px;width:66px;height:66px;border-radius:50%;background:#fff;display:grid;place-items:center;font-size:31px;box-shadow:0 6px 14px #001a3c66}
.battle{width:min(84vw,440px);border:5px solid #ffc52f;border-radius:24px;padding:18px;background:linear-gradient(#65df47,#00a718);color:#fff;font-size:clamp(30px,7vw,54px);font-weight:1000;text-shadow:0 3px 0 #176208;box-shadow:0 9px 0 #8e5b00,0 18px 28px #00152d66}
.quick{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;width:min(92vw,650px);margin-top:16px}
.iconBtn{min-height:75px;border:3px solid #63b8f0;border-radius:17px;background:linear-gradient(#45a3e6,#1266af);color:#fff;font-size:25px;font-weight:900;box-shadow:0 5px 0 #06447c}
.iconBtn small{display:block;font-size:10px;margin-top:5px}
.levelbar{width:min(92vw,650px);display:flex;align-items:center;gap:9px;margin-top:4px}
.levelTrack{height:15px;flex:1;background:#071b3b;border:2px solid #4d9edb;border-radius:99px;overflow:hidden}
.levelFill{height:100%;background:linear-gradient(90deg,#ffdc33,#ff8c24);width:0}
.levelTxt{font-weight:900;color:#ffe35d}

.modal{display:none;position:fixed;z-index:40;inset:0;background:#183d87;padding:calc(12px + env(safe-area-inset-top)) 12px calc(14px + env(safe-area-inset-bottom));overflow:auto}
.modal.show{display:block}
.modalInner{width:min(100%,1050px);margin:auto}
.modalHead{display:flex;align-items:center;justify-content:space-between;margin-bottom:12px}
.modalHead h2{margin:0;font-size:clamp(28px,6vw,52px);color:#fff73c;text-shadow:0 3px 0 #745b00}
.close{width:58px;height:58px;border:4px solid #ffc242;border-radius:16px;background:linear-gradient(#ffbd43,#ef7200);color:#fff;font-size:30px;font-weight:1000}
.tabs{display:flex;gap:6px;overflow-x:auto;padding-bottom:7px}
.tab{min-width:90px;border:2px solid #5ea6de;border-radius:12px 12px 0 0;background:#276bb2;color:#fff;padding:10px;font-weight:900}
.tab.active{background:#4a8cd4;color:#fff63a}
.panel{background:#4a82c9;border-top:2px solid #73b3ed;border-radius:0 0 18px 18px;padding:16px;min-height:360px}
.tabPage{display:none}.tabPage.active{display:block}
.optionGrid{display:grid;grid-template-columns:repeat(auto-fit,minmax(115px,1fr));gap:12px}
.tile{border:3px solid #7fbaf0;border-radius:17px;background:#2f73bd;color:#fff;padding:10px;min-height:115px;position:relative}
.tile.active{outline:5px solid #72ff4f}
.tile.locked{opacity:.78}
.dot{width:55px;height:55px;border-radius:50%;margin:auto;border:4px solid #ffffff88}
.price{display:block;color:#ffe45e;font-size:12px;font-weight:900;margin-top:6px}
.foodDemo{font-size:48px;display:block;margin:5px auto}
.settingRow{display:flex;align-items:center;justify-content:space-between;gap:12px;border-bottom:1px solid #75a9e0;padding:16px 4px;font-size:20px;font-weight:900}
.toggle{width:64px;height:34px;border-radius:99px;border:2px solid #abd2f5;background:#173e71;position:relative}
.toggle.on{background:#19b956}.toggle:after{content:"";position:absolute;width:26px;height:26px;left:3px;top:2px;border-radius:50%;background:#8fd1ff;transition:.15s}.toggle.on:after{left:31px}
.donateGrid{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:12px}
.donate{border:4px solid #ffd145;border-radius:20px;background:linear-gradient(#4fc8ff,#1775c2);padding:15px;color:#fff;text-align:center;box-shadow:0 6px 0 #15568e}
.donate b{display:block;font-size:23px}.stars{font-size:24px;color:#ffe660;font-weight:1000;margin:10px 0}
.help{color:#dceeff;line-height:1.45;background:#235f9f;border-radius:14px;padding:12px;margin-top:12px}
.arenaBox{display:grid;grid-template-columns:1fr minmax(160px,260px);gap:14px}
.fakeArena{height:320px;border-radius:18px;background:#0d4b80;position:relative;overflow:hidden;border:3px solid #6ab9ee}
.fakeArena:after{content:"🐍";position:absolute;font-size:55px;left:46%;top:44%}
.miniPreview{height:180px;background:#072f58;border:3px solid #6ab9ee;border-radius:16px;position:relative}
.miniPreview:before{content:"";position:absolute;width:12px;height:12px;background:#59ff5b;border-radius:50%;left:50%;top:50%;box-shadow:40px -30px 0 #fff,-55px 32px 0 #fff,60px 50px 0 #fff,-30px -45px 0 #fff}

#gameScreen{display:none;background:#07101c}
#c{position:absolute;inset:0;width:100%;height:100%;touch-action:none}
.hud{position:absolute;z-index:5;left:12px;top:calc(10px + env(safe-area-inset-top));display:flex;gap:7px;flex-wrap:wrap;max-width:57vw;pointer-events:none}
.badge{background:rgba(4,8,18,.76);border:1px solid #ffffff1c;border-radius:13px;padding:8px 10px;backdrop-filter:blur(9px)}
.badge small{display:block;color:#91a1bd;font-size:9px}.badge b{font-size:15px}
#leader{position:absolute;z-index:5;right:10px;top:calc(10px + env(safe-area-inset-top));width:135px;background:rgba(4,8,18,.72);border:1px solid #ffffff1c;border-radius:15px;padding:9px;font-size:10px}
#leader h4{margin:0 0 6px}.row{display:flex;justify-content:space-between;gap:6px;margin:4px 0}
#miniMap{position:absolute;z-index:5;right:10px;top:175px;width:130px;height:130px;border:2px solid #6ab9ee;border-radius:10px;background:#06233fdd}
#joy{position:absolute;z-index:6;left:20px;bottom:calc(24px + env(safe-area-inset-bottom));width:126px;height:126px;border-radius:50%;background:#ffffff12;border:1px solid #ffffff25;touch-action:none}
#knob{position:absolute;width:54px;height:54px;border-radius:50%;left:36px;top:36px;background:#ffffff38;border:2px solid #ffffff47}
#boost{position:absolute;z-index:6;right:24px;bottom:calc(36px + env(safe-area-inset-bottom));width:82px;height:82px;border-radius:50%;border:0;background:linear-gradient(#ffcf48,#ff7a32);font-size:30px}
#dead,#levelup{display:none;position:absolute;z-index:20;inset:0;background:#02050cbd;align-items:center;justify-content:center;padding:20px}
.pop{width:min(92vw,390px);background:#0a1325;border:1px solid #283b5c;border-radius:22px;padding:22px;text-align:center}
.pop h2{margin:0 0 8px}.pop p{color:#9db0cb}.reward{font-size:34px;color:#ffd95b;font-weight:900;margin:10px}
.pop button{width:100%;border:0;border-radius:14px;padding:13px;margin-top:9px;font-weight:900}
.green{background:#4cff8a;color:#041108}.dark{background:#18253b;color:#fff}

@media (orientation:landscape){
 #menu{padding:8px 18px}
 .menuCard{min-height:calc(100vh - 16px)}
 .logo{margin:2px 0;font-size:44px}
 .center{gap:5px}
 .previewWorm{transform:scale(.82);margin:-8px 0}
 .battle{padding:9px;font-size:38px}
 .quick{margin-top:8px}
 .iconBtn{min-height:58px}
 .hud{max-width:48vw}
 #miniMap{top:125px;width:110px;height:110px}
 #joy{width:112px;height:112px;bottom:18px}
 #knob{width:48px;height:48px;left:31px;top:31px}
 #boost{width:76px;height:76px;right:28px;bottom:24px}
}
</style>
</head>
<body>
<div id="menu" class="screen">
 <div class="menuCard">
  <div class="topbar">
   <div class="profileBox"><div class="avatar">🐍</div><div class="profileText"><small>Профиль</small><b id="profileName">Player</b></div></div>
   <div class="currencyBox">🪙 <span id="menuCoins">0</span></div>
  </div>
  <div class="logo">NOVA<span>SNAKE</span></div>
  <div class="center">
   <div class="previewWorm"><div class="seg"></div><div class="seg"></div><div class="seg"></div><div class="seg"></div><div class="head">👀</div></div>
   <button id="battle" class="battle">В БОЙ!</button>
   <div class="levelbar"><span class="levelTxt">LV <span id="menuLevel">1</span></span><div class="levelTrack"><div id="levelFill" class="levelFill"></div></div><span id="menuXp">0/20</span></div>
   <div class="quick">
    <button class="iconBtn openModal" data-page="wardrobe">👕<small>Гардероб</small></button>
    <button class="iconBtn openModal" data-page="arena">🏆<small>Арена</small></button>
    <button class="iconBtn openModal" data-page="settings">⚙️<small>Настройки</small></button>
    <button class="iconBtn openModal" data-page="donate">⭐<small>Донат</small></button>
   </div>
  </div>
 </div>
</div>

<div id="configModal" class="modal">
 <div class="modalInner">
  <div class="modalHead"><h2>Настройки</h2><button id="closeModal" class="close">✕</button></div>
  <div class="tabs">
   <button class="tab" data-tab="settings">⚙️ Опции</button>
   <button class="tab" data-tab="wardrobe">🐍 Скины</button>
   <button class="tab" data-tab="controls">🎮 Управление</button>
   <button class="tab" data-tab="backgrounds">🖼 Фон</button>
   <button class="tab" data-tab="food">🍔 Еда</button>
   <button class="tab" data-tab="arena">🏆 Арена</button>
   <button class="tab" data-tab="donate">⭐ Донат</button>
  </div>
  <div class="panel">
   <div class="tabPage" id="page-settings">
    <div class="settingRow"><span>🎵 Музыка</span><button id="musicToggle" class="toggle"></button></div>
    <div class="settingRow"><span>🔊 Звуки</span><button id="soundToggle" class="toggle"></button></div>
    <div class="settingRow"><span>🗺 Мини-карта</span><button id="mapToggle" class="toggle"></button></div>
    <div class="settingRow"><span>Имя игрока</span><input id="nameInput" maxlength="14" style="max-width:180px;padding:10px;border-radius:10px;border:0" value="Player"></div>
   </div>

   <div class="tabPage" id="page-wardrobe"><div class="optionGrid" id="skinGrid"></div></div>

   <div class="tabPage" id="page-controls">
    <div class="optionGrid">
     <button class="tile controlTile" data-control="joystick"><span class="foodDemo">🕹️</span><b>Джойстик</b><span class="price">Управление слева</span></button>
     <button class="tile controlTile" data-control="touch"><span class="foodDemo">👆</span><b>Пальцем</b><span class="price">Веди по экрану</span></button>
    </div>
    <div class="help">Змейка постоянно движется вперёд. Ты только меняешь направление. Кнопка ⚡ справа ускоряет её.</div>
   </div>

   <div class="tabPage" id="page-backgrounds"><div class="optionGrid" id="mapGrid"></div></div>

   <div class="tabPage" id="page-food">
    <div class="optionGrid">
     <button class="tile foodTile" data-food="orbs"><span class="foodDemo">✨</span><b>Сферы</b></button>
     <button class="tile foodTile" data-food="fruit"><span class="foodDemo">🍎</span><b>Фрукты</b></button>
     <button class="tile foodTile" data-food="sweets"><span class="foodDemo">🍩</span><b>Сладости</b></button>
     <button class="tile foodTile" data-food="mix"><span class="foodDemo">🍍</span><b>Микс</b></button>
    </div>
   </div>

   <div class="tabPage" id="page-arena">
    <div class="arenaBox"><div class="fakeArena"></div><div><div class="miniPreview"></div><div class="help">На арене есть 12 ботов разных цветов, таблица лидеров и мини-карта. Когда змея врезается в тело другой змеи, она рассыпается на цветные шарики.</div></div></div>
   </div>

   <div class="tabPage" id="page-donate">
    <div class="donateGrid">
     <button class="donate buyPack" data-pack="coins1000"><b>🪙 1 000</b><div class="stars">⭐ 25</div>Купить монеты</button>
     <button class="donate buyPack" data-pack="coins5000"><b>🪙 5 000</b><div class="stars">⭐ 99</div>Большой набор</button>
     <button class="donate buyPack" data-pack="royal"><b>👑 Royal Pack</b><div class="stars">⭐ 149</div>Royal + 3 000 🪙</button>
    </div>
    <div id="payInfo" class="help">Оплата цифровых предметов идёт через Telegram Stars. Покупки работают при запуске игры внутри Telegram.</div>
   </div>
  </div>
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
 <canvas id="miniMap" width="130" height="130"></canvas>
 <div id="joy"><div id="knob"></div></div>
 <button id="boost">⚡</button>
 <div id="dead"><div class="pop"><h2>Игра окончена</h2><p id="deadText"></p><button id="again" class="green">Играть снова</button><button id="home" class="dark">В меню</button></div></div>
 <div id="levelup"><div class="pop"><h2>🎉 Новый уровень!</h2><p id="levelText"></p><div id="rewardText" class="reward">+50 🪙</div><button id="continueBtn" class="green">Продолжить</button></div></div>
</div>

<script>
var TWA=window.Telegram&&window.Telegram.WebApp?window.Telegram.WebApp:null;
if(TWA){TWA.ready();try{TWA.expand()}catch(e){}}

var SKINS={
 nova:{name:'Nova',color:'#52ff8c',price:0},
 ice:{name:'Ice',color:'#4bb8ff',price:100},
 pink:{name:'Pink',color:'#ff59c7',price:180},
 gold:{name:'Gold',color:'#ffb347',price:250},
 violet:{name:'Violet',color:'#b475ff',price:320},
 aqua:{name:'Aqua',color:'#57e3d0',price:400},
 fire:{name:'Fire',color:'#ff6147',price:500},
 royal:{name:'Royal',color:'#f4f06a',price:700}
};
var THEMES={
 space:{name:'Космос',emoji:'🌌',bg:'#07101b',grid:'#102237',food:['#6cf','#f6c','#7f8','#ffd95b']},
 neon:{name:'Неон',emoji:'🌃',bg:'#17071d',grid:'#361145',food:['#ff45db','#54f5ff','#adff5c','#ffef56']},
 ice:{name:'Лёд',emoji:'❄️',bg:'#071b28',grid:'#123c52',food:['#e9fbff','#77d9ff','#9fffd5','#a8b9ff']},
 lava:{name:'Лава',emoji:'🌋',bg:'#220a07',grid:'#4b1b13',food:['#ffb52d','#ff5b38','#ffd06a','#ff7b47']},
 grass:{name:'Поляна',emoji:'🌿',bg:'#163b22',grid:'#285a34',food:['#ffd43b','#ff7d8f','#88ff88','#8ddcff']},
 violet:{name:'Фиолет',emoji:'🟣',bg:'#27102f',grid:'#482258',food:['#ff7ceb','#bb9aff','#ffe47a','#78efff']}
};
var FOOD={
 orbs:[''],
 fruit:['🍎','🍊','🍇','🍍','🥝','🍉'],
 sweets:['🍩','🍬','🍭','🧁','🍪','🍫'],
 mix:['🍎','🍩','🍍','🍬','🥝','🧁']
};

var save=null;
try{save=JSON.parse(localStorage.getItem('nova_save_v3')||'null')}catch(e){}
if(!save)save={xp:0,coins:0,owned:['nova'],selected:'nova',map:'space',food:'orbs',control:'joystick',music:false,sound:true,minimap:true,name:'Player',paidClaimed:0};
if(!Array.isArray(save.owned))save.owned=['nova'];
if(!save.owned.includes('nova'))save.owned.push('nova');
if(!SKINS[save.selected])save.selected='nova';
if(!THEMES[save.map])save.map='space';
if(!FOOD[save.food])save.food='orbs';

function saveGame(){localStorage.setItem('nova_save_v3',JSON.stringify(save))}
function levelFromXp(x){return Math.floor(x/20)+1}
function xpInLevel(x){return x%20}
function refreshMenu(){
 document.getElementById('menuCoins').textContent=save.coins;
 document.getElementById('menuLevel').textContent=levelFromXp(save.xp);
 document.getElementById('menuXp').textContent=xpInLevel(save.xp)+'/20';
 document.getElementById('levelFill').style.width=(xpInLevel(save.xp)/20*100)+'%';
 document.getElementById('profileName').textContent=save.name||'Player';
 document.getElementById('nameInput').value=save.name||'Player';
 document.getElementById('musicToggle').classList.toggle('on',!!save.music);
 document.getElementById('soundToggle').classList.toggle('on',!!save.sound);
 document.getElementById('mapToggle').classList.toggle('on',!!save.minimap);
 document.getElementById('miniMap').style.display=save.minimap?'block':'none';
 buildSkins();buildMaps();
 document.querySelectorAll('.foodTile').forEach(function(x){x.classList.toggle('active',x.dataset.food===save.food)});
 document.querySelectorAll('.controlTile').forEach(function(x){x.classList.toggle('active',x.dataset.control===save.control)});
}
function buildSkins(){
 var g=document.getElementById('skinGrid');g.innerHTML='';
 Object.keys(SKINS).forEach(function(k){
  var s=SKINS[k],owned=save.owned.includes(k),b=document.createElement('button');
  b.className='tile'+(save.selected===k?' active':'')+(owned?'':' locked');
  b.innerHTML='<span class="dot" style="background:'+s.color+'"></span><b>'+s.name+'</b><span class="price">'+(owned?(save.selected===k?'✓ Выбран':'Куплено'):'🪙 '+s.price)+'</span>';
  b.onclick=function(){
   if(owned){save.selected=k;saveGame();refreshMenu();return}
   if(save.coins<s.price){alertMsg('Не хватает '+(s.price-save.coins)+' монет');return}
   save.coins-=s.price;save.owned.push(k);save.selected=k;saveGame();refreshMenu();alertMsg('Скин куплен! 🎉');
  };
  g.appendChild(b);
 });
}
function buildMaps(){
 var g=document.getElementById('mapGrid');g.innerHTML='';
 Object.keys(THEMES).forEach(function(k){
  var t=THEMES[k],b=document.createElement('button');
  b.className='tile'+(save.map===k?' active':'');
  b.innerHTML='<span class="foodDemo">'+t.emoji+'</span><b>'+t.name+'</b>';
  b.onclick=function(){save.map=k;saveGame();refreshMenu()};
  g.appendChild(b);
 });
}
function alertMsg(text){
 if(TWA&&TWA.showAlert)TWA.showAlert(text);else alert(text);
}
refreshMenu();

var modal=document.getElementById('configModal');
function openPage(page){
 modal.classList.add('show');
 document.querySelectorAll('.tab').forEach(function(x){x.classList.toggle('active',x.dataset.tab===page)});
 document.querySelectorAll('.tabPage').forEach(function(x){x.classList.remove('active')});
 var p=document.getElementById('page-'+page);if(p)p.classList.add('active');
}
document.querySelectorAll('.openModal').forEach(function(b){b.onclick=function(){openPage(b.dataset.page)}});
document.querySelectorAll('.tab').forEach(function(b){b.onclick=function(){openPage(b.dataset.tab)}});
document.getElementById('closeModal').onclick=function(){modal.classList.remove('show')};
document.getElementById('musicToggle').onclick=function(){save.music=!save.music;saveGame();refreshMenu();if(save.music)startMusic();else stopMusic()};
document.getElementById('soundToggle').onclick=function(){save.sound=!save.sound;saveGame();refreshMenu()};
document.getElementById('mapToggle').onclick=function(){save.minimap=!save.minimap;saveGame();refreshMenu()};
document.getElementById('nameInput').onchange=function(){save.name=(this.value.trim()||'Player').slice(0,14);saveGame();refreshMenu()};
document.querySelectorAll('.foodTile').forEach(function(b){b.onclick=function(){save.food=b.dataset.food;saveGame();refreshMenu()}});
document.querySelectorAll('.controlTile').forEach(function(b){b.onclick=function(){save.control=b.dataset.control;saveGame();refreshMenu()}});

var audioCtx=null,musicTimer=null;
function beep(freq,dur){
 if(!save.sound)return;
 try{
  audioCtx=audioCtx||new (window.AudioContext||window.webkitAudioContext)();
  var o=audioCtx.createOscillator(),g=audioCtx.createGain();o.frequency.value=freq;g.gain.value=.035;o.connect(g);g.connect(audioCtx.destination);o.start();g.gain.exponentialRampToValueAtTime(.001,audioCtx.currentTime+dur);o.stop(audioCtx.currentTime+dur);
 }catch(e){}
}
function startMusic(){
 if(!save.music||musicTimer)return;
 var notes=[220,277,330,277],i=0;
 musicTimer=setInterval(function(){if(save.music){beep(notes[i++%notes.length],.14)}},700);
}
function stopMusic(){clearInterval(musicTimer);musicTimer=null}

async function syncPaid(){
 if(!TWA||!TWA.initData)return;
 try{
  var r=await fetch('/api/me',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({initData:TWA.initData})});
  var d=await r.json();
  if(!d.ok)return;
  var total=Number(d.paidCoinsTotal||0),claimed=Number(save.paidClaimed||0);
  if(total>claimed){save.coins+=total-claimed;save.paidClaimed=total}
  (d.skins||[]).forEach(function(s){if(SKINS[s]&&!save.owned.includes(s))save.owned.push(s)});
  saveGame();refreshMenu();
 }catch(e){}
}
syncPaid();

async function buyPack(packId){
 var info=document.getElementById('payInfo');
 if(!TWA||!TWA.initData){info.textContent='Открой игру через Telegram-бота, чтобы оплачивать через Stars.';return}
 info.textContent='Создаём счёт…';
 try{
  var r=await fetch('/api/create-invoice',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({packId:packId,initData:TWA.initData})});
  var d=await r.json();
  if(!d.ok){info.textContent=d.error||'Ошибка оплаты';return}
  TWA.openInvoice(d.url,function(status){
   if(status==='paid'){info.textContent='Оплата прошла ✅ Начисляем покупку…';pollPurchase(d.purchaseId)}
   else if(status==='cancelled')info.textContent='Оплата отменена.';
   else if(status==='failed')info.textContent='Платёж не прошёл.';
  });
 }catch(e){info.textContent='Ошибка соединения при создании платежа.'}
}
async function pollPurchase(id){
 for(var i=0;i<10;i++){
  await new Promise(function(res){setTimeout(res,700)});
  try{
   var r=await fetch('/api/purchase-status',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({purchaseId:id,initData:TWA.initData})});
   var d=await r.json();
   if(d.ok&&d.status==='paid'){await syncPaid();document.getElementById('payInfo').textContent='Готово! Покупка начислена 🎉';beep(660,.25);return}
  }catch(e){}
 }
 document.getElementById('payInfo').textContent='Оплата получена. Если награда не появилась сразу — закрой и снова открой игру.';
}
document.querySelectorAll('.buyPack').forEach(function(b){b.onclick=function(){buyPack(b.dataset.pack)}});

var canvas=document.getElementById('c'),ctx=canvas.getContext('2d');
var mini=document.getElementById('miniMap'),mctx=mini.getContext('2d');
var menu=document.getElementById('menu'),gameScreen=document.getElementById('gameScreen');
var scoreEl=document.getElementById('score'),lengthEl=document.getElementById('length'),levelEl=document.getElementById('level'),coinsEl=document.getElementById('coins');
var leaderRows=document.getElementById('leaderRows'),dead=document.getElementById('dead'),deadText=document.getElementById('deadText'),levelup=document.getElementById('levelup');
var levelText=document.getElementById('levelText'),rewardText=document.getElementById('rewardText');

var DPR=Math.min(devicePixelRatio||1,2),W=innerWidth,H=innerHeight;
function resize(){W=innerWidth;H=innerHeight;canvas.width=W*DPR;canvas.height=H*DPR;canvas.style.width=W+'px';canvas.style.height=H+'px';ctx.setTransform(DPR,0,0,DPR,0,0)}
addEventListener('resize',resize);addEventListener('orientationchange',function(){setTimeout(resize,250)});resize();

var MAP=3200,foods=[],snakes=[],player=null,last=0,cam={x:0,y:0},joyAngle=-.15,boosting=false,running=false,levelPause=false,raf=0;
var botColors=['#ff5c7a','#4bb8ff','#b475ff','#ffb347','#57e3d0','#f062d0','#f1ef5a','#8dff6a'];
var botNames=['Blaze','Viper','Ghost','Luna','Zero','Khan','Bolt','Mira','Rex','NovaX','Akira','Pixel'];

function rand(a,b){return a+Math.random()*(b-a)}
function dist(a,b){return Math.hypot(a.x-b.x,a.y-b.y)}
function clamp(v,a,b){return Math.max(a,Math.min(b,v))}
function spawnFood(n,x,y,color,value){
 n=n||1;
 for(var i=0;i<n;i++){
  var t=THEMES[save.map],glyph='';
  if(save.food!=='orbs')glyph=FOOD[save.food][Math.floor(Math.random()*FOOD[save.food].length)];
  foods.push({x:x==null?rand(60,MAP-60):x,y:y==null?rand(60,MAP-60):y,r:glyph?11:rand(4,8),c:color||t.food[Math.floor(Math.random()*t.food.length)],v:value||rand(1,3),glyph:glyph});
 }
}
function dropSnakeFood(s){
 var step=Math.max(1,Math.floor(s.pts.length/50));
 for(var i=0;i<s.pts.length;i+=step){
  var p=s.pts[i];
  for(var k=0;k<2;k++)foods.push({x:clamp(p.x+rand(-18,18),20,MAP-20),y:clamp(p.y+rand(-18,18),20,MAP-20),r:rand(6,10),c:s.color,v:rand(2.5,5),glyph:''});
 }
}
function makeSnake(name,color,isBot,x,y){
 x=x==null?rand(300,MAP-300):x;y=y==null?rand(300,MAP-300):y;
 var pts=[];for(var i=0;i<28;i++)pts.push({x:x-i*8,y:y});
 return{name:name,color:color,isBot:isBot,x:x,y:y,a:rand(0,Math.PI*2),targetA:0,speed:150,pts:pts,length:220,score:0,alive:true,think:0};
}
function resetWorld(){
 foods=[];snakes=[];for(var i=0;i<520;i++)spawnFood();
 player=makeSnake(save.name||'Player',SKINS[save.selected].color,false,MAP/2,MAP/2);player.a=-.15;joyAngle=player.a;player.speed=175;snakes.push(player);
 for(var j=0;j<12;j++)snakes.push(makeSnake(botNames[j],botColors[j%botColors.length],true));
 cam.x=player.x;cam.y=player.y;dead.style.display='none';levelup.style.display='none';running=true;levelPause=false;last=performance.now();cancelAnimationFrame(raf);raf=requestAnimationFrame(loop);
 if(save.music)startMusic();
}
function awardXp(amount){
 var before=levelFromXp(save.xp);save.xp+=amount;var after=levelFromXp(save.xp);
 if(after>before){
  var gained=50*(after-before);save.coins+=gained;saveGame();levelText.textContent='Уровень '+after;rewardText.textContent='+'+gained+' 🪙';levelup.style.display='flex';levelPause=true;beep(660,.3);
 }else saveGame();
}
function updateSnake(s,dt){
 if(!s.alive)return;
 if(s.isBot){
  s.think-=dt;
  if(s.think<=0){
   s.think=rand(.2,.75);var target=null,best=99999;
   for(var i=0;i<foods.length;i+=9){var f=foods[i],d=dist(s,f);if(d<best){best=d;target=f}}
   if(target)s.targetA=Math.atan2(target.y-s.y,target.x-s.x)+rand(-.3,.3);
   if(Math.random()<.15)s.targetA+=rand(-1,1);
  }
  var da=((s.targetA-s.a+Math.PI*3)%(Math.PI*2))-Math.PI;s.a+=clamp(da,-2.2*dt,2.2*dt);
 }
 var sp=s.isBot?s.speed:(boosting?255:175);s.x+=Math.cos(s.a)*sp*dt;s.y+=Math.sin(s.a)*sp*dt;
 if(s.x<20||s.x>MAP-20||s.y<20||s.y>MAP-20){s.targetA=Math.atan2(MAP/2-s.y,MAP/2-s.x);s.x=clamp(s.x,20,MAP-20);s.y=clamp(s.y,20,MAP-20)}
 s.pts.unshift({x:s.x,y:s.y});
 var total=0,kept=[s.pts[0]];
 for(var p=1;p<s.pts.length;p++){var a=s.pts[p],q=kept[kept.length-1],dd=dist(a,q);if(dd>=7){kept.push(a);total+=dd}if(total>=s.length)break}s.pts=kept;
 for(var z=foods.length-1;z>=0;z--){
  var ff=foods[z];if(Math.hypot(s.x-ff.x,s.y-ff.y)<18){s.length+=ff.v*5;s.score+=Math.ceil(ff.v);foods.splice(z,1);spawnFood();if(s===player){awardXp(1);beep(420,.06)}}
 }
}
function collide(){
 for(var a=0;a<snakes.length;a++){
  var s=snakes[a];if(!s.alive)continue;
  for(var b=0;b<snakes.length;b++){
   var o=snakes[b];if(!o.alive||o===s)continue;
   for(var i=5;i<o.pts.length;i+=3){
    var bodyRadius=11+Math.min(7,o.length/500);
    if(Math.hypot(s.x-o.pts[i].x,s.y-o.pts[i].y)<bodyRadius){killSnake(s);break}
   }
   if(!s.alive)break;
  }
 }
}
function killSnake(s){
 if(!s.alive)return;s.alive=false;dropSnakeFood(s);
 if(s===player){running=false;deadText.textContent='Счёт: '+player.score+' • Длина: '+Math.round(player.length);dead.style.display='flex';beep(120,.4)}
 else setTimeout(function(){var idx=snakes.indexOf(s);if(idx>=0)snakes[idx]=makeSnake(botNames[Math.floor(Math.random()*botNames.length)],botColors[Math.floor(Math.random()*botColors.length)],true)},1200);
}
function ws(x,y){return{x:x-cam.x+W/2,y:y-cam.y+H/2}}
function drawGrid(t){
 ctx.fillStyle=t.bg;ctx.fillRect(0,0,W,H);var step=80,ox=(-cam.x+W/2)%step,oy=(-cam.y+H/2)%step;ctx.strokeStyle=t.grid;ctx.lineWidth=1;
 for(var x=ox;x<W;x+=step){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,H);ctx.stroke()}
 for(var y=oy;y<H;y+=step){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(W,y);ctx.stroke()}
 var tl=ws(0,0),br=ws(MAP,MAP);ctx.strokeStyle='#ffffff2d';ctx.lineWidth=4;ctx.strokeRect(tl.x,tl.y,br.x-tl.x,br.y-tl.y);
}
function drawFood(){
 for(var i=0;i<foods.length;i++){
  var f=foods[i],p=ws(f.x,f.y);if(p.x<-25||p.x>W+25||p.y<-25||p.y>H+25)continue;
  if(f.glyph){ctx.font='22px Arial';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(f.glyph,p.x,p.y)}
  else{ctx.shadowBlur=12;ctx.shadowColor=f.c;ctx.fillStyle=f.c;ctx.beginPath();ctx.arc(p.x,p.y,f.r,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0}
 }
}
function drawSnake(s){
 if(!s.alive)return;var radius=8+Math.min(8,s.length/400);ctx.lineCap='round';ctx.lineJoin='round';ctx.shadowBlur=10;ctx.shadowColor=s.color;ctx.strokeStyle=s.color;ctx.lineWidth=radius*2;ctx.beginPath();
 for(var i=s.pts.length-1;i>=0;i--){var p=ws(s.pts[i].x,s.pts[i].y);if(i===s.pts.length-1)ctx.moveTo(p.x,p.y);else ctx.lineTo(p.x,p.y)}ctx.stroke();ctx.shadowBlur=0;
 var h=ws(s.x,s.y);ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(h.x+Math.cos(s.a+.55)*7,h.y+Math.sin(s.a+.55)*7,2.2,0,Math.PI*2);ctx.fill();ctx.beginPath();ctx.arc(h.x+Math.cos(s.a-.55)*7,h.y+Math.sin(s.a-.55)*7,2.2,0,Math.PI*2);ctx.fill();ctx.font='11px Arial';ctx.textAlign='center';ctx.fillText(s.name,h.x,h.y-radius-10);
}
function drawMini(){
 if(!save.minimap)return;mctx.clearRect(0,0,mini.width,mini.height);mctx.fillStyle=THEMES[save.map].bg;mctx.fillRect(0,0,mini.width,mini.height);
 for(var i=0;i<snakes.length;i++){var s=snakes[i];if(!s.alive)continue;mctx.fillStyle=s===player?'#5cff61':'#fff';mctx.beginPath();mctx.arc(s.x/MAP*mini.width,s.y/MAP*mini.height,s===player?4:2,0,Math.PI*2);mctx.fill()}
}
function draw(){
 drawGrid(THEMES[save.map]);drawFood();var ordered=snakes.slice().sort(function(a,b){return a===player?1:b===player?-1:0});ordered.forEach(drawSnake);drawMini();
}
function updateLeader(){
 var top=snakes.filter(function(s){return s.alive}).sort(function(a,b){return b.length-a.length}).slice(0,6);
 leaderRows.innerHTML=top.map(function(s,i){return'<div class="row"><span>'+(i+1)+'. '+s.name+'</span><b>'+Math.round(s.length)+'</b></div>'}).join('');
}
function loop(t){
 var dt=Math.min(.033,(t-last)/1000);last=t;
 if(running&&!levelPause){
  if(player&&player.alive)player.a=joyAngle;snakes.forEach(function(s){updateSnake(s,dt)});collide();
  var look=70,tx=player.x+Math.cos(player.a)*look,ty=player.y+Math.sin(player.a)*look;cam.x+=(tx-cam.x)*Math.min(1,dt*4.5);cam.y+=(ty-cam.y)*Math.min(1,dt*4.5);
 }
 if(player){scoreEl.textContent=player.score;lengthEl.textContent=Math.round(player.length)}
 levelEl.textContent=levelFromXp(save.xp);coinsEl.textContent=save.coins;updateLeader();draw();raf=requestAnimationFrame(loop);
}

document.getElementById('battle').onclick=function(){save.name=(document.getElementById('nameInput').value.trim()||save.name||'Player').slice(0,14);saveGame();menu.style.display='none';gameScreen.style.display='block';resetWorld()};
document.getElementById('again').onclick=resetWorld;
document.getElementById('home').onclick=function(){running=false;gameScreen.style.display='none';menu.style.display='block';dead.style.display='none';refreshMenu();stopMusic()};
document.getElementById('continueBtn').onclick=function(){levelup.style.display='none';levelPause=false;last=performance.now()};

var joy=document.getElementById('joy'),knob=document.getElementById('knob');
function joyMove(cx,cy){var r=joy.getBoundingClientRect(),dx=cx-(r.left+r.width/2),dy=cy-(r.top+r.height/2),d=Math.hypot(dx,dy),mx=38;if(d>mx){dx=dx/d*mx;dy=dy/d*mx}knob.style.transform='translate('+dx+'px,'+dy+'px)';if(d>8)joyAngle=Math.atan2(dy,dx)}
joy.addEventListener('touchstart',function(e){if(save.control!=='joystick')return;e.preventDefault();var t=e.touches[0];joyMove(t.clientX,t.clientY)},{passive:false});
joy.addEventListener('touchmove',function(e){if(save.control!=='joystick')return;e.preventDefault();var t=e.touches[0];joyMove(t.clientX,t.clientY)},{passive:false});
joy.addEventListener('touchend',function(){knob.style.transform='translate(0,0)'});
function aimAt(x,y){var r=canvas.getBoundingClientRect();joyAngle=Math.atan2(y-r.top-r.height/2,x-r.left-r.width/2)}
canvas.addEventListener('touchstart',function(e){if(save.control!=='touch')return;var t=e.touches[0];aimAt(t.clientX,t.clientY)},{passive:true});
canvas.addEventListener('touchmove',function(e){if(save.control!=='touch')return;var t=e.touches[0];aimAt(t.clientX,t.clientY)},{passive:true});
var boost=document.getElementById('boost');
['touchstart','mousedown'].forEach(function(ev){boost.addEventListener(ev,function(e){e.preventDefault();boosting=true})});
['touchend','touchcancel','mouseup','mouseleave'].forEach(function(ev){boost.addEventListener(ev,function(){boosting=false})});
</script>
</body>
</html>`;
}

async function sendStart(chatId: number, origin: string) {
  await tg("sendMessage", {
    chat_id: chatId,
    text:
      "🐍 <b>NOVA SNAKE</b>\\n\\n" +
      "Играй, повышай уровень, открывай скины и соревнуйся с ботами 👇",
    parse_mode: "HTML",
    reply_markup: {
      inline_keyboard: [[
        {
          text: "🐍 Играть в NOVA SNAKE",
          web_app: { url: origin + "/game" },
        },
      ]],
    },
  });
}

Deno.serve(async (req) => {
  const url = new URL(req.url);

  if (req.method === "GET" && url.pathname === "/game") {
    return new Response(gameHtml(), {
      headers: {
        "content-type": "text/html; charset=utf-8",
        "cache-control": "no-store",
      },
    });
  }

  if (req.method === "POST" && url.pathname === "/api/create-invoice") {
    return await createInvoice(req);
  }

  if (req.method === "POST" && url.pathname === "/api/me") {
    return await paidProfile(req);
  }

  if (req.method === "POST" && url.pathname === "/api/purchase-status") {
    return await purchaseStatus(req);
  }

  if (req.method === "GET") {
    return new Response("NOVA SNAKE работает 🐍");
  }

  if (req.method !== "POST") return new Response("OK");

  try {
    const update = await req.json();

    if (update.pre_checkout_query?.id) {
      await tg("answerPreCheckoutQuery", {
        pre_checkout_query_id: update.pre_checkout_query.id,
        ok: true,
      });
      return new Response("OK");
    }

    if (update.message?.successful_payment) {
      await processSuccessfulPayment(update.message);
      return new Response("OK");
    }

    if (update.message?.text === "/start") {
      await sendStart(update.message.chat.id, url.origin);
    }

    if (update.callback_query?.id) {
      await tg("answerCallbackQuery", {
        callback_query_id: update.callback_query.id,
      });
    }
  } catch (error) {
    console.error(error);
  }

  return new Response("OK");
});
