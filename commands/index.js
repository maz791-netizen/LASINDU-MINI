// LASINDU MINI
// Programmer: Mazen Al-Zubair

const sections = [
  ['📥 التحميل', 'تحميل', 'download'],
  ['🤖 الذكاء الاصطناعي', 'ذكاء', 'ai'],
  ['🎮 الترفيه', 'ترفيه', 'fun'],
  ['🛠️ الأدوات', 'أدوات', 'tools'],
  ['🎵 الموسيقى', 'موسيقى', 'music'],
  ['👥 المجموعة', 'مجموعة', 'group'],
  ['👑 الإدارة', 'إدارة', 'admin'],
  ['🔐 الخصوصية', 'خصوصية', 'privacy'],
  ['🎨 الصور', 'صور', 'images'],
  ['📝 النصوص', 'نصوص', 'text'],
  ['🧮 الرياضيات', 'رياضيات', 'math'],
  ['ℹ️ معلومات', 'معلومات', 'info']
];

function mainMenu() {
  return `╭━━━〔 🤖 LASINDU MINI 〕━━━╮
┃
┃ أهلاً بك في بوت LASINDU MINI
┃ المبرمج: مازن الزبير
┃
${sections.map((s, i) => `┃ ${i + 1}. ${s[0]}`).join('\n')}
┃
┃ اكتب .القائمة لعرض الأقسام
╰━━━━━━━━━━━━━━━━━━━━╯`;
}

function sectionMenu(number) {
  const section = sections[number - 1];
  if (!section) return '❌ رقم القسم غير صحيح.';
  return `╭━━〔 ${section[0]} 〕━━╮
┃ هذا القسم قيد التطوير.
┃ ستتم إضافة أوامره لاحقاً.
╰━━━━━━━━━━━━━━━━━━╯`;
}

function normalize(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/\s+/g, ' ')
    .trim();
}

const autoGroups = [
  {
    words: ['مازن'],
    replies: [
      'تفضل يا عزيزي آمر تدلل أخوك المبرمج مازن تحت خدمتك في أي وقت 🤍✨'
    ]
  },
  {
    words: ['وينك', 'وينك يا مازن'],
    replies: ['موجود، تفضل ماذا تريد؟ 😎', 'هنا، لم أغادر المكان 😂']
  },
  {
    words: ['كيفك', 'كيف الحال'],
    replies: ['بخير والحمد لله، وأنت كيف حالك؟ 🌹']
  },
  {
    words: ['اخبارك'],
    replies: ['كل الأخبار طيبة، بشرني عنك أنت! 😁']
  },
  {
    words: ['يا قلبي', 'ياقلبي'],
    replies: ['يا هلا وغلا، تفضل 🌹']
  },
  {
    words: ['يا روحي', 'يا عمري', 'حبيبي'],
    replies: ['تسلم، من ذوقك الجميل 🤍']
  },
  {
    words: ['الو', 'الوو'],
    replies: ['ألووو، معك LASINDU MINI 📞']
  },
  {
    words: ['هلا', 'هلا وغلا'],
    replies: ['يا مرحبا ومليون هلا 🌹']
  },
  {
    words: ['مساء الخير'],
    replies: ['مساء النور والسرور 🌙']
  },
  {
    words: ['صباح الخير', 'صباح الورد'],
    replies: ['صباح النور والورد 🌸']
  },
  {
    words: ['مع السلامة'],
    replies: ['في أمان الله، نراك على خير 👋']
  },
  {
    words: ['تصبح على خير'],
    replies: ['وأنت من أهل الخير 🌙']
  },
  {
    words: ['شكرا', 'شكراً'],
    replies: ['العفو، نحن في الخدمة 🤍']
  }
];

function autoReply(input) {
  const text = normalize(input);
  const group = autoGroups.find(item =>
    item.words.some(word => text === normalize(word))
  );

  if (!group) return null;

  return group.replies[
    Math.floor(Math.random() * group.replies.length)
  ];
}

function commandReply(input) {
  const text = normalize(input);

  if (['.القائمه', '.menu', '.اوامر'].includes(text)) {
    return mainMenu();
  }

  const number = text.match(/^(?:\.قسم\s*)?([1-9]|1[0-2])$/);
  if (number) {
    return sectionMenu(Number(number[1]));
  }

  if (['.وقت', '.الوقت'].includes(text)) {
    return `🕒 الوقت الآن: ${new Date().toLocaleTimeString('ar')}`;
  }

  if (['.تاريخ', '.التاريخ'].includes(text)) {
    return `📅 التاريخ: ${new Date().toLocaleDateString('ar')}`;
  }

  if (text === '.نكتة') {
    return 'مرة واحد اشترى ساعة، رجعها لأنها تأخرت عليه 😂';
  }

  if (text === '.لغز') {
    return 'ما الشيء الذي له أسنان ولا يعض؟ 🤔';
  }

  if (text === '.تحدي') {
    return 'تحدي اليوم: اذكر ثلاثة أشياء تجعلك تبتسم! 😁';
  }

  if (['.مطور', '.المطور'].includes(text)) {
    return '👨‍💻 المبرمج: مازن الزبير';
  }

  return null;
}

module.exports = {
  mainMenu,
  sectionMenu,
  autoReply,
  commandReply
};
