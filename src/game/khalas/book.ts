/** The Khalas book: 24 odd ends to laugh about. A stamp is all there is, nothing is paid for it, and none asks for harm to somebody else or for a jump on purpose. */
import type { By, Cause, Group, Three } from './causes';
import { GROUP } from './causes';
/** What is known about an end. n = how many there were, this one counted. */
export interface End { cause: Cause; by?: By; kmh?: number; /** in the car */ inside: boolean; car: string; hour: number; rain: number; x: number; y: number; /** metres to your own car */ carAt: number; n: number; /** seconds since the last hospital, -1 = never */ since: number; /** the causes before this one, the newest last */ before: readonly Cause[] }
export interface Odd { id: string; name: Three; hint: Three; is: (e: End) => boolean }
const near = (e: End, x: number, y: number, r: number) => Math.hypot(e.x - x, e.y - y) < r, SPORT = /^(p911|mustang)$/, BIKE = /bike|moto|gulf_|scooter|cub|enduro|cruiser/i;
export const ODDS: readonly Odd[] = [
  { id: 'first', name: ['The first form', 'النموذج الأول', 'पहला फ़ॉर्म'], hint: ['Everybody starts somewhere', 'الجميع يبدأ من مكان ما', 'शुरुआत सबकी कहीं से होती है'], is: () => true },
  { id: 'bus', name: ['The bus was on time', 'الحافلة وصلت في موعدها', 'बस समय पर थी'], hint: ['It has its own lane', 'لها مسار خاص بها', 'उसकी अपनी लेन है'], is: e => e.cause === 'runover' && e.by === 'bus' },
  { id: 'taxi', name: ['The meter was running', 'العداد كان يعمل', 'मीटर चल रहा था'], hint: ['Cream coloured, red roof', 'لونها كريمي وسقفها أحمر', 'क्रीम रंग, लाल छत'], is: e => e.cause === 'runover' && e.by === 'taxi' },
  { id: 'truck', name: ['Wide load', 'حمولة عريضة', 'चौड़ा सामान'], hint: ['They come at night', 'تأتي ليلا', 'ये रात में आते हैं'], is: e => e.cause === 'runover' && e.by === 'truck' },
  { id: 'slow', name: ['It was not even fast', 'لم تكن سريعة حتى', 'तेज़ भी नहीं थी'], hint: ['Even 45 is enough', 'حتى 45 تكفي', '45 भी काफ़ी है'], is: e => e.cause === 'runover' && (e.kmh ?? 99) < 50 },
  { id: 'creek', name: ['Crossed without an abra', 'عبور بلا عبرة', 'अबरा के बिना पार'], hint: ['The Creek is wider than it looks', 'الخور أوسع مما يبدو', 'क्रीक दिखने से ज़्यादा चौड़ी है'], is: e => e.cause === 'drowned' && near(e, 1400, 700, 2600) },
  { id: 'marina', name: ['No berth booked', 'لا مرسى محجوز', 'बर्थ बुक नहीं थी'], hint: ['Between the yachts', 'بين اليخوت', 'यॉट के बीच'], is: e => e.cause === 'drowned' && near(e, -16300, -18300, 1700) },
  { id: 'night', name: ['Night swim', 'سباحة ليلية', 'रात की तैराकी'], hint: ['The sea is closed after ten', 'البحر مغلق بعد العاشرة', 'दस के बाद समुद्र बंद'], is: e => e.cause === 'drowned' && (e.hour >= 22 || e.hour < 4) },
  { id: 'captain', name: ['Captain of the car', 'قبطان السيارة', 'गाड़ी का कप्तान'], hint: ['Stayed on board', 'البقاء على متنها', 'जहाज़ पर ही रहना'], is: e => e.cause === 'drowned' && e.inside },
  { id: 'sports', name: ['Sports package', 'الباقة الرياضية', 'स्पोर्ट्स पैकेज'], hint: ['The fast one does not stop faster', 'السريعة لا تتوقف أسرع', 'तेज़ गाड़ी जल्दी नहीं रुकती'], is: e => e.inside && SPORT.test(e.car) },
  { id: 'plain', name: ['Best resale value', 'أفضل سعر لإعادة البيع', 'सबसे अच्छी रीसेल वैल्यू'], hint: ['The most sensible car in town', 'أعقل سيارة في المدينة', 'शहर की सबसे समझदार गाड़ी'], is: e => e.inside && /corolla/.test(e.car) },
  { id: 'wheels', name: ['Two wheels too few', 'ينقص عجلتان', 'दो पहिए कम'], hint: ['No roof, no doors', 'بلا سقف ولا أبواب', 'न छत, न दरवाज़े'], is: e => e.cause !== 'drowned' && e.inside && BIKE.test(e.car) },
  { id: 'noon', name: ['Lunch break', 'استراحة الغداء', 'लंच ब्रेक'], hint: ['Exactly at noon, in the sand', 'عند الظهر تماما، في الرمال', 'ठीक दोपहर, रेत में'], is: e => e.cause === 'heat' && e.hour >= 12 && e.hour < 13.5 },
  { id: 'near', name: ['So near', 'قريب جدا', 'इतना पास'], hint: ['The car was right there', 'كانت السيارة هناك', 'गाड़ी वहीं तो थी'], is: e => e.cause === 'heat' && e.carAt < 90 },
  { id: 'smoke', name: ['Only a little smoke', 'دخان قليل فقط', 'बस ज़रा सा धुआँ'], hint: ['Stay in your seat', 'ابق في مقعدك', 'सीट पर बने रहें'], is: e => e.cause === 'burned' && e.inside },
  { id: 'look', name: ['Do not look back', 'لا تنظر إلى الخلف', 'पीछे मुड़कर न देखें'], hint: ['Out of the car, and still too near', 'خارج السيارة، ومع ذلك قريب', 'गाड़ी से बाहर, फिर भी पास'], is: e => e.cause === 'blast' && !e.inside },
  { id: 'rain', name: ['The one rainy day', 'اليوم الماطر الوحيد', 'बारिश वाला इकलौता दिन'], hint: ['It rains five days a year', 'تمطر خمسة أيام في السنة', 'साल में पाँच दिन बारिश होती है'], is: e => e.rain > .1 },
  { id: 'dawn', name: ['Early shift', 'وردية الصباح', 'सुबह की पाली'], hint: ['Between four and six', 'بين الرابعة والسادسة', 'चार और छह के बीच'], is: e => e.hour >= 4 && e.hour < 6 },
  { id: 'far', name: ['The ambulance needed a map', 'احتاج الإسعاف إلى خريطة', 'एम्बुलेंस को नक्शा चाहिए था'], hint: ['Very far from the towers', 'بعيدا جدا عن الأبراج', 'टावरों से बहुत दूर'], is: e => Math.hypot(e.x + 2600, e.y + 5300) > 30000 },
  { id: 'quick', name: ['Forgot something?', 'هل نسيت شيئا؟', 'कुछ भूल गए?'], hint: ['Back within two minutes', 'عودة خلال دقيقتين', 'दो मिनट में वापसी'], is: e => e.since >= 0 && e.since < 120 },
  { id: 'again', name: ['Consistent', 'ثبات في الأداء', 'एक ही ढंग'], hint: ['Three times the same', 'ثلاث مرات بالطريقة نفسها', 'तीन बार एक जैसा'], is: e => e.before.length > 1 && e.before.slice(-2).every(c => c === e.cause) },
  { id: 'five', name: ['Your own cup', 'فنجان باسمك', 'अपना कप'], hint: ['Fifth visit', 'الزيارة الخامسة', 'पाँचवाँ दौरा'], is: e => e.n >= 5 },
  { id: 'fifteen', name: ['Your own chair', 'كرسي باسمك', 'अपनी कुर्सी'], hint: ['Fifteenth visit', 'الزيارة الخامسة عشرة', 'पंद्रहवाँ दौरा'], is: e => e.n >= 15 },
  { id: 'groups', name: ['The full tour', 'الجولة الكاملة', 'पूरा टूर'], hint: ['Fire, fight, water, road and heat', 'نار وشجار وماء وطريق وحر', 'आग, झगड़ा, पानी, सड़क और गरमी'], is: e => new Set<Group>([...e.before, e.cause].map(c => GROUP[c])).size === 5 },
];
/** The new stamps of this end. */
export const newOdds = (e: End, have: readonly string[]) => ODDS.filter(o => !have.includes(o.id) && o.is(e)).map(o => o.id);
