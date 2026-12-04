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

// ⚠️ مفتاح API
const GROQ_API_KEY = process.env.GROQ_API_KEY; 
const phoneNumber = "967784693919"; 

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
        if (!msg.message) return; 

        // --- فلتر الوقت لمنع التكرار ---
        const timestamp = msg.messageTimestamp * 1000;
        const timeDiff = Math.abs(Date.now() - timestamp);
        
        // إذا كانت الرسالة قديمة (أكثر من 5 ثوانٍ)، فهي غالباً رد أرسله البوت، فتجاهلها
        if (timeDiff > 5000) return;

        let text = (msg.message.conversation || msg.message.extendedTextMessage?.text || "").toLowerCase().trim();
        const sender = msg.key.remoteJid;
        let reply = null;

        // --- الرد التلقائي (يعمل فقط إذا كنت لا تستخدم "مراسلة نفسك" وتجاهل الأوامر) ---
        if (!sender.endsWith('@g.us') && !text.startsWith('.') && !msg.key.fromMe) {
            if (!autoReplyCache.has(sender)) {
                reply = `╭━━〔 🤖 بوت مازن 〕━━╮\n┃ أهلاً بك! مازن غير متصل حالياً 📴\n┃ أو مشغول، لكن أنا هنا لخدمتك.\n┃ يمكنك ترك رسالتك وسيراها فور عودته 🤍\n╰━━━━━━━━━━━━━━━━━━━━━━╯`;
                autoReplyCache.add(sender);
                setTimeout(() => { autoReplyCache.delete(sender); }, 3600000);
            }
        }
        
        // --- الأوامر والردود ---
        else if (text.includes("مازن") || text.includes("يا مازن")) reply = getRandomReply(botReplies.mazen);
        else if (text.includes("صباح الخير") || text.includes("صباحو")) reply = getRandomReply(botReplies.greetings);
        else if (text.includes("مساء الخير")) reply = getRandomReply(botReplies.evening);
        else if (text.includes("فديتك") || text.includes("أحبك") || text.includes("حبيبي")) reply = getRandomReply(botReplies.romantic);
        else if (text.includes("كيفك") || text.includes("كيف حالك") || text.includes("الو") || text.includes("هلا") || text.includes("السلام عليكم")) reply = getRandomReply(botReplies.hello);
        else if (text.includes("مع السلامة") || text.includes("باي") || text.includes("تصبح على خير")) reply = getRandomReply(botReplies.bye);
        else if (text.includes("من أنت")) reply = getRandomReply(botReplies.sarcastic);

        else if (text === '.القائمة' || text === '.menu' || text === '.اوامر') {
            const now = new Date();
            reply = `╭─────♡◉◉◉♡─────⌬\n💖 Hello User...! 🌸\n🌷 Welcome to LASINDU MINI Menu ✨\n╰─────♡◉◉◉♡─────⌬\n\n📅 Date: ${now.toLocaleDateString('ar-EG')}\n⌚ Time: ${now.getHours()}:${now.getMinutes()}\n🔰 Prefix: [ . ]\n\n─────────────── 💗\n✨ Reply with a number: ✨\n① 🛠️ System\n② 🎮 Fun & AI\n③ 💬 Auto Reply\n─────────────── 🌸`;
        }
        
        else if (text === '1') reply = `🛠️ *System Commands*\n▸ .القائمة\n▸ .وقت\n▸ .تاريخ`;
        else if (text === '2') reply = `🎮 *Fun & AI Commands*\n▸ .ai [سؤالك]\n▸ .نكتة\n▸ .لغز`;
        else if (text === '3') reply = `💬 *Auto Reply*\n▸ يعمل تلقائياً عندما تكون غير متصل.`;

        else if (text === '.وقت') {
            const now = new Date();
            reply = `🕒 الوقت: ${now.getHours()}:${now.getMinutes()}\n📅 التاريخ: ${now.toLocaleDateString('ar-EG')}`;
        }
        else if (text === '.نكتة' || text === '.نكته') reply = getRandomReply(jokes);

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
