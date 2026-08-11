// NovaPlay — Telegram Mini App backend (Deno 2 + Deno KV)
// Safe game economy: K Coins/Gems/etc. are internal and cannot be redeemed for Stars or money.

const BOT_TOKEN = Deno.env.get("BOT_TOKEN") ?? "";
const ADMIN_IDS = new Set(
  (Deno.env.get("ADMIN_TELEGRAM_IDS") ?? "")
    .split(",")
    .map((x) => Number(x.trim()))
    .filter(Number.isFinite),
);
const WEBHOOK_SECRET = Deno.env.get("TELEGRAM_WEBHOOK_SECRET") ?? "change-me-please";
const SUPPORT_USERNAME = (Deno.env.get("SUPPORT_USERNAME") ?? "").replace(/^@/, "");
const DEMO_MODE = Deno.env.get("DEMO_MODE") === "1";
const MAX_AUTH_AGE_SECONDS = 24 * 60 * 60;

const kv = await Deno.openKv();

const plans = {
  "vip-2h": { title: "Nova VIP — 2 часа", stars: 50, seconds: 2 * 60 * 60 },
  "vip-3h": { title: "Nova VIP — 3 часа", stars: 70, seconds: 3 * 60 * 60 },
  "vip-24h": { title: "Nova VIP — 24 часа", stars: 150, seconds: 24 * 60 * 60 },
  "vip-30d": { title: "Nova VIP — 30 дней", stars: 250, seconds: 30 * 24 * 60 * 60 },
} as const;

type PlanId = keyof typeof plans;

type AppUser = {
  id: number;
  username: string;
  firstName: string;
  lastName: string;
  photoUrl: string;
  balanceK: number;
  gems: number;
  energy: number;
  blackCoins: number;
  tokens: number;
  xp: number;
  level: number;
  accessUntil: number;
  createdAt: number;
  lastSeen: number;
  lastDaily: number;
  banned: boolean;
};

type GameRequest = {
  id: string;
  userId: number;
  username: string;
  amount: number;
  comment: string;
  status: "pending" | "completed" | "rejected";
  createdAt: number;
  updatedAt: number;
};

type AuthResult = {
  user: { id: number; username?: string; first_name?: string; last_name?: string; photo_url?: string };
  isAdmin: boolean;
};

const encoder = new TextEncoder();

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}

function contentType(path: string) {
  if (path.endsWith(".css")) return "text/css; charset=utf-8";
  if (path.endsWith(".js")) return "application/javascript; charset=utf-8";
  if (path.endsWith(".html")) return "text/html; charset=utf-8";
  return "text/plain; charset=utf-8";
}

