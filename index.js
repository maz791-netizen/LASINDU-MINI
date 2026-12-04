// ==========================================
// LASINDU MINI
// Programmer: Mazen Al-Zubair
// المبرمج: مازن الزبير
// ==========================================

console.log('LASINDU MINI: بدأ تشغيل الملف');

require('dotenv').config();

const fs = require('fs');
const http = require('http');
const axios = require('axios');

const {
    default: makeWASocket,
    useMultiFileAuthState,
    DisconnectReason,
    Browsers
} = require('@whiskeysockets/baileys');

// ==========================================
// الإعدادات
// ==========================================

const PORT = process.env.PORT || 8080;

const PHONE_NUMBER = (process.env.WA_PHONE_NUMBER || '')
    .replace(/\D/g, '');

const OWNER_NUMBER = (process.env.OWNER_NUMBER || PHONE_NUMBER)
    .replace(/\D/g, '');

const GROQ_API_KEY = process.env.GROQ_API_KEY || '';

const SESSION_DIR = './session';
const ABSENCE_FILE = './absence-data.json';

let sock = null;
let pairingRequested = false;
let reconnectTimer = null;
let absenceMode = false;

const processedMessages = new Set();
const absenceReplied = new Set();

// ==========================================
// بيانات الغياب
// ==========================================

function loadAbsenceData() {
    try {
        if (fs.existsSync(ABSENCE_FILE)) {
            const data = JSON.parse(
                fs.readFileSync(ABSENCE_FILE, 'utf8')
            );

            absenceMode = Boolean(data.absenceMode);

            if (Array.isArray(data.repliedContacts)) {
                data.repliedContacts.forEach(id =>
                    absenceReplied.add(id)
                );
            }
        }
    } catch (error) {
        console.log('Absence Error:', error.message);
    }
}

function saveAbsenceData() {
    try {
        fs.writeFileSync(
            ABSENCE_FILE,
            JSON.stringify({
                absenceMode,
                repliedContacts: [...absenceReplied]
            }, null, 2)
        );
    } catch (error) {
        console.log('Save Error:', error.message);
    }
}

loadAbsenceData();

// ==========================================
// أدوات مساعدة
// ==========================================

function normalizeText(text) {
    return String(text || '')
        .toLowerCase()
        .trim()
        .replace(/[؟?!.,،؛:]/g, '')
        .replace(/\s+/g, ' ');
}

function randomReply(list) {
    return list[Math.floor(Math.random() * list.length)];
}

function isOwner(jid) {
    const number = String(jid || '')
        .split('@')[0]
        .split(':')[0]
        .replace(/\D/g, '');

    return Boolean(OWNER_NUMBER && number === OWNER_NUMBER);
}

// ==========================================
// الردود التلقائية
// ==========================================

const replyGroups = [
    {
        words: ['طفشان', 'ملل'],
        replies: [
            'الطفش يحتاج له إجازة من الطفش نفسه 😂',
            'خلّنا نطرد الملل بنكتة 🤣',
            'الملل ضيف ثقيل، لا تعطيه مفتاح البيت 😂'
        ]
    },
    {
        words: ['هههه', 'ههههه'],
        replies: [
            'دوم هالضحكة 🤣',
            'ضحكتك وصلت إلى المعالج 😂',
            'الضحك مجاني اليوم 🤖'
        ]
    },
    {
        words: ['وينك'],
        replies: [
            'موجود، بس كنت أبحث عن نفسي 😂',
            'هنا، لا تشغل فريق البحث عني 🤣'
        ]
    },
    {
        words: ['نمت', 'نايم'],
        replies: [
            'كنت أتدرب على النوم الاحترافي 😴',
            'أحيانًا أدخل وضع توفير الطاقة 😂'
        ]
    },
    {
        words: ['ماذا تفعل', 'وش تسوي'],
        replies: [
            'أحاول أفهم البشر، والمهمة صعبة 😂',
            'أرتب أفكاري الإلكترونية 🤖'
        ]
    },
    {
        words: ['أحبك'],
        replies: [
            'يا سلام على الكلام الجميل 🤍',
            'الله يديم المحبة والقلوب الطيبة ❤️'
        ]
    },
    {
        words: ['يا عسل'],
        replies: [
            'العسل أنت، والبوت مجرد سكر إلكتروني 😂🍯',
            'يا زين ذوقك وكلامك الحلو 🌹'
        ]
    },
    {
        words: ['السلام عليكم', 'سلام عليكم'],
        replies: [
            'وعليكم السلام ورحمة الله وبركاته 🌹',
            'وعليكم السلام، حيّاك الله 🤍'
        ]
    },
    {
        words: ['شكرا', 'مشكور'],
        replies: [
            'العفو، يسعدنا خدمتك دائمًا 🤍',
            'لا شكر على واجب 🌷'
        ]
    }
];

