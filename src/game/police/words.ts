/** The words of the police on the screen: English, Arabic, Hindi. Dry, never a lesson. */
import type { Lang } from '../api';
import type { PoliceView, Why } from './types';

const W = {
  level: ['Police after you, level {n} of 5', 'الشرطة تلاحقك، المستوى {n} من 5', 'पुलिस पीछे है, स्तर {n} / 5'], called: ['Somebody has called the police', 'اتصل أحدهم بالشرطة', 'किसी ने पुलिस को फ़ोन किया'], search: ['They are looking for you, {p}% over', 'يبحثون عنك، انقضى {p}%', 'वे आपको ढूँढ रहे हैं, {p}% पूरा'],
  lost: ['They lost you', 'أضاعوك', 'वे आपको खो बैठे'], time: ['Time', 'الوقت', 'समय'], way: ['Distance', 'المسافة', 'दूरी'], best: ['Best', 'الأفضل', 'सबसे अच्छा'], record: ['Your longest chase so far', 'أطول مطاردة لك حتى الآن', 'अब तक का आपका सबसे लंबा पीछा'],
  fine: ['Fine', 'غرامة', 'जुर्माना'], aed: ['AED {n}', '{n} درهم', 'AED {n}'],
} satisfies Record<string, [string, string, string]>;
const WHY: Record<Exclude<Why, ''>, [string, string, string]> = {
  red: ['Red light', 'إشارة حمراء', 'लाल बत्ती'], wrongway: ['Wrong way', 'عكس السير', 'उल्टी दिशा'], speed: ['Speed', 'السرعة', 'रफ़्तार'], crash: ['A crash', 'حادث', 'टक्कर'], pavement: ['On the pavement', 'على الرصيف', 'फ़ुटपाथ पर'], person: ['Somebody was hit', 'صدم شخص', 'किसी को टक्कर लगी'], rammed: ['Hit another car', 'صدم سيارة أخرى', 'दूसरी गाड़ी को टक्कर'], police: ['Hit a patrol car', 'صدم دورية', 'गश्ती गाड़ी को टक्कर'], block: ['Through a road block', 'اقتحام حاجز', 'नाकाबंदी तोड़ी'], long: ['A very long drive', 'قيادة طويلة جداً', 'बहुत लंबी ड्राइव'],
};
/** What the officer says with his hand on the roof. */
export const LINES: [string, string, string][] = [
  ['I had a karak in that cup holder. Had.', 'كان عندي كرك في حامل الأكواب. كان.', 'उस कप होल्डर में मेरी कड़क चाय थी। थी।'],
  ['Licence, please. And a tissue. The karak went everywhere.', 'الرخصة من فضلك. ومنديل. الكرك صار في كل مكان.', 'लाइसेंस दीजिए। और एक टिश्यू। चाय हर जगह फैल गई।'],
  ['My shift ended twenty minutes ago.', 'انتهت مناوبتي قبل عشرين دقيقة.', 'मेरी शिफ़्ट बीस मिनट पहले ख़त्म हो गई थी।'],
  ['Was that the satnav?', 'هل كان هذا اقتراح الملاحة؟', 'यह रास्ता नेविगेशन ने बताया था?'],
  ['You used the indicator once. We all saw it.', 'استخدمت الإشارة مرة واحدة. رأيناها جميعاً.', 'आपने एक बार इंडिकेटर दिया। हम सबने देखा।'],
  ['So. Going anywhere nice?', 'حسناً. ذاهب إلى مكان جميل؟', 'तो। कहीं अच्छी जगह जा रहे थे?'],
  ['Good news. The station has parking.', 'خبر سار. المركز فيه مواقف.', 'अच्छी ख़बर। थाने में पार्किंग है।'],
  ['Nobody told me there would be a tour.', 'لم يخبرني أحد أن هناك جولة سياحية.', 'किसी ने नहीं बताया कि आज शहर की सैर होगी।'],
];
/** Only where it fits: on foot, and with the helicopter above. */
const FOOT: [string, string, string][] = [['Can we both sit down for a minute?', 'هل نجلس نحن الاثنين دقيقة؟', 'क्या हम दोनों एक मिनट बैठ सकते हैं?'], ['These are my good shoes.', 'هذا حذائي الجيد.', 'ये मेरे अच्छे वाले जूते हैं।']], AIR: [string, string, string][] = [['The pilot says hello.', 'الطيار يسلّم عليك.', 'पायलट ने नमस्ते कहा है।'], ['Do you know what a helicopter costs per hour?', 'هل تعرف كم تكلف المروحية في الساعة؟', 'पता है हेलीकॉप्टर का एक घंटा कितने का है?']];
export type PoliceWord = keyof typeof W;
const at = (l: Lang) => l === 'ar' ? 1 : l === 'hi' ? 2 : 0;
export const pol = (k: PoliceWord, l: Lang, p: Record<string, string | number> = {}) => W[k][at(l)].replace(/\{(\w+)\}/g, (_, q: string) => String(p[q] ?? ''));
export const whyText = (w: string, l: Lang) => WHY[w as Exclude<Why, ''>]?.[at(l)] ?? '';
/** The line of this time. seed: any number that differs from one time to the next. */
export function officerLine(v: Pick<PoliceView, 'level'>, l: Lang, seed: number, foot = false): string { const n = Math.abs(Math.floor(seed)), list = foot && n % 3 ? FOOT : v.level === 5 && n % 2 ? AIR : LINES; return list[Math.floor(n / 6) % list.length][at(l)]; }
/** every row of words, for the test */ export const ALL = [...Object.values(W), ...Object.values(WHY), ...LINES, ...FOOT, ...AIR];