async function serveStatic(relative: string): Promise<Response> {
  try {
    const fileUrl = new URL(relative, import.meta.url);
    const res = await fetch(fileUrl);
    if (!res.ok) return new Response("Not found", { status: 404 });
    return new Response(res.body, {
      headers: {
        "content-type": contentType(relative),
        "cache-control": relative.endsWith(".html") ? "no-store" : "public, max-age=300",
      },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}

async function hmacSha256(keyBytes: Uint8Array, data: string): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey(
    "raw",
    keyBytes,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return new Uint8Array(await crypto.subtle.sign("HMAC", key, encoder.encode(data)));
}

function bytesToHex(bytes: Uint8Array) {
  return Array.from(bytes).map((b) => b.toString(16).padStart(2, "0")).join("");
}

function timingSafeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function verifyTelegramInitData(initData: string): Promise<AuthResult | null> {
  if (DEMO_MODE && initData === "demo") {
    return {
      user: { id: 999000111, username: "demo_novaplay", first_name: "Demo" },
      isAdmin: true,
    };
  }
  if (!BOT_TOKEN || !initData) return null;

  const params = new URLSearchParams(initData);
  const receivedHash = params.get("hash") ?? "";
  const authDate = Number(params.get("auth_date") ?? 0);
  if (!receivedHash || !authDate) return null;

  const now = Math.floor(Date.now() / 1000);
  if (Math.abs(now - authDate) > MAX_AUTH_AGE_SECONDS) return null;

  params.delete("hash");
  params.delete("signature");
  const dataCheckString = [...params.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, value]) => `${key}=${value}`)
    .join("\n");

  // Telegram Mini Apps validation:
  // secret_key = HMAC_SHA256(key="WebAppData", message=bot_token)
  // hash       = HMAC_SHA256(key=secret_key, message=data_check_string)
  const secretKey = await hmacSha256(encoder.encode("WebAppData"), BOT_TOKEN);
  const calculatedHash = bytesToHex(await hmacSha256(secretKey, dataCheckString));
  if (!timingSafeEqual(calculatedHash, receivedHash)) return null;

  try {
    const rawUser = params.get("user");
    if (!rawUser) return null;
    const user = JSON.parse(rawUser);
    if (!user?.id) return null;
    return { user, isAdmin: ADMIN_IDS.has(Number(user.id)) };
  } catch {
    return null;
  }
}

async function authFromRequest(req: Request): Promise<AuthResult | null> {
  const initData = req.headers.get("x-telegram-init-data") ?? "";
  return await verifyTelegramInitData(initData);
}

function publicUser(u: AppUser, isAdmin = false) {
  return {
    ...u,
    isAdmin,
    accessActive: u.accessUntil > Date.now(),
  };
}

async function getOrCreateUser(auth: AuthResult): Promise<AppUser> {
  const id = Number(auth.user.id);
  const key = ["user", id] as const;
  const found = await kv.get<AppUser>(key);
  const now = Date.now();
  if (found.value) {
    const updated: AppUser = {
      ...found.value,
      username: auth.user.username ?? found.value.username,
      firstName: auth.user.first_name ?? found.value.firstName,
      lastName: auth.user.last_name ?? found.value.lastName,
      photoUrl: auth.user.photo_url ?? found.value.photoUrl,
      lastSeen: now,
    };
    await kv.set(key, updated);
    return updated;
  }

  const created: AppUser = {
    id,
    username: auth.user.username ?? "",
    firstName: auth.user.first_name ?? "Игрок",
    lastName: auth.user.last_name ?? "",
    photoUrl: auth.user.photo_url ?? "",
    balanceK: 2500,
    gems: 25,
    energy: 10,
    blackCoins: 0,
    tokens: 0,
    xp: 0,
    level: 1,
    accessUntil: 0,
    createdAt: now,
    lastSeen: now,
    lastDaily: 0,
    banned: false,
  };
  await kv.set(key, created);
  return created;
}

async function requireUser(req: Request): Promise<{ auth: AuthResult; user: AppUser } | Response> {
  const auth = await authFromRequest(req);
  if (!auth) return json({ error: "Telegram authorization failed" }, 401);
  const user = await getOrCreateUser(auth);
  if (user.banned) return json({ error: "Account is blocked" }, 403);
  return { auth, user };
}

async function requireAdmin(req: Request): Promise<{ auth: AuthResult; user: AppUser } | Response> {
  const ctx = await requireUser(req);
  if (ctx instanceof Response) return ctx;
  if (!ctx.auth.isAdmin) return json({ error: "Admin only" }, 403);
  return ctx;
}

async function readBody(req: Request) {
  try {
    return await req.json();
  } catch {
    return {};
  }
}

function uid(prefix: string) {
  return `${prefix}_${Date.now().toString(36)}_${crypto.randomUUID().slice(0, 8)}`;
}

function clampInt(value: unknown, min: number, max: number) {
  const n = Math.floor(Number(value));
  if (!Number.isFinite(n)) return min;
  return Math.max(min, Math.min(max, n));
}

function randInt(max: number) {
  const a = new Uint32Array(1);
  crypto.getRandomValues(a);
  return a[0] % max;
}

async function updateLevel(user: AppUser) {
  user.level = Math.max(1, Math.floor(user.xp / 1000) + 1);
  return user;
}

async function telegramApi(method: string, payload: Record<string, unknown>) {
  if (!BOT_TOKEN) throw new Error("BOT_TOKEN is not configured");
  const response = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/${method}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await response.json();
  if (!data.ok) throw new Error(data.description ?? "Telegram API error");
  return data.result;
}

async function handleGame(req: Request, user: AppUser) {
  const body = await readBody(req);
  const game = String(body.game ?? "");
  const bet = clampInt(body.bet ?? 50, 10, 1000);
  if (user.balanceK < bet && game !== "wheel") return json({ error: "Недостаточно K Coins" }, 400);

  let win = 0;
  let result: Record<string, unknown> = {};
  let cost = bet;

  if (game === "slots") {
    user.balanceK -= bet;
    const symbols = ["🍒", "💎", "7️⃣", "⭐", "🖤", "🍀"];
    const reels = [symbols[randInt(symbols.length)], symbols[randInt(symbols.length)], symbols[randInt(symbols.length)]];
    if (reels[0] === reels[1] && reels[1] === reels[2]) win = bet * 8;
    else if (reels[0] === reels[1] || reels[1] === reels[2] || reels[0] === reels[2]) win = Math.floor(bet * 1.5);
    user.balanceK += win;
    result = { reels };
  } else if (game === "dice") {
    user.balanceK -= bet;
    const dice = randInt(6) + 1;
    if (dice === 6) win = bet * 4;
    else if (dice >= 4) win = Math.floor(bet * 1.5);
    user.balanceK += win;
    result = { dice };
  } else if (game === "mines") {
    user.balanceK -= bet;
    const safe = randInt(100) >= 25;
    win = safe ? Math.floor(bet * 1.3) : 0;
    user.balanceK += win;
    result = { safe };
  } else if (game === "tower") {
    user.balanceK -= bet;
    const climbed = randInt(100) < 62;
    win = climbed ? Math.floor(bet * 1.55) : 0;
    user.balanceK += win;
    result = { climbed };
  } else if (game === "plinko") {
    user.balanceK -= bet;
    const multipliers = [0, 0.5, 0.7, 1, 1, 1.2, 1.5, 2, 5];
    const multiplier = multipliers[randInt(multipliers.length)];
    win = Math.floor(bet * multiplier);
    user.balanceK += win;
    result = { multiplier };
  } else if (game === "wheel") {
    cost = 50;
    if (user.balanceK < cost) return json({ error: "Нужно минимум 50 K" }, 400);
    user.balanceK -= cost;
    const prizes = [0, 20, 50, 80, 100, 150, 250, 500];
    win = prizes[randInt(prizes.length)];
    user.balanceK += win;
    result = { prize: win };
  } else {
    return json({ error: "Unknown game" }, 400);
  }

  user.xp += 12 + Math.floor(cost / 20);
  await updateLevel(user);
  await kv.set(["user", user.id], user);
  await kv.set(["gameLog", user.id, Date.now(), crypto.randomUUID()], {
    game,
    bet: cost,
    win,
    at: Date.now(),
  });

  return json({ ok: true, game, bet: cost, win, result, user: publicUser(user) });
}

async function handleTelegramWebhook(req: Request) {
  if (WEBHOOK_SECRET !== "change-me-please") {
    const secret = req.headers.get("x-telegram-bot-api-secret-token") ?? "";
    if (secret !== WEBHOOK_SECRET) return new Response("forbidden", { status: 403 });
  }

  const update = await readBody(req);

  if (update.pre_checkout_query) {
    const q = update.pre_checkout_query;
    const parts = String(q.invoice_payload ?? "").split(":");
    const planId = parts[1] as PlanId;
    const userId = Number(parts[2]);
    const plan = plans[planId];
    const valid = parts[0] === "access" && plan && userId === Number(q.from?.id) &&
      q.currency === "XTR" && Number(q.total_amount) === plan.stars;
    try {
      await telegramApi("answerPreCheckoutQuery", valid ? {
        pre_checkout_query_id: q.id,
        ok: true,
      } : {
        pre_checkout_query_id: q.id,
        ok: false,
        error_message: "Параметры платежа не прошли проверку.",
      });
    } catch (err) {
      console.error(err);
    }
    return json({ ok: true });
  }

  const msg = update.message;
  const payment = msg?.successful_payment;
  if (msg?.from?.id && payment?.currency === "XTR") {
    const payload = String(payment.invoice_payload ?? "");
    const parts = payload.split(":");
    if (parts[0] === "access" && parts.length >= 4) {
      const planId = parts[1] as PlanId;
      const expectedUserId = Number(parts[2]);
      const plan = plans[planId];
      if (plan && expectedUserId === Number(msg.from.id) && Number(payment.total_amount) === plan.stars) {
        const paymentKey = ["payment", payment.telegram_payment_charge_id] as const;
        const alreadyProcessed = await kv.get(paymentKey);
        if (!alreadyProcessed.value) {
          const key = ["user", expectedUserId] as const;
          const current = await kv.get<AppUser>(key);
          if (current.value) {
            const base = Math.max(Date.now(), current.value.accessUntil || 0);
            current.value.accessUntil = base + plan.seconds * 1000;
            await kv.atomic()
              .set(key, current.value)
              .set(paymentKey, {
                userId: expectedUserId,
                planId,
                stars: payment.total_amount,
                currency: payment.currency,
                chargeId: payment.telegram_payment_charge_id,
                at: Date.now(),
              })
              .commit();
          }
        }
      }
    }
  }

  return json({ ok: true });
}

async function router(req: Request): Promise<Response> {
  const url = new URL(req.url);
  const path = url.pathname;

  if (req.method === "GET" && path === "/") return serveStatic("./public/index.html");
  if (req.method === "GET" && path === "/styles.css") return serveStatic("./public/styles.css");
  if (req.method === "GET" && path === "/app.js") return serveStatic("./public/app.js");
  if (req.method === "GET" && path === "/health") return json({ ok: true, service: "novaplay" });

  if (req.method === "POST" && path === "/telegram/webhook") return handleTelegramWebhook(req);

  if (req.method === "POST" && path === "/api/auth") {
    const auth = await authFromRequest(req);
    if (!auth) return json({ error: "Откройте приложение через Telegram" }, 401);
    const user = await getOrCreateUser(auth);
    return json({ user: publicUser(user, auth.isAdmin) });
  }

  if (req.method === "GET" && path === "/api/me") {
    const ctx = await requireUser(req);
    if (ctx instanceof Response) return ctx;
    const event = (await kv.get<{ blackDay: boolean }>(["config", "events"])).value ?? { blackDay: false };
    return json({ user: publicUser(ctx.user, ctx.auth.isAdmin), event, supportUsername: SUPPORT_USERNAME });
  }

  if (req.method === "POST" && path === "/api/daily") {
    const ctx = await requireUser(req);
    if (ctx instanceof Response) return ctx;
    const now = Date.now();
    const day = 24 * 60 * 60 * 1000;
    if (now - ctx.user.lastDaily < day) {
      return json({ error: "Ежедневный подарок уже получен", nextAt: ctx.user.lastDaily + day }, 400);
    }
    const reward = 350 + randInt(250);
    ctx.user.balanceK += reward;
    ctx.user.lastDaily = now;
    ctx.user.xp += 100;
    await updateLevel(ctx.user);
    await kv.set(["user", ctx.user.id], ctx.user);
    return json({ ok: true, reward, user: publicUser(ctx.user, ctx.auth.isAdmin) });
  }

  if (req.method === "POST" && path === "/api/game/play") {
    const ctx = await requireUser(req);
    if (ctx instanceof Response) return ctx;
    return handleGame(req, ctx.user);
  }

  if (req.method === "GET" && path === "/api/requests") {
    const ctx = await requireUser(req);
    if (ctx instanceof Response) return ctx;
    const rows: GameRequest[] = [];
    for await (const entry of kv.list<GameRequest>({ prefix: ["requestByUser", ctx.user.id] }, { reverse: true, limit: 30 })) {
      rows.push(entry.value);
    }
    return json({ requests: rows });
  }

  if (req.method === "POST" && path === "/api/requests") {
    const ctx = await requireUser(req);
    if (ctx instanceof Response) return ctx;
    const body = await readBody(req);
    const amount = clampInt(body.amount, 1000, 1_000_000);
    const comment = String(body.comment ?? "").trim().slice(0, 120);
    if (amount < 1000) return json({ error: "Минимум 1000 K" }, 400);
    if (amount > ctx.user.balanceK) return json({ error: "Недостаточно K Coins" }, 400);

    const now = Date.now();
    const request: GameRequest = {
      id: uid("REQ"),
      userId: ctx.user.id,
      username: ctx.user.username,
      amount,
      comment,
      status: "pending",
      createdAt: now,
      updatedAt: now,
    };
    ctx.user.balanceK -= amount;
    await kv.atomic()
      .set(["user", ctx.user.id], ctx.user)
      .set(["request", request.id], request)
      .set(["requestByUser", ctx.user.id, now, request.id], request)
      .commit();
    return json({ ok: true, request, user: publicUser(ctx.user, ctx.auth.isAdmin) });
  }

  if (req.method === "POST" && path === "/api/payments/invoice") {
    const ctx = await requireUser(req);
    if (ctx instanceof Response) return ctx;
    const body = await readBody(req);
    const planId = String(body.planId ?? "") as PlanId;
    const plan = plans[planId];
    if (!plan) return json({ error: "Unknown plan" }, 400);
    try {
      const payload = `access:${planId}:${ctx.user.id}:${crypto.randomUUID().slice(0, 12)}`;
      const link = await telegramApi("createInvoiceLink", {
        title: plan.title,
        description: "Цифровой VIP-доступ NovaPlay. Внутриигровые валюты не выводятся и не обмениваются на Stars.",
        payload,
        currency: "XTR",
        prices: [{ label: plan.title, amount: plan.stars }],
      });
      return json({ ok: true, link });
    } catch (err) {
      return json({ error: err instanceof Error ? err.message : "Payment error" }, 500);
    }
  }

  if (req.method === "GET" && path === "/api/admin/dashboard") {
    const ctx = await requireAdmin(req);
    if (ctx instanceof Response) return ctx;
    const users: AppUser[] = [];
    const requests: GameRequest[] = [];
    for await (const entry of kv.list<AppUser>({ prefix: ["user"] }, { reverse: true, limit: 80 })) users.push(entry.value);
    for await (const entry of kv.list<GameRequest>({ prefix: ["request"] }, { reverse: true, limit: 80 })) requests.push(entry.value);
    const event = (await kv.get<{ blackDay: boolean }>(["config", "events"])).value ?? { blackDay: false };
    return json({ users, requests: requests.sort((a, b) => b.createdAt - a.createdAt), event });
  }

  if (req.method === "POST" && path === "/api/admin/request-status") {
    const ctx = await requireAdmin(req);
    if (ctx instanceof Response) return ctx;
    const body = await readBody(req);
    const id = String(body.id ?? "");
    const status = String(body.status ?? "") as GameRequest["status"];
    if (!["pending", "completed", "rejected"].includes(status)) return json({ error: "Bad status" }, 400);
    const found = await kv.get<GameRequest>(["request", id]);
    if (!found.value) return json({ error: "Request not found" }, 404);
    const old = found.value;
    const updated = { ...old, status, updatedAt: Date.now() };

    // If an administrator rejects a pending simulated request, frozen K is returned.
    if (old.status === "pending" && status === "rejected") {
      const userEntry = await kv.get<AppUser>(["user", old.userId]);
      if (userEntry.value) {
        userEntry.value.balanceK += old.amount;
        await kv.set(["user", old.userId], userEntry.value);
      }
    }
    await kv.set(["request", id], updated);
    // Update the user's history copy.
    for await (const entry of kv.list<GameRequest>({ prefix: ["requestByUser", old.userId] })) {
      if (entry.value.id === id) await kv.set(entry.key, updated);
    }
    await kv.set(["adminLog", Date.now(), crypto.randomUUID()], {
      adminId: ctx.user.id,
      action: "request_status",
      requestId: id,
      status,
    });
    return json({ ok: true, request: updated });
  }

  if (req.method === "POST" && path === "/api/admin/grant") {
    const ctx = await requireAdmin(req);
    if (ctx instanceof Response) return ctx;
    const body = await readBody(req);
    const userId = Number(body.userId);
    const found = await kv.get<AppUser>(["user", userId]);
    if (!found.value) return json({ error: "User not found" }, 404);
    const u = found.value;
    const deltaK = clampInt(body.k ?? 0, -100000, 100000);
    const deltaGems = clampInt(body.gems ?? 0, -10000, 10000);
    const deltaXp = clampInt(body.xp ?? 0, -100000, 100000);
    const deltaBlack = clampInt(body.blackCoins ?? 0, -100000, 100000);
    const deltaTokens = clampInt(body.tokens ?? 0, -100000, 100000);
    u.balanceK = Math.max(0, u.balanceK + deltaK);
    u.gems = Math.max(0, u.gems + deltaGems);
    u.xp = Math.max(0, u.xp + deltaXp);
    u.blackCoins = Math.max(0, u.blackCoins + deltaBlack);
    u.tokens = Math.max(0, u.tokens + deltaTokens);
    await updateLevel(u);
    await kv.set(["user", userId], u);
    await kv.set(["adminLog", Date.now(), crypto.randomUUID()], {
      adminId: ctx.user.id,
      action: "grant_internal_currency",
      userId,
      deltaK,
      deltaGems,
      deltaXp,
      deltaBlack,
      deltaTokens,
    });
    return json({ ok: true, user: u });
  }

  if (req.method === "POST" && path === "/api/admin/ban") {
    const ctx = await requireAdmin(req);
    if (ctx instanceof Response) return ctx;
    const body = await readBody(req);
    const userId = Number(body.userId);
    const found = await kv.get<AppUser>(["user", userId]);
    if (!found.value) return json({ error: "User not found" }, 404);
    found.value.banned = Boolean(body.banned);
    await kv.set(["user", userId], found.value);
    return json({ ok: true });
  }

  if (req.method === "POST" && path === "/api/admin/event") {
    const ctx = await requireAdmin(req);
    if (ctx instanceof Response) return ctx;
    const body = await readBody(req);
    const event = { blackDay: Boolean(body.blackDay) };
    await kv.set(["config", "events"], event);
    return json({ ok: true, event });
  }

  if (req.method === "POST" && path === "/api/admin/setup-webhook") {
    const ctx = await requireAdmin(req);
    if (ctx instanceof Response) return ctx;
    const body = await readBody(req);
    const baseUrl = String(body.baseUrl ?? "").replace(/\/$/, "");
    if (!/^https:\/\//i.test(baseUrl)) return json({ error: "HTTPS URL required" }, 400);
    try {
      const result = await telegramApi("setWebhook", {
        url: `${baseUrl}/telegram/webhook`,
        secret_token: WEBHOOK_SECRET,
        allowed_updates: ["message", "pre_checkout_query"],
      });
      return json({ ok: true, result });
    } catch (err) {
      return json({ error: err instanceof Error ? err.message : "Webhook error" }, 500);
    }
  }

  return json({ error: "Not found" }, 404);
}

Deno.serve({ port: Number(Deno.env.get("PORT") ?? 8000) }, async (req) => {
  try {
    return await router(req);
  } catch (err) {
    console.error(err);
    return json({ error: "Internal server error" }, 500);
  }
});
