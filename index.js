/*
╔══════════════════════════════════════╗
║        LASINDU MINI BOT             ║
║        Programmer: Mazen Al-Zubair  ║
║        المبرمج: مازن الزبير         ║
║        جميع الحقوق محفوظة           ║
╚══════════════════════════════════════╝
*/

const { default: makeWASocket, useMultiFileAuthState, DisconnectReason, Browsers, delay } = require('@whiskeysockets/baileys');
const axios = require('axios');
const http = require('http');

// ⚠️ ضع مفتاح API هنا
const GROQ_API_KEY = process.env.GROQ_API_KEY; 
const phoneNumber = "967784693919"; 

// 🌟 قاعدة بيانات الردود التلقائية
const botReplies = {
    greetings: ["صباح النور والسرور ☀️", "صباح العسل 😂", "صباح الورد 🌹"],
    evening: ["مساء الورد 🌹", "مساء النور ✨", "مساء السعادة 😂"],
    romantic: ["فداك الكلام الحلو ❤️", "قلبك بخير 🤍", "يا سلام على الكلام العسل 🌹"],
    sarcastic: ["أبحث عن معنى الحياة 😂", "أراقب كمية الفضول 🤣"],
    mazen: ["تفضل يا عزيزي أمر تدلل، أخوك المبرمج مازن تحت خدمتك 🤍✨", "يا هلا بمازن، صاحب البوت الأسطوري! 👑"],
    hello: ["أهلاً وسهلاً 🌹", "هلا والله ومليون غلا ✨", "أهلاً بك، نورت المكان 🤍"],
    bye: ["في أمان الله 🤍", "إلى اللقاء ✨", "مع السلامة يا غالي 👋"]
};

const getRandomReply = (array) => array[Math.floor(Math.random() * array.length)];
const jokes = ["مرة واحد اشترى كتاب 'كيف تصبح غنياً'... دفعه لصاحبه 😂", "واحد راح للطبيب قاله: كل ما آكل موز يطلع لي في راسي! قاله: جرب تاكله من فمك 🤣"];

// ذاكرة لمنع تكرار رسالة الغياب لنفس الشخص
const autoReplyCache = new Set(); 

http.createServer((req, res) => { res.write("LASINDU MINI BOT IS ALIVE!"); res.end(); }).listen(process.env.PORT || 3000, () => { console.log("🌐 Web server is running."); });