function findAutomaticReply(text) {
    const message = normalizeText(text);

    if (['كيفك', 'كيف حالك', 'كيف امورك'].includes(message)) {
        return 'الحمدلله بخير دامك بخير، وأنت كيفك؟ ❤️🌹';
    }

    if (message.includes('صباح الخير')) {
        return randomReply([
            'صباح الورد والسرور 🌹',
            'صباح الخير، أتمنى لك يومًا جميلًا ☀️',
            'صباحك سعادة وراحة بال 🤍'
        ]);
    }

    if (message.includes('مساء الخير')) {
        return randomReply([
            'مساء الورد والهدوء 🌙',
            'مساء الخير، عساك بخير وسعادة 🌹'
        ]);
    }

    const identityReplies = {
        'من المبرمج': 'المبرمج مازن الزبير 👑',
        'من صنعك': 'صممني مازن الزبير لأكون LASINDU MINI 🤖',
        'ما اسمك': 'أنا LASINDU MINI ✨',
        'هل تعرف مازن': 'بالطبع، إنه صاحب هذا البوت 👑'
    };

    if (identityReplies[message]) {
        return identityReplies[message];
    }

    for (const group of replyGroups) {
        if (group.words.some(word =>
            message === normalizeText(word)
        )) {
            return randomReply(group.replies);
        }
    }

    return null;
}

// ==========================================
// القائمة الرئيسية
// ==========================================

function mainMenu() {
    return `
╔════════════════════╗
       🤖 LASINDU MINI
╚════════════════════╝

👑 المبرمج: مازن الزبير

📌 الأوامر العامة:

.القائمة
.menu
.ping
.alive
.وقت
.تاريخ
.حالة
.مطور

🎮 الترفيه:

.نكتة
.لغز

🧠 الذكاء الاصطناعي:

.ai سؤالك
.ذكاء سؤالك

🌹 وضع الغياب:

.غياب
.حضور

╔════════════════════╗
       LASINDU MINI
╚════════════════════╝
`;
}

// ==========================================
// الذكاء الاصطناعي
// ==========================================

async function askAI(question) {
    if (!GROQ_API_KEY) {
        return 'ميزة الذكاء الاصطناعي غير مفعلة. أضف GROQ_API_KEY في Railway Variables.';
    }

    try {
        const response = await axios.post(
            'https://api.groq.com/openai/v1/chat/completions',
            {
                model: 'llama-3.3-70b-versatile',
                messages: [
                    {
                        role: 'system',
                        content: 'أنت مساعد عربي مهذب ومفيد. أجب بوضوح.'
                    },
                    {
                        role: 'user',
                        content: question
                    }
                ],
                temperature: 0.7,
                max_tokens: 700
            },
            {
                headers: {
                    Authorization: `Bearer ${GROQ_API_KEY}`,
                    'Content-Type': 'application/json'
                },
                timeout: 30000
            }
        );

        return response.data.choices?.[0]?.message?.content ||
            'لم تصل إجابة من خدمة الذكاء الاصطناعي.';

    } catch (error) {
        console.log('AI Error:', error.message);
        return 'تعذر الاتصال بالذكاء الاصطناعي الآن.';
    }
}

// ==========================================
// تنفيذ الأوامر
// ==========================================

