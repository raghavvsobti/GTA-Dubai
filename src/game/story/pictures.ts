import type { Text } from './types';

/** One of the twelve pictures of 1994. Every one was made for the game from its own models, with fewer buildings (pipeline/then.mjs). Nothing here is a photo of the real 1994. */
export interface Picture {
  n: number; /** the part of the story in which the player finds the place */ beat: string;
  /** eye on the map in metres, height over the ground, heading (counter-clockwise from east) and tilt in radians, vertical angle of the lens in degrees for a picture of 3 by 2 */ x: number; y: number; up: number; h: number; tilt: number; fov: number;
  hour: number; /** the eye floats from side to side: metres and seconds for one swing */ drift?: [m: number, sec: number]; /** height of the eye over the sea, not over the ground */ sea?: true;
  /** where the blue van stood in 1994, for pipeline/then.mjs alone */ van?: { x: number; y: number; h: number };
  title: Text; /** page of the notebook that belongs to it */ note: Text; /** what has changed, checked in docs/STORY.md */ now: Text;
}
const T = (en: string, ar: string, hi: string): Text => ({ en, ar, hi }), deg = Math.PI / 180;
const to = (x: number, y: number, tx: number, ty: number) => Math.atan2(ty - y, tx - x);
/** The picture frame is 3 wide and 2 high. */
export const FRAME = 3 / 2;

