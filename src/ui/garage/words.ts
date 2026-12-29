/** The words of the car hall: English, Arabic, Hindi. One line for each car: what it is like, no advice. */
import type { CarSpec, Lang } from '../../game/api';
import { kindOf } from '../../game/fun/cars';
import type { VehicleSpec } from '../../core/vehicle';

type T3 = readonly [string, string, string];
const W = {
  ground: ['Best ground', 'أفضل أرض', 'सबसे अच्छी ज़मीन'],
  town: ['Town', 'المدينة', 'शहर'], road: ['Smooth road', 'طريق أملس', 'चिकनी सड़क'], any: ['Any road', 'أي طريق', 'हर सड़क'], sand: ['Sand', 'الرمل', 'रेत'],
  more: ['More', 'المزيد', 'और'], less: ['Less', 'أقل', 'कम'], colour: ['Colour', 'اللون', 'रंग'], done: ['Done', 'تم', 'हो गया'],
  same: ['same', 'نفسه', 'बराबर'], than: ['Compared with {n}', 'مقارنة مع {n}', '{n} की तुलना में'],
  classes: ['Kinds of car', 'أنواع السيارات', 'गाड़ियों के प्रकार'], cars: ['Cars', 'السيارات', 'गाड़ियाँ'],
  never: ['Below 100', 'أقل من 100', '100 से कम'], turn: ['Turn', 'تدوير', 'घुमाएँ'], zoom: ['Zoom', 'تقريب', 'ज़ूम'], stick: ['Right stick', 'العصا اليمنى', 'दाईं स्टिक'],
} as const satisfies Record<string, T3>;
export type GarageWord = keyof typeof W;
const pick = (t: T3, l: Lang) => t[l === 'ar' ? 1 : l === 'hi' ? 2 : 0];
export const aw = (k: GarageWord, l: Lang, p: Record<string, string> = {}) => pick(W[k], l).replace(/\{(\w+)\}/g, (_, n) => p[n] ?? '');

const LINES: Record<string, T3> = {
  sunny: ['Small, cheap and never in the way.', 'صغيرة ورخيصة ولا تعيق أحداً.', 'छोटी, सस्ती और कहीं नहीं अटकती।'],
  corolla: ['Calm and light in the hand.', 'هادئة وخفيفة في القيادة.', 'शांत और चलाने में हल्की।'],
  civic: ['Sits low and answers fast.', 'منخفضة وسريعة الاستجابة.', 'नीची और तुरंत मुड़ने वाली।'],
  pajero: ['An old friend of the desert.', 'صديقة قديمة للصحراء.', 'रेगिस्तान की पुरानी दोस्त।'],
  tucson: ['A tall seat and room for everybody.', 'مقعد مرتفع ومكان للجميع.', 'ऊँची सीट और सबके लिए जगह।'],
  camry: ['The car most taxis here drive.', 'السيارة التي تقودها أغلب سيارات الأجرة هنا.', 'यहाँ की ज़्यादातर टैक्सियाँ यही हैं।'],
  sportage: ['Bold face, easy manners.', 'مظهر جريء وقيادة سهلة.', 'तेज़ चेहरा, आसान चाल।'],
  hilux: ['Carries anything, complains never.', 'تحمل كل شيء ولا تشتكي.', 'सब कुछ ढोए, कभी शिकायत नहीं।'],
  mini: ['Short, nippy and full of cheek.', 'قصيرة وسريعة ومرحة.', 'छोटी, फुर्तीली और शरारती।'],
  jetour: ['A square box made for weekends out.', 'صندوق مربع لعطلات نهاية الأسبوع.', 'वीकेंड की सैर के लिए चौकोर डिब्बा।'],
  fortuner: ['Seven seats on the frame of a truck.', 'سبعة مقاعد على هيكل شاحنة.', 'ट्रक के ढाँचे पर सात सीटें।'],
  modely: ['No sound, all the pull at once.', 'بلا صوت، وكل العزم دفعة واحدة.', 'कोई आवाज़ नहीं, पूरी ताक़त एक साथ।'],
  f150: ['Almost six metres of pickup.', 'بيك أب بطول ستة أمتار تقريباً.', 'लगभग छह मीटर लंबी पिकअप।'],
  mustang: ['A long bonnet and a loud V8.', 'غطاء محرك طويل وصوت V8 قوي.', 'लंबा बोनट और गरजता V8।'],
  yukon: ['A living room on big wheels.', 'غرفة جلوس على عجلات كبيرة.', 'बड़े पहियों पर बैठक।'],
  patrol: ['The king of the dunes.', 'ملك الكثبان.', 'टीलों का राजा।'],
  lc300: ['Goes to the end of the sand and back.', 'تصل إلى آخر الرمال وتعود.', 'रेत के आख़िर तक जाए और लौट आए।'],
  x5: ['Heavy, yet quick on its feet.', 'ثقيلة لكنها رشيقة.', 'भारी, फिर भी फुर्तीली।'],
  p911: ['Low, wide and very fast.', 'منخفضة وعريضة وسريعة جداً.', 'नीची, चौड़ी और बहुत तेज़।'],
  lx600: ['Soft as a sofa, strong on sand.', 'ناعمة كالأريكة وقوية على الرمل.', 'सोफ़े जैसी नरम, रेत पर मज़बूत।'],
  sclass: ['So quiet that you hear the clock.', 'هادئة حتى تسمع الساعة.', 'इतनी शांत कि घड़ी सुनाई दे।'],
  rangerover: ['A quiet room, high above the road.', 'غرفة هادئة عالية فوق الطريق.', 'सड़क से ऊँचा, शांत कमरा।'],
  gclass: ['Square corners and far too much power.', 'زوايا مربعة وقوة أكثر من اللازم.', 'चौकोर कोने और ज़रूरत से ज़्यादा ताक़त।'],
  bike_sport: ['Light, wild and first at every light.', 'خفيفة وجامحة والأولى عند كل إشارة.', 'हल्की, बेकाबू और हर सिग्नल पर सबसे आगे।'],
  bike_tour: ['Upright, calm, with room for bags.', 'جلسة مستقيمة وهدوء ومكان للحقائب.', 'सीधी सीट, शांत, सामान की जगह के साथ।'],
  bike_scooter: ['Slips through every gap in town.', 'تمر من كل فراغ في المدينة.', 'शहर की हर खाली जगह से निकल जाए।'],
};
/** What the car is like, in one line. */
export const lineOf = (c: CarSpec, l: Lang) => LINES[c.id] ? pick(LINES[c.id], l) : c.blurb;

export type Ground = 'town' | 'road' | 'any' | 'sand';
/** Where a car is at its best, from its drive, its weight and its body. */
export function groundOf(c: CarSpec, s: VehicleSpec): Ground {
  const k = kindOf(c, s); if (c.bike) return c.topSpeed < 120 ? 'town' : c.id === 'bike_tour' ? 'any' : 'road';
  if (k.includes('4x4') && c.id !== 'x5' /* heavy, but low over the ground */ || k.includes('pickup') || k.includes('luxury') && s.drive === 'awd' && c.mass > 2300) return 'sand';
  return s.drive === 'awd' && !k.includes('luxury') ? 'any' : k[0] === 'small' && s.mass < 1350 && c.category === 'compact' ? 'town' : 'road';
}
