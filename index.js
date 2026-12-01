require('dotenv').config();

const express = require('express');
const axios = require('axios');

const app = express();

app.use(express.json());

const PORT = process.env.PORT || 3000;

const VERIFY_TOKEN = process.env.VERIFY_TOKEN;
const WHATSAPP_TOKEN = process.env.WHATSAPP_TOKEN;
const PHONE_NUMBER_ID = process.env.PHONE_NUMBER_ID;
const API_VERSION = process.env.GRAPH_API_VERSION;

// التحقق من Webhook
app.get('/webhook', (req, res) => {
    const mode = req.query['hub.mode'];
    const token = req.query['hub.verify_token'];
    const challenge = req.query['hub.challenge'];

    if (mode === 'subscribe' && token === VERIFY_TOKEN) {
        console.log('Webhook Verified Successfully');
        return res.status(200).send(challenge);
    }

    return res.sendStatus(403);
});

// استقبال رسائل واتساب
app.post('/webhook', async (req, res) => {

    res.sendStatus(200);

    try {
        const entry = req.body.entry || [];

        for (const item of entry) {
            for (const change of item.changes || []) {

                const messages = change.value.messages || [];

                for (const message of messages) {

                    if (message.type !== 'text') continue;

                    const sender = message.from;
                    const text = message.text.body.trim();

                    console.log('رسالة جديدة:', text);

                    let reply;

                    if (text === 'مرحبا' || text === 'السلام عليكم') {
                        reply = 'وعليكم السلام ورحمة الله وبركاته 🌹\nأهلاً بك في LASINDU MINI 🤖';
                    } else if (text === 'من أنت' || text === 'من انت') {
                        reply = 'أنا LASINDU MINI، مساعدك الذكي 🤖';
                    } else if (text === 'مساعدة') {
                        reply = 'أهلاً بك في قائمة المساعدة:\n\n1- مرحبا\n2- من أنت\n3- الوقت\n4- القائمة';
                    } else if (text === 'الوقت') {
                        reply = `الوقت الحالي: ${new Date().toLocaleTimeString('ar')}`;
                    } else if (text === 'القائمة') {
                        reply = 'مرحباً بك في قائمة LASINDU MINI 📋';
                    } else {
                        reply = `وصلت رسالتك: ${text}\n\nأنا LASINDU MINI 🤖`;
                    }

                    await axios.post(
                        `https://graph.facebook.com/${API_VERSION}/${PHONE_NUMBER_ID}/messages`,
                        {
                            messaging_product: 'whatsapp',
                            recipient_type: 'individual',
                            to: sender,
                            type: 'text',
                            text: {
                                body: reply
                            }
                        },
                        {
                            headers: {
                                Authorization: `Bearer ${WHATSAPP_TOKEN}`,
                                'Content-Type': 'application/json'
                            }
                        }
                    );

                    console.log('تم إرسال الرد إلى:', sender);
                }
            }
        }

    } catch (error) {
        console.error(
            'خطأ:',
            error.response?.data || error.message
        );
    }
});

// الصفحة الرئيسية
app.get('/', (req, res) => {
    res.send('LASINDU MINI is running 🤖');
});

app.listen(PORT, () => {
    console.log(`LASINDU MINI running on port ${PORT}`);
});
