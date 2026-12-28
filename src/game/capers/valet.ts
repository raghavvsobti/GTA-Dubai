/** Valet: one evening, tight bays, and a guest who forgot which car is his. */
import { inBay, medal } from './parts';
import { hyp, type Run } from './run';
import { VALET_AT } from './sites';
import type { Def, Play, Prop, T3 } from './types';

const L = {
  mood: ['Mood of the guests', 'مزاج الضيوف', 'मेहमानों का मिज़ाज'], park: ['Park it between the lines of the marked bay.', 'اركنها بين خطوط الموقف المحدد.', 'इसे निशान वाली जगह की लाइनों के बीच पार्क करें।'], bay: ['the marked bay', 'الموقف المحدد', 'निशान वाली जगह'],
  a1: ['Good evening. Rule one: we smile. Rule two: we do not touch anything.', 'مساء الخير. القاعدة الأولى: نبتسم. الثانية: لا نلمس شيئا.', 'शुभ संध्या। नियम एक: मुस्कुराना। नियम दो: किसी चीज़ को छूना नहीं।'],
  t: [
    ['The bay is tight. Park the small one in the middle of it.', 'الموقف ضيق. اركن الصغيرة في وسطه.', 'जगह तंग है। छोटी गाड़ी को ठीक बीच में खड़ा करें।'],
    ['Reverse into the bay. The nose looks out.', 'ادخل الموقف رجوعا، ومقدمة السيارة إلى الخارج.', 'रिवर्स में खड़ी करें। गाड़ी का मुँह बाहर की ओर।'],
    ['Quick! Park the yellow one before his scene starts.', 'بسرعة! اركن الصفراء قبل أن يبدأ مشهده.', 'जल्दी! उनका सीन शुरू होने से पहले पीली गाड़ी पार्क करें।'],
    ['One car rolls by itself. Wait for the gap, then park.', 'سيارة تتدحرج وحدها. انتظر الفرصة ثم اركن.', 'एक गाड़ी अपने आप लुढ़क रही है। मौक़ा देखें, फिर पार्क करें।'],
  ] as T3[],
  nose: ['The other way round, please. She likes to look at people.', 'بالعكس من فضلك. إنها تحب النظر إلى الناس.', 'उल्टी तरफ़ से, प्लीज़। इसे लोगों को देखना पसंद है।'],
  hurry: ['His scene starts in forty seconds. He plays a man who waits.', 'يبدأ مشهده بعد أربعين ثانية. يؤدي دور رجل ينتظر.', 'चालीस सेकंड में उनका सीन है। वे इंतज़ार करने वाले आदमी बने हैं।'],
  late: ['He missed his scene. Now he waits for real.', 'فاته مشهده. الآن ينتظر حقا.', 'उनका सीन छूट गया। अब वे सच में इंतज़ार कर रहे हैं।'],
  roll: ['Somebody left the white one out of gear. It is going for a walk.', 'أحدهم ترك البيضاء بلا تعشيق. إنها تتمشى.', 'किसी ने सफ़ेद गाड़ी न्यूट्रल में छोड़ दी। वह टहलने निकली है।'],
  g: [
    ['It is small and shy. Please do not shout at it.', 'إنها صغيرة وخجولة. لا ترفع صوتك عليها من فضلك.', 'यह छोटी और शर्मीली है। इस पर चिल्लाइएगा नहीं।'],
    ['My wife calls it compact. It has its own weather.', 'زوجتي تسميها صغيرة. لها طقسها الخاص.', 'मेरी पत्नी इसे छोटी कहती हैं। इसका अपना मौसम है।'],
    ['One scratch and I cry. I act on TV, I can cry for hours.', 'خدش واحد وسأبكي. أنا ممثل، أبكي لساعات.', 'एक खरोंच और मैं रो दूँगा। मैं टीवी पर अभिनेता हूँ, घंटों रो सकता हूँ।'],
    ['Careful, my mother in law is asleep in the back. Do not wake her.', 'انتبه، حماتي نائمة في الخلف. لا توقظها.', 'ध्यान से, पीछे मेरी सास सो रही हैं। उन्हें जगाइएगा मत।'],
  ] as T3[],
  ok: [['Like a letter into an envelope.', 'كرسالة في ظرف.', 'जैसे लिफ़ाफ़े में चिट्ठी।'], ['The bay is proud of you.', 'الموقف فخور بك.', 'पार्किंग को आप पर गर्व है।'], ['Not a sound. Not a tear. Lovely.', 'بلا صوت ولا دمعة. رائع.', 'न आवाज़, न आँसू। बढ़िया।'], ['She snored through all of it. Perfect.', 'ظلت تشخر طوال الوقت. ممتاز.', 'वे पूरे समय खर्राटे लेती रहीं। शानदार।']] as T3[],
  hit: ['We heard that at the buffet.', 'سمعنا ذلك عند البوفيه.', 'यह आवाज़ बुफ़े तक आई।'], cry: ['He is crying. It is very good crying.', 'إنه يبكي، وبكاؤه متقن جدا.', 'वे रो रहे हैं। अभिनय बहुत अच्छा है।'],
  m1: ['My car, please. It is white. Or silver. It has windows.', 'سيارتي من فضلك. بيضاء، أو فضية. لها نوافذ.', 'मेरी गाड़ी, प्लीज़। सफ़ेद है, या सिल्वर। उसमें खिड़कियाँ हैं।'], m2: ['Take the key, drive along the rows and press the horn. His car answers.', 'خذ المفتاح وقد بين الصفوف واضغط البوق. ستجيب سيارته.', 'चाबी लें, कतारों के पास चलाएँ और हॉर्न दबाएँ। उनकी गाड़ी जवाब देगी।'],
  t2: ['Press the horn near the cars. Stop beside the one that answers.', 'اضغط البوق قرب السيارات وتوقف بجانب التي تجيب.', 'गाड़ियों के पास हॉर्न दबाएँ। जो जवाब दे, उसके पास रुकें।'], all: ['All of them answered. They are very polite cars. Again, closer.', 'أجابت كلها. سيارات مهذبة جدا. مرة أخرى، من مسافة أقرب.', 'सबने जवाब दे दिया। बहुत शरीफ़ गाड़ियाँ हैं। फिर से, और पास से।'],
  far: ['Silence. That one is only sleeping.', 'صمت. تلك نائمة فقط.', 'सन्नाटा। वह बस सो रही है।'], near: ['A small beep, very shy. It is close. Again, a little further.', 'زمور صغير وخجول. إنها قريبة. مرة أخرى، أبعد بقليل.', 'एक नन्ही, शर्मीली आवाज़। पास ही है। थोड़ा आगे जाकर फिर से।'],
  yes: ['That one! It said hello. Stop beside it.', 'تلك هي! ألقت التحية. توقف بجانبها.', 'वही! उसने नमस्ते कहा। उसके पास रुकें।'],
  end: ['Beautiful car. Not mine. I remember now: I came by taxi.', 'سيارة جميلة، لكنها ليست لي. تذكرت الآن: جئت بسيارة أجرة.', 'सुंदर गाड़ी। मेरी नहीं है। अब याद आया: मैं टैक्सी से आया था।'], bad: ['The guests have parked their cars themselves. On the flowers.', 'ركن الضيوف سياراتهم بأنفسهم. فوق الزهور.', 'मेहमानों ने गाड़ियाँ ख़ुद खड़ी कर दीं। फूलों पर।'],
} satisfies Record<string, T3 | T3[]>;
/** Where the cars go: along and across the ground, and the free bay each guest gets. */
const BAY = { l: 5.9, w: 2.75 }, ROLLS = 'camry', LAST = '#f1efe9', X = (i: number) => -9 + i * 3.05, UP = 14.6, LOW = -14.6;
const GUESTS = [{ car: 'mini', colour: '#74161a', tint: 6, bay: [3, 1], w: 2.2 }, { car: 'yukon', colour: '#141517', tint: 5, bay: [8, 1], w: BAY.w }, { car: 'p911', colour: '#e8b71a', tint: 0, hue: '#e8b71a', bay: [5, -1], w: BAY.w }, { car: 'sclass', colour: '#b7bbbe', tint: 2, bay: [10, -1], w: BAY.w }] as const;

