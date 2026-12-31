/** The words of the phone screen: tilt, the clean screen and its settings. */
import type { Lang } from '../../game/api';

const WORDS = {
  mouse: ['The mouse looks around. Click again to free it.', 'الفأرة تنظر حولك. انقر مجدداً لتحريرها.', 'माउस से चारों ओर देखें। छोड़ने के लिए फिर क्लिक करें।'],
  offer: ['Steer by tilting', 'وجّه بإمالة الهاتف', 'फ़ोन झुकाकर स्टीयर करें'],
  nosensor: ['No motion sensor here. Steer with the wheel.', 'لا يوجد مستشعر حركة هنا. وجّه بعجلة القيادة.', 'यहाँ मोशन सेंसर नहीं है। व्हील से स्टीयर करें।'],
  denied: ['No access to motion. Steer with the wheel.', 'لا إذن لقراءة الحركة. وجّه بعجلة القيادة.', 'मोशन की अनुमति नहीं। व्हील से स्टीयर करें।'],
  centre: ['Centre the steering', 'وسّط التوجيه', 'स्टीयरिंग बीच में करें'],
  more: ['More', 'المزيد', 'और'],
  screen: ['Screen', 'الشاشة', 'स्क्रीन'],
  clean: ['Clean', 'خالية', 'साफ़'],
  all: ['All keys', 'كل الأزرار', 'सभी बटन'],
  steering: ['Steering', 'التوجيه', 'स्टीयरिंग'],
  tilt: ['Motion sensor', 'مستشعر الحركة', 'मोशन सेंसर'],
  tilt_d: ['Turn the phone like a wheel.', 'أدِر الهاتف كأنه عجلة قيادة.', 'फ़ोन को स्टीयरिंग की तरह घुमाएँ।'],
  wheel: ['Steering wheel', 'عجلة القيادة', 'स्टीयरिंग व्हील'],
  wheel_d: ['Drag the wheel on the screen.', 'اسحب العجلة على الشاشة.', 'स्क्रीन पर व्हील घुमाएँ।'],
  arrows: ['Arrow buttons', 'أزرار الأسهم', 'तीर वाले बटन'],
  buttons_d: ['Two arrows on the screen.', 'سهمان على الشاشة.', 'स्क्रीन पर दो तीर।'],
  strength: ['Tilt strength', 'قوة الإمالة', 'झुकाव की ताक़त'],
  strength_d: ['Higher means less tilting for the same turn.', 'كلما زادت، احتجت إلى إمالة أقل للانعطاف نفسه.', 'ज़्यादा रखने पर उतने ही मोड़ के लिए कम झुकाना पड़ता है।'],
  vibrate: ['Vibration', 'الاهتزاز', 'कंपन'],
  vibrate_d: ['For a contact, a kerb and a wrong lane.', 'عند الاصطدام وصعود الرصيف والمسار الخطأ.', 'टक्कर, फ़ुटपाथ के किनारे और ग़लत लेन पर।'],
} as const;
export type Word = keyof typeof WORDS;
export const word = (k: Word, lang: Lang): string => WORDS[k][lang === 'ar' ? 1 : lang === 'hi' ? 2 : 0];
