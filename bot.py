import os, random, sqlite3
from telegram import Update, InlineKeyboardButton, InlineKeyboardMarkup
from telegram.ext import Application, CommandHandler, CallbackQueryHandler, ContextTypes

TOKEN=os.getenv("BOT_TOKEN")
ADMIN_ID=int(os.getenv("ADMIN_ID","0"))
DB="quiz_battle.db"

QUESTIONS=[
("Столица Казахстана?",["Алматы","Астана","Шымкент","Караганда"],1),
("Сколько минут в одном часе?",["30","45","60","90"],2),
("Какой океан самый большой?",["Атлантический","Индийский","Тихий","Северный Ледовитый"],2),
("Сколько дней в високосном году?",["365","366","364","367"],1),
("5 × 6 = ?",["25","30","35","40"],1),
("Сколько сторон у треугольника?",["2","3","4","5"],1),
]

def con():
    return sqlite3.connect(DB)

def init_db():
    c=con()
    c.execute("CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, username TEXT, points INTEGER DEFAULT 0, games INTEGER DEFAULT 0)")
    c.commit(); c.close()

def ensure_user(u):
    c=con()
    c.execute("INSERT OR IGNORE INTO users(id,username) VALUES(?,?)",(u.id,u.username or ""))
    c.execute("UPDATE users SET username=? WHERE id=?",(u.username or "",u.id))
    row=c.execute("SELECT points,games FROM users WHERE id=?",(u.id,)).fetchone()
    c.commit(); c.close()
    return row

def menu():
    return InlineKeyboardMarkup([
        [InlineKeyboardButton("🎯 Играть",callback_data="play"),InlineKeyboardButton("👤 Профиль",callback_data="profile")],
        [InlineKeyboardButton("🏆 Рейтинг",callback_data="rating"),InlineKeyboardButton("🎁 Призы",callback_data="prizes")],
        [InlineKeyboardButton("📜 Правила",callback_data="rules"),InlineKeyboardButton("💬 Поддержка",callback_data="support")]
    ])

def back():
    return InlineKeyboardMarkup([[InlineKeyboardButton("⬅️ Меню",callback_data="home")]])

async def start(update:Update, context:ContextTypes.DEFAULT_TYPE):
    p,g=ensure_user(update.effective_user)
    await update.message.reply_text(
        f"🎯 *QUIZ BATTLE*\n\nБесплатная игра на знания.\nСтавок и пополнения игрового баланса нет.\n\n⭐ Очки: *{p}*\n🎮 Игр: *{g}*",
        parse_mode="Markdown",reply_markup=menu())

async def uid(update:Update, context:ContextTypes.DEFAULT_TYPE):
    await update.message.reply_text(f"Ваш Telegram ID: `{update.effective_user.id}`",parse_mode="Markdown")

async def admin(update:Update, context:ContextTypes.DEFAULT_TYPE):
    if update.effective_user.id!=ADMIN_ID:
        await update.message.reply_text("⛔ Доступ запрещён."); return
    c=con(); n=c.execute("SELECT COUNT(*) FROM users").fetchone()[0]; c.close()
    await update.message.reply_text(f"👨‍💼 *Админ-панель*\n\nПользователей: *{n}*\n\n/broadcast Текст — рассылка",parse_mode="Markdown")

async def broadcast(update:Update, context:ContextTypes.DEFAULT_TYPE):
    if update.effective_user.id!=ADMIN_ID: return
    text=update.message.text.partition(" ")[2].strip()
    if not text:
        await update.message.reply_text("Использование: /broadcast Текст"); return
    c=con(); ids=[r[0] for r in c.execute("SELECT id FROM users")]; c.close()
    sent=0
    for i in ids:
        try:
            await context.bot.send_message(i,f"📢 *QUIZ BATTLE*\n\n{text}",parse_mode="Markdown"); sent+=1
        except: pass
    await update.message.reply_text(f"Отправлено: {sent}")

