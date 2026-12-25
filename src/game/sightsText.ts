import type { Lang, Mission, PlacePoint } from './api';

/** One line in the three languages of the game. */
export interface Text { en: string; ar: string; hi: string }
const T = (en: string, ar: string, hi: string): Text => ({ en, ar, hi });
export const inLang = (t: Text, l: Lang, p: Record<string, string | number> = {}) => t[l].replace(/\{(\w+)\}/g, (_, k) => String(p[k] ?? ''));

export const SAY = {
  seen: T('New place: {n}. {i} of {of} seen', 'مكان جديد: {n}. رأيت {i} من {of}', 'नई जगह: {n}. {of} में से {i} देखीं'),
  award: T('{n} is complete. Reward: AED {m}', 'اكتملت مجموعة {n}. المكافأة: {m} درهم', '{n} पूरा हुआ। इनाम: AED {m}'),
  stop: T('Next stop: {n}. {i} of {of}', 'المحطة التالية: {n}. {i} من {of}', 'अगला पड़ाव: {n}. {of} में से {i}'),
};

/** Rewards for groups of places. They count places, never speed or time. `of` = numbers of the list, `any` = this many places of any kind. */
export interface Award { id: string; name: Text; what: Text; of?: number[]; any?: number; money: number; xp: number }
export const AWARDS: Award[] = [
  { id: 'ten', name: T('Ten places of Dubai', 'عشرة أماكن في دبي', 'दुबई की दस जगहें'), what: T('See any ten places of the list.', 'شاهد أي عشرة أماكن من القائمة.', 'सूची की कोई भी दस जगहें देखें।'), any: 10, money: 800, xp: 80 },
  { id: 'old', name: T('Old Dubai', 'دبي القديمة', 'पुराना दुबई'), what: T('The souks, forts and houses on both sides of the creek.', 'الأسواق والحصون والبيوت على ضفتي الخور.', 'क्रीक के दोनों ओर के बाज़ार, क़िले और घर।'), of: [22, 27, 28, 29, 30, 31, 32, 33, 34, 35, 37, 39], money: 2500, xp: 200 },
  { id: 'downtown', name: T('Downtown and Zabeel', 'وسط المدينة وزعبيل', 'डाउनटाउन और ज़बील'), what: T('The towers from Dubai Frame to Burj Khalifa.', 'الأبراج من برواز دبي إلى برج خليفة.', 'दुबई फ़्रेम से बुर्ज ख़लीफ़ा तक की इमारतें।'), of: [1, 2, 4, 5, 13, 14, 15, 18, 19, 20, 80], money: 2500, xp: 200 },
  { id: 'coast', name: T('Coast and Palm', 'الساحل والنخلة', 'समुद्र तट और पाम'), what: T('The beaches, the Palm and the marina.', 'الشواطئ والنخلة والمارينا.', 'समुद्र तट, पाम और मरीना।'), of: [3, 6, 7, 8, 9, 10, 11, 17, 23, 24, 76, 77, 78, 79, 84, 87], money: 3000, xp: 240 },
  { id: 'nature', name: T('Desert, lakes and mountains', 'الصحراء والبحيرات والجبال', 'रेगिस्तान, झीलें और पहाड़'), what: T('Nature from Ras Al Khor to Hatta.', 'الطبيعة من رأس الخور إلى حتا.', 'रास अल ख़ोर से हत्ता तक की प्रकृति।'), of: [64, 65, 66, 89, 90, 94, 95, 96], money: 4000, xp: 300 },
  { id: 'all', name: T('All 99 places', 'كل الأماكن الـ 99', 'सभी 99 जगहें'), what: T('See every place of the list.', 'شاهد كل أماكن القائمة.', 'सूची की हर जगह देखें।'), any: 99, money: 25000, xp: 1500 },
];

