/** Words of Gangster mode. */
import type { Lang } from '../api';

type Three = readonly [en: string, ar: string, hi: string];
const T = {
  title: ['Gangster mode', 'وضع العصابات', 'गैंगस्टर मोड'],
  sub: ['Fists, cash and any car', 'لكمات ونقود وأي سيارة', 'मुक्के, नकद और कोई भी कार'],
  fiction: ['Fiction. For adults.', 'قصة خيالية. للبالغين.', 'काल्पनिक। वयस्कों के लिए।'],
  about: ['Walk the city, fight, take cash and drive off in any car. Everything here is made up. Nothing of it counts in the story or in Explore Dubai.', 'تجوّل في المدينة وقاتل واجمع النقود وانطلق بأي سيارة. كل ما هنا من الخيال، ولا يُحسب شيء منه في القصة أو في استكشاف دبي.', 'शहर में घूमो, लड़ो, नकद उठाओ और किसी भी कार में निकल जाओ। यहाँ सब काल्पनिक है। कहानी या दुबई की सैर में इसका कुछ नहीं गिना जाता।'],
  adult: ['I am 18 or older', 'عمري 18 عامًا أو أكثر', 'मेरी उम्र 18 या उससे अधिक है'],
  play: ['Play', 'العب', 'खेलो'], rank: ['Rank', 'الرتبة', 'दर्जा'], cash: ['Cash', 'النقود', 'नकद'], next: ['AED {n} to the next rank', '{n} درهم إلى الرتبة التالية', 'अगले दर्जे तक AED {n}'], goals: ['Goals for today', 'أهداف اليوم', 'आज के लक्ष्य'], done: ['Done', 'تم', 'पूरा'],
  aed: ['AED {n}', '{n} درهم', 'AED {n}'], plus: ['+ AED {n}', '+ {n} درهم', '+ AED {n}'], minus: ['AED {n} gone', 'ذهب {n} درهم', 'AED {n} गए'],
  punch: ['Punch', 'لكمة', 'मुक्का'], guard: ['Guard', 'دفاع', 'बचाव'], health: ['Health', 'الصحة', 'सेहत'],
  keys: ['{f} or left click: punch. {g} or right click: guard. {j}: jump. {d}: any car.', '{f} أو زر الفأرة الأيسر: لكمة. {g} أو الزر الأيمن: دفاع. {j}: قفز. {d}: أي سيارة.', '{f} या बायाँ क्लिक: मुक्का। {g} या दायाँ क्लिक: बचाव। {j}: कूद। {d}: कोई भी कार।'],
  pad: ['X: punch. L2: guard. B: jump. Y: any car.', 'X: لكمة. L2: دفاع. B: قفز. Y: أي سيارة.', 'X: मुक्का। L2: बचाव। B: कूद। Y: कोई भी कार।'],
  touch: ['Punch and guard are on the right. At a car, press the door.', 'اللكم والدفاع على اليمين. عند السيارة اضغط على الباب.', 'मुक्का और बचाव दाईं ओर हैं। कार के पास दरवाज़ा दबाओ।'],
  peace: ['Not here. This is a place of peace.', 'ليس هنا. هذا مكان سلام.', 'यहाँ नहीं। यह शांति की जगह है।'],
  woke: ['You wake up outside the hospital. It kept AED {n}.', 'تستيقظ أمام المستشفى. أخذ منك {n} درهم.', 'अस्पताल के बाहर होश आया। उसने AED {n} रख लिए।'],
  rankup: ['New rank: {n}', 'رتبة جديدة: {n}', 'नया दर्जा: {n}'], goal: ['Goal reached: {n}', 'تحقق الهدف: {n}', 'लक्ष्य पूरा: {n}'],
  paint: ['New paint', 'لون جديد', 'नया रंग'], fix: ['Repair', 'إصلاح', 'मरम्मत'], bed: ['Sleep in the safe house', 'نم في البيت الآمن', 'सुरक्षित घर में सोओ'], painted: ['Nobody knows this car now.', 'لن يعرف أحد هذه السيارة الآن.', 'अब इस कार को कोई नहीं पहचानेगा।'], fixed: ['As good as new.', 'كأنها جديدة.', 'बिल्कुल नई जैसी।'], slept: ['Saved. A quiet morning.', 'تم الحفظ. صباح هادئ.', 'सहेजा गया। शांत सुबह।'],
  fire: ['Fire', 'أطلق', 'गोली'], hit: ['Hit', 'اضرب', 'मारो'], aim: ['Aim', 'صوّب', 'निशाना'], throw: ['Throw', 'ارمِ', 'फेंको'], stick: ['Stick it', 'ألصقها', 'चिपकाओ'], blow: ['Set it off', 'فجّرها', 'उड़ा दो'], wheel: ['Weapons', 'الأسلحة', 'हथियार'], ammo: ['Rounds', 'ذخيرة', 'गोलियाँ'], dealer: ['The white van is in {n} today.', 'الشاحنة البيضاء اليوم في {n}.', 'सफ़ेद वैन आज {n} में है।'], vans: ['White van today', 'الشاحنة البيضاء اليوم', 'सफ़ेद वैन आज'], hello: ['Psst. Nothing here has a receipt.', 'بسسس. لا فواتير هنا.', 'पस्स। यहाँ किसी चीज़ की रसीद नहीं मिलती।'], found: ['Somebody left this: {n}', 'ترك أحدهم هذا: {n}', 'कोई छोड़ गया: {n}'], full: ['No room for more.', 'لا مكان للمزيد.', 'और जगह नहीं है।'],
  guns_keys: ['Right click or {g}: aim. Left click or F: fire. R: load. 1 to 6 or Q: weapons.', 'الزر الأيمن أو {g}: تصويب. الأيسر أو F: إطلاق. R: تلقيم. 1 إلى 6 أو Q: الأسلحة.', 'दायाँ क्लिक या {g}: निशाना। बायाँ क्लिक या F: गोली। R: भरो। 1 से 6 या Q: हथियार।'],
  dare_ends: ['Time is up.', 'انتهى الوقت.', 'समय ख़त्म।'], dare_won: ['{n}: done', '{n}: تم', '{n}: पूरा'], flown: ['{m} m in the air', '{m} م في الهواء', '{m} मी हवा में'], by_foot: ['Get out for this one.', 'انزل من السيارة لهذا.', 'इसके लिए गाड़ी से उतरो।'], by_car: ['For this one you need a car.', 'تحتاج سيارة لهذا.', 'इसके लिए कार चाहिए।'], places: ['Waste ground', 'أراضٍ خالية', 'ख़ाली ज़मीन'], ramps: ['Stunt jumps', 'قفزات استعراضية', 'स्टंट छलाँगें'],
  corner: ['This corner belongs to {n}.', 'هذه الزاوية لجماعة {n}.', 'यह नुक्कड़ {n} का है।'],
  poor: ['Not enough cash.', 'النقود لا تكفي.', 'नकद कम है।'], hot: ['Not while the police are after you.', 'ليس والشرطة تطاردك.', 'पुलिस पीछे है, अभी नहीं।'], shut: ['This one stays shut.', 'هذه تبقى مغلقة.', 'यह नहीं खुलेगी।'],
} satisfies Record<string, Three>;
export type GangKey = keyof typeof T;
const I = { en: 0, ar: 1, hi: 2 } as const;
export const gw = (k: GangKey, l: Lang, p: Record<string, string | number> = {}) => T[k][I[l]].replace(/\{(\w+)\}/g, (_, n: string) => String(p[n] ?? ''));
export const gangTexts = () => Object.values(T) as readonly Three[];
