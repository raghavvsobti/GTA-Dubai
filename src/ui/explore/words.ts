/** The words between the home screen and the drive: English, Arabic, Hindi. */
import type { Lang } from '../../game/api';
const W = {
  where: ['Where to?', 'إلى أين؟', 'कहाँ चलें?'], here: ['Start here', 'ابدأ من هنا', 'यहाँ से शुरू करें'], way: ['Drive there', 'قد إلى هناك', 'गाड़ी से जाएँ'], show: ['Show the way', 'أرني الطريق', 'रास्ता दिखाएँ'], jump: ['Jump there', 'انتقل إلى هناك', 'सीधे वहाँ पहुँचें'],
  places: ['Famous places', 'أماكن مشهورة', 'मशहूर जगहें'], areas: ['Districts and roads', 'أحياء وطرق', 'इलाक़े और सड़कें'], when: ['Time and weather', 'الوقت والطقس', 'समय और मौसम'], done: ['Done', 'تم', 'हो गया'],
  none: ['Nothing found. Try another name.', 'لا نتائج. جرّب اسماً آخر.', 'कुछ नहीं मिला। दूसरा नाम आज़माएँ।'],
  morning: ['Morning', 'الصباح', 'सुबह'], noon: ['Noon', 'الظهر', 'दोपहर'], evening: ['Evening', 'المساء', 'शाम'], night: ['Night', 'الليل', 'रात'],
  again: ['Continue', 'متابعة', 'जारी रखें'], choose: ['Choose car and place', 'اختر السيارة والمكان', 'गाड़ी और जगह चुनें'], car: ['Choose a car', 'اختر سيارة', 'गाड़ी चुनें'],
  race: ['Race', 'سباق', 'रेस'], race_d: ['A closed track, only your lap time counts', 'حلبة مغلقة ولا يُحسب إلا زمن لفتك', 'बंद ट्रैक, सिर्फ़ आपके लैप का समय'], more: ['More', 'المزيد', 'और'],
  me: ['Your profile', 'ملفك', 'आपकी प्रोफ़ाइल'], account: ['Account and saving', 'الحساب والحفظ', 'खाता और सेव'], town: ['Dubai', 'دبي', 'दुबई'],
} as const satisfies Record<string, readonly [string, string, string]>;
export type WayWord = keyof typeof W;
export const yw = (k: WayWord, l: Lang) => W[k][l === 'ar' ? 1 : l === 'hi' ? 2 : 0];
