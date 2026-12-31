/** Words of the settings that are not in src/ui/lang: English, Arabic, Hindi. */
import type { Lang } from '../../game/api';

const W = {
  arcade: ['Arcade', 'أركيد', 'आर्केड'],
  balanced: ['Balanced', 'متوازن', 'संतुलित'],
  laneAssist: ['Lane assist', 'مساعد المسار', 'लेन सहायता'],
  driveMenu: ['Cruise control and chauffeur options at the speed readout.', 'خيارات مثبّت السرعة والسائق عند مؤشر السرعة.', 'गति सूचक में क्रूज़ कंट्रोल और ड्राइवर के विकल्प।'],
  cruise: ['Cruise', 'مثبّت السرعة', 'क्रूज़'],
  chauffeur: ['Chauffeur', 'السائق', 'ड्राइवर'],
  drive: ['Driving aids', 'مساعدات القيادة', 'ड्राइविंग सहायता'],
  routeFirst: ['Choose a route in free driving', 'اختر مسارًا في القيادة الحرة', 'फ़्री ड्राइव में रास्ता चुनें'],
  cruiseMin: ['From 20 km/h', 'من ٢٠ كم/س', '२० किमी/घं से'],
  handling: ['Handling', 'التحكم بالسيارة', 'गाड़ी का नियंत्रण'],
  casual: ['Casual', 'مبسّط', 'आसान'],
  simulation: ['Simulation', 'محاكاة', 'सिमुलेशन'],
  handling_d: ['Simulation removes extra braking force. The handbrake locks only the rear wheels.', 'تلغي المحاكاة قوة الكبح الإضافية. تقفل فرامل اليد العجلات الخلفية فقط.', 'सिमुलेशन में ब्रेक की अतिरिक्त ताकत हट जाती है। हैंडब्रेक सिर्फ़ पिछले पहियों को रोकता है।'],
  most: ['Most used', 'الأكثر استخدامًا', 'सबसे ज़रूरी'], more: ['More', 'المزيد', 'और'], less: ['Less', 'أقل', 'कम'],
  q_auto: ['Picks what this device can hold.', 'يختار ما يتحمله هذا الجهاز.', 'वही चुनता है जो यह डिवाइस संभाल सके।'],
  q_low: ['For older devices: a near view, no shadows.', 'للأجهزة القديمة: رؤية قريبة وبدون ظلال.', 'पुराने डिवाइस के लिए: पास तक का नज़ारा, परछाई नहीं।'],
  q_medium: ['Shadows and smooth edges.', 'ظلال وحواف ناعمة.', 'परछाइयाँ और साफ़ किनारे।'],
  q_high: ['A farther view, working mirrors, more traffic.', 'رؤية أبعد ومرايا تعمل وحركة مرور أكثر.', 'दूर तक नज़ारा, चलते शीशे, ज़्यादा ट्रैफ़िक।'],
  q_ultra: ['The farthest view and the finest shadows. For strong devices.', 'أبعد رؤية وأدق ظلال. للأجهزة القوية.', 'सबसे दूर का नज़ारा, सबसे बारीक परछाइयाँ। तेज़ डिवाइस के लिए।'],
  look: ['Your look', 'مظهرك', 'आपका रूप'], look_later: ['After this drive', 'بعد هذه القيادة', 'इस ड्राइव के बाद'],
  sky_d: ['Made up by the game, not live.', 'من صنع اللعبة، وليس مباشرًا.', 'खेल का बनाया हुआ, लाइव नहीं।'],
  voice_d: ['Reads what has no recording. Sounds less natural.', 'يقرأ ما ليس له تسجيل. صوته أقل طبيعية.', 'जिसकी रिकॉर्डिंग नहीं, उसे पढ़ता है। कम स्वाभाविक लगता है।'],
  best_d: ['A see-through car drives your best line.', 'سيارة شفافة تسير على أفضل خط لك.', 'एक पारदर्शी गाड़ी आपकी सबसे अच्छी राह पर चलती है।'],
  k_drive: ['Driving', 'القيادة', 'ड्राइविंग'], k_foot: ['On foot', 'سيرًا على الأقدام', 'पैदल'], k_camera: ['Camera and mirrors', 'الكاميرا والمرايا', 'कैमरा और शीशे'], k_other: ['Other', 'أخرى', 'बाकी'],
  k_none: ['No key', 'بلا مفتاح', 'कोई बटन नहीं'], k_reset: ['Standard keys', 'المفاتيح الأصلية', 'मूल बटन'],
} as const satisfies Record<string, readonly [string, string, string]>;
export type SetWord = keyof typeof W;
export const sw = (k: SetWord, l: Lang) => W[k][l === 'ar' ? 1 : l === 'hi' ? 2 : 0];