async function handleCommand(text, jid) {
    const command = normalizeText(text);

    // أوامر المالك

    if (command === '.غياب' || command === '.حضور') {

        if (!isOwner(jid)) {
            await sock.sendMessage(jid, {
                text: 'هذا الأمر مخصص لمالك البوت فقط.'
            });
            return true;
        }

        if (command === '.غياب') {
            absenceMode = true;
            absenceReplied.clear();
            saveAbsenceData();

            await sock.sendMessage(jid, {
                text: 'تم تفعيل وضع الغياب 🌙'
            });

        } else {
            absenceMode = false;
            absenceReplied.clear();
            saveAbsenceData();

            await sock.sendMessage(jid, {
                text: 'تم إيقاف وضع الغياب والعودة للوضع الطبيعي ✅'
            });
        }

        return true;
    }

    // القائمة

    if (
        command === '.القائمة' ||
        command === '.menu' ||
        command === '.اوامر'
    ) {
        await sock.sendMessage(jid, {
            text: mainMenu()
        });
        return true;
    }

    // Ping

    if (command === '.ping') {
        await sock.sendMessage(jid, {
            text: 'Pong! 🏓 البوت يعمل بنجاح.'
        });
        return true;
    }

    // Alive

    if (command === '.alive') {
        await sock.sendMessage(jid, {
            text: 'LASINDU MINI متصل ويعمل الآن 🤖✅'
        });
        return true;
    }

    // الوقت

    if (command === '.وقت') {
        await sock.sendMessage(jid, {
            text: `الوقت الآن: ${new Date().toLocaleTimeString('ar')}`
        });
        return true;
    }

    // التاريخ

    if (command === '.تاريخ') {
        await sock.sendMessage(jid, {
            text: `التاريخ اليوم: ${new Date().toLocaleDateString('ar')}`
        });
        return true;
    }

    // الحالة

    if (command === '.حالة') {
        await sock.sendMessage(jid, {
            text:
                `حالة البوت: يعمل ✅\n` +
                `وضع الغياب: ${absenceMode ? 'مفعل' : 'متوقف'}`
        });
        return true;
    }

    // المطور

    if (command === '.مطور') {
        await sock.sendMessage(jid, {
            text: 'المبرمج: مازن الزبير 👑\nاسم البوت: LASINDU MINI 🤖'
        });
        return true;
    }

    // النكتة

    if (command === '.نكتة' || command === '.نكته') {
        await sock.sendMessage(jid, {
            text: randomReply([
                'مرة واحد اشترى سرير، نام عليه بالتقسيط 😂',
                'واحد سأل الكمبيوتر: ليش زعلان؟ قال عندي مشاكل في الذاكرة 🤣',
                'واحد دخل اختبار ذكاء، خرج يسأل عن النتيجة 😂'
            ])
        });
        return true;
    }

    // اللغز

    if (command === '.لغز') {
        await sock.sendMessage(jid, {
            text: 'ما الشيء الذي كلما أخذت منه كبر؟ 🤔'
        });
        return true;
    }

    // الذكاء الاصطناعي

    if (
        command.startsWith('.ai ') ||
        command.startsWith('.ذكاء ')
    ) {
        if (absenceMode && !isOwner(jid)) {
            return true;
        }

        const question = text.slice(text.indexOf(' ') + 1).trim();

        if (!question) {
            await sock.sendMessage(jid, {
                text: 'اكتب سؤالك بعد الأمر.'
            });
            return true;
        }

        await sock.sendMessage(jid, {
            text: 'لحظة، أفكر في الإجابة... 🧠'
        });

        const answer = await askAI(question);

        await sock.sendMessage(jid, {
            text: answer
        });

        return true;
    }

    return false;
}

// ==========================================
// استقبال الرسائل
// ==========================================

