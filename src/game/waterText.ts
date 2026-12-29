/** What the game says about cars and people in the water. Dry, and no lesson. */
import type { Lang } from './api';
type Three = readonly [string, string, string];
const T = {
  out_keys: ['It floats, for now. {d} gets you out through the window.', 'تطفو، حتى الآن. {d} يخرجك من النافذة.', 'अभी तैर रही है। {d} से खिड़की से बाहर निकलें।'],
  out_tap: ['It floats, for now. The door button gets you out through the window.', 'تطفو، حتى الآن. زر الباب يخرجك من النافذة.', 'अभी तैर रही है। दरवाज़े के बटन से खिड़की से बाहर निकलें।'],
  engine: ['The engine has seen enough water.', 'المحرك شبع ماء.', 'इंजन ने काफ़ी पानी देख लिया।'],
  tired: ['Your arms are getting heavy.', 'ذراعاك تثقلان.', 'बाँहें भारी हो रही हैं।'],
  far: ['The next beach this way is in another country.', 'الشاطئ التالي في هذا الاتجاه في بلد آخر.', 'इस तरफ़ अगला बीच दूसरे देश में है।'],
  last: ['No strength left. Land, now.', 'لم تبق قوة. إلى اليابسة، الآن.', 'ताक़त ख़त्म। अब किनारे चलें।'],
  power: ['Strength', 'القوة', 'ताक़त'],
  failed: ['The car is in the water. This drive is over.', 'السيارة في الماء. انتهت هذه الرحلة.', 'गाड़ी पानी में है। यह सफ़र ख़त्म।'],
} satisfies Record<string, Three>;
const TOW: readonly Three[] = [
  ['A tow truck fished your car out. The driver kept the crab.', 'أخرجت شاحنة السحب سيارتك. السائق احتفظ بالسلطعون.', 'टो ट्रक ने गाड़ी निकाल ली। केकड़ा ड्राइवर ने रख लिया।'],
  ['The car is back on the road. The seats need a week in the sun.', 'السيارة عادت إلى الطريق. المقاعد تحتاج أسبوعا في الشمس.', 'गाड़ी सड़क पर वापस है। सीटों को हफ़्ते भर की धूप चाहिए।'],
  ['The tow driver asked if it was a boat. You said nothing.', 'سأل سائق السحب إن كانت قاربا. لم تقل شيئا.', 'टो वाले ने पूछा, क्या यह नाव है? आप चुप रहे।'],
  ['The car is back. It now smells of the Gulf.', 'السيارة عادت. رائحتها الآن رائحة الخليج.', 'गाड़ी वापस आ गई। अब उसमें खाड़ी की महक है।'],
];
const SHORE: readonly Three[] = [
  ['A fishing boat dropped you at the shore. They had questions.', 'أوصلك قارب صيد إلى الشاطئ. كانت لديهم أسئلة.', 'मछली वाली नाव ने किनारे छोड़ा। उनके कुछ सवाल थे।'],
  ['The lifeguard says the beach is on the other side.', 'يقول المنقذ إن الشاطئ في الجهة الأخرى.', 'लाइफ़गार्ड कहता है, बीच दूसरी तरफ़ है।'],
  ['Back on land. Your shoes will need until Friday.', 'عدت إلى اليابسة. حذاؤك يحتاج حتى الجمعة.', 'वापस ज़मीन पर। जूतों को शुक्रवार तक लगेगा।'],
];
const I: Record<Lang, 0 | 1 | 2> = { en: 0, ar: 1, hi: 2 };
export const waterText = (k: keyof typeof T, l: Lang, p: Record<string, string> = {}) => T[k][I[l]].replace(/\{(\w)\}/g, (_, q: string) => p[q] ?? '');
/** The bill of the tow truck, dirhams. Never more than you have. */ export const TOWING = 350;
export const towLine = (l: Lang, n: number, fee: number) => TOW[n % TOW.length][I[l]] + (fee ? [` ${fee} dirhams.`, ` ${fee} درهما.`, ` ${fee} दिरहम।`][I[l]] : '');
export const shoreLine = (l: Lang, n: number) => SHORE[n % SHORE.length][I[l]];
export const WATER_TEXTS: readonly Three[] = [...Object.values(T), ...TOW, ...SHORE];