export const VALET: Def = {
  id: 'valet', name: ['Valet', 'خدمة صف السيارات', 'वैले'], hook: ['Four guests, four cars, tight bays. One of the guests cries for a living.', 'أربعة ضيوف وأربع سيارات ومواقف ضيقة. وأحدهم يبكي مهنة.', 'चार मेहमान, चार गाड़ियाँ, तंग जगहें। उनमें से एक का पेशा ही रोना है।'], rule: ['Park each car before the mood sinks.', 'اركن كل سيارة قبل أن يسوء المزاج.', 'मिज़ाज बिगड़ने से पहले हर गाड़ी पार्क करें।'],
  bonus: ['Not one scratch on the yellow car', 'لا خدش على السيارة الصفراء', 'पीली गाड़ी पर एक भी खरोंच नहीं'], at: { x: VALET_AT.x, y: VALET_AT.y, h: VALET_AT.h, place: VALET_AT.place }, car: 'mini', colour: '#74161a', lends: [...GUESTS.slice(1).map(g => [g.car, g.colour] as const), ['mini', LAST]], hour: 17.7, empty: true, mins: 5, pay: 800, item: { id: 'cap', name: ['Valet cap for your roof', 'قبعة عامل المواقف لسقف سيارتك', 'आपकी छत के लिए वैले की टोपी'] },
  *play(r: Run): Play {
    r.lay(VALET_AT.lot); const free = new Set(GUESTS.map(g => g.bay.join())), cars: Prop[] = [], M = ['corolla', 'camry', 'patrol', 'tucson', 'sunny', 'x5', 'civic', 'modely', 'lc300', 'rangerover'], place = (i: number, s: number) => r.spot(X(i), s > 0 ? UP : LOW, s > 0 ? -Math.PI / 2 : Math.PI / 2);
    const door = r.spot(-20, -5), D = r.spot(-24, -12.5); r.add('canopy', D.x, D.y, r.lot!.h, { solid: { l: 7, w: 4 } }); for (const s of [1, -1]) for (let i = 0; i < 12; i++) { const p = place(i, s); r.add('bay', p.x, p.y, p.h, { n: { l: BAY.l, w: BAY.w } }); if (!free.has([i, s].join()) && (i * 7 + s) % 5 !== 0) cars.push(r.add('car', p.x, p.y, p.h, { model: M[(i * 3 + (s > 0 ? 0 : 4)) % M.length], tint: [0, 2, 3, 0, 5, 1, 7][(i + (s > 0 ? 0 : 3)) % 7], solid: { l: 4.7, w: 1.86 } })); }
    for (const [x, y] of [[-6, 0], [4, 0], [14, 0], [24, 0]]) { const p = r.spot(x, y); r.add('lamp', p.x, p.y, 0, { solid: { l: .4, w: .4 } }); } const boss = r.spot(-17.5, -9.5); r.add('man', boss.x, boss.y, r.lot!.h + 1.4, { clip: 'stand', figure: 3 });
    const bar = r.meter = { kind: 'mood', label: L.mood, v: 1 }; r.say('boss', L.a1); let scratches = 0, yellow = 0, sum = 0; r.count = { n: 0, of: 5 };
    for (const [i, g] of GUESTS.entries()) {
      if (i) yield* r.lend(g.car, g.colour); r.put(door); const at = r.spot(-20, -8.6), who = r.add('man', at.x, at.y, r.lot!.h + Math.PI / 2, { clip: 'talk', figure: [7, 1, 9, 6][i] }), b = place(g.bay[0], g.bay[1]), mark = r.add('mark', b.x, b.y, b.h, { n: { l: BAY.l, w: g.w } }); r.say('guest', L.g[i]); r.task = L.t[i]; const out = i === 1, white = i === 3 ? cars.find(p => p.model === ROLLS)! : null, home = white && { x: white.x, y: white.y, h: white.h }; if (i === 2) { r.say('boss', L.hurry); r.clock = 40; } if (white) { r.say('boss', L.roll); white.tint = 0; } let turned = false, u = 0; r.goal = { ...b, r: 3, name: L.bay, way: false, post: true };
      let knocks = r.knocks, hold = 0, hits = cars.reduce((n, p) => n + p.hits, 0); while (hold < .7) { bar.v = Math.max(0, bar.v - r.dt / 70);
        if (r.clock !== null && (r.clock = Math.max(0, r.clock - r.dt)) === 0) { r.clock = null; bar.v = Math.max(.05, bar.v - .2); r.shout('boss', L.late); }
        if (white) { /* up and down in front of the bay, slow at both ends, as on a floor that is not level */ const to = (a: number) => r.spot(13 - Math.cos(a) * 11, -7.6), next = to(u + r.dt / 9), free = r.far(next) > 5 || r.far(next) > r.far(white); /* it turns round before it touches you */ if (free) u += r.dt / 9; else u = -u; const p = to(u); white.v = Math.abs(Math.sin(u)) * 1.2; white.x = p.x; white.y = p.y; white.h = p.h; } const now = cars.reduce((n, p) => n + p.hits, 0); if (r.knocks > knocks || now > hits) { knocks = r.knocks; hits = now; scratches++; bar.v = Math.max(0, bar.v - .14); if (i === 2) yellow++; r.shout('boss', i === 2 ? L.cry : L.hit); } if (bar.v <= 0) { yield* r.lose('boss', L.bad); return; } const q = inBay(r.car, { ...b, l: BAY.l, w: g.w }), way = !out || Math.cos(r.car.heading - b.h) > 0, still = q.inside && r.car.speed < .25; if (still && !way && !turned) { turned = true; r.shout('boss', L.nose); } hold = still && way ? hold + r.dt : 0; yield; }
      sum += bar.v; r.clock = null; if (white && home) Object.assign(white, home); bar.v = Math.min(1, bar.v + .25); r.sound('good'); r.say('boss', L.ok[i]); r.drop(mark, who); r.goal = null; r.count = { n: i + 1, of: 5 }; const c = r.car; cars.push(r.add('car', c.x, c.y, c.heading, { model: g.car, tint: g.tint, hue: 'hue' in g ? g.hue : undefined, solid: { l: c.spec.length, w: c.spec.width } })); yield* r.wait(.6);
    }
    yield* r.lend('mini', LAST); r.put(door); const at = r.spot(-20, -8.6), man = r.add('man', at.x, at.y, r.lot!.h + Math.PI / 2, { clip: 'talk', figure: 12 }); r.say('guest', L.m1); r.say('boss', L.m2); r.task = L.t2; const his = cars[3]; let first = true, found = false, deaf = 0;
    while (true) {
      bar.v = Math.max(.05, bar.v - r.dt / 160); for (const p of cars) if (p.n.t > 0) { p.n.t -= r.dt; p.blink = p.n.t > 0; }
      if (r.honk) { r.sound('horn2'); if (first) { first = false; for (const p of cars) p.n.t = 1.6; r.sound('chorus'); r.shout('boss', L.all); } else if (r.far(his) < 12) { his.n.t = 3; found = true; r.sound('answer'); r.shout('boss', L.yes); } else if (r.far(his) < 22) { r.sound('answer'); if (r.quiet) r.say('boss', L.near); } else if (r.quiet && deaf++ < 2) r.say('boss', L.far); }
      if (found) { his.n.t = Math.max(his.n.t, .5); if (r.far(his) < 10 && r.car.speed < .4) break; } yield;
    }
    r.count = { n: 5, of: 5 }; const k = his.h, m = { x: his.x + Math.cos(k) * 4.2, y: his.y + Math.sin(k) * 4.2 }; man.x = m.x; man.y = m.y; man.h = k + Math.PI; const v = sum / 4; const s = scratches > 3 ? 1 : medal(v, .68, .42);
    yield* r.win(s, yellow === 0, 'guest', L.end, { view: { x: (m.x + his.x) / 2, y: (m.y + his.y) / 2, z: r.lot!.z + 1.1, h: his.h, az: Math.PI - .6, el: .14, dist: hyp(5, 5), turn: .05 } });
  },
};