function registerMessageHandler(socket) {
    socket.ev.on('messages.upsert', async ({ messages, type }) => {
        if (type !== 'notify') return;

        for (const msg of messages) {
            try {
                if (!msg.message || msg.key.fromMe) continue;

                const jid = msg.key.remoteJid;

                if (!jid || jid === 'status@broadcast') continue;
                if (jid.endsWith('@g.us')) continue;

                const id = msg.key.id;

                if (!id || processedMessages.has(id)) continue;

                processedMessages.add(id);

                if (processedMessages.size > 3000) {
                    processedMessages.delete(
                        processedMessages.values().next().value
                    );
                }

                const content =
                    msg.message.conversation ||
                    msg.message.extendedTextMessage?.text ||
                    msg.message.imageMessage?.caption ||
                    msg.message.videoMessage?.caption ||
                    '';

                const text = String(content).trim();

                if (!text) continue;

                if (await handleCommand(text, jid)) continue;

                if (absenceMode && !isOwner(jid)) {
                    if (!absenceReplied.has(jid)) {
                        absenceReplied.add(jid);
                        saveAbsenceData();

                        await socket.sendMessage(jid, {
                            text:
                                'أهلاً بك! 🌹\n' +
                                'مازن غير متصل حالياً أو مشغول.\n' +
                                'يمكنك ترك رسالتك وسيراها عند عودته.'
                        });
                    }

                    continue;
                }

                const reply = findAutomaticReply(text);

                if (reply) {
                    await socket.sendMessage(jid, {
                        text: reply
                    });
                }

            } catch (error) {
                console.log('Message Error:', error.message);
            }
        }
    });
}

// ==========================================
// تشغيل واتساب ورمز الاقتران
// ==========================================

async function startBot() {
    console.log('LASINDU MINI: تهيئة واتساب...');

    const { state, saveCreds } =
        await useMultiFileAuthState(SESSION_DIR);

    sock = makeWASocket({
        auth: state,
        browser: Browsers.ubuntu('Chrome'),
        printQRInTerminal: false,
        markOnlineOnConnect: false,
        syncFullHistory: false
    });

    sock.ev.on('creds.update', saveCreds);

    registerMessageHandler(sock);

    let pairingRequestedForThisSocket = false;

    sock.ev.on('connection.update', async update => {
        const { connection, qr, lastDisconnect } = update;

        if (connection === 'connecting') {
            console.log('جاري الاتصال بواتساب...');
        }

        // رمز الاقتران
        if (
            qr &&
            !state.creds.registered &&
            PHONE_NUMBER &&
            !pairingRequestedForThisSocket
        ) {
            pairingRequestedForThisSocket = true;
            pairingRequested = true;

            try {
                await new Promise(resolve => setTimeout(resolve, 1500));

                const code = await sock.requestPairingCode(PHONE_NUMBER);

                console.log('');
                console.log('================================');
                console.log(' LASINDU MINI PAIRING CODE');
                console.log(' رمز اقتران واتساب: ' + code);
                console.log('================================');
                console.log('');

            } catch (error) {
                pairingRequested = false;
                pairingRequestedForThisSocket = false;

                console.log(
                    'PAIRING ERROR:',
                    error.stack || error.message
                );
            }
        }

        if (connection === 'open') {
            console.log('تم الاتصال بواتساب بنجاح ✅');
            pairingRequested = false;
        }

        if (connection === 'close') {
            const statusCode =
                lastDisconnect?.error?.output?.statusCode;

            console.log(
                'اتصال واتساب مغلق. Status:',
                statusCode || 'Unknown'
            );

            if (statusCode === DisconnectReason.loggedOut) {
                console.log('تم تسجيل الخروج. يلزم ربط الجهاز مجددًا.');
                return;
            }

            if (!reconnectTimer) {
                reconnectTimer = setTimeout(() => {
                    reconnectTimer = null;
                    pairingRequested = false;

                    startBot().catch(error => {
                        console.log(
                            'Reconnect Error:',
                            error.stack || error.message
                        );
                    });
                }, 5000);
            }
        }
    });
}

// ==========================================
// خادم Railway
// ==========================================

const server = http.createServer((req, res) => {
    res.writeHead(200, {
        'Content-Type': 'text/plain; charset=utf-8'
    });

    res.end('LASINDU MINI BOT IS ALIVE! 🤖');
});

server.listen(PORT, '0.0.0.0', () => {
    console.log(`LASINDU MINI running on port ${PORT}`);
    console.log('LASINDU MINI: خادم الحالة يعمل.');
});

// ==========================================
// بدء التشغيل
// ==========================================

console.log('LASINDU MINI: تم الوصول إلى مرحلة بدء البوت.');

if (!PHONE_NUMBER) {
    console.log(
        'تنبيه: أضف WA_PHONE_NUMBER في Railway Variables.'
    );
}

startBot().catch(error => {
    console.log(
        'FATAL STARTUP ERROR:',
        error.stack || error.message
    );
});
