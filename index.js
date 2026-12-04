// ==========================================
// 🤖 LASINDU MINI
// Programmer: Mazen Al-Zubair
// المبرمج: مازن الزبير
// ==========================================

require('dotenv').config();

const fs = require('fs');
const path = require('path');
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

const PORT = process.env.PORT || 3000;
const WA_PHONE_NUMBER = (process.env.WA_PHONE_NUMBER || '').replace(/\D/g, '');
const GROQ_API_KEY = process.env.GROQ_API_KEY || '';

const SESSION_DIR = './session';
const ABSENCE_FILE = './absence-data.json';

let sock;
let pairingRequested = false;

const processedMessages = new Set();
const absenceReplied = new Set();

// ==========================================
// بيانات الغياب
// ==========================================

let absenceMode = false;

function loadAbsenceData() {
    try {
        if (fs.existsSync(ABSENCE_FILE)) {
            const data = JSON.parse(fs.readFileSync(ABSENCE_FILE, 'utf8'));
            absenceMode = Boolean(data.absenceMode);

            if (Array.isArray(data.repliedContacts)) {
                data.repliedContacts.forEach(id => absenceReplied.add(id));
            }
        }
    } catch (error) {
        console.log('تعذر تحميل بيانات الغياب:', error.message);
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
        console.log('تعذر حفظ بيانات الغياب:', error.message);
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

function containsAny(text, words) {
    return words.some(word => text.includes(word));
}

// ==========================================
// الردود المضحكة
// ==========================================

const funnyReplies = {
    'طفشان': [
        'الطفش يحتاج له إجازة من الطفش نفسه 😂',
        'غيّر جوك، يمكن الطفش يغيّر عنوانه 🤣',
        'عندي لك نكتة، بس لا تحاسبني إذا زاد الطفش 😂'
    ],

    'هههه': [
        'دوم هالضحكة، لا تقطع عنا البث 🤣',
        'ضحكتك وصلت إلى المعالج 😂',
        'استمر، الضحك مجاني اليوم 🤖'
    ],

    'وينك': [
        'موجود، بس كنت أبحث عن نفسي 😂',
        'هنا، لا تشغل فريق البحث عني 🤣',
        'كنت في اجتماع مهم مع نفسي 😂'
    ],

    'نمت': [
        'لا، كنت أتدرب على النوم الاحترافي 😴',
        'أنا ما أنام، بس أحيانًا أدخل وضع توفير الطاقة 😂'
    ],

    'ماذا تفعل': [
        'أحاول أفهم البشر، والمهمة صعبة 😂',
        'أرتب أفكاري الإلكترونية 🤖',
        'أنتظر سؤالًا يخليني أستخدم كامل قدراتي 😂'
    ],

    'ملل': [
        'الملل ضيف ثقيل، لا تعطيه مفتاح البيت 😂',
        'خلّنا نطرد الملل بنكتة 🤣'
    ]
};

// ==========================================
// الردود الساخرة الخفيفة
// ==========================================

const sarcasticReplies = {
    'أنت من': [
        'أنا السؤال الذي لم تجد له إجابة 😂',
        'أنا LASINDU MINI، والباقي تفاصيل 🤖'
    ],

    'لا تفهم': [
        'اشرح لي أكثر، يمكن أفهم قبل نهاية اليوم 🤣',
        'أعطني فرصة، المعالج ما زال يفكر 😂'
    ],

    'اسكت': [
        'حاضر، سأدخل وضع الصمت الدرامي 🤐',
        'تم تفعيل الصمت... لمدة ثلاث ثوانٍ 😂'
    ],

    'أنت فاشل': [
        'شكرًا على التقييم، سنرسله لقسم التطوير 😂',
        'النقد مقبول، لكن وين التحديث؟ 🤖'
    ],

    'لا تعرف شيئا': [
        'صحيح، لكن عندي فضول أعرف لماذا أنت غاضب 😏',
        'كل يوم أتعلم شيئًا جديدًا، حتى منك 😂'
    ],

    'غبي': [
        'الذكاء الاصطناعي يتقبل النقد، لكن ليس الإهانات المجانية 🤖',
        'يمكن تحتاج تحدث تعريفات المزاح عندك 😂'
    ]
};

// ==========================================
// ردود الحب والمودة
// ==========================================

const affectionReplies = {
    'أحبك': [
        'يا سلام على الكلام الجميل، المحبة متبادلة 🤍',
        'الله يديم المحبة والقلوب الطيبة ❤️',
        'كلامك جميل، تسلم يا صاحب الذوق 🌹'
    ],

    'يا عسل': [
        'العسل أنت، والبوت مجرد سكر إلكتروني 😂🍯',
        'يا زين ذوقك وكلامك الحلو 🌹'
    ],

    'فديتك': [
        'تسلم، ما عليك زود يا غالي ❤️',
        'الله يحفظك ويسعد أيامك 🤍'
    ],

    'اشتقت لك': [
        'الغياب يطول، لكن الود يبقى 🤍',
        'وجودك له مكانة جميلة، أهلًا بعودتك ❤️'
    ],

    'يا قلبي': [
        'الله يسعد قلبك ويحفظك 🌹',
        'يا زين الكلام لما يجي من أهل الذوق 🤍'
    ],

    'أنت جميل': [
        'الجمال في ذوقك الراقي ✨',
        'هذا من لطفك، تسلم 🌹'
    ],

    'حبيبي': [
        'يا مرحبًا بأهل الذوق والمحبة 🤍',
        'الله يسعدك يا صاحب القلب الطيب ❤️'
    ]
};

// ==========================================
// الردود الرومانسية الهادئة
// ==========================================

const romanticReplies = {
    'وحشتني': [
        'وجودك له طعم جميل، والغياب ما ينسّي الود ❤️',
        'بعض الأشخاص حضورهم يترك أثرًا جميلًا 🤍'
    ],

    'أحب كلامك': [
        'لأن الكلام الجميل يليق بأصحاب القلوب الجميلة 🌹',
        'ذوقك هو الأجمل، وكلامك يسعد القلب 🤍'
    ],

    'أنت مميز': [
        'التميز في عيون من يعرفون قيمة الأشياء 🤍',
        'كلامك وحده كفيل بصناعة يوم جميل ✨'
    ],

    'يا روحي': [
        'يا زين الكلام لما يجي من شخص ذوق ✨',
        'الله يديم الود والكلام الطيب ❤️'
    ],

    'لا تغيب': [
        'بعض الناس وجودهم يترك أثرًا لا يُنسى ❤️',
        'الود الطيب ما تقطعه المسافات 🤍'
    ]
};

// ==========================================
// الردود المحترمة والرسمية
// ==========================================

const respectfulReplies = {
    'السلام عليكم': [
        'وعليكم السلام ورحمة الله وبركاته، أهلًا وسهلًا 🌹',
        'وعليكم السلام، حيّاك الله ونوّرت 🤍'
    ],

    'شكرا': [
        'العفو، يسعدنا خدمتك دائمًا 🤍',
        'لا شكر على واجب، في خدمتك 🌷'
    ],

    'لو سمحت': [
        'تفضل، نحن في خدمتك 🌷',
        'أكيد، تفضل بما تريد.'
    ],

    'ممكن سؤال': [
        'بالتأكيد، تفضل بسؤالك.',
        'أهلًا بك، اسأل ما تريد.'
    ],

    'كيف الحال': [
        'الحمد لله بخير، شكرًا لسؤالك، وأنت كيف حالك؟',
        'بخير والحمد لله، أتمنى أن تكون بخير أيضًا 🌹'
    ],

    'جزاك الله خير': [
        'وإياك، بارك الله فيك ونفع بك.',
        'آمين، وإياك يا رب 🤍'
    ],

    'الله يسعدك': [
        'آمين، ويسعد قلبك وأيامك 🤍',
        'الله يسعدك أضعاف ما دعوت 🌹'
    ]
};

// ==========================================
// ردود الثقة والتعريف بالبوت
// ==========================================

const identityReplies = {
    'من المبرمج': 'خلف هذا الإبداع المبرمج مازن الزبير 👑',

    'من صنعك': 'صممني مازن الزبير لأكون LASINDU MINI 🤖',

    'أنت مشهور': 'الشهرة ليست هدفي، لكن القائمة مفتوحة 😂',

    'أنت قوي': 'القوة في الأداء، والفخامة في التفاصيل 👑',

    'ما اسمك': 'أنا LASINDU MINI، مساعدك الإلكتروني ✨',

    'هل تعرف مازن': 'بالطبع، إنه المبرمج وصاحب هذا البوت 👑'
};

// ==========================================
// الردود العامة
// ==========================================

const generalReplies = {
    greeting: [
        'أهلًا وسهلًا بك 🌹',
        'يا مرحبًا، نورت المحادثة 🤍',
        'أهلًا بك، كيف أقدر أساعدك؟'
    ],

    morning: [
        'صباح الورد والسرور 🌹',
        'صباح الخير، أتمنى لك يومًا جميلًا ☀️',
        'صباحك سعادة وراحة بال 🤍'
    ],

    evening: [
        'مساء الورد والهدوء 🌙',
        'مساء الخير، عساك بخير وسعادة 🌹',
        'مساؤك جميل مثل ذوقك 🤍'
    ],

    thanks: [
        'العفو، هذا واجبنا 🤍',
        'تسلم، بالخدمة دائمًا 🌹'
    ],

    goodbye: [
        'في أمان الله، نراك على خير 🌹',
        'سعدنا بوجودك، يومك جميل 🤍'
    ]
};

// ==========================================
// البحث عن الردود
// ==========================================

function findAutomaticReply(text) {
    const message = normalizeText(text);

    if (!message) return null;

    // الرد المخصص الذي طلبه مازن
    if (
        message === 'كيفك' ||
        message === 'كيف حالك' ||
        message === 'كيف امورك'
    ) {
        return 'الحمدلله بخير دامك بخير يا عسل، وأنت كيفك؟ ❤️🌹';
    }

    // الردود ذات العبارات الأكثر تحديدًا أولًا
    const groups = [
        funnyReplies,
        sarcasticReplies,
        affectionReplies,
        romanticReplies,
        respectfulReplies
    ];

    for (const group of groups) {
        for (const [keyword, replies] of Object.entries(group)) {
            if (message === normalizeText(keyword)) {
                return randomReply(replies);
            }
        }
    }

    // ردود التعريف بالبوت
    for (const [keyword, reply] of Object.entries(identityReplies)) {
        if (message === normalizeText(keyword)) {
            return reply;
        }
    }

    if (
        message.includes('صباح الخير') ||
        message === 'صباح'
    ) {
        return randomReply(generalReplies.morning);
    }

    if (
        message.includes('مساء الخير') ||
        message === 'مساء'
    ) {
        return randomReply(generalReplies.evening);
    }

    if (
        message === 'السلام عليكم' ||
        message === 'سلام عليكم'
    ) {
        return randomReply(generalReplies.greeting);
    }

    if (
        message === 'شكرا' ||
        message === 'مشكور'
    ) {
        return randomReply(generalReplies.thanks);
    }

    if (
        message === 'مع السلامة' ||
        message === 'باي'
    ) {
        return randomReply(generalReplies.goodbye);
    }

    return null;
}

// ==========================================
// قائمة البوت
// ==========================================

function mainMenu() {
    return `
╔════════════════════╗
       🤖 LASINDU MINI
╚════════════════════╝

👤 المبرمج: مازن الزبير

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

⚙️ معلومات:
البوت يعمل بنظام الردود التلقائية
والذكاء الاصطناعي عند توفر مفتاح API.

╔════════════════════╗
       LASINDU MINI
╚════════════════════╝
`;
}

// ==========================================
// الذكاء الاصطناعي - Groq
// ==========================================

async function askAI(question) {
    if (!GROQ_API_KEY) {
        return 'ميزة الذكاء الاصطناعي غير مفعلة حاليًا.';
    }

    try {
        const response = await axios.post(
            'https://api.groq.com/openai/v1/chat/completions',
            {
                model: 'llama-3.3-70b-versatile',
                messages: [
                    {
                        role: 'system',
                        content: 'أنت مساعد عربي مهذب ومفيد. أجب بوضوح واختصار.'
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

        return response.data.choices[0].message.content;

    } catch (error) {
        console.log('AI Error:', error.response?.data || error.message);
        return 'تعذر الاتصال بالذكاء الاصطناعي الآن، حاول لاحقًا.';
    }
}

// ==========================================
// معالجة الأوامر
// ==========================================

async function handleCommand(text, jid) {
    const command = normalizeText(text);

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

    if (command === '.ping') {
        await sock.sendMessage(jid, {
            text: 'Pong! 🏓 LASINDU MINI يعمل بنجاح.'
        });
        return true;
    }

    if (command === '.alive') {
        await sock.sendMessage(jid, {
            text: 'أنا متصل وأعمل الآن 🤖✅'
        });
        return true;
    }

    if (command === '.وقت') {
        await sock.sendMessage(jid, {
            text: `الوقت الآن: ${new Date().toLocaleTimeString('ar')}`
        });
        return true;
    }

    if (command === '.تاريخ') {
        await sock.sendMessage(jid, {
            text: `التاريخ اليوم: ${new Date().toLocaleDateString('ar')}`
        });
        return true;
    }

    if (command === '.حالة') {
        await sock.sendMessage(jid, {
            text: `حالة البوت: يعمل ✅\nوضع الغياب: ${absenceMode ? 'مفعل' : 'متوقف'}`
        });
        return true;
    }

    if (command === '.مطور') {
        await sock.sendMessage(jid, {
            text: 'المبرمج: مازن الزبير 👑\nاسم البوت: LASINDU MINI 🤖'
        });
        return true;
    }

    if (command === '.نكتة' || command === '.نكته') {
        const jokes = [
            'مرة واحد اشترى سرير، نام عليه بالتقسيط 😂',
            'واحد سأل الكمبيوتر: ليش زعلان؟ قال له: عندي مشاكل في الذاكرة 🤣',
            'واحد دخل اختبار ذكاء، خرج يسأل عن النتيجة 😂'
        ];

        await sock.sendMessage(jid, {
            text: randomReply(jokes)
        });
        return true;
    }

    if (command === '.لغز') {
        await sock.sendMessage(jid, {
            text: 'ما الشيء الذي كلما أخذت منه كبر؟ 🤔\n\nاكتب إجابتك!'
        });
        return true;
    }

    if (command.startsWith('.ai ') || command.startsWith('.ذكاء ')) {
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
// الاتصال بواتساب
// ==========================================

async function startBot() {
    const { state, saveCreds } = await useMultiFileAuthState(SESSION_DIR);

    sock = makeWASocket({
        auth: state,
        browser: Browsers.ubuntu('Chrome'),
        printQRInTerminal: false,
        markOnlineOnConnect: true,
        syncFullHistory: false
    });

    sock.ev.on('creds.update', saveCreds);

    // ======================================
    // رمز ربط واتساب
    // ======================================

    sock.ev.on('connection.update', async update => {
        const { connection, lastDisconnect } = update;

        if (
            connection === 'connecting' &&
            !state.creds.registered &&
            WA_PHONE_NUMBER &&
            !pairingRequested
        ) {
            pairingRequested = true;

            try {
                const code = await sock.requestPairingCode(WA_PHONE_NUMBER);
                console.log('\n================================');
                console.log('LASINDU MINI PAIRING CODE:');
                console.log(code);
                console.log('================================\n');
            } catch (error) {
                pairingRequested = false;
                console.log('Pairing error:', error.message);
            }
        }

        if (connection === 'open') {
            console.log('LASINDU MINI connected successfully ✅');
        }

        if (connection === 'close') {
            const statusCode =
                lastDisconnect?.error?.output?.statusCode;

            const shouldReconnect =
                statusCode !== DisconnectReason.loggedOut;

            console.log('Connection closed. Reconnect:', shouldReconnect);

            if (shouldReconnect) {
                pairingRequested = false;
                setTimeout(startBot, 3000);
            } else {
                console.log('تم تسجيل الخروج. احذف الجلسة فقط إذا أردت ربطًا جديدًا.');
            }
        }
    });

    // ======================================
    // استقبال الرسائل
    // ======================================

    sock.ev.on('messages.upsert', async ({ messages, type }) => {
        if (type !== 'notify') return;

        for (const msg of messages) {
            try {
                if (!msg.message) continue;

                // تجاهل رسائل البوت نفسه
                if (msg.key.fromMe) continue;

                const jid = msg.key.remoteJid;

                if (!jid || jid === 'status@broadcast') continue;

                // تجاهل المجموعات في هذه النسخة
                if (jid.endsWith('@g.us')) continue;

                // منع معالجة الرسالة نفسها مرتين
                const messageId = msg.key.id;

                if (!messageId || processedMessages.has(messageId)) {
                    continue;
                }

                processedMessages.add(messageId);

                if (processedMessages.size > 3000) {
                    const first = processedMessages.values().next().value;
                    processedMessages.delete(first);
                }

                const messageContent =
                    msg.message.conversation ||
                    msg.message.extendedTextMessage?.text ||
                    msg.message.imageMessage?.caption ||
                    msg.message.videoMessage?.caption ||
                    '';

                const text = String(messageContent).trim();

                if (!text) continue;

                // أوامر البوت
                const commandHandled = await handleCommand(text, jid);

                if (commandHandled) continue;

                // ==================================
                // وضع الغياب
                // ==================================

                if (absenceMode) {
                    if (!absenceReplied.has(jid)) {
                        absenceReplied.add(jid);
                        saveAbsenceData();

                        await sock.sendMessage(jid, {
                            text:
                                'أهلاً بك! 🌹\n' +
                                'مازن غير متصل حالياً أو مشغول.\n' +
                                'يمكنك ترك رسالتك وسيراها عند عودته.'
                        });
                    }

                    continue;
                }

                // ==================================
                // الردود التلقائية
                // ==================================

                const reply = findAutomaticReply(text);

                if (reply) {
                    await sock.sendMessage(jid, {
                        text: reply
                    });
                }

            } catch (error) {
                console.log('Message handling error:', error.message);
            }
        }
    });

    // ======================================
    // أوامر الغياب والحضور
    // ======================================

    // ملاحظة:
    // أوامر الغياب والحضور مخصصة للمالك.
    // استخدم رقمك في OWNER_NUMBER داخل متغيرات البيئة.

}

// ==========================================
// خادم حالة التشغيل
// ==========================================

http.createServer((req, res) => {
    res.writeHead(200, {
        'Content-Type': 'text/plain; charset=utf-8'
    });

    res.end('LASINDU MINI BOT IS ALIVE! 🤖');
}).listen(PORT, () => {
    console.log(`LASINDU MINI running on port ${PORT}`);
});

// ==========================================
// تشغيل البوت
// ==========================================

startBot().catch(error => {
    console.log('Bot startup error:', error);
});