export const PICTURES: Picture[] = [
  { n: 1, beat: 'then-clock', x: 2643.8, y: 1573.9, up: 1.7, h: to(2643.8, 1573.9, 2663.7, 1511.2), tilt: 8 * deg, fov: 42, hour: 16.8,
    title: T('January: the clock', 'يناير: الساعة', 'जनवरी: घड़ी'), note: T('January. Everybody in this town turns around it. You weigh six kilos now, they write.', 'يناير. كل المدينة تدور حولها. يكتبون أن وزنك صار ستة كيلوغرامات.', 'जनवरी। पूरा शहर इसके चक्कर लगाता है। लिखते हैं, तुम अब छह किलो की हो।'),
    now: T('The clock is the same. The city around it is not.', 'الساعة نفسها. أما المدينة حولها فلا.', 'घड़ी वही है। आसपास का शहर नहीं।') },
  { n: 2, beat: 'then-creek', x: -290, y: 2360, up: 2.4, sea: true, h: to(-290, 2360, -202.5, 2452.5), tilt: 3 * deg, fov: 42, hour: 17.4, drift: [3.2, 7],
    title: T('February: the crossing', 'فبراير: العبور', 'फ़रवरी: पार उतरना'), note: T('February. The road here is water. You sleep all day. I crossed four times and waved.', 'فبراير. الطريق هنا ماء. أنت تنامين طوال اليوم. عبرت أربع مرات ولوّحت.', 'फ़रवरी। यहाँ सड़क पानी की है। तुम दिन भर सोती हो। मैंने चार बार पार किया और हाथ हिलाया।'),
    now: T('The boats still cross all day.', 'ما زالت القوارب تعبر طوال اليوم.', 'नावें आज भी दिन भर पार उतारती हैं।') },
  { n: 3, beat: 'then-wind', x: 30, y: 2300, up: 2.4, sea: true, h: to(30, 2300, 36, 2190), tilt: 5 * deg, fov: 32, hour: 16.4,
    title: T('March: towers for the wind', 'مارس: أبراج للريح', 'मार्च: हवा की मीनारें'), note: T('March. These towers catch the wind. They write that you laugh at goats. I was not there.', 'مارس. هذه الأبراج تمسك الريح. يكتبون أنك تضحكين من الماعز. ولم أكن هناك.', 'मार्च। ये मीनारें हवा पकड़ती हैं। लिखते हैं, तुम बकरियों पर हँसती हो। मैं वहाँ नहीं था।'),
    now: T('Half of the quarter was torn down in the 1980s. The rest was saved in 1989.', 'هُدم نصف الحي في الثمانينيات. ونجا الباقي عام 1989.', 'आधा मोहल्ला 1980 के दशक में गिरा दिया गया। बाक़ी 1989 में बच गया।') },
  { n: 4, beat: 'then-fort', x: -277.8, y: 1968, up: 1.7, h: 90 * deg, tilt: 6 * deg, fov: 46, hour: 9.2,
    title: T('April: the oldest wall', 'أبريل: أقدم جدار', 'अप्रैल: सबसे पुरानी दीवार'), note: T('April. This wall is two hundred years old. You have one tooth. You win.', 'أبريل. عمر هذا الجدار مئتا عام. ولكِ سن واحدة. أنتِ الفائزة.', 'अप्रैल। यह दीवार दो सौ साल पुरानी है। तुम्हारा एक दाँत है। जीत तुम्हारी।'),
    now: T('Built around 1787. A museum since 1971.', 'بُني نحو عام 1787. متحف منذ عام 1971.', 'लगभग 1787 में बना। 1971 से संग्रहालय।') },
  { n: 5, beat: 'then-tower', x: -907, y: -1593, up: 1.7, h: to(-907, -1593, -1129.2, -1925.7), tilt: 10 * deg, fov: 46, hour: 17.6,
    title: T('May: the only tower', 'مايو: البرج الوحيد', 'मई: अकेली मीनार'), note: T('May. One tower, and sand all around. They say nobody needs a second one. You sit up now.', 'مايو. برج واحد وحوله الرمل. يقولون لا أحد يحتاج إلى برج ثانٍ. أنتِ تجلسين الآن.', 'मई। एक मीनार और चारों तरफ़ रेत। कहते हैं दूसरी की ज़रूरत नहीं। तुम अब बैठने लगी हो।'),
    now: T('Opened in 1979, 149 metres. For about twenty years the tallest in the city.', 'افتُتح عام 1979 بارتفاع 149 متراً. الأعلى في المدينة نحو عشرين عاماً.', '1979 में बनी, 149 मीटर। लगभग बीस साल शहर में सबसे ऊँची।') },
  { n: 6, beat: 'then-mosque', x: -3526.6, y: -1190, up: 1.7, h: to(-3526.6, -1190, -3468, -1225.5), tilt: 8 * deg, fov: 44, hour: 17.9,
    title: T('June: white in the evening', 'يونيو: أبيض في المساء', 'जून: शाम में सफ़ेद'), note: T('June. The stone turns to honey for ten minutes. They write: she says a word. Which word?', 'يونيو. يصير الحجر عسلاً لعشر دقائق. يكتبون: قالت كلمة. أي كلمة؟', 'जून। पत्थर दस मिनट के लिए शहद हो जाता है। लिखते हैं: उसने एक शब्द बोला। कौन सा?'),
    now: T('Opened in 1979. Even the ten minutes are the same.', 'افتُتح عام 1979. وحتى الدقائق العشر هي نفسها.', '1979 में खुली। वे दस मिनट भी वही हैं।') },
  { n: 7, beat: 'then-beach', x: -10741, y: -10739, up: 1.7, h: to(-10741, -10739, -11561, -11481.9), tilt: 3 * deg, fov: 40, hour: 18,
    title: T('July: the empty sea', 'يوليو: البحر الخالي', 'जुलाई: ख़ाली समुद्र'), note: T('July. Somebody wants to build a sail in the water here. People have ideas. You stand up.', 'يوليو. أحدهم يريد بناء شراع في الماء هنا. للناس أفكار. أنتِ تقفين.', 'जुलाई। कोई यहाँ पानी में पाल बनाना चाहता है। लोगों के भी क्या ख़याल हैं। तुम खड़ी होने लगी हो।'),
    now: T('The island was begun in 1994. The sail opened in 1999.', 'بدأ العمل في الجزيرة عام 1994. وافتُتح الشراع عام 1999.', 'टापू का काम 1994 में शुरू हुआ। पाल 1999 में खुला।') },
  { n: 8, beat: 'then-satwa', x: -3186, y: -1545, up: 1.7, h: to(-3186, -1545, -3228, -1579), tilt: 8 * deg, fov: 46, hour: 16,
    title: T('August: the blue wall', 'أغسطس: الجدار الأزرق', 'अगस्त: नीली दीवार'), note: T('August. Too hot for karak. I sold eleven cups and looked at blue tiles. Two steps, they say!', 'أغسطس. الحر شديد على الكرك. بعت أحد عشر كوباً ونظرت إلى البلاط الأزرق. خطوتان!', 'अगस्त। कड़क के लिए बहुत गर्मी। ग्यारह कप बेचे और नीली टाइलें देखीं। दो क़दम, सुना है!'),
    now: T('The tiles are the same blue.', 'البلاط بالأزرق نفسه.', 'टाइलों का नीला वही है।') },
  { n: 9, beat: 'then-park', x: 2630, y: -1062, up: 1.7, h: 30 * deg, tilt: 2 * deg, fov: 44, hour: 17.2,
    title: T('September: the new park', 'سبتمبر: الحديقة الجديدة', 'सितंबर: नया पार्क'), note: T('September. You are one today. A new park opened, and its trees are as tall as you.', 'سبتمبر. اليوم تتمّين عامك الأول. افتُتحت حديقة جديدة، وأشجارها بطولك.', 'सितंबर। आज तुम एक साल की हुईं। नया पार्क खुला है, उसके पेड़ तुम्हारे जितने हैं।'),
    now: T('The park opened in 1994. The trees have won.', 'افتُتحت الحديقة عام 1994. والأشجار هي الفائزة.', 'पार्क 1994 में खुला। जीत पेड़ों की हुई।') },
  { n: 10, beat: 'then-coast', x: -16996, y: -18750, up: 1.7, h: 40 * deg, tilt: 6 * deg, fov: 46, hour: 17.5,
    title: T('October: nothing at all', 'أكتوبر: لا شيء إطلاقاً', 'अक्टूबर: कुछ भी नहीं'), note: T('October. Here is nothing. I parked, poured one cup and heard the sea. You run, they say.', 'أكتوبر. هنا لا شيء. أوقفت السيارة وصببت كوباً وسمعت البحر. يقولون إنك تركضين.', 'अक्टूबर। यहाँ कुछ नहीं है। गाड़ी रोकी, एक कप डाला, समुद्र सुना। सुना है तुम दौड़ती हो।'),
    now: T('Work on the Marina began in October 2000.', 'بدأ العمل في المارينا في أكتوبر 2000.', 'Marina का काम अक्टूबर 2000 में शुरू हुआ।') },
  { n: 11, beat: 'then-dune', x: 31667, y: -21800, up: 1.7, h: 0, tilt: 2 * deg, fov: 44, hour: 17.7,
    title: T('November: sand', 'نوفمبر: رمل', 'नवंबर: रेत'), note: T('November. Whoever finds this place in thirty years sees what I see. Wait for me.', 'نوفمبر. من يجد هذا المكان بعد ثلاثين عاماً يرى ما أراه. انتظريني.', 'नवंबर। तीस साल बाद जो यह जगह पाएगा, वही देखेगा जो मैं देखता हूँ। मेरा इंतज़ार करना।'),
    now: T('Nothing has changed. Nothing.', 'لم يتغير شيء. لا شيء.', 'कुछ नहीं बदला। कुछ भी नहीं।') },
  { n: 12, beat: 'then-hatta', x: 82696.9, y: -49433.5, up: 1.7, h: to(82696.9, -49433.5, 82782, -49470), tilt: 4 * deg, fov: 46, hour: 8,
    title: T('December: the last one', 'ديسمبر: الأخيرة', 'दिसंबर: आख़िरी'), note: T('December. The end of the road. Next year I bring you here, my Zoya. I count to three.', 'ديسمبر. نهاية الطريق. العام القادم آتي بك إلى هنا يا زويا. أعد إلى ثلاثة.', 'दिसंबर। सड़क का अंत। अगले साल तुम्हें यहाँ लाऊँगा, मेरी ज़ोया। तीन तक गिनता हूँ।'),
    now: T('The watchtowers are from the 1880s. The road goes on now.', 'أبراج المراقبة من ثمانينيات القرن التاسع عشر. والطريق يمتد الآن.', 'पहरे की मीनारें 1880 के दशक की हैं। सड़क अब आगे जाती है।') },
];
export const pictureFile = (n: number) => `./assets/then/${String(n).padStart(2, '0')}.webp`;
