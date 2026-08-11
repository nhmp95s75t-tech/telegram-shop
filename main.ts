const TOKEN = Deno.env.get("BOT_TOKEN");

if (!TOKEN) {
  throw new Error("BOT_TOKEN не найден");
}

const API = `https://api.telegram.org/bot${TOKEN}`;

async function sendMessage(chatId: number, text: string, replyMarkup?: object) {
  await fetch(`${API}/sendMessage`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      chat_id: chatId,
      text,
      parse_mode: "HTML",
      reply_markup: replyMarkup,
    }),
  });
}

Deno.serve(async (req) => {
  if (req.method === "GET") {
    return new Response("Telegram bot is running ✅");
  }

  if (req.method !== "POST") {
    return new Response("OK");
  }

  const update = await req.json();

  if (update.message) {
    const chatId = update.message.chat.id;
    const text = update.message.text || "";

    if (text === "/start") {
      await sendMessage(
        chatId,
        "🎮 <b>ВИКТОРИНА БИТВА</b>\n\nДобро пожаловать!\nВыбирай действие:",
        {
          inline_keyboard: [
            [{ text: "🎯 Играть", callback_data: "play" }],
            [{ text: "👤 Профиль", callback_data: "profile" }],
            [{ text: "🏆 Рейтинг", callback_data: "rating" }],
          ],
        },
      );
    } else {
      await sendMessage(chatId, "Напиши /start");
    }
  }

  if (update.callback_query) {
    const q = update.callback_query;
    const chatId = q.message.chat.id;

    await fetch(`${API}/answerCallbackQuery`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        callback_query_id: q.id,
      }),
    });

    if (q.data === "play") {
      await sendMessage(
        chatId,
        "🎯 <b>Вопрос:</b>\n\nСтолица Казахстана?",
        {
          inline_keyboard: [
            [
              { text: "Алматы", callback_data: "wrong" },
              { text: "Астана", callback_data: "correct" },
            ],
          ],
        },
      );
    } else if (q.data === "correct") {
      await sendMessage(chatId, "✅ Правильно! +1 очко");
    } else if (q.data === "wrong") {
      await sendMessage(chatId, "❌ Неправильно. Правильный ответ: Астана.");
    } else if (q.data === "profile") {
      await sendMessage(chatId, `👤 Ваш Telegram ID: ${q.from.id}`);
    } else if (q.data === "rating") {
      await sendMessage(chatId, "🏆 Рейтинг пока пуст.");
    }
  }

  return new Response("OK");
});
