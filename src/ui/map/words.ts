/** The words of the route view on the map: English, Arabic, Hindi. */
import type { Lang } from '../../game/api';

const W = {
  title: ['Your route', 'مسارك', 'आपका रास्ता'],
  to: ['To {n}', 'إلى {n}', '{n} तक'],
  arrive: ['Arrival, game clock', 'الوصول، ساعة اللعبة', 'पहुँचना, गेम की घड़ी'],
  time: ['Drive time', 'مدة القيادة', 'ड्राइव का समय'],
  left: ['Distance left', 'المسافة المتبقية', 'बाकी दूरी'],
  hint: ['Time at normal speed, with traffic lights.', 'الوقت بالسرعة العادية مع الإشارات الضوئية.', 'सामान्य गति और ट्रैफ़िक लाइट के साथ समय।'],
  go: ['Keep driving', 'تابع القيادة', 'चलाते रहें'],
  ways: ['Other routes', 'مسارات أخرى', 'दूसरे रास्ते'],
  more: ['{t} longer', 'أطول بـ {t}', '{t} ज़्यादा'], less: ['{t} faster', 'أسرع بـ {t}', '{t} कम'], same: ['Same time', 'الوقت نفسه', 'उतना ही समय'],
  turns: ['Turn by turn', 'خطوة بخطوة', 'हर मोड़'],
  whole: ['Show the whole route', 'اعرض المسار كاملاً', 'पूरा रास्ता दिखाएँ'],
  other: ['New destination', 'وجهة جديدة', 'नई मंज़िल'],
  keep: ['Save with a name', 'احفظ باسم', 'नाम देकर सहेजें'], rename: ['Change name', 'غيّر الاسم', 'नाम बदलें'], here: ['Save where I am now', 'احفظ مكاني الحالي', 'मैं जहाँ हूँ उसे सहेजें'],
  name: ['Name of this place', 'اسم هذا المكان', 'इस जगह का नाम'], sign: ['Sign on the map', 'العلامة على الخريطة', 'नक्शे पर निशान'], gone: ['Pin removed', 'أُزيلت العلامة', 'पिन हटाया गया'],
  t_home: ['Home', 'منزل', 'घर'], t_work: ['Work', 'عمل', 'काम'], t_friend: ['Friend', 'صديق', 'दोस्त'], t_star: ['Other', 'آخر', 'अन्य'],
  e_home: ['My home', 'منزلي', 'मेरा घर'], e_work: ['My office', 'مكتبي', 'मेरा दफ़्तर'], e_friend: ['A friend\'s home', 'منزل صديق', 'दोस्त का घर'], e_star: ['My favourite place', 'مكاني المفضل', 'मेरी पसंदीदा जगह'],
  end: ['End route', 'أنهِ المسار', 'रास्ता बंद करें'],
} satisfies Record<string, [string, string, string]>;
export type MapWord = keyof typeof W;
export const mapWord = (k: MapWord, lang: Lang, p?: Record<string, string>): string => W[k][lang === 'ar' ? 1 : lang === 'hi' ? 2 : 0].replace(/\{(\w+)\}/g, (_, n: string) => p?.[n] ?? '');
export const MAP_WORDS = W;
