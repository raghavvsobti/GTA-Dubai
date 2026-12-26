/** The talk station: driving tips, and news of the traffic in the simulation. Both are text. */
import type { Text } from '../story/types';
import type { PlayWord } from '../../ui/play/words';

const T = (en: string, ar: string, hi: string): Text => ({ en, ar, hi });
/** General advice, no numbers of laws and no fines. Those stand in the review of a drive, each with its source. */
export const TIPS: Text[] = [
  T('Look far ahead. The brake lights three cars in front tell you more than the car in front.', 'انظر بعيداً إلى الأمام. أضواء الفرامل لثلاث سيارات أمامك تخبرك أكثر من السيارة التي أمامك مباشرة.', 'दूर तक देखें। तीन गाड़ी आगे की ब्रेक लाइट सामने वाली गाड़ी से ज़्यादा बताती है।'),
  T('Pick a sign at the roadside. Count two seconds between the car in front and you. In rain count four.', 'اختر علامة على جانب الطريق. اترك ثانيتين بينك وبين السيارة التي أمامك، وأربع ثوانٍ في المطر.', 'सड़क किनारे एक निशान चुनें। सामने की गाड़ी और अपने बीच दो सेकंड गिनें। बारिश में चार।'),
  T('Signal first, then look over the shoulder, then change the lane.', 'أعطِ الإشارة أولاً، ثم انظر من فوق كتفك، ثم غيّر المسار.', 'पहले इंडिकेटर दें, फिर कंधे के ऊपर से देखें, फिर लेन बदलें।'),
  T('Missed the exit? Drive on to the next one. Never cross the painted island.', 'فاتك المخرج؟ تابع إلى المخرج التالي. لا تعبر الجزيرة المرسومة أبداً.', 'निकास छूट गया? अगले तक चलें। पेंट किए हुए द्वीप को कभी पार न करें।'),
  T('In a roundabout the cars inside go first. Wait for a clear gap.', 'في الدوار الأولوية للسيارات في الداخل. انتظر فراغاً واضحاً.', 'गोल चक्कर में अंदर की गाड़ियाँ पहले जाती हैं। साफ़ जगह का इंतज़ार करें।'),
  T('The left lane is for overtaking. After it, go back to the right.', 'المسار الأيسر للتجاوز. بعده ارجع إلى اليمين.', 'बाईं लेन ओवरटेक के लिए है। उसके बाद दाईं ओर लौटें।'),
  T('Parked cars hide children. Drive slowly past them in small streets.', 'السيارات المتوقفة تخفي الأطفال. مرّ بجانبها ببطء في الشوارع الصغيرة.', 'खड़ी गाड़ियों के पीछे बच्चे हो सकते हैं। छोटी गलियों में उनके पास से धीरे निकलें।'),
  T('Fog on the road? Low beam, more distance, no hazard lights while you drive.', 'ضباب على الطريق؟ استخدم الضوء المنخفض وزد المسافة، ولا تشغّل أضواء التحذير أثناء القيادة.', 'सड़क पर कोहरा? लो बीम, ज़्यादा दूरी, और चलते समय हैज़र्ड लाइट नहीं।'),
  T('After dust or the first rain the road is slippery. Brake earlier.', 'بعد الغبار أو أول مطر يصبح الطريق زلقاً. اضغط الفرامل أبكر.', 'धूल या पहली बारिश के बाद सड़क फिसलती है। पहले ब्रेक लगाएँ।'),
  T('Set the route before you start. The phone stays away until you stand.', 'حدد المسار قبل الانطلاق. يبقى الهاتف بعيداً حتى تتوقف.', 'चलने से पहले रास्ता तय करें। रुकने तक फ़ोन दूर रहे।'),
  T('A green light does not mean the junction is free. Look left and right first.', 'الضوء الأخضر لا يعني أن التقاطع خالٍ. انظر يساراً ويميناً أولاً.', 'हरी बत्ती का मतलब खाली चौराहा नहीं। पहले बाएँ और दाएँ देखें।'),
  T('People on a crossing go first. Stop before the line.', 'الأولوية للمشاة على ممر العبور. قف قبل الخط.', 'क्रॉसिंग पर लोग पहले जाते हैं। लाइन से पहले रुकें।'),
  T('Trucks do not see you beside the cab. Pass them without a stop next to them.', 'سائق الشاحنة لا يراك بجانب المقصورة. تجاوزها دون التوقف بجانبها.', 'केबिन के बगल में ट्रक वाला आपको नहीं देखता। उसके बराबर रुके बिना आगे निकलें।'),
  T('Tired? A stop of twenty minutes helps more than loud music.', 'متعب؟ توقف عشرين دقيقة يفيد أكثر من موسيقى عالية.', 'थके हैं? तेज़ संगीत से बीस मिनट का विराम बेहतर है।'),
  T('Turn off the high beam when a car comes toward you.', 'أطفئ الضوء العالي عندما تقترب سيارة من الجهة المقابلة.', 'सामने से गाड़ी आए तो हाई बीम बंद करें।'),
  T('Brake in a straight line, then turn. The tyres do one thing at a time better than two.', 'اضغط الفرامل والسيارة مستقيمة ثم انعطف. الإطارات تؤدي عملاً واحداً أفضل من عملين معاً.', 'सीधे में ब्रेक लगाएँ, फिर मुड़ें। टायर एक बार में एक काम बेहतर करते हैं।'),
];
/** Seconds one text stays. */
export const HOLD = 16;
/** Speeds in m/s of the cars around you on your road, limit in km/h. null = too few cars for a report. */
export function report(speeds: number[], limit: number, siren: boolean): PlayWord | null {
  if (siren) return 'n_siren'; if (speeds.length < 3 || !limit) return null; const mean = speeds.reduce((a, b) => a + b, 0) / speeds.length * 3.6 / limit; return mean < .15 ? 'n_jam' : mean < .5 ? 'n_slow' : 'n_flow';
}
/** Tip and news take turns. Without news another tip comes. */
export const talkAt = (n: number, news: boolean): { news: boolean; tip: number } => ({ news: news && n % 2 === 1, tip: (n * 5) % TIPS.length });