/** A guided tour. The first number is the start and the last one the end. `say` holds one line of the guide for each stop. */
export interface Tour { id: string; title: Text; brief: Text; objectives: Text[]; hazards: Text[]; stops: number[]; say: Text[]; level: number; reward: number; time: number }
const PARK = T('Look at the places only while you stand still or the road ahead is clear', 'انظر إلى الأماكن فقط وأنت واقف أو حين يكون الطريق أمامك خاليًا', 'जगहों को तभी देखें जब आप रुके हों या आगे का रास्ता खाली हो');
export const TOURS: Tour[] = [
  { id: 'tour-old', level: 1, reward: 1200, time: 9.5, stops: [31, 28, 29, 30, 32, 22], title: T('Tour: Old Dubai', 'جولة: دبي القديمة', 'सैर: पुराना दुबई'), brief: T('Both sides of the creek, from Al Seef to the Deira clock tower.', 'ضفتا الخور، من السيف إلى برج ساعة ديرة.', 'क्रीक के दोनों किनारे, अल सीफ़ से देरा के घंटाघर तक।'),
    objectives: [T('Pass all six stops', 'مرّ بالمحطات الست كلها', 'सभी छह पड़ावों से गुज़रें'), PARK], hazards: [T('People who cross between parked cars', 'مشاة يعبرون بين السيارات المتوقفة', 'खड़ी गाड़ियों के बीच से सड़क पार करते लोग'), T('Narrow streets with delivery vans', 'شوارع ضيقة فيها شاحنات توصيل', 'तंग गलियाँ और सामान की वैन')],
    say: [T('We start at Al Seef. The buildings on the creek repeat the old houses of coral stone and wood.', 'نبدأ من السيف. المباني على الخور تحاكي البيوت القديمة من حجر المرجان والخشب.', 'हम अल सीफ़ से शुरू करते हैं। क्रीक पर बनी इमारतें मूँगे के पत्थर और लकड़ी के पुराने घरों जैसी हैं।'),
      T('This is Al Fahidi. The square towers on the roofs are wind towers. They cooled the rooms below.', 'هذا حي الفهيدي. الأبراج المربعة على الأسطح هي البراجيل. كانت تبرّد الغرف تحتها.', 'यह अल फ़हीदी है। छतों पर बनी चौकोर मीनारें हवा की मीनारें हैं। वे नीचे के कमरों को ठंडा रखती थीं।'),
      T('Al Fahidi Fort. The oldest building in the city, and its first museum.', 'حصن الفهيدي. أقدم مبنى في المدينة وأول متحف فيها.', 'अल फ़हीदी क़िला। शहर की सबसे पुरानी इमारत और उसका पहला संग्रहालय।'),
      T('Al Shindagha stands where the creek meets the sea. The ruling family lived here.', 'تقع الشندغة عند التقاء الخور بالبحر. هنا سكنت العائلة الحاكمة.', 'अल शिंदग़ा वहाँ है जहाँ क्रीक समुद्र से मिलती है। शासक परिवार यहाँ रहता था।'),
      T('We crossed to Deira. The Gold Souk is on foot only, behind the first row of shops.', 'عبرنا إلى ديرة. سوق الذهب للمشاة فقط، خلف أول صف من المحلات.', 'हम देरा पहुँच गए। गोल्ड सूक़ में केवल पैदल जाते हैं। वह दुकानों की पहली क़तार के पीछे है।'),
      T('The Deira Clocktower. For many years this roundabout was the gate to the city.', 'برج ساعة ديرة. كان هذا الدوار بوابة المدينة لسنوات طويلة.', 'देरा का घंटाघर। कई साल तक यह गोल चक्कर शहर का दरवाज़ा था।')] },
  { id: 'tour-downtown', level: 1, reward: 1200, time: 17.6, stops: [5, 18, 4, 20, 19, 1], title: T('Tour: Downtown and Zabeel', 'جولة: وسط المدينة وزعبيل', 'सैर: डाउनटाउन और ज़बील'), brief: T('The new skyline at dusk, from Dubai Frame to Burj Khalifa.', 'أفق المدينة الجديد عند الغروب، من برواز دبي إلى برج خليفة.', 'शाम के समय नई इमारतें, दुबई फ़्रेम से बुर्ज ख़लीफ़ा तक।'),
    objectives: [T('Pass all six stops', 'مرّ بالمحطات الست كلها', 'सभी छह पड़ावों से गुज़रें'), T('Switch on low beam when it gets dark', 'شغّل الضوء المنخفض حين يحل الظلام', 'अँधेरा होने पर लो बीम जलाएँ'), PARK], hazards: [T('Late lane changes near Trade Centre', 'تغيير المسار المتأخر قرب المركز التجاري', 'ट्रेड सेंटर के पास आख़िरी समय पर लेन बदलती गाड़ियाँ'), T('Queues at the mall ramps', 'طوابير عند منحدرات المول', 'मॉल के रैंप पर क़तारें')],
    say: [T('Dubai Frame. One side looks to the old city, the other to the new one. We drive to the new one.', 'برواز دبي. جانب يطل على المدينة القديمة والآخر على الجديدة. نحن متجهون إلى الجديدة.', 'दुबई फ़्रेम। एक ओर पुराना शहर दिखता है, दूसरी ओर नया। हम नए शहर की ओर चलते हैं।'),
      T("One Za'abeel. The long bridge high above joins the two towers and crosses the highway.", 'ون زعبيل. الجسر الطويل في الأعلى يصل البرجين ويمتد فوق الطريق السريع.', "वन ज़ाबील। ऊपर का लंबा पुल दोनों इमारतों को जोड़ता है और हाईवे के ऊपर से जाता है।"),
      T('The Museum of the Future. The lines on the ring are Arabic writing, and they are its windows.', 'متحف المستقبل. الخطوط على الحلقة كتابة عربية، وهي نوافذ المبنى.', 'भविष्य का संग्रहालय। छल्ले पर बनी लकीरें अरबी लिखावट हैं और वही इसकी खिड़कियाँ हैं।'),
      T('DIFC. The Gate is the wide arch at the end of the avenue.', 'مركز دبي المالي العالمي. البوابة هي القوس العريض في نهاية الجادة.', 'DIFC। गेट वह चौड़ी मेहराब है जो रास्ते के आख़िर में है।'),
      T('The Opus. A glass cube with a hole in the middle, by Zaha Hadid.', 'ذا أوبوس. مكعب زجاجي في وسطه فراغ، من تصميم زها حديد.', 'द ओपस। काँच का घन जिसके बीच में खाली जगह है। इसे ज़ाहा हदीद ने बनाया।'),
      T('Burj Khalifa. The tower steps back in a spiral as it rises. Stop before you look up.', 'برج خليفة. يتدرج البرج بشكل لولبي كلما ارتفع. توقف قبل أن تنظر إلى الأعلى.', 'बुर्ज ख़लीफ़ा। ऊपर जाते हुए इमारत घुमावदार ढंग से पतली होती है। ऊपर देखने से पहले गाड़ी रोकें।')] },
  { id: 'tour-coast', level: 2, reward: 2200, time: 16, stops: [38, 76, 3, 8, 23, 10], title: T('Tour: Coast and Palm', 'جولة: الساحل والنخلة', 'सैर: समुद्र तट और पाम'), brief: T('Along the beach to Burj Al Arab, out on the Palm and back to the marina.', 'على طول الشاطئ إلى برج العرب، ثم إلى النخلة وعودة إلى المارينا.', 'समुद्र तट के साथ बुर्ज अल अरब तक, फिर पाम पर और वापस मरीना तक।'),
    objectives: [T('Pass all six stops', 'مرّ بالمحطات الست كلها', 'सभी छह पड़ावों से गुज़रें'), T('Hold a steady speed on the coast road', 'حافظ على سرعة ثابتة على طريق الساحل', 'तट की सड़क पर एक जैसी रफ़्तार रखें'), PARK], hazards: [T('People with beach bags at the crossings', 'مشاة يحملون حقائب الشاطئ عند المعابر', 'क्रॉसिंग पर समुद्र तट जाने वाले लोग'), T('Resort traffic on the Palm', 'ازدحام المنتجعات على النخلة', 'पाम पर रिज़ॉर्ट की भीड़')],
    say: [T('Jumeirah Mosque, white stone with two minarets. We follow the coast from here.', 'مسجد جميرا، حجر أبيض ومئذنتان. من هنا نتبع الساحل.', 'जुमैरा मस्जिद, सफ़ेद पत्थर और दो मीनारें। यहाँ से हम तट के साथ चलते हैं।'),
      T('Kite Beach. On windy days you see the kites from the road.', 'كايت بيتش. في الأيام العاصفة ترى الطائرات الورقية من الطريق.', 'काइट बीच। तेज़ हवा वाले दिन सड़क से पतंगें दिखती हैं।'),
      T('Burj Al Arab stands on its own island. The bridge to it is for people with a booking.', 'يقف برج العرب على جزيرته الخاصة. الجسر إليه لمن لديه حجز.', 'बुर्ज अल अरब अपने ही द्वीप पर है। वहाँ का पुल बुकिंग वालों के लिए है।'),
      T('Atlantis closes the view at the top of the Palm. The crescent road runs behind it.', 'يقع أتلانتس في أعلى النخلة. ويمر خلفه طريق الهلال.', 'पाम के सिरे पर अटलांटिस है। हिलाल वाली सड़क उसके पीछे से जाती है।'),
      T('Dubai Marina. People dug the canal between the towers. It is about three kilometres long.', 'دبي مارينا. الماء بين الأبراج قناة حفرها الناس، طولها نحو ثلاثة كيلومترات.', 'दुबई मरीना। इमारतों के बीच का पानी लोगों की खोदी हुई नहर है, लगभग तीन किलोमीटर लंबी।'),
      T('Ain Dubai, the big wheel on Bluewaters. The tour ends here.', 'عين دبي، العجلة الكبيرة على بلوواترز. هنا تنتهي الجولة.', 'ऐन दुबई, ब्लूवॉटर्स का बड़ा पहिया। सैर यहाँ पूरी होती है।')] },
];