async def buttons(update:Update, context:ContextTypes.DEFAULT_TYPE):
    q=update.callback_query; await q.answer(); ensure_user(q.from_user)
    if q.data=="home":
        await q.edit_message_text("🎯 *QUIZ BATTLE*\n\nГлавное меню.",parse_mode="Markdown",reply_markup=menu()); return
    if q.data=="play":
        idx=random.randrange(len(QUESTIONS)); question,answers,correct=QUESTIONS[idx]
        kb=[[InlineKeyboardButton(a,callback_data=f"a:{idx}:{i}")] for i,a in enumerate(answers)]
        kb.append([InlineKeyboardButton("⬅️ Назад",callback_data="home")])
        await q.edit_message_text(f"🧠 *Вопрос*\n\n{question}",parse_mode="Markdown",reply_markup=InlineKeyboardMarkup(kb)); return
    if q.data.startswith("a:"):
        _,si,sa=q.data.split(":"); idx=int(si); ans=int(sa)
        question,answers,correct=QUESTIONS[idx]
        win=ans==correct; delta=100 if win else 0
        c=con(); c.execute("UPDATE users SET points=points+?, games=games+1 WHERE id=?",(delta,q.from_user.id))
        p=c.execute("SELECT points FROM users WHERE id=?",(q.from_user.id,)).fetchone()[0]; c.commit(); c.close()
        text=(f"✅ *Правильно!*\n\n+100 очков\n⭐ Всего: *{p}*" if win else f"❌ *Неверно.*\n\nПравильный ответ: *{answers[correct]}*\n⭐ Очки: *{p}*")
        kb=InlineKeyboardMarkup([[InlineKeyboardButton("🎯 Следующий вопрос",callback_data="play")],[InlineKeyboardButton("🏆 Рейтинг",callback_data="rating")],[InlineKeyboardButton("⬅️ Меню",callback_data="home")]])
        await q.edit_message_text(text,parse_mode="Markdown",reply_markup=kb); return
    if q.data=="profile":
        c=con(); p,g=c.execute("SELECT points,games FROM users WHERE id=?",(q.from_user.id,)).fetchone(); c.close()
        await q.edit_message_text(f"👤 *Профиль*\n\nID: `{q.from_user.id}`\n⭐ Очки: *{p}*\n🎮 Игр: *{g}*",parse_mode="Markdown",reply_markup=back()); return
    if q.data=="rating":
        c=con(); rows=c.execute("SELECT username,points FROM users ORDER BY points DESC LIMIT 10").fetchall(); c.close()
        lines=[f"{i}. @{u or 'player'} — {p}" for i,(u,p) in enumerate(rows,1)]
        await q.edit_message_text("🏆 *Рейтинг*\n\n"+("\n".join(lines) if lines else "Пока пусто."),parse_mode="Markdown",reply_markup=back()); return
    if q.data=="prizes":
        await q.edit_message_text("🎁 *Призы*\n\n🥇 1 место — приз от организатора\n🥈 2 место — приз от организатора\n🥉 3 место — приз от организатора\n\nУчастие бесплатное.",parse_mode="Markdown",reply_markup=back()); return
    if q.data=="rules":
        await q.edit_message_text("📜 *Правила*\n\n1. Участие бесплатное.\n2. Правильный ответ = 100 очков.\n3. Рейтинг по очкам.\n4. Призы предоставляет организатор.\n5. Ставок и вывода игрового баланса нет.",parse_mode="Markdown",reply_markup=back()); return
    await q.edit_message_text("💬 *Поддержка*\n\nЗамени здесь @your_support на свой Telegram.",parse_mode="Markdown",reply_markup=back())

def main():
    if not TOKEN: raise SystemExit("Добавьте BOT_TOKEN в Environment Variables.")
    init_db()
    app=Application.builder().token(TOKEN).build()
    app.add_handler(CommandHandler("start",start))
    app.add_handler(CommandHandler("id",uid))
    app.add_handler(CommandHandler("admin",admin))
    app.add_handler(CommandHandler("broadcast",broadcast))
    app.add_handler(CallbackQueryHandler(buttons))
    app.run_polling()

if __name__=="__main__":
    main()