async function startBot() {
    const { state, saveCreds } = await useMultiFileAuthState('session');
    const sock = makeWASocket({ auth: state, printQRInTerminal: false, browser: Browsers.ubuntu("Chrome"), connectTimeoutMs: 60000, defaultQueryTimeoutMs: 0 });

    sock.ev.on('creds.update', saveCreds);

    sock.ev.on('connection.update', async (update) => {
        const { connection, lastDisconnect } = update;
        if (connection === 'close') {
            const shouldReconnect = lastDisconnect?.error?.output?.statusCode !== DisconnectReason.loggedOut;
            if (shouldReconnect) setTimeout(() => startBot(), 5000);
        } else if (connection === 'open') {
            console.log('✅ البوت متصل الآن ويعمل!');
        }
        
        if (!sock.authState.creds.registered && connection === 'connecting') {
            await delay(5000); 
            try {
                const code = await sock.requestPairingCode(phoneNumber);
                console.log(`\n╭━━〔 🔑 رمز الاقتران: ${code.match(/.{1,4}/g).join('-')} 〕━━╮\n`);
            } catch (error) { console.log('❌ خطأ في طلب الرمز'); }
        }
    });

    sock.ev.on('messages.upsert', async (m) => {
        const msg = m.messages[0];
        // تم تعديل هذا السطر لكي يرد على رسائلك لنفسك أيضاً
        if (!msg.message) return; 

        let text = (msg.message.conversation || msg.message.extendedTextMessage?.text || "").toLowerCase().trim();
        const sender = msg.key.remoteJid;
        let reply = null;

        // --- نظام الرد التلقائي عندما تكون غير متصل (مع الذاكرة) ---
        if (!sender.endsWith('@g.us') && !text.startsWith('.')) {
            if (!autoReplyCache.has(sender)) {
                reply = `╭━━〔 🤖 بوت مازن 〕━━╮
┃ أهلاً بك! مازن غير متصل حالياً 📴
┃ أو مشغول، لكن أنا هنا لخدمتك.
┃ يمكنك ترك رسالتك وسيراها فور عودته 🤍
╰━━━━━━━━━━━━━━━━━━━━━━╯`;
                autoReplyCache.add(sender);
                // مسح الذاكرة بعد ساعة
                setTimeout(() => { autoReplyCache.delete(sender); }, 3600000);
            }
        }
        
        // --- الردود التلقائية ---
        else if (text.includes("مازن") || text.includes("يا مازن")) reply = getRandomReply(botReplies.mazen);
        else if (text.includes("صباح الخير") || text.includes("صباحو")) reply = getRandomReply(botReplies.greetings);
        else if (text.includes("مساء الخير")) reply = getRandomReply(botReplies.evening);
        else if (text.includes("فديتك") || text.includes("أحبك") || text.includes("حبيبي")) reply = getRandomReply(botReplies.romantic);
        else if (text.includes("كيفك") || text.includes("كيف حالك") || text.includes("الو") || text.includes("هلا") || text.includes("السلام عليكم")) reply = getRandomReply(botReplies.hello);
        else if (text.includes("مع السلامة") || text.includes("باي") || text.includes("تصبح على خير")) reply = getRandomReply(botReplies.bye);
        else if (text.includes("من أنت")) reply = getRandomReply(botReplies.sarcastic);

        // --- القائمة الفخمة ---
        else if (text === '.القائمة' || text === '.menu' || text === '.اوامر') {
            const now = new Date();
            reply = `╭─────♡◉◉◉♡─────⌬
💖 Hello User...! 🌸
🌷 Welcome to LASINDU MINI Menu ✨
╰─────♡◉◉◉♡─────⌬

📅 Date: ${now.toLocaleDateString('ar-EG')}
⌚ Time: ${now.getHours()}:${now.getMinutes()}
🔰 Prefix: [ . ]

─────────────── 💗
✨ Reply with a number: ✨
① 🛠️ System
② 🎮 Fun & AI
③ 💬 Auto Reply
─────────────── 🌸`;
        }
        
        // --- الأقسام ---
        else if (text === '1') reply = `🛠️ *System Commands*\n▸ .القائمة\n▸ .وقت\n▸ .تاريخ`;
        else if (text === '2') reply = `🎮 *Fun & AI Commands*\n▸ .ai [سؤالك]\n▸ .نكتة\n▸ .لغز`;
        else if (text === '3') reply = `💬 *Auto Reply*\n▸ يعمل تلقائياً عندما تكون غير متصل.`;

        // --- الأوامر الفردية ---
        else if (text === '.وقت') {
            const now = new Date();
            reply = `🕒 الوقت: ${now.getHours()}:${now.getMinutes()}\n📅 التاريخ: ${now.toLocaleDateString('ar-EG')}`;
        }
        else if (text === '.نكتة' || text === '.نكته') reply = getRandomReply(jokes);

        // --- الذكاء الاصطناعي ---
        else if (text.startsWith('.ai ') || text.startsWith('.ذكاء ')) {
            const prompt = text.slice(4).trim();
            if (!prompt) reply = '🧠 يرجى كتابة سؤالك.';
            else {
                try {
                    await sock.sendMessage(sender, { text: '⏳ جاري التفكير...' }, { quoted: msg });
                    const response = await axios.post('https://api.groq.com/openai/v1/chat/completions', {
                        model: "llama3-8b-8192",
                        messages: [{ role: "system", content: "أنت بوت ذكي اسمك LASINDU MINI، مبرمجك مازن الزبير. أجب بالعربية بأسلوب مفيد ومرح." }, { role: "user", content: prompt }]
                    }, { headers: { 'Authorization': `Bearer ${GROQ_API_KEY}`, 'Content-Type': 'application/json' } });
                    reply = `🤖 *LASINDU MINI AI:*\n\n${response.data.choices[0].message.content}`;
                } catch (error) { reply = '❌ خطأ في الاتصال بالذكاء الاصطناعي.'; }
            }
        }

        if (reply) await sock.sendMessage(sender, { text: reply }, { quoted: msg });
    });
}

startBot();