/** The tours as missions. The stops come from the map, so a tour exists only when all its places do. Text is English here, like in content.ts. */
export function tourMissions(point: (n: number) => PlacePoint | null): Mission[] {
  return TOURS.flatMap(t => { const p = t.stops.map(point); if (p.some(q => !q)) return []; const l = p as PlacePoint[]; return [{ id: t.id, kind: 'journey', mode: 'mission', title: t.title.en, brief: t.brief.en, objectives: t.objectives.map(o => o.en), hazards: t.hazards.map(o => o.en), from: l[0], to: l[l.length - 1], via: l.slice(1, -1), level: t.level, reward: t.reward, time: t.time } satisfies Mission]; });
}
/** Arabic or Hindi for every English line above that the game shows through its content list. */
export const contentLines = (l: 'ar' | 'hi'): Record<string, string> => Object.fromEntries([...TOURS.flatMap(t => [t.title, t.brief, ...t.objectives, ...t.hazards]), ...AWARDS.map(a => a.name)].map(t => [t.en, t[l]]));

/** Words of the Places screen. */
export const UI = {
  places: T('Places', 'الأماكن', 'जगहें'), tours: T('Tours', 'الجولات', 'सैर'), rewards: T('Rewards', 'المكافآت', 'इनाम'),
  seenOf: T('{n} of {of} seen', 'رأيت {n} من {of}', '{of} में से {n} देखीं'), search: T('Search the 99 places', 'ابحث في الأماكن الـ 99', '99 जगहों में खोजें'), none: T('No place matches. Try another word or filter.', 'لا يوجد مكان مطابق. جرّب كلمة أو فئة أخرى.', 'कोई जगह नहीं मिली। दूसरा शब्द या फ़िल्टर आज़माएँ।'), found: T('Places shown: {n}', 'الأماكن الظاهرة: {n}', 'दिख रही जगहें: {n}'),
  filter: T('Filter', 'الفئات', 'फ़िल्टर'), all: T('All', 'الكل', 'सभी'), todo: T('Not seen yet', 'لم أرها بعد', 'अभी नहीं देखीं'), near: T('Nearest first', 'الأقرب أولًا', 'सबसे पास पहले'), line: T('Distances are straight lines.', 'المسافات خطوط مستقيمة.', 'दूरियाँ सीधी रेखा में हैं।'),
  towers: T('Towers and landmarks', 'أبراج ومعالم', 'इमारतें और निशानियाँ'), old: T('Old town', 'المدينة القديمة', 'पुराना शहर'), beach: T('Beaches', 'شواطئ', 'समुद्र तट'), park: T('Parks and attractions', 'حدائق وترفيه', 'पार्क और मनोरंजन'), mall: T('Malls', 'مراكز تسوق', 'मॉल'), museum: T('Museums and art', 'متاحف وفنون', 'संग्रहालय और कला'), nature: T('Nature', 'طبيعة', 'प्रकृति'),
  open: T('Open', 'مفتوح', 'खुला'), closed: T('Closed', 'مغلق', 'बंद'), moved: T('Moved', 'انتقل', 'जगह बदली'), unverified: T('Not verified', 'غير مؤكد', 'पुष्टि नहीं हुई'), on: T('checked {d}', 'تاريخ التحقق {d}', 'जाँच {d}'), dated: T('source from {d}', 'تاريخ المصدر {d}', 'स्रोत {d} का'), undated: T('no date in the source', 'المصدر بلا تاريخ', 'स्रोत में तारीख़ नहीं'),
  seen: T('Seen', 'تمت رؤيته', 'देखा'), unseen: T('Not seen yet', 'لم تره بعد', 'अभी नहीं देखा'), number: T('Number {n}', 'رقم {n}', 'नंबर {n}'),
  drive: T('Drive there', 'قُد إلى هناك', 'गाड़ी से जाएँ'), show: T('See it in 3D', 'شاهده بالأبعاد الثلاثية', '3D में देखें'), state: T('State', 'الحالة', 'स्थिति'), district: T('District', 'المنطقة', 'इलाक़ा'), inside: T('Inside', 'داخل', 'किसके अंदर'), route: T('By road', 'بالطريق', 'सड़क से'), routeV: T('{d}, {t}', '{d}، {t}', '{d}, {t}'), noRoute: T('No route from here', 'لا طريق من هنا', 'यहाँ से रास्ता नहीं'), walk: T('Then on foot', 'ثم سيرًا', 'फिर पैदल'), sources: T('Sources', 'المصادر', 'स्रोत'), srcPos: T('Position', 'الموقع', 'जगह'),
  how: T('A place counts when you stop near it where stopping is allowed, or pass it at or under the limit with a clear view.', 'يُحتسب المكان حين تتوقف قربه حيث يُسمح بالوقوف، أو تمر به ضمن السرعة المحددة وهو ظاهر أمامك.', 'जगह तब गिनी जाती है जब आप उसके पास वहाँ रुकें जहाँ रुकने की इजाज़त है, या सीमा के अंदर की रफ़्तार से गुज़रें और वह साफ़ दिखे।'),
  day: T('Day', 'نهار', 'दिन'), night: T('Night', 'ليل', 'रात'), light: T('Light', 'الإضاءة', 'रोशनी'), prev: T('Previous', 'السابق', 'पिछली'), next: T('Next', 'التالي', 'अगली'), left: T('Turn the view left', 'أدر المشهد يسارًا', 'दृश्य बाएँ घुमाएँ'), right: T('Turn the view right', 'أدر المشهد يمينًا', 'दृश्य दाएँ घुमाएँ'), wait: T('Building the streets around it', 'نبني الشوارع حوله', 'आसपास की सड़कें बन रही हैं'), failed: T('The streets did not load. Check your connection.', 'لم تُحمّل الشوارع. تحقق من الاتصال.', 'सड़कें लोड नहीं हुईं। अपना कनेक्शन देखें।'), back: T('Back to the list', 'العودة إلى القائمة', 'सूची पर वापस'),
  brief: T('Open the briefing', 'افتح التفاصيل', 'पूरी जानकारी खोलें'), stops: T('Stops', 'المحطات', 'पड़ाव'), soon: T('Some places of this tour are not in the map yet.', 'تنتظر هذه الجولة أماكن ليست في الخريطة بعد.', 'इस सैर की कुछ जगहें अभी नक़्शे में नहीं हैं।'), of: T('{n} of {of}', '{n} من {of}', '{of} में से {n}'), done: T('Complete', 'مكتملة', 'पूरा'), empty: T('The list of places did not load. Open this screen again when you are online.', 'لم تُحمّل قائمة الأماكن. افتح هذه الشاشة مرة أخرى عند الاتصال.', 'जगहों की सूची लोड नहीं हुई। ऑनलाइन होने पर यह स्क्रीन फिर खोलें।'),
} satisfies Record<string, Text>;
