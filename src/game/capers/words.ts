/** The words around the capers: English, Arabic, Hindi. */
import type { Lang } from '../api';
import type { T3 } from './types';

const W = {
  shelf: ['Capers', 'المغامرات', 'कारनामे'], how: ['Short, silly, and all open. If it goes wrong, it costs nothing.', 'قصيرة وطريفة وكلها مفتوحة. وإن فشلت فلن تخسر شيئا.', 'छोटे, मज़ेदार और सब खुले। बिगड़ जाए तो कुछ नहीं लगता।'],
  start: ['Start', 'ابدأ', 'शुरू करें'], again: ['Again', 'مرة أخرى', 'फिर से'], go_on: ['Drive on', 'واصل القيادة', 'आगे चलें'], retry: ['Try again', 'حاول مرة أخرى', 'फिर कोशिश करें'], leave: ['Leave', 'اترك المهمة', 'छोड़ दें'], save: ['Save the picture', 'احفظ الصورة', 'फ़ोटो सहेजें'],
  answer: ['Answer', 'رد', 'उठाएँ'], later: ['Later', 'لاحقا', 'बाद में'], calls: ['{n} is calling', '{n} يتصل بك', '{n} का फ़ोन'], stop: ['Stop at the sign to start.', 'توقف عند العلامة لتبدأ.', 'शुरू करने के लिए निशान पर रुकें।'],
  mins: ['{n} min', '{n} دقائق', '{n} मिनट'], paid: ['AED {n}', '{n} درهم', '{n} दिरहम'], bonus: ['Extra', 'إضافي', 'एक्स्ट्रा'], new_item: ['New: {n}', 'جديد: {n}', 'नया: {n}'],
  medal_3: ['Gold', 'ذهبية', 'गोल्ड'], medal_2: ['Silver', 'فضية', 'सिल्वर'], medal_1: ['Bronze', 'برونزية', 'ब्रॉन्ज़'], lost: ['Well, that happened', 'حسنا، لقد حدث ذلك', 'चलो, जो हुआ सो हुआ'], more: ['A better medal waits.', 'ميدالية أفضل بانتظارك.', 'इससे अच्छा मेडल बाक़ी है।'],
  roof: ['On your roof in Explore', 'على سقف سيارتك في الاستكشاف', 'एक्सप्लोर में आपकी छत पर'], none: ['Nothing', 'لا شيء', 'कुछ नहीं'], take: ['Take {n}', 'اللقطة {n}', 'टेक {n}'], done: ['{k} of {n} done', '{k} من {n}', '{n} में से {k} पूरे'],
} satisfies Record<string, T3>;
export type CW = keyof typeof W;
export const at3 = (l: Lang) => l === 'ar' ? 1 : l === 'hi' ? 2 : 0;
export const cw = (k: CW, l: Lang, p: Record<string, string | number> = {}) => W[k][at3(l)].replace(/\{(\w+)\}/g, (_, q: string) => String(p[q] ?? ''));
export const CAPER_WORDS: Record<string, T3> = W;
