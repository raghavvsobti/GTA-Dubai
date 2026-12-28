import type { Lang } from '../api';

/** What the game says while you walk: English, Arabic, Hindi. */
const T = {
  out: ['Get out', 'انزل', 'उतरें'], in: ['Get in', 'اركب', 'बैठें'], run: ['Run', 'اركض', 'दौड़ें'], jump: ['Jump', 'اقفز', 'कूदें'], bring: ['Bring my car', 'أحضر سيارتي', 'मेरी गाड़ी लाएँ'], photo: ['Take a photo', 'التقط صورة', 'फ़ोटो लें'], stick: ['Walk', 'امشِ', 'चलें'], car: ['Your car', 'سيارتك', 'आपकी गाड़ी'], view: ['Camera distance', 'مسافة الكاميرا', 'कैमरे की दूरी'],
  help_keys: ['{m} walk, {r} run, {j} jumps, click and move the mouse to look around, {d} at the car gets you in.', '{m} للمشي، {r} للركض، {j} للقفز، انقر وحرّك الفأرة لتنظر حولك، و{d} عند السيارة للركوب.', '{m} से चलें, {r} से दौड़ें, {j} से कूदें, क्लिक करके माउस से चारों ओर देखें, गाड़ी के पास {d} से बैठें।'],
  help_touch: ['Left thumb walks, right thumb looks around. Go to your car to get in.', 'الإبهام الأيسر للمشي والأيمن للنظر. اذهب إلى سيارتك لتركب.', 'बायाँ अँगूठा चलाता है, दायाँ चारों ओर देखता है। बैठने के लिए गाड़ी के पास जाएँ।'],
  help_pad: ['Left stick walks, A runs, X jumps, right stick looks around, Y at the car gets you in.', 'العصا اليسرى للمشي، A للركض، X للقفز، اليمنى للنظر، وY عند السيارة للركوب.', 'बाईं स्टिक से चलें, A से दौड़ें, X से कूदें, दाईं से देखें, गाड़ी के पास Y से बैठें।'],
  moving: ['Stop the car first, then get out.', 'أوقف السيارة أولًا ثم انزل.', 'पहले गाड़ी रोकें, फिर उतरें।'], space: ['No room to get out here. Move the car a little.', 'لا يوجد مكان للنزول هنا. حرّك السيارة قليلًا.', 'यहाँ उतरने की जगह नहीं है। गाड़ी थोड़ी आगे करें।'],
  cars: ['Cars are coming. Wait until the road beside you is clear.', 'السيارات قادمة. انتظر حتى يخلو الطريق بجانبك.', 'गाड़ियाँ आ रही हैं। बगल की सड़क खाली होने तक रुकें।'], away: ['Your car is {n} m away. Look at the small map.', 'سيارتك على بعد {n} م. انظر إلى الخريطة الصغيرة.', 'आपकी गाड़ी {n} मी दूर है। छोटे नक़्शे पर देखें।'],
  held: ['A car is too near. Let it pass.', 'سيارة قريبة جدًا. دعها تمر.', 'गाड़ी बहुत पास है। उसे जाने दें।'], brought: ['Your car stands on the road, {n} m from you.', 'سيارتك تقف على الطريق على بعد {n} م منك.', 'आपकी गाड़ी सड़क पर, आपसे {n} मी दूर खड़ी है।'], noroad: ['There is no road for your car near here.', 'لا يوجد طريق لسيارتك قرب هذا المكان.', 'यहाँ पास में आपकी गाड़ी के लिए सड़क नहीं है।'],
  loading: ['The streets here are loading', 'يجري تحميل الشوارع هنا', 'यहाँ की सड़कें लोड हो रही हैं'],
} as const;
export type FootKey = keyof typeof T;
const I = { en: 0, ar: 1, hi: 2 } as const;
export const footText = (k: FootKey, l: Lang, p: Record<string, string | number> = {}) => T[k][I[l]].replace(/\{(\w+)\}/g, (_, q) => String(p[q] ?? ''));

type Three = readonly [string, string, string];
/** What people on the pavement say when you pass. */
const HELLO: readonly { from: number; to: number; t: Three }[] = [
  { from: 4, to: 12, t: ['Good morning!', 'صباح الخير!', 'सुप्रभात!'] }, { from: 17, to: 24, t: ['Good evening!', 'مساء الخير!', 'शुभ संध्या!'] },
  { from: 0, to: 24, t: ['Hello!', 'مرحبًا!', 'नमस्ते!'] }, { from: 0, to: 24, t: ['Peace be upon you.', 'السلام عليكم.', 'अस्सलाम अलैकुम।'] }, { from: 0, to: 24, t: ['Have a nice day!', 'أتمنى لك يومًا سعيدًا!', 'आपका दिन अच्छा रहे!'] }, { from: 9, to: 17, t: ['Hot today, isn’t it?', 'الجو حار اليوم، أليس كذلك؟', 'आज गर्मी है, है न?'] }, { from: 18, to: 24, t: ['Lovely evening for a walk.', 'أمسية جميلة للمشي.', 'टहलने के लिए अच्छी शाम है।'] },
];
export function hello(l: Lang, hour: number, u: number, last = -1): { i: number; text: string } { const f = HELLO.map((q, i) => ({ q, i })).filter(({ q, i }) => hour >= q.from && hour < q.to && i !== last), k = f[Math.min(f.length - 1, Math.floor(u * f.length))]; return { i: k.i, text: k.q.t[I[l]] }; }
export const footTexts = () => [...Object.values(T), ...HELLO.map(q => q.t)] as readonly Three[];
