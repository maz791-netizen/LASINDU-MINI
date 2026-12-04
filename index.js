// ==========================================
// تشغيل واتساب مع رمز الاقتران
// ==========================================

async function startBot() {
    const { state, saveCreds } = await useMultiFileAuthState(SESSION_DIR);

    sock = makeWASocket({
        auth: state,
        browser: Browsers.ubuntu('Chrome'),
        printQRInTerminal: false,
        markOnlineOnConnect: false,
        syncFullHistory: false
    });

    sock.ev.on('creds.update', saveCreds);

    sock.ev.on('connection.update', async update => {
        const { connection, lastDisconnect, qr } = update;

        // طلب رمز الاقتران مرة واحدة
        if (qr && !state.creds.registered && PHONE_NUMBER && !pairingRequested) {
            pairingRequested = true;

            try {
                const code = await sock.requestPairingCode(PHONE_NUMBER);

                console.log('');
                console.log('====================================');
                console.log(' LASINDU MINI - PAIRING CODE');
                console.log(' رمز ربط واتساب:');
                console.log(' ' + code);
                console.log('====================================');
                console.log('');
            } catch (error) {
                pairingRequested = false;
                console.log('فشل طلب رمز الاقتران:', error.message);
            }
        }

        if (connection === 'connecting') {
            console.log('جاري الاتصال بواتساب...');
        }

        if (connection === 'open') {
            console.log('تم ربط LASINDU MINI بواتساب بنجاح ✅');
            pairingRequested = false;
        }

        if (connection === 'close') {
            const statusCode = lastDisconnect?.error?.output?.statusCode;

            if (statusCode === DisconnectReason.loggedOut) {
                console.log('انتهت جلسة واتساب. يلزم إنشاء جلسة ربط جديدة.');
                return;
            }

            console.log('انقطع الاتصال، ستتم إعادة المحاولة...');
            pairingRequested = false;

            setTimeout(() => {
                startBot().catch(error => {
                    console.log('Reconnect error:', error.message);
                });
            }, 5000);
        }
    });

    // استقبال الرسائل
    sock.ev.on('messages.upsert', async ({ messages, type }) => {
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
                    processedMessages.delete(processedMessages.values().next().value);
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

                        await sock.sendMessage(jid, {
                            text: 'أهلاً بك! 🌹\nمازن غير متصل حالياً أو مشغول.\nيمكنك ترك رسالتك وسيراها عند عودته.'
                        });
                    }
                    continue;
                }

                const reply = findAutomaticReply(text);
                if (reply) {
                    await sock.sendMessage(jid, { text: reply });
                }

            } catch (error) {
                console.log('Message error:', error.message);
            }
        }
    });
}
