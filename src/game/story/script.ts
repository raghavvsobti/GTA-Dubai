import { P } from '../content';
import { SP } from './missions';
import type { Beat, CastMember, Chapter, Line, Pose, Script, Step, Text, Who } from './types';

/** The arc, the cast and the rules for new beats are in docs/STORY.md. The facts behind the licence steps are in docs/LICENCE_JOURNEY.md. */
const T = (en: string, ar: string, hi: string): Text => ({ en, ar, hi });
const as = (who: Who) => (en: string, ar: string, hi: string, photo?: Line['photo']): Line => photo ? { who, text: T(en, ar, hi), photo } : { who, text: T(en, ar, hi) };
const me = as('hero'), arjun = as('friend'), leena = as('hr'), salma = as('instructor'), yousuf = as('examiner'), ma = as('family'), clerk = as('clerk'), agent = as('agent'), cabbie = as('driver'), sms = as('system'), joel = as('flatmate'), saif = as('guide');
/** One step of a task: what the button says, what the person says before and after it. */
const step = (id: string, d: Step['do'], text: Text, say?: Line, after?: Line, sec?: number): Step => ({ id, do: d, text, ...(sec ? { sec } : {}), ...(say ? { say } : {}), ...(after ? { after } : {}) });
/** The hero on the mark of a room, the clerk so many metres ahead. */
const desk = (ahead: number, pose: Pose = 'talk'): CastMember[] => [{ who: 'hero', pose: 'stand', right: 0, ahead: 0, turn: ahead > 0 ? 0 : 180 }, { who: 'clerk', pose, right: 0, ahead, turn: ahead > 0 ? 180 : 0 }];
/** Two people who face each other across the pavement. The camera looks along the street, past both. */
const pair = (who: Who, pose: Pose = 'talk', hero: Pose = 'listen', extras: CastMember[] = []): CastMember[] => [{ who: 'hero', pose: hero, right: .6, ahead: 0, turn: 90 }, { who, pose, right: -.6, ahead: 0, turn: -90 }, ...extras];
const extra = (seed: number, pose: Pose, right: number, ahead: number, turn: number): CastMember => ({ who: 'extra', pose, right, ahead, turn, seed });

export const CHAPTERS: Chapter[] = [
  { id: 'landing', title: T('Landing', 'الوصول', 'आगमन'), place: T('Dubai Airport and Deira', 'مطار دبي وديرة', 'Dubai Airport और Deira') },
  { id: 'week', title: T('First week', 'الأسبوع الأول', 'पहला हफ़्ता'), place: T('Business Bay and Bur Dubai', 'الخليج التجاري وبر دبي', 'Business Bay और Bur Dubai') },
  { id: 'home', title: T('A place to live', 'مكان للسكن', 'रहने की जगह'), place: T('Al Karama', 'الكرامة', 'Al Karama') },
  { id: 'learner', title: T('The learner', 'المتعلم', 'सीखने की शुरुआत'), place: T('Dunes Driving Institute', 'معهد ديونز للقيادة', 'Dunes Driving Institute') },
  { id: 'wheel', title: T('Behind the wheel', 'خلف المقود', 'स्टीयरिंग के पीछे'), place: T('Al Quoz and Jumeirah', 'القوز وجميرا', 'Al Quoz और Jumeirah') },
  { id: 'test', title: T('The road test', 'اختبار الطريق', 'रोड टेस्ट'), place: T('Al Quoz and Al Qusais', 'القوز والقصيص', 'Al Quoz और Al Qusais') },
  { id: 'car', title: T('Your car, your door', 'سيارتك وبابك', 'अपनी कार, अपना दरवाज़ा'), place: T('Al Karama, Business Bay and the desert', 'الكرامة والخليج التجاري والصحراء', 'Al Karama, Business Bay और रेगिस्तान') },
  { id: 'city', title: T('Your Dubai', 'دبي كما تعرفها', 'आपका दुबई'), place: T('From the creek to Hatta', 'من الخور إلى حتا', 'क्रीक से Hatta तक') },
];


const LANDING: Beat[] = [
  // The cold open. The hero has the licence and the car in it, a year after the landing. Every end counts, nothing is scored, and the game cuts to the airport.
  { id: 'one-year', chapter: 'landing', day: 365, t: 'drive', mission: 's-one-year', pass: 0, ahead: true, title: T('One year later', 'بعد عام', 'एक साल बाद'), goal: T('Drive towards the Burj Khalifa.', 'قُد باتجاه برج خليفة.', 'Burj Khalifa की ओर गाड़ी चलाएँ।'),
    retry: T('The evening is yours. Drive on.', 'الأمسية لك. واصل القيادة.', 'शाम आपकी है। चलाते रहें।'), lines: [
      arjun('{name}! One year in Dubai today. Where are you?', '{name}! اليوم أكملت عاماً في دبي. أين أنت؟', '{name}! आज दुबई में पूरा एक साल। कहाँ हो?'),
      me('Sheikh Zayed Road. My car, my lane, the Burj ahead.', 'شارع الشيخ زايد. سيارتي، مساري، والبرج أمامي.', 'Sheikh Zayed Road। अपनी गाड़ी, अपनी लेन, सामने Burj।'),
      arjun('A year ago you opened the wrong door of a taxi. One year!', 'قبل عام فتحت الباب الخطأ في سيارة الأجرة. عام كامل!', 'साल भर पहले तुमने टैक्सी का ग़लत दरवाज़ा खोला था। पूरा एक साल!')] },
  { id: 'earlier', chapter: 'landing', day: 1, t: 'card', title: T('One year earlier', 'قبل عام', 'एक साल पहले'), goal: T('Start your first evening in Dubai.', 'ابدأ أمسيتك الأولى في دبي.', 'दुबई में अपनी पहली शाम शुरू करें।'),
    text: T('One year earlier. Dubai Airport. One suitcase, one job offer, 36 degrees.', 'قبل عام. مطار دبي. حقيبة واحدة، عرض عمل واحد، و36 درجة.', 'एक साल पहले। Dubai Airport। एक सूटकेस, एक नौकरी, 36 डिग्री।') },
  { id: 'taxi-ride', chapter: 'landing', day: 1, t: 'ride', mission: 's-airport-hotel', money: -35, title: T('Taxi to the hotel', 'سيارة الأجرة إلى الفندق', 'होटल तक टैक्सी'), goal: T('Ride to your hotel in Al Rigga.', 'اذهب إلى فندقك في الرقة.', 'Al Rigga के अपने होटल तक जाएँ।'), lines: [
    cabbie('Wrong door, my friend. Here the driver sits on the left.', 'الباب الخطأ يا صديقي. هنا يجلس السائق على اليسار.', 'ग़लत दरवाज़ा, दोस्त। यहाँ ड्राइवर बाईं तरफ़ बैठता है।'),
    cabbie('In Dubai you say three things: exit, lane, building.', 'في دبي تقول ثلاثة أشياء: المخرج، المسار، المبنى.', 'दुबई में तीन चीज़ें बताते हैं: एग्ज़िट, लेन, बिल्डिंग।'),
    arjun('Arjun here! Hotel in Al Rigga, ten nights paid by the company.', 'معك أرجون! فندق في الرقة، والشركة دفعت عشر ليال.', 'अर्जुन बोल रहा हूँ! Al Rigga का होटल, दस रातें कंपनी की।'),
    arjun('Your Indian licence does not count here. We start from zero.', 'رخصتك الهندية لا تُقبل هنا. نبدأ من الصفر.', 'तुम्हारा भारतीय लाइसेंस यहाँ नहीं चलता। शुरू से शुरू।')] },
];

const WEEK: Beat[] = [
  { id: 'contract', chapter: 'week', day: 2, t: 'scene', at: SP.office, hour: 8.6, money: 3000, gives: 'contract', title: T('The contract', 'العقد', 'कॉन्ट्रैक्ट'), goal: T('Sign your contract at Noor Freight.', 'وقّع عقدك في نور للشحن.', 'Noor Freight में अपना कॉन्ट्रैक्ट साइन करें।'),
    cast: pair('hr', 'clipboard', 'listen', [extra(21, 'phone', -2, 1.8, 180), extra(5, 'walk', 2.4, 2.2, 0)]), lines: [
      leena('{name}? Leena, HR. Welcome to Noor Freight.', '{name}؟ أنا لينا من الموارد البشرية. أهلاً بك في نور للشحن.', '{name}? मैं लीना, HR से। Noor Freight में स्वागत है।'),
      leena('AED 8,500 a month. And AED 3,000 today, to start your life here.', '8,500 درهم في الشهر. و3,000 درهم اليوم لتبدأ حياتك هنا.', 'महीने के 8,500 दिरहम। और आज 3,000 दिरहम, यहाँ की शुरुआत के लिए।'),
      me('Where do I sign?', 'أين أوقّع؟', 'साइन कहाँ करना है?'),
      leena('Here. Next: medical test and fingerprints, for visa and Emirates ID.', 'هنا. بعدها الفحص الطبي والبصمات، من أجل الإقامة والهوية الإماراتية.', 'यहाँ। आगे मेडिकल टेस्ट और फ़िंगरप्रिंट, वीज़ा और Emirates ID के लिए।')] },
  { id: 'medical-blood', chapter: 'week', day: 4, t: 'task', at: SP.medical, room: 'blood-room', hour: 9.6, cast: desk(1.2), title: T('Blood test', 'فحص الدم', 'ख़ून की जाँच'), goal: T('Give a blood sample for the visa.', 'أعطِ عينة دم من أجل الإقامة.', 'वीज़ा के लिए ख़ून का नमूना दें।'), steps: [
    step('sit', 'press', T('Sit down', 'اجلس', 'बैठें'), clerk('Medical test for the visa. Sit down, arm on the cushion.', 'الفحص الطبي للإقامة. تفضل بالجلوس، والذراع على الوسادة.', 'वीज़ा का मेडिकल टेस्ट। बैठिए, बाँह तकिए पर रखिए।')),
    step('tourniquet', 'press', T('Hold out your arm', 'مدّ ذراعك', 'बाँह आगे करें')),
    step('sample', 'hold', T('Hold still', 'اثبت', 'स्थिर रहें'), undefined, undefined, 3),
    step('plaster', 'press', T('Press the plaster', 'اضغط على اللاصق', 'पट्टी दबाएँ'), undefined, clerk('Done. The X-ray is next door.', 'انتهينا. الأشعة في الغرفة المجاورة.', 'हो गया। एक्स-रे बगल के कमरे में है।'))] },
  { id: 'medical-xray', chapter: 'week', day: 4, t: 'task', at: SP.medical, room: 'xray-room', hour: 9.9, cast: desk(-1.6), title: T('Chest X-ray', 'أشعة الصدر', 'छाती का एक्स-रे'), goal: T('Take the chest X-ray.', 'أجرِ أشعة الصدر.', 'छाती का एक्स-रे करवाएँ।'), steps: [
    step('stand', 'press', T('Step to the plate', 'قف أمام اللوح', 'प्लेट के सामने खड़े हों'), clerk('Chest to the plate, chin up.', 'الصدر إلى اللوح، والذقن إلى الأعلى.', 'सीना प्लेट से लगाइए, ठोड़ी ऊपर।')),
    step('hold', 'hold', T('Hold your breath', 'احبس نفسك', 'साँस रोकें'), undefined, undefined, 4),
    step('done', 'press', T('Breathe out', 'ازفر', 'साँस छोड़ें'), undefined, clerk('Clear. Result: fit to work. It goes to your company.', 'سليم. النتيجة: لياقة للعمل. تذهب إلى شركتك.', 'साफ़ है। नतीजा: काम के लिए फ़िट। यह कंपनी को जाएगा।'))] },
  // Invented for the game, docs/LICENCE_JOURNEY.md: a closed yard on an open day, the instructor has her own brake. The road stays shut until the permit.
  { id: 'open-day', chapter: 'week', day: 5, t: 'yard', tasks: ['brake'], test: false, title: T('Open day at the driving school', 'اليوم المفتوح في مدرسة القيادة', 'ड्राइविंग स्कूल का ओपन डे'), goal: T('Try the school car in the closed yard.', 'جرّب سيارة المدرسة في الساحة المغلقة.', 'बंद यार्ड में स्कूल की कार आज़माएँ।'), lines: [
    arjun('Friday, open day at my old driving school. Your turn, {name}.', 'الجمعة، يوم مفتوح في مدرسة القيادة التي تعلمت فيها. دورك يا {name}.', 'शुक्रवार, मेरे पुराने ड्राइविंग स्कूल का ओपन डे। तुम्हारी बारी, {name}।'),
    salma('I am Salma. Closed yard, my own brake. The road needs a permit.', 'أنا سلمى. ساحة مغلقة، ولدي مكبح خاص. الطريق يحتاج إلى تصريح.', 'मैं सलमा। बंद यार्ड है, ब्रेक मेरे पास भी है। सड़क के लिए परमिट चाहिए।'),
    salma('Speed up to thirty. When I call, brake hard.', 'زد السرعة إلى ثلاثين. وعندما أنادي، اكبح بقوة.', 'तीस तक रफ़्तार बढ़ाओ। जब मैं कहूँ, ज़ोर से ब्रेक।')] },
  { id: 'biometrics', chapter: 'week', day: 6, t: 'task', at: SP.eid, room: 'id-counter', hour: 10.4, cast: desk(1.5), title: T('Fingerprints', 'البصمات', 'फ़िंगरप्रिंट'), goal: T('Give your fingerprints for the Emirates ID.', 'أعطِ بصماتك من أجل الهوية الإماراتية.', 'Emirates ID के लिए फ़िंगरप्रिंट दें।'), steps: [
    step('passport', 'press', T('Hand over the passport', 'سلّم جواز السفر', 'पासपोर्ट दें'), clerk('Emirates ID. Passport, please. Then four fingers on the glass.', 'الهوية الإماراتية. جواز السفر من فضلك. ثم أربع أصابع على الزجاج.', 'Emirates ID। पासपोर्ट दीजिए। फिर चार उँगलियाँ शीशे पर।')),
    step('fingers', 'fingers', T('Fingers on the glass', 'الأصابع على الزجاج', 'उँगलियाँ शीशे पर'), undefined, clerk('Too dry. A little cream, then once more.', 'جافة جداً. قليل من الكريم، ثم مرة أخرى.', 'बहुत सूखी हैं। थोड़ी क्रीम, फिर एक बार और।')),
    step('cream', 'press', T('Take the cream', 'خذ الكريم', 'क्रीम लें')),
    step('fingers', 'fingers', T('Fingers once more', 'الأصابع مرة أخرى', 'उँगलियाँ एक बार और')),
    step('look', 'look', T('Look into the camera', 'انظر إلى الكاميرا', 'कैमरे में देखें')),
    step('sign', 'sign', T('Sign on the pad', 'وقّع على اللوح', 'पैड पर साइन करें'), undefined, clerk('All done. The card comes with your visa.', 'انتهى كل شيء. البطاقة تأتي مع إقامتك.', 'सब हो गया। कार्ड वीज़ा के साथ आएगा।'))] },
];

const HOME: Beat[] = [
  { id: 'first-home', chapter: 'home', day: 9, t: 'choice', from: 'friend', title: T('Choose your home', 'اختر سكنك', 'अपना घर चुनें'), goal: T('Choose one of the three partitions.', 'اختر واحدة من الغرف الثلاث.', 'तीन में से एक पार्टीशन चुनें।'), opens: T('Your first home in Dubai', 'سكنك الأول في دبي', 'दुबई में आपका पहला घर'),
    ask: T('The hotel ends tomorrow. Three partitions, each a corner of a shared flat. Which one?', 'الفندق ينتهي غداً. ثلاث غرف مقسّمة، كل منها زاوية في شقة مشتركة. أيها تختار؟', 'होटल कल ख़त्म। तीन पार्टीशन हैं, हर एक साझे फ़्लैट का एक कोना। कौन सा लेना है?'), options: [
    { id: 'part-rigga', home: 'part-rigga', money: -2080, text: T('Partition in Al Rigga', 'غرفة مقسّمة في الرقة', 'Al Rigga में पार्टीशन'), note: T('First month 1,300, deposit 780. Close to the metro, loud until late.', 'الشهر الأول 1,300 والتأمين 780. قرب المترو، وصاخبة حتى وقت متأخر.', 'पहला महीना 1,300, डिपॉज़िट 780। मेट्रो के पास, देर रात तक शोर।'),
      reply: [arjun('Good choice. The metro is so close, you hear if it is on time.', 'اختيار جيد. المترو قريب لدرجة أنك تسمع إن تأخر.', 'अच्छा चुना। मेट्रो इतनी पास है कि देर हो तो सुनाई देता है।')] },
    { id: 'part-karama', home: 'part-karama', money: -2560, text: T('Partition with a window in Al Karama', 'غرفة مقسّمة بنافذة في الكرامة', 'Al Karama में खिड़की वाला पार्टीशन'), note: T('First month 1,600, deposit 960. Daylight, near Arjun.', 'الشهر الأول 1,600 والتأمين 960. ضوء النهار، وقرب أرجون.', 'पहला महीना 1,600, डिपॉज़िट 960। दिन की रोशनी, अर्जुन के पास।'),
      reply: [arjun('Neighbour! My mother will tell your mother in four minutes.', 'صرنا جيراناً! ستخبر أمي أمك خلال أربع دقائق.', 'पड़ोसी! मेरी माँ चार मिनट में तुम्हारी माँ को बता देंगी।')] },
    { id: 'part-intl', home: 'part-intl', money: -1600, text: T('Partition in International City', 'غرفة مقسّمة في المدينة العالمية', 'International City में पार्टीशन'), note: T('First month 1,000, deposit 600. Cheapest, longest way to work.', 'الشهر الأول 1,000 والتأمين 600. الأرخص، وأطول طريق إلى العمل.', 'पहला महीना 1,000, डिपॉज़िट 600। सबसे सस्ता, काम से सबसे दूर।'),
      reply: [arjun('The cheapest! And a long bus ride to think about life.', 'الأرخص! ورحلة طويلة في الحافلة للتفكير.', 'सबसे सस्ता! और बस में सोचने के लिए लंबा समय।')] }] },
  { id: 'first-night', chapter: 'home', day: 10, t: 'scene', at: P.karama, room: 'partition', hour: 22.6, cast: pair('flatmate', 'talk', 'listen'), title: T('The thin wall', 'الجدار الرقيق', 'पतली दीवार'), goal: T('Meet your flatmate.', 'تعرّف على شريك السكن.', 'अपने फ़्लैटमेट से मिलें।'), lines: [
    joel('Joel, from Cebu. I sleep behind this wall. It is thin, sorry.', 'أنا جويل من سيبو. أنام خلف هذا الجدار. إنه رقيق، آسف.', 'मैं जोएल, Cebu से। इस दीवार के पीछे सोता हूँ। दीवार पतली है, माफ़ करना।'),
    me('{name}, from India. Nine days in Dubai.', '{name}، من الهند. تسعة أيام في دبي.', '{name}, भारत से। दुबई में नौ दिन हुए।'),
    joel('Take my lamp. The first night in a new city is too dark.', 'خذ مصباحي. الليلة الأولى في مدينة جديدة مظلمة جداً.', 'मेरा लैंप रख लो। नए शहर की पहली रात बहुत अंधेरी होती है।'),
    me('Thank you. It comes back the day I move out.', 'شكراً. أعيده يوم أنتقل من هنا.', 'शुक्रिया। यहाँ से जाने के दिन यह लौट आएगा।')] },
];

const LEARNER: Beat[] = [
  { id: 'visa', chapter: 'learner', day: 31, t: 'card', gives: 'visa', month: true, title: T('One month later', 'بعد شهر', 'एक महीने बाद'), goal: T('See what the first month brought.', 'انظر ماذا حمل الشهر الأول.', 'देखें कि पहला महीना क्या लाया।'),
    text: T('One month later. Leena writes: visa approved. Your first salary is in the account.', 'بعد شهر. لينا تكتب: تمت الموافقة على الإقامة. راتبك الأول في الحساب.', 'एक महीने बाद। लीना का संदेश: वीज़ा मंज़ूर। पहली तनख़्वाह खाते में है।') },
  { id: 'emirates-id', chapter: 'learner', day: 32, t: 'task', at: SP.eid, room: 'id-counter', hour: 12.8, gives: 'eid', cast: desk(1.5), title: T('Emirates ID', 'الهوية الإماراتية', 'Emirates ID'), goal: T('Collect your Emirates ID.', 'استلم هويتك الإماراتية.', 'अपना Emirates ID लें।'),
    opens: T('The driving school opens your file now', 'مدرسة القيادة تفتح ملفك الآن', 'अब ड्राइविंग स्कूल आपकी फ़ाइल खोलता है'), steps: [
    step('passport', 'press', T('Show the passport', 'أظهر جواز السفر', 'पासपोर्ट दिखाएँ'), clerk('Your visa is in the system. One moment, your card is here.', 'إقامتك في النظام. لحظة واحدة، بطاقتك هنا.', 'आपका वीज़ा सिस्टम में है। एक पल, आपका कार्ड यहीं है।')),
    step('card', 'press', T('Take the card', 'خذ البطاقة', 'कार्ड लें')),
    step('keep', 'press', T('Put it in your wallet', 'ضعها في محفظتك', 'इसे बटुए में रखें'), undefined, clerk('Keep it with you. Bank, SIM card, driving school: all ask for it.', 'أبقها معك. البنك وشريحة الهاتف ومدرسة القيادة: الكل يطلبها.', 'इसे साथ रखिए। बैंक, सिम कार्ड, ड्राइविंग स्कूल: सब यही माँगते हैं।'))] },
  { id: 'file-open', chapter: 'learner', day: 34, t: 'choice', from: 'clerk', gives: 'learner', title: T('Dunes Driving Institute', 'معهد ديونز للقيادة', 'Dunes Driving Institute'), goal: T('Open your traffic file and choose your training hours.', 'افتح ملفك المروري واختر ساعات التدريب.', 'ट्रैफ़िक फ़ाइल खुलवाएँ और प्रशिक्षण के घंटे चुनें।'),
    opens: T('Lessons on the road with Salma', 'دروس على الطريق مع سلمى', 'सलमा के साथ सड़क पर लेसन'),
    ask: T('Traffic file open. How old is your licence from home? Price with lessons and first tests.', 'فُتح ملفك المروري. كم عمر رخصتك من بلدك؟ السعر يشمل الدروس والمحاولة الأولى لكل اختبار.', 'ट्रैफ़िक फ़ाइल खुल गई। देश का लाइसेंस कितना पुराना है? क़ीमत में लेसन और पहले टेस्ट शामिल हैं।'), options: [
    { id: 'new', money: -4645, text: T('Less than two years, or none', 'أقل من سنتين، أو لا رخصة', 'दो साल से कम, या नहीं है'), note: T('20 hours, AED 4,645', '20 ساعة، 4,645 درهماً', '20 घंटे, 4,645 दिरहम'), reply: [clerk('Twenty hours, from zero. Here is your learning permit. Salma waits outside.', 'عشرون ساعة، من البداية. هذا تصريح التعلم. سلمى تنتظر في الخارج.', 'बीस घंटे, शुरू से। यह रहा लर्निंग परमिट। सलमा बाहर इंतज़ार कर रही हैं।', 'learner')] },
    { id: 'some', money: -4025, text: T('Two to five years', 'من سنتين إلى خمس', 'दो से पाँच साल'), note: T('15 hours, AED 4,025', '15 ساعة، 4,025 درهماً', '15 घंटे, 4,025 दिरहम'), reply: [clerk('Fifteen hours. Here is your learning permit. Salma waits outside.', 'خمس عشرة ساعة. هذا تصريح التعلم. سلمى تنتظر في الخارج.', 'पंद्रह घंटे। यह रहा लर्निंग परमिट। सलमा बाहर इंतज़ार कर रही हैं।', 'learner')] },
    { id: 'old', money: -3445, text: T('More than five years', 'أكثر من خمس سنوات', 'पाँच साल से ज़्यादा'), note: T('10 hours, AED 3,445', '10 ساعات، 3,445 درهماً', '10 घंटे, 3,445 दिरहम'), reply: [clerk('Ten hours. Here is your learning permit. Salma waits outside.', 'عشر ساعات. هذا تصريح التعلم. سلمى تنتظر في الخارج.', 'दस घंटे। यह रहा लर्निंग परमिट। सलमा बाहर इंतज़ार कर रही हैं।', 'learner')] }] },
  { id: 'lesson-start', chapter: 'learner', day: 36, t: 'drive', mission: 's-lesson-start', pass: 50, title: T('Lesson 1', 'الدرس 1', 'पाठ 1'), goal: T('Drive your first lesson with Salma.', 'قُد درسك الأول مع سلمى.', 'सलमा के साथ पहला पाठ चलाएँ।'),
    retry: T('Salma lets you try once more. Gentle pedals, stop behind the line.', 'سلمى تمنحك محاولة أخرى. دواسات هادئة، وتوقف قبل الخط.', 'सलमा एक और मौक़ा देती हैं। पैडल धीरे, रेखा से पहले रुकें।'), lines: [
      salma('Now the road. Belt, mirrors, signal. We drive on the right here.', 'الآن الطريق. الحزام، المرايا، الإشارة. هنا نقود على اليمين.', 'अब सड़क। बेल्ट, शीशे, इंडिकेटर। यहाँ गाड़ी दाईं तरफ़ चलती है।'),
      salma('Your hand looks for the gear on the left. It is on the right now.', 'يدك تبحث عن ناقل الحركة على اليسار. إنه على اليمين الآن.', 'हाथ गियर बाईं तरफ़ ढूँढ रहा है। अब वह दाईं तरफ़ है।'),
      salma('Good. Signal three seconds before every move. Every time.', 'جيد. أشر ثلاث ثوان قبل كل حركة. في كل مرة.', 'अच्छा। हर चाल से तीन सेकंड पहले इंडिकेटर। हर बार।')] },
  { id: 'eye-test', chapter: 'learner', day: 37, t: 'chat', from: 'system', money: -160, title: T('Eye test', 'فحص النظر', 'आँखों की जाँच'), goal: T('Read the result of your eye test.', 'اقرأ نتيجة فحص النظر.', 'आँखों की जाँच का नतीजा पढ़ें।'), lines: [
    sms('Eye test at the optician in Al Karama: passed. Fee AED 160.', 'فحص النظر عند محل النظارات في الكرامة: ناجح. الرسوم 160 درهماً.', 'Al Karama की चश्मे की दुकान पर आँखों की जाँच: पास। फ़ीस 160 दिरहम।', 'eye'),
    sms('Next: the theory lectures, then the theory test. This message belongs to the game.', 'التالي: المحاضرات النظرية ثم الاختبار النظري. هذه الرسالة جزء من اللعبة.', 'आगे: थ्योरी लेक्चर, फिर थ्योरी टेस्ट। यह संदेश गेम का हिस्सा है।')] },
  { id: 'lectures', chapter: 'learner', day: 38, t: 'scene', at: SP.school, hour: 18.6, cast: pair('instructor', 'clipboard', 'listen', [extra(61, 'listen', .9, -1, 0), extra(62, 'sit', 2, 0, 180)]), title: T('Theory lectures', 'المحاضرات النظرية', 'थ्योरी लेक्चर'), goal: T('Hear the three rules of Salma.', 'استمع إلى قواعد سلمى الثلاث.', 'सलमा के तीन नियम सुनें।'), lines: [
    salma('Theory in three rules. One: the limit is a limit, not a goal.', 'النظري في ثلاث قواعد. الأولى: الحد الأقصى حد، وليس هدفاً.', 'थ्योरी तीन नियमों में। पहला: सीमा सीमा है, लक्ष्य नहीं।'),
    salma('Two: two seconds of gap. Three: the phone stays in the bag.', 'الثانية: مسافة ثانيتين. الثالثة: الهاتف يبقى في الحقيبة.', 'दूसरा: दो सेकंड की दूरी। तीसरा: फ़ोन बैग में रहता है।'),
    me('And the theory test?', 'والاختبار النظري؟', 'और थ्योरी टेस्ट?'),
    salma('Before the yard test. Practise first. Now back to the car.', 'قبل اختبار الساحة. التدريب أولاً. والآن نعود إلى السيارة.', 'यार्ड टेस्ट से पहले। पहले अभ्यास। अब वापस कार में।')] },
  { id: 'lesson-lanes', chapter: 'learner', day: 41, t: 'drive', mission: 's-lesson-lanes', pass: 55, title: T('Lesson 2', 'الدرس 2', 'पाठ 2'), goal: T('Change lanes on the wide road.', 'غيّر المسار على الطريق الواسع.', 'चौड़ी सड़क पर लेन बदलें।'),
    retry: T('Once more. Mirror, signal, look, move.', 'مرة أخرى. المرآة، الإشارة، النظر، ثم الانتقال.', 'एक बार और। शीशा, इंडिकेटर, नज़र, फिर लेन।'), lines: [
      salma('Mirror, signal, look over the shoulder, move. In this order.', 'المرآة، الإشارة، نظرة فوق الكتف، ثم الانتقال. بهذا الترتيب.', 'शीशा, इंडिकेटर, कंधे के ऊपर नज़र, फिर लेन। इसी क्रम में।'),
      salma('The left lane is for passing. After it, back to the right.', 'المسار الأيسر للتجاوز. بعده نعود إلى اليمين.', 'बाईं लेन आगे निकलने के लिए है। उसके बाद वापस दाईं ओर।')] },
  { id: 'theory-practice', chapter: 'learner', day: 44, t: 'theory', kind: 'practice', title: T('Theory practice', 'تدريب نظري', 'थ्योरी अभ्यास'), goal: T('Practise the theory questions.', 'تدرّب على الأسئلة النظرية.', 'थ्योरी के सवालों का अभ्यास करें।') },
  { id: 'theory-test', chapter: 'learner', day: 46, t: 'theory', kind: 'test', title: T('Theory test', 'الاختبار النظري', 'थ्योरी टेस्ट'), goal: T('Pass the theory test. It is not an official RTA test.', 'انجح في الاختبار النظري. ليس اختباراً رسمياً من هيئة الطرق والمواصلات.', 'थ्योरी टेस्ट पास करें। यह RTA का आधिकारिक टेस्ट नहीं है।') },
];

const WHEEL: Beat[] = [
  { id: 'lesson-signals', chapter: 'wheel', day: 49, t: 'drive', mission: 's-lesson-signals', pass: 55, title: T('Lesson 3', 'الدرس 3', 'पाठ 3'), goal: T('Drive through the signals to Al Mankhool.', 'قُد عبر الإشارات إلى المنخول.', 'सिग्नलों से होकर Al Mankhool तक चलाएँ।'),
    retry: T('Once more. Pick the turn lane early, stop on amber when it is safe.', 'مرة أخرى. اختر مسار الانعطاف مبكراً، وتوقف عند الأصفر إن كان آمناً.', 'एक बार और। मोड़ की लेन पहले चुनें, पीली बत्ती पर सुरक्षित हो तो रुकें।'), lines: [
      salma('Theory passed, I heard. Now read the arrows on the road.', 'سمعت بنجاحك في النظري. الآن اقرأ الأسهم على الطريق.', 'सुना, थ्योरी पास हो गई। अब सड़क के तीर पढ़ो।'),
      salma('Amber means stop when it is safe. It never means faster.', 'الأصفر يعني التوقف إن كان آمناً. لا يعني أبداً زيادة السرعة.', 'पीली बत्ती का मतलब: सुरक्षित हो तो रुको। तेज़ चलो, यह कभी नहीं।'),
      salma('People on foot go first here. Always.', 'المشاة لهم الأولوية هنا. دائماً.', 'यहाँ पैदल लोग पहले जाते हैं। हमेशा।')] },
  { id: 'half-way', chapter: 'wheel', day: 62, t: 'chat', from: 'friend', month: true, title: T('Half way', 'منتصف الطريق', 'आधा रास्ता'), goal: T('Read the message from Arjun.', 'اقرأ رسالة أرجون.', 'अर्जुन का संदेश पढ़ें।'), lines: [
    arjun('Payday! Second salary, and half of your lessons are done.', 'يوم الراتب! الراتب الثاني، ونصف دروسك انتهى.', 'तनख़्वाह का दिन! दूसरी तनख़्वाह, और आधे लेसन पूरे।'),
    me('Salma says roundabouts are next.', 'سلمى تقول إن الدوارات هي التالية.', 'सलमा कहती हैं, अब गोल चक्कर।'),
    arjun('Give way to the left, signal right when you leave. I failed it twice.', 'الأولوية للقادم من اليسار، وأشر يميناً عند الخروج. رسبت فيها مرتين.', 'बाईं ओर वालों को रास्ता, निकलते समय दायाँ इंडिकेटर। मैं इसमें दो बार फ़ेल हुआ।')] },
  { id: 'lesson-rings', chapter: 'wheel', day: 65, t: 'drive', mission: 's-lesson-rings', pass: 55, title: T('Lesson 4', 'الدرس 4', 'पाठ 4'), goal: T('Take the roundabouts in Al Barsha South.', 'اعبر الدوارات في البرشاء جنوب.', 'Al Barsha South के गोल चक्कर पार करें।'),
    retry: T('Once more. Slow down early and give way to the left.', 'مرة أخرى. خفف السرعة مبكراً وأعطِ الأولوية لليسار.', 'एक बार और। पहले से धीमे हों और बाईं ओर वालों को रास्ता दें।'), lines: [
      salma('Slow down early. Who is inside the ring goes first.', 'خفف السرعة مبكراً. من في داخل الدوار يمر أولاً.', 'पहले से धीमे हो जाओ। जो चक्कर के अंदर है, वह पहले जाता है।'),
      salma('Signal right before your exit. The others read your car, not your mind.', 'أشر يميناً قبل مخرجك. الآخرون يقرؤون سيارتك، لا أفكارك.', 'निकलने से पहले दायाँ इंडिकेटर। लोग गाड़ी पढ़ते हैं, मन नहीं।')] },
  { id: 'money-home', chapter: 'wheel', day: 66, t: 'call', from: 'family', money: -1500, title: T('Ma calls', 'أمي تتصل', 'माँ का फ़ोन'), goal: T('Answer the call from home.', 'أجب عن اتصال البيت.', 'घर का फ़ोन उठाएँ।'), lines: [
    ma('{name}! Did you eat? And who is this Salma?', '{name}! هل أكلت؟ ومن هي سلمى هذه؟', '{name}! खाना खाया? और यह सलमा कौन है?'),
    me('My driving teacher, Ma. I sent AED 1,500 home today.', 'معلمة القيادة يا أمي. أرسلت اليوم 1,500 درهم إلى البيت.', 'ड्राइविंग टीचर हैं, माँ। आज 1,500 दिरहम घर भेजे हैं।'),
    ma('Keep some for food. A driver with an empty stomach is no driver.', 'أبقِ شيئاً للطعام. السائق الجائع ليس سائقاً.', 'कुछ खाने के लिए रखो। ख़ाली पेट वाला ड्राइवर, ड्राइवर नहीं होता।')] },
  { id: 'lesson-night', chapter: 'wheel', day: 67, t: 'drive', mission: 's-lesson-night', pass: 55, title: T('Lesson 5', 'الدرس 5', 'पाठ 5'), goal: T('Drive along Jumeira Street after sunset.', 'قُد في شارع جميرا بعد الغروب.', 'सूर्यास्त के बाद Jumeira Street पर चलाएँ।'),
    retry: T('Once more. Low beam on, and slow near every crossing.', 'مرة أخرى. شغّل الضوء المنخفض وخفف عند كل معبر.', 'एक बार और। लो बीम जलाएँ और हर क्रॉसिंग पर धीमे हों।'), lines: [
      salma('Low beam on. At night you see half, so you keep double the gap.', 'شغّل الضوء المنخفض. في الليل ترى النصف، فاترك ضعف المسافة.', 'लो बीम जलाओ। रात में आधा दिखता है, इसलिए दूरी दुगनी।'),
      salma('Dark clothes near the beach. Slow down at every crossing.', 'ملابس داكنة قرب الشاطئ. خفف السرعة عند كل معبر.', 'समुद्र तट के पास गहरे कपड़े। हर क्रॉसिंग पर धीमे।')] },
  { id: 'yard-training', chapter: 'wheel', day: 70, t: 'yard', tasks: ['parallel', 'garage', 'angle', 'hill', 'brake'], test: false, title: T('Yard training', 'تدريب الساحة', 'यार्ड की ट्रेनिंग'), goal: T('Practise the five tasks of the yard.', 'تدرّب على مهام الساحة الخمس.', 'यार्ड के पाँच काम का अभ्यास करें।'), lines: [
    salma('Five tasks: parallel, garage, angle, the hill and the hard stop.', 'خمس مهام: الوقوف الموازي، المرآب، الزاوية، المرتفع، والتوقف المفاجئ.', 'पाँच काम: पैरेलल, गैराज, तिरछी पार्किंग, चढ़ाई और अचानक ब्रेक।'),
    salma('Slow is smooth. Touch a cone today, not in the test.', 'الهدوء يعني السلاسة. المس القمع اليوم، لا في الاختبار.', 'धीमा मतलब सधा हुआ। कोन आज छुओ, टेस्ट में नहीं।')] },
  { id: 'yard-test', chapter: 'wheel', day: 75, t: 'yard', tasks: ['parallel', 'garage', 'angle', 'hill', 'brake'], test: true, title: T('Yard test', 'اختبار الساحة', 'यार्ड टेस्ट'), goal: T('Pass the yard test. It is not an official RTA test.', 'انجح في اختبار الساحة. ليس اختباراً رسمياً من هيئة الطرق والمواصلات.', 'यार्ड टेस्ट पास करें। यह RTA का आधिकारिक टेस्ट नहीं है।') },
];

const TEST: Beat[] = [
  { id: 'yard-passed', chapter: 'test', day: 75, t: 'chat', from: 'friend', title: T('The cones', 'الأقماع', 'कोन'), goal: T('Tell Arjun about the yard test.', 'أخبر أرجون عن اختبار الساحة.', 'अर्जुन को यार्ड टेस्ट के बारे में बताएँ।'), lines: [
    arjun('And? Did the cones survive?', 'وماذا حدث؟ هل نجت الأقماع؟', 'तो? कोन बच गए?'),
    me('All five tasks passed. One cone still shakes.', 'نجاح في المهام الخمس. قمع واحد ما زال يرتجف.', 'पाँचों काम पास। एक कोन अब भी काँप रहा है।'),
    arjun('Now the road test. Salma checks you first, then the highway.', 'الآن اختبار الطريق. سلمى تقيّمك أولاً، ثم الطريق السريع.', 'अब रोड टेस्ट। पहले सलमा की जाँच, फिर हाईवे।')] },
  { id: 'assessment', chapter: 'test', day: 79, t: 'drive', mission: 's-assessment', pass: 70, title: T('Internal assessment', 'التقييم الداخلي', 'संस्थान का मूल्यांकन'), goal: T('Drive the assessment without help.', 'قُد التقييم من دون مساعدة.', 'बिना मदद के मूल्यांकन ड्राइव करें।'),
    retry: T('Salma lets you repeat it. Correct lane at every junction, no major mistake.', 'سلمى تسمح لك بالإعادة. المسار الصحيح عند كل تقاطع، ومن دون خطأ كبير.', 'सलमा दोबारा मौक़ा देती हैं। हर चौराहे पर सही लेन, कोई बड़ी ग़लती नहीं।'), lines: [
      salma('Today I say nothing. Drive as if I am the examiner.', 'اليوم لا أقول شيئاً. قُد كأنني الفاحص.', 'आज मैं कुछ नहीं कहूँगी। ऐसे चलाओ जैसे मैं परीक्षक हूँ।'),
      salma('Clean lane change. Keep it for the test.', 'تغيير مسار نظيف. احتفظ به للاختبار.', 'साफ़ लेन बदली। टेस्ट के लिए यही रखो।')] },
  { id: 'lesson-highway', chapter: 'test', day: 82, t: 'drive', mission: 's-lesson-highway', pass: 60, title: T('Lesson 6', 'الدرس 6', 'पाठ 6'), goal: T('Join Sheikh Zayed Road and leave at the right exit.', 'ادخل شارع الشيخ زايد واخرج من المخرج الصحيح.', 'Sheikh Zayed Road पर आएँ और सही निकास लें।'),
    retry: T('Once more. Build speed on the ramp and move right early for the exit.', 'مرة أخرى. زد السرعة على المنحدر وانتقل يميناً مبكراً من أجل المخرج.', 'एक बार और। रैंप पर रफ़्तार बनाएँ और निकास के लिए पहले से दाईं ओर आएँ।'), lines: [
      salma('Use the whole ramp. Match the speed of the traffic, then merge.', 'استخدم المنحدر كله. ساوِ سرعة السير، ثم اندمج.', 'पूरा रैंप इस्तेमाल करो। ट्रैफ़िक की रफ़्तार पकड़ो, फिर मिलो।'),
      salma('Three seconds of signal. Two seconds of gap. Trucks stay on the right.', 'ثلاث ثوان من الإشارة. ثانيتان من المسافة. الشاحنات تبقى في اليمين.', 'तीन सेकंड इंडिकेटर। दो सेकंड की दूरी। ट्रक दाईं ओर रहते हैं।'),
      salma('Your exit comes. Move right one lane at a time. Time for the test.', 'مخرجك يقترب. انتقل يميناً مساراً بعد مسار. حان وقت الاختبار.', 'निकास आ रहा है। एक एक लेन करके दाईं ओर। अब टेस्ट का समय है।')] },
  { id: 'examiner', chapter: 'test', day: 93, t: 'scene', at: SP.test, hour: 9.4, cast: pair('examiner', 'clipboard', 'stand', [extra(71, 'stand', 2, -.6, 0), extra(72, 'stand', 2, -1.6, 0)]), title: T('The examiner', 'الفاحص', 'परीक्षक'), goal: T('Meet examiner Yousuf.', 'قابل الفاحص يوسف.', 'परीक्षक यूसुफ़ से मिलें।'), lines: [
    yousuf('{name}? Yousuf, your examiner. In this game it is not an official RTA test.', '{name}؟ أنا يوسف، الفاحص. في هذه اللعبة ليس اختباراً رسمياً من هيئة الطرق والمواصلات.', '{name}? मैं यूसुफ़, आपका परीक्षक। इस गेम में यह RTA का आधिकारिक टेस्ट नहीं है।'),
    yousuf('A short city route. Score 75 or more. One dangerous mistake ends it.', 'مسار قصير في المدينة. 75 نقطة أو أكثر. خطأ خطير واحد ينهي الاختبار.', 'शहर का छोटा रास्ता। 75 या ज़्यादा अंक। एक ख़तरनाक ग़लती और टेस्ट ख़त्म।'),
    me('I am ready.', 'أنا على استعداد.', 'मैं तैयार हूँ।'),
    yousuf('Then belt, mirrors, and drive when it is safe.', 'إذن الحزام، المرايا، ثم الانطلاق عندما يكون الطريق آمناً.', 'तो बेल्ट, शीशे, और जब सुरक्षित हो तब चलिए।')] },
  { id: 'road-test', chapter: 'test', day: 93, t: 'drive', mission: 's-road-test', pass: 75, exam: 'road', title: T('Road test', 'اختبار الطريق', 'रोड टेस्ट'), goal: T('Pass the road test with 75 or more.', 'انجح في اختبار الطريق بـ75 أو أكثر.', 'रोड टेस्ट 75 या ज़्यादा अंकों से पास करें।'),
    retry: T('Not this time. Most people pass on the second try. Book it again.', 'ليس هذه المرة. أكثر الناس ينجحون في المحاولة الثانية. احجز من جديد.', 'इस बार नहीं। ज़्यादातर लोग दूसरी कोशिश में पास होते हैं। फिर से बुक करें।'), lines: [
      yousuf('At the end of this street, turn. Choose your lane in time.', 'في نهاية هذا الشارع انعطف. اختر مسارك في الوقت المناسب.', 'इस सड़क के आख़िर में मुड़िए। लेन समय पर चुनिए।'),
      yousuf('Park where it is safe, then switch off the engine.', 'أوقف السيارة في مكان آمن، ثم أطفئ المحرك.', 'जहाँ सुरक्षित हो वहाँ रोकिए, फिर इंजन बंद कीजिए।')] },
  { id: 'result', chapter: 'test', day: 93, t: 'scene', at: SP.testEnd, hour: 10, cast: pair('examiner', 'handshake', 'handshake', [extra(71, 'cheer', 2, 1.2, 180)]), title: T('The result', 'النتيجة', 'नतीजा'), goal: T('Hear the result.', 'استمع إلى النتيجة.', 'नतीजा सुनें।'), lines: [
    yousuf('Engine off. Two small things: one late signal, one wide turn.', 'أطفئ المحرك. ملاحظتان صغيرتان: إشارة متأخرة وانعطاف واسع.', 'इंजन बंद। दो छोटी बातें: एक देर का इंडिकेटर, एक चौड़ा मोड़।'),
    me('And the result?', 'والنتيجة؟', 'और नतीजा?'),
    yousuf('Passed. Drive every day the way you drove today.', 'ناجح. قُد كل يوم كما قدت اليوم.', 'पास। हर दिन वैसे चलाइए जैसे आज चलाया।')] },
  { id: 'licence', chapter: 'test', day: 94, t: 'chat', from: 'system', money: -320, gives: 'licence', title: T('The licence', 'الرخصة', 'लाइसेंस'), goal: T('Open the message about your licence.', 'افتح الرسالة عن رخصتك.', 'लाइसेंस वाला संदेश खोलें।'),
    opens: T('The whole map: missions, the daily drive, every road', 'الخريطة كلها: المهام، القيادة اليومية، وكل الطرق', 'पूरा नक़्शा: मिशन, रोज़ की ड्राइव, हर सड़क'), lines: [
    sms('Your driving licence is issued. Fee AED 320. This message belongs to the game.', 'صدرت رخصة قيادتك. الرسوم 320 درهماً. هذه الرسالة جزء من اللعبة.', 'आपका ड्राइविंग लाइसेंस जारी हो गया। फ़ीस 320 दिरहम। यह संदेश गेम का हिस्सा है।', 'licence')] },
];

const CAR: Beat[] = [
  { id: 'burj-drive', chapter: 'car', day: 95, t: 'drive', mission: 's-burj', pass: 0, title: T('First drive without Salma', 'أول قيادة من دون سلمى', 'सलमा के बिना पहली ड्राइव'), goal: T('Drive the car of Arjun to the Burj Khalifa.', 'قُد سيارة أرجون إلى برج خليفة.', 'अर्जुन की कार Burj Khalifa तक चलाएँ।'),
    retry: T('Arjun hands you the key again. Take your time.', 'أرجون يعطيك المفتاح مرة أخرى. خذ وقتك.', 'अर्जुन फिर चाबी देता है। आराम से चलाएँ।'), lines: [
      arjun('My car, your licence, one evening. Do not scratch my child.', 'سيارتي، رخصتك، وأمسية واحدة. إياك أن تُخدش طفلتي.', 'मेरी कार, तुम्हारा लाइसेंस, एक शाम। मेरी बच्ची पर खरोंच नहीं।'),
      me('No second brake beside me. It feels strange.', 'لا مكبح ثان بجانبي. شعور غريب.', 'बगल में दूसरा ब्रेक नहीं है। अजीब लग रहा है।'),
      arjun('A colleague sells his Sunny. Grey, 96,000 km, AED 7,000. Honest car.', 'زميل لي يبيع سيارته صني. رمادية، 96,000 كم، 7,000 درهم. سيارة أمينة.', 'मेरा एक साथी अपनी Sunny बेच रहा है। ग्रे, 96,000 किमी, 7,000 दिरहम। ईमानदार गाड़ी।'),
      arjun('Think about it after payday. Now look up: the Burj.', 'فكر فيها بعد الراتب. والآن انظر إلى الأعلى: البرج.', 'तनख़्वाह के बाद सोचना। अब ऊपर देखो: Burj।')] },
  { id: 'payday-three', chapter: 'car', day: 96, t: 'chat', from: 'hr', month: true, title: T('Third payday', 'الراتب الثالث', 'तीसरी तनख़्वाह'), goal: T('Read the message from Leena.', 'اقرأ رسالة لينا.', 'लीना का संदेश पढ़ें।'), lines: [
    leena('{name}, your trial period is over. You stay with us.', '{name}، انتهت فترة التجربة. مكانك معنا ثابت.', '{name}, आपका ट्रायल पीरियड पूरा हुआ। आप हमारे साथ हैं।'),
    leena('The third salary is in your account.', 'الراتب الثالث في حسابك.', 'तीसरी तनख़्वाह आपके खाते में है।'),
    me('Thank you, Leena. I know what I buy with it.', 'شكراً يا لينا. أعرف ماذا أشتري به.', 'शुक्रिया, लीना। पता है इससे क्या ख़रीदना है।')] },
  { id: 'first-car', chapter: 'car', day: 98, t: 'scene', at: SP.cafe, hour: 11, money: -7000, gives: 'car', cast: pair('friend', 'handshake', 'handshake', [extra(9, 'sit', 2.1, .6, 180)]), title: T('Your first car', 'سيارتك الأولى', 'आपकी पहली कार'), goal: T('Buy the car.', 'اشترِ السيارة.', 'कार ख़रीदें।'),
    opens: T('Your own car: the garage, track days at the Autodrome, every drive in it', 'سيارتك: المرآب، أيام الحلبة في الأوتودروم، وكل قيادة بها', 'अपनी कार: गैराज, Autodrome के ट्रैक डे, हर ड्राइव इसी में'), lines: [
    arjun('Here is the key. Grey Sunny, one owner, cold air.', 'هذا هو المفتاح. صني رمادية، مالك واحد، وتكييف بارد.', 'यह रही चाबी। ग्रे Sunny, एक मालिक, ठंडा एसी।'),
    me('AED 7,000. My first car in Dubai.', '7,000 درهم. سيارتي الأولى في دبي.', '7,000 दिरहम। दुबई में मेरी पहली कार।'),
    arjun('Registration and insurance are in the glove box. It is yours.', 'التسجيل والتأمين في درج السيارة. إنها لك.', 'रजिस्ट्रेशन और बीमा डैशबोर्ड के ख़ाने में हैं। अब यह तुम्हारी है।'),
    me('Tomorrow I drive to work. No metro, no bus.', 'غداً أقود إلى العمل. لا مترو ولا حافلة.', 'कल काम पर अपनी गाड़ी से। न मेट्रो, न बस।')] },
  { id: 'commute', chapter: 'car', day: 100, t: 'drive', mission: 's-first-commute', pass: 0, stop: { kind: 'parcel', x: -4250, y: -5892, hint: T('On the way: stop at the Galleria and hand in the parcel for the office.', 'في الطريق: توقّف عند الغاليريا وسلّم طرد المكتب.', 'रास्ते में: Galleria पर रुकें और दफ़्तर का पार्सल दें।'), done: T('Parcel handed in. Leena has one worry less.', 'سُلّم الطرد. همٌّ أقل عند لينا.', 'पार्सल पहुँच गया। लीना की एक चिंता कम।') }, title: T('First drive to work', 'أول قيادة إلى العمل', 'काम पर पहली ड्राइव'), goal: T('Drive your own car to the office.', 'قُد سيارتك إلى المكتب.', 'अपनी कार से दफ़्तर जाएँ।'),
    retry: T('The office is still there. Start again and leave a longer gap.', 'المكتب ما زال في مكانه. ابدأ من جديد واترك مسافة أطول.', 'दफ़्तर वहीं है। फिर से शुरू करें और ज़्यादा दूरी रखें।'), lines: [
      joel('{name}, Joel here. Inspectors came. Our wall has no permit.', '{name}، معك جويل. جاء المفتشون. جدارنا بلا تصريح.', '{name}, जोएल बोल रहा हूँ। इंस्पेक्टर आए थे। हमारी दीवार का परमिट नहीं है।'),
      joel('We have one month to move out. The deposit comes back.', 'أمامنا شهر واحد للخروج. التأمين يعود إلينا.', 'निकलने के लिए एक महीना है। डिपॉज़िट वापस मिलेगा।'),
      me('Then I look for a studio. A real door, a real wall.', 'إذن أبحث عن استوديو. باب حقيقي وجدار حقيقي.', 'तो स्टूडियो ढूँढना है। असली दरवाज़ा, असली दीवार।'),
      joel('Keep the lamp until then. Eyes on the road now.', 'أبقِ المصباح معك حتى ذلك اليوم. والآن العينان على الطريق.', 'तब तक लैंप रखो। अब नज़र सड़क पर।')] },
  { id: 'club-way', chapter: 'car', day: 104, t: 'choice', from: 'friend', title: T('There and back', 'ذهاباً وإياباً', 'जाना और आना'), goal: T('Choose how you go to the club.', 'اختر كيف تذهب إلى النادي.', 'चुनें कि क्लब कैसे जाना है।'),
    ask: T('Roof club tonight! For drivers the limit is zero. Do you drive, or taxi both ways?', 'نادي السطح الليلة! للسائقين الحد المسموح صفر. هل تقود أنت، أم سيارة أجرة ذهاباً وإياباً؟', 'आज रात रूफ़ क्लब! ड्राइवर के लिए सीमा शून्य है। गाड़ी तुम्हारी, या आना जाना टैक्सी से?'), options: [
    { id: 'drive', money: -250, text: T('I drive and drink juice', 'أقود وأشرب العصير', 'गाड़ी मेरी, गिलास में जूस'), note: T('AED 250 with food. Juice all evening. Breaking the zero rule costs AED 20,000 to 100,000.', '250 درهماً مع الطعام. عصير طوال المساء. مخالفة قاعدة الصفر غرامتها من 20,000 إلى 100,000 درهم.', 'खाने के साथ 250 दिरहम। पूरी शाम जूस। शून्य का नियम तोड़ने पर जुर्माना 20,000 से 100,000 दिरहम।'), reply: [arjun('Then I drink juice too. Nobody drinks mango alone.', 'إذن أشرب العصير أنا أيضاً. لا أحد يشرب المانجو وحده.', 'तो मैं भी जूस पिऊँगा। आम का जूस कोई अकेले नहीं पीता।')] },
    { id: 'taxi', money: -320, text: T('Taxi both ways', 'سيارة أجرة ذهاباً وإياباً', 'आना जाना टैक्सी से'), note: T('Entry and food AED 250, taxi AED 70. The car stays at home.', 'الدخول والطعام 250 درهماً، والأجرة 70. السيارة تبقى في البيت.', 'एंट्री और खाना 250 दिरहम, टैक्सी 70। गाड़ी घर पर रहेगी।'), reply: [arjun('Good. Give me your car key until tomorrow. I sleep on it.', 'جيد. أعطني مفتاح سيارتك حتى الغد. سأنام فوقه.', 'बढ़िया। गाड़ी की चाबी कल तक मुझे दो। तकिए के नीचे रखूँगा।')] }] },
  { id: 'club-drive', chapter: 'car', day: 104, t: 'drive', mission: 's-club-drive', pass: 0, when: { choice: 'club-way', is: ['drive'] }, title: T('To the roof club', 'إلى نادي السطح', 'रूफ़ क्लब तक'), goal: T('Drive to the roof club in Business Bay.', 'قُد إلى نادي السطح في الخليج التجاري.', 'Business Bay के रूफ़ क्लब तक चलाएँ।'),
    retry: T('The music plays until late. Start again, low beam on.', 'الموسيقى مستمرة حتى وقت متأخر. ابدأ من جديد، والضوء المنخفض مضاء.', 'संगीत देर तक चलेगा। फिर से शुरू करें, लो बीम जलाकर।'), lines: [
      arjun('Saturday night. Everybody drives to the same three streets.', 'ليلة السبت. الجميع يتجه إلى الشوارع الثلاثة نفسها.', 'शनिवार की रात। सब उन्हीं तीन सड़कों की तरफ़ जा रहे हैं।'),
      arjun('Leena from your office is there too. She dances. I said nothing.', 'لينا من مكتبك هناك أيضاً. إنها ترقص. أنا لم أقل شيئاً.', 'तुम्हारे दफ़्तर की लीना भी वहाँ है। वह नाचती है। मैंने कुछ नहीं कहा।')] },
  { id: 'club-night', chapter: 'car', day: 104, t: 'scene', at: SP.club, room: 'club', hour: 22, cast: pair('friend', 'talk', 'listen', [{ who: 'hr', pose: 'dance3', right: 0, ahead: 1, turn: 180 }]), title: T('The roof', 'السطح', 'छत'), goal: T('Spend the evening on the roof.', 'اقضِ الأمسية على السطح.', 'शाम छत पर बिताएँ।'),
    opens: T('Evenings at the roof club', 'أمسيات في نادي السطح', 'रूफ़ क्लब की शामें'), lines: [
    arjun('Twenty floors up. Mango juice in the glass, the whole city below.', 'عشرون طابقاً إلى الأعلى. عصير مانجو في الكأس، والمدينة كلها تحتنا.', 'बीस मंज़िल ऊपर। गिलास में आम का जूस, नीचे पूरा शहर।'),
    leena('{name}! At the office I am HR. Here I am the dance floor.', '{name}! في المكتب أنا الموارد البشرية. هنا أنا حلبة الرقص.', '{name}! दफ़्तर में मैं HR हूँ। यहाँ मैं डांस फ़्लोर हूँ।'),
    me('You dance better than you write emails.', 'رقصك أفضل من رسائلك الإلكترونية.', 'आपका नाच आपके ईमेल से बेहतर है।'),
    leena('I have a friend who wants to learn to drive. More on Monday.', 'لي صديقة تريد أن تتعلم القيادة. التفاصيل يوم الاثنين.', 'मेरी एक दोस्त गाड़ी सीखना चाहती है। बाक़ी सोमवार को।')] },
  { id: 'studio-drive', chapter: 'car', day: 107, t: 'drive', mission: 's-studio-view', pass: 0, title: T('To the studios', 'إلى الاستوديوهات', 'स्टूडियो देखने'), goal: T('Drive to the viewing in Jumeirah Village Circle.', 'قُد إلى المعاينة في قرية جميرا الدائرية.', 'Jumeirah Village Circle में स्टूडियो देखने जाएँ।'),
    retry: T('The agent waits. Start again and give way at each roundabout.', 'الوسيط ينتظر. ابدأ من جديد وأعطِ الأولوية عند كل دوار.', 'एजेंट इंतज़ार कर रहा है। फिर से शुरू करें और हर गोल चक्कर पर रास्ता दें।'), lines: [
      arjun('Two studios today. Deira: cheap, old, near the creek.', 'استوديوهان اليوم. ديرة: رخيص وقديم وقريب من الخور.', 'आज दो स्टूडियो। Deira: सस्ता, पुराना, क्रीक के पास।'),
      arjun('And this one in JVC: new, quiet, with parking. It costs more.', 'وهذا في قرية جميرا الدائرية: جديد وهادئ ومعه موقف. لكنه أغلى.', 'और यह JVC वाला: नया, शांत, पार्किंग के साथ। पर महँगा।'),
      me('A door of my own. I count the roundabouts until then.', 'باب لي وحدي. أعدّ الدوارات حتى أصل.', 'अपना दरवाज़ा। वहाँ तक गोल चक्कर गिनने हैं।')] },
  { id: 'first-studio', chapter: 'car', day: 108, t: 'choice', from: 'agent', title: T('Your own door', 'باب لك وحدك', 'अपना दरवाज़ा'), goal: T('Choose your first studio.', 'اختر أول استوديو لك.', 'अपना पहला स्टूडियो चुनें।'),
    ask: T('Which studio do you take? The deposit of the old home comes back on the same day.', 'أي استوديو تأخذ؟ تأمين السكن القديم يعود إليك في اليوم نفسه.', 'कौन सा स्टूडियो लेना है? पुराने घर का डिपॉज़िट उसी दिन वापस मिलता है।'), options: [
    { id: 'deira', home: 'deira', money: -5280, text: T('Studio in Deira', 'استوديو في ديرة', 'Deira में स्टूडियो'), note: T('First month 3,300, deposit 1,980. Leaves more money each month.', 'الشهر الأول 3,300 والتأمين 1,980. يبقى مال أكثر كل شهر.', 'पहला महीना 3,300, डिपॉज़िट 1,980। हर महीने ज़्यादा बचत।'),
      reply: [agent('Good choice. If you stand on the chair, you see the creek.', 'اختيار جيد. إن وقفت على الكرسي رأيت الخور.', 'अच्छा चुनाव। कुर्सी पर खड़े होने से क्रीक दिखती है।')] },
    { id: 'jvc-studio', home: 'jvc-studio', money: -7200, text: T('Studio in Jumeirah Village Circle', 'استوديو في قرية جميرا الدائرية', 'Jumeirah Village Circle में स्टूडियो'), note: T('First month 4,500, deposit 2,700. Newer, quieter, little money left each month.', 'الشهر الأول 4,500 والتأمين 2,700. أحدث وأهدأ، ويبقى مال قليل كل شهر.', 'पहला महीना 4,500, डिपॉज़िट 2,700। नया, शांत, हर महीने बचत कम।'),
      reply: [agent('Good choice. Your car gets a parking space with a number on it.', 'اختيار جيد. لسيارتك موقف يحمل رقماً.', 'अच्छा चुनाव। गाड़ी को नंबर वाली अपनी पार्किंग मिलती है।')] }] },
  { id: 'studio-keys', chapter: 'car', day: 110, t: 'task', at: SP.jvc, room: 'studio', hour: 18, money: -220, cast: pair('agent', 'clipboard', 'stand'), title: T('The keys', 'المفاتيح', 'चाबियाँ'), goal: T('Sign and take the keys of your studio.', 'وقّع واستلم مفاتيح الاستوديو.', 'साइन करें और स्टूडियो की चाबियाँ लें।'),
    opens: T('Homes to rent: a studio now, one and two bedrooms later', 'بيوت للإيجار: استوديو الآن، وغرفة وغرفتان لاحقاً', 'किराये के घर: अभी स्टूडियो, आगे एक और दो बेडरूम'), steps: [
    step('read', 'press', T('Read the contract', 'اقرأ العقد', 'कॉन्ट्रैक्ट पढ़ें'), agent('Tenancy contract, one year. AED 220 for the registration.', 'عقد إيجار لسنة واحدة. 220 درهماً للتسجيل.', 'किराये का कॉन्ट्रैक्ट, एक साल। रजिस्ट्रेशन के 220 दिरहम।')),
    step('sign', 'sign', T('Sign', 'وقّع', 'साइन करें')),
    step('key', 'press', T('Take the keys', 'خذ المفاتيح', 'चाबियाँ लें'), undefined, agent('Two keys and a parking card. Welcome home.', 'مفتاحان وبطاقة موقف. أهلاً بك في بيتك.', 'दो चाबियाँ और पार्किंग कार्ड। घर में स्वागत है।'))] },
  { id: 'safari-drive', chapter: 'car', day: 115, t: 'drive', mission: 's-safari-meet', pass: 0, car: 'patrol', title: T('To the desert', 'إلى الصحراء', 'रेगिस्तान की ओर'), goal: T("Drive Arjun's Patrol to the edge of the desert near Al Lahbab.", 'قُد باترول أرجون إلى حافة الصحراء قرب لهباب.', 'अर्जुन की Patrol को Al Lahbab के पास रेगिस्तान के किनारे तक चलाएँ।'),
    retry: T('The sand waits. Start again and hold a steady speed.', 'الرمل ينتظر. ابدأ من جديد وحافظ على سرعة ثابتة.', 'रेत इंतज़ार में है। फिर से शुरू करें और रफ़्तार एक जैसी रखें।'), lines: [
      arjun('No towers, no signals. Only the road, the sand and the camels.', 'لا أبراج ولا إشارات. فقط الطريق والرمل والجمال.', 'न टावर, न सिग्नल। सिर्फ़ सड़क, रेत और ऊँट।'),
      arjun('Saif drives us over the dunes. He lets air out of the tyres first.', 'سيف يقودنا فوق الكثبان. يخفف هواء الإطارات أولاً.', 'सैफ़ हमें टीलों पर ले जाएगा। पहले वह टायरों की हवा कम करता है।'),
      me('I park where the road ends. The dunes are his job.', 'أوقف السيارة حيث ينتهي الطريق. الكثبان من اختصاصه.', 'जहाँ सड़क ख़त्म, वहीं गाड़ी खड़ी। टीले उसका काम हैं।')] },
  { id: 'safari-way', chapter: 'car', day: 115, t: 'choice', from: 'guide', title: T('Over the dunes', 'فوق الكثبان', 'टीलों के पार'), goal: T('Choose how you cross the dunes.', 'اختر كيف تعبر الكثبان.', 'चुनें कि टीले कैसे पार करने हैं।'),
    ask: T('My second Land Cruiser is free. Drive it behind me over two dunes, or ride with me?', 'سيارتي اللاند كروزر الثانية متاحة. هل تقودها خلفي فوق كثيبين، أم تركب معي؟', 'मेरी दूसरी Land Cruiser ख़ाली है। दो टीलों पर मेरे पीछे चलाओगे, या मेरे साथ बैठोगे?'), options: [
    { id: 'drive', text: T('I drive behind you', 'أقود خلفك', 'मैं आपके पीछे चलाऊँगा'), note: T('About 600 m of sand behind his car. Nothing is counted, not speed and not a jump.', 'نحو 600 م من الرمل خلف سيارته. لا شيء يُحسب، لا السرعة ولا القفز.', 'उसकी गाड़ी के पीछे क़रीब 600 मी रेत। कुछ नहीं गिना जाता, न रफ़्तार, न छलाँग।'), reply: [saif('Good. Soft foot, slow over the top, and stay in my tracks.', 'جيد. قدم خفيفة، وببطء فوق القمة، وابقَ في آثاري.', 'अच्छा। पैर हल्का, चोटी पर धीरे, और मेरी लीक में रहो।')] },
    { id: 'ride', text: T('I ride with you', 'أركب معك', 'मैं आपके साथ बैठूँगा'), note: T('Saif drives. You look out of the window.', 'سيف يقود. وأنت تنظر من النافذة.', 'सैफ़ चलाएगा। आप खिड़की से बाहर देखेंगे।'), reply: [saif('Good. Belt on, and hold the grip over the door.', 'جيد. اربط الحزام وأمسك المقبض فوق الباب.', 'अच्छा। बेल्ट लगाओ और दरवाज़े के ऊपर की मूठ पकड़ो।')] }] },
  { id: 'safari-sand', chapter: 'car', day: 115, t: 'drive', mission: 's-safari-sand', pass: 0, sand: true, car: 'lc300', when: { choice: 'safari-way', is: ['drive'] }, title: T('Behind Saif', 'خلف سيف', 'सैफ़ के पीछे'), goal: T("Follow Saif over two dunes in his second Land Cruiser.", 'اتبع سيف فوق كثيبين بسيارته اللاند كروزر الثانية.', 'सैफ़ की दूसरी Land Cruiser में दो टीलों पर उसके पीछे चलें।'),
    retry: T('Saif waits on the sand past the end of the road. Start again and stay in his tracks.', 'سيف ينتظر على الرمل بعد نهاية الطريق. ابدأ من جديد وابقَ في آثاره.', 'सैफ़ सड़क के आख़िर के आगे रेत पर है। फिर से शुरू करें और उसकी लीक में रहें।'), lines: [
      saif('One car in front, one behind. The first one looks for the way, the last one counts us.', 'سيارة أمامنا وأخرى خلفنا. الأولى تبحث عن الطريق، والأخيرة تعدّنا.', 'एक गाड़ी आगे, एक पीछे। पहली रास्ता देखती है, आख़िरी हमें गिनती है।'),
      saif('The light. A dune with no shadow fools you every time.', 'إلى الضوء. الكثيب الذي بلا ظل هو الذي يخدعك.', 'रोशनी। जिस टीले की छाया न हो, वही धोखा देता है।'),
      saif('Up there we stop. In ten minutes the sun does the talking.', 'سنتوقف هناك في الأعلى. بعد عشر دقائق تتكلم الشمس.', 'ऊपर रुकेंगे। दस मिनट में सूरज बोलेगा।')] },
  { id: 'safari-camp', chapter: 'car', day: 115, t: 'scene', at: SP.desert, live: 'camp', hour: 19.3, money: -220, title: T('The camp', 'المخيم', 'कैंप'), goal: T('Sit down at the camp.', 'اجلس في المخيم.', 'कैंप में बैठें।'), opens: T('The desert safari, any evening', 'سفاري الصحراء، في أي مساء', 'डेज़र्ट सफ़ारी, किसी भी शाम'),
    cast: [{ who: 'hero', pose: 'floor', right: .55, ahead: .25, turn: 12 }, { who: 'guide', pose: 'floortalk', right: -.55, ahead: .25, turn: -12 }, { who: 'friend', pose: 'floor', right: -1.6, ahead: .7, turn: -40 }], lines: [
    saif('I am Saif. The sun went down behind the big dune. Now tea.', 'أنا سيف. غابت الشمس خلف الكثيب الكبير. والآن الشاي.', 'मैं सैफ़। सूरज बड़े टीले के पीछे डूब गया। अब चाय।'),
    arjun('I screamed on every dune. And {name}? Questions about tyre pressure.', 'صرخت عند كل كثيب. أما {name}؟ أسئلة عن ضغط الإطارات.', 'मैं हर टीले पर चिल्लाया। और {name}? टायर के प्रेशर के सवाल।'),
    saif('A driver who asks is a driver who comes back. Welcome any evening.', 'السائق الذي يسأل هو السائق الذي يعود. أهلاً بك في أي مساء.', 'जो ड्राइवर पूछता है, वही लौटकर आता है। किसी भी शाम स्वागत है।'),
    me('AED 220 for the best evening of the year.', '220 درهماً لأجمل أمسية في السنة.', 'साल की सबसे अच्छी शाम, 220 दिरहम में।')] },
];

const CITY: Beat[] = [
  // The card "January" stood here. With the choice on the sand it was the third part without the wheel for a player who rides with Saif. The drive to the airport now opens the winter and ends its month.
  { id: 'airport-drive', chapter: 'city', day: 122, t: 'drive', mission: 's-airport', pass: 0, month: 'winter', title: T('To the airport', 'إلى المطار', 'हवाई अड्डे तक'), goal: T('January. Ma lands at Terminal 1. Drive there in the rain.', 'يناير. أمك تهبط في المبنى 1. قُد إلى هناك تحت المطر.', 'जनवरी। माँ Terminal 1 पर उतर रही हैं। बारिश में वहाँ तक चलाएँ।'),
    retry: T('Ma waits at arrivals. Start again and double the gap on the wet road.', 'أمك تنتظر في صالة القادمين. ابدأ من جديد وضاعف المسافة على الطريق المبتل.', 'माँ आगमन पर इंतज़ार कर रही हैं। फिर से शुरू करें, गीली सड़क पर दूरी दुगनी।'), lines: [
      ma('{name}, we landed. Is it true, rain in Dubai?', '{name}، هبطنا. هل صحيح أن في دبي مطراً؟', '{name}, जहाज़ उतर गया। सच में दुबई में बारिश?'),
      me('The first rain of the winter, Ma. Wipers on, double the gap.', 'أول مطر في الشتاء يا أمي. المساحات تعمل، والمسافة مضاعفة.', 'सर्दी की पहली बारिश, माँ। वाइपर चालू, दूरी दुगनी।'),
      ma('Do not hurry. I have four bags and a lot of time.', 'لا داعي للعجلة. معي أربع حقائب ووقت كثير.', 'जल्दी मत करना। मेरे पास चार बैग और बहुत समय है।')] },
  { id: 'arrivals', chapter: 'city', day: 122, t: 'scene', at: P.dxb1, hour: 17.6, cast: pair('family', 'luggage', 'wave', [extra(91, 'luggage', 2.2, 1.2, 180), extra(92, 'wave', 2.2, -1.2, 0)]), title: T('Arrivals', 'القادمون', 'आगमन'), goal: T('Meet Ma at arrivals.', 'استقبل أمك في صالة القادمين.', 'आगमन पर माँ से मिलें।'), lines: [
    ma('{name}! So thin! Four bags: three are food.', '{name}! ما هذا النحول! أربع حقائب: ثلاث منها طعام.', '{name}! कितना वज़न घट गया है! चार बैग: तीन में खाना है।'),
    me('Welcome to Dubai, Ma. The car is this way.', 'أهلاً بك في دبي يا أمي. السيارة من هنا.', 'दुबई में स्वागत है, माँ। गाड़ी इस तरफ़ है।'),
    ma('I sit in front. Which door?', 'أجلس في الأمام. أي باب؟', 'मैं आगे बैठूँगी। कौन सा दरवाज़ा?'),
    me('The right one, Ma. Everybody opens the wrong door first.', 'الباب الأيمن يا أمي. الجميع يفتح الباب الخطأ أولاً.', 'दायाँ, माँ। पहली बार सब ग़लत दरवाज़ा खोलते हैं।')] },
  { id: 'ma-home', chapter: 'city', day: 122, t: 'drive', mission: 's-ma-home', pass: 0, stop: { kind: 'fuel', x: 913, y: 71, hint: T('On the way: stop at the ENOC station in Al Karama and fill the tank.', 'في الطريق: توقّف عند محطة إينوك في الكرامة واملأ الخزان.', 'रास्ते में: Al Karama के ENOC पंप पर रुकें और टंकी भरवाएँ।'), done: T('Tank full. Ma reads the price and says nothing.', 'الخزان ممتلئ. أمي تقرأ السعر ولا تقول شيئاً.', 'टंकी भर गई। माँ दाम पढ़ती हैं और कुछ नहीं कहतीं।') }, title: T('Bring Ma home', 'أوصل أمك إلى البيت', 'माँ को घर लाएँ'), goal: T('Drive Ma over the creek to Al Karama.', 'أوصل أمك عبر الخور إلى الكرامة.', 'माँ को क्रीक के पार Al Karama ले जाएँ।'),
    retry: T('Ma is tired. Start again with gentle pedals.', 'أمك متعبة. ابدأ من جديد بدواسات هادئة.', 'माँ थकी हैं। फिर से शुरू करें, पैडल धीरे।'), lines: [
      ma('So many lanes. How do you know which one is yours?', 'كل هذه المسارات. كيف تعرف أيها لك؟', 'इतनी सारी लेन। कैसे पता चलता है कि अपनी कौन सी है?'),
      me('Exit, lane, building. A taxi driver taught me on the first day.', 'المخرج، المسار، المبنى. علمني ذلك سائق أجرة في اليوم الأول.', 'एग्ज़िट, लेन, बिल्डिंग। पहले दिन एक टैक्सी ड्राइवर ने सिखाया था।'),
      ma('You drive like your father. Slowly. It is a compliment.', 'قيادتك مثل قيادة أبيك. بهدوء. هذا مديح.', 'तुम्हारी ड्राइविंग तुम्हारे पिता जैसी है। धीमी। यह तारीफ़ है।')] },
  { id: 'global-village', chapter: 'city', day: 127, t: 'drive', mission: 's-global-village', pass: 0, title: T('Global Village', 'القرية العالمية', 'Global Village'), goal: T('Take Ma to Global Village.', 'خذ أمك إلى القرية العالمية.', 'माँ को Global Village ले जाएँ।'),
    retry: T('The lights stay on until late. Start again and leave the highway in time.', 'الأضواء مضاءة حتى وقت متأخر. ابدأ من جديد واخرج من الطريق السريع في الوقت المناسب.', 'रोशनी देर तक जलती है। फिर से शुरू करें और हाईवे समय पर छोड़ें।'), lines: [
      ma('The whole world in one evening? The mother of Arjun saw only half.', 'العالم كله في أمسية واحدة؟ أم أرجون رأت نصفه فقط.', 'एक शाम में पूरी दुनिया? अर्जुन की माँ ने तो बस आधी देखी।'),
      me('Brown signs mean places to visit. Our exit is the next one.', 'اللوحات البنية تدل على أماكن الزيارة. مخرجنا هو التالي.', 'भूरे बोर्ड घूमने की जगह बताते हैं। अगला निकास हमारा है।')] },
  { id: 'hatta-drive', chapter: 'city', day: 133, t: 'drive', mission: 's-hatta-last', pass: 0, stop: { kind: 'photo', x: 83908, y: -47570, hint: T('On the way: stop at Al Wadi Park. Ma wants a photo.', 'في الطريق: توقّف عند حديقة الوادي. أمي تريد صورة.', 'रास्ते में: Al Wadi Park पर रुकें। माँ को एक फ़ोटो चाहिए।'), done: T('Photo taken. Ma, the fog and the mountains.', 'التُقطت الصورة. أمي والضباب والجبال.', 'फ़ोटो हो गई। माँ, कोहरा और पहाड़।') }, title: T('The road to Hatta', 'الطريق إلى حتا', 'Hatta की सड़क'), goal: T('Drive the mountain road to Hatta in the fog.', 'قُد في طريق الجبل إلى حتا وسط الضباب.', 'कोहरे में Hatta की पहाड़ी सड़क चलाएँ।'),
    retry: T('The mountains wait. Start again, low beam on, slow before each bend.', 'الجبال تنتظر. ابدأ من جديد، بالضوء المنخفض، وخفف قبل كل منعطف.', 'पहाड़ इंतज़ार में हैं। फिर से शुरू करें, लो बीम जलाकर, हर मोड़ से पहले धीमे।'), lines: [
      arjun('Fog in the valley. Low beam, never high beam. It blinds you.', 'ضباب في الوادي. ضوء منخفض، لا العالي أبداً. إنه يعمي العينين.', 'घाटी में कोहरा। लो बीम, हाई बीम कभी नहीं। वह आँखें चौंधिया देती है।'),
      ma('I fly home tomorrow, {name}. I came to see if you are well.', 'أسافر غداً يا {name}. جئت لأطمئن عليك.', 'कल मैं घर लौट रही हूँ, {name}। देखने आई थी कि तुम ठीक हो या नहीं।'),
      ma('You have a door, a car and a friend. I sleep well now.', 'لك باب وسيارة وصديق. الآن أنام مطمئنة.', 'तुम्हारे पास दरवाज़ा है, गाड़ी है, दोस्त है। अब मुझे चैन की नींद आएगी।')] },
  { id: 'raise', chapter: 'city', day: 152, t: 'scene', at: SP.office, hour: 16.8, money: 3000, month: true, cast: pair('hr', 'talk', 'listen', [extra(21, 'phone', -2, 1.8, 180)]), title: T('Six months', 'ستة أشهر', 'छह महीने'), goal: T('Talk to Leena at the office.', 'تحدث مع لينا في المكتب.', 'दफ़्तर में लीना से बात करें।'),
    opens: T('A higher salary: the next home comes closer', 'راتب أعلى: البيت التالي يقترب', 'ज़्यादा तनख़्वाह: अगला घर पास आया'), lines: [
    leena('Six months. Your salary: AED 10,000 from today. And a bonus of AED 3,000.', 'ستة أشهر. راتبك 10,000 درهم من اليوم. ومكافأة قدرها 3,000 درهم.', 'छह महीने। आज से तनख़्वाह 10,000 दिरहम। और 3,000 दिरहम का बोनस।'),
    me('Thank you. And your friend who wants to learn to drive?', 'شكراً. وصديقتك التي تريد أن تتعلم القيادة؟', 'शुक्रिया। और आपकी वह दोस्त, जो गाड़ी सीखना चाहती है?'),
    leena('The friend is me. Take me to your driving school on Friday.', 'الصديقة هي أنا. خذني إلى مدرسة القيادة يوم الجمعة.', 'वह दोस्त मैं ही हूँ। शुक्रवार को मुझे अपने ड्राइविंग स्कूल ले चलिए।')] },
  { id: 'new-home', chapter: 'city', day: 154, t: 'choice', from: 'agent', title: T('The next door', 'الباب التالي', 'अगला दरवाज़ा'), goal: T('Tell the agent which home you save for.', 'أخبر الوسيط عن السكن الذي تدخر له.', 'एजेंट को बताएँ कि किस घर के लिए बचत करनी है।'),
    ask: T('I heard about the raise. Which home do you save for next?', 'سمعت عن الزيادة. لأي سكن تدخر الآن؟', 'तनख़्वाह बढ़ने की ख़बर मिली। अब किस घर के लिए बचत करनी है?'), options: [
    { id: 'stay', text: T('I like it where I am', 'أنا مرتاح في مكاني', 'जहाँ हूँ, वहीं अच्छा है'), note: T('No plan, no hurry. Your list of homes stays open.', 'بلا خطة وبلا استعجال. قائمة البيوت تبقى مفتوحة.', 'कोई योजना नहीं, कोई जल्दी नहीं। घरों की सूची खुली रहेगी।'), reply: [agent('Good neighbours are worth more than a balcony. Keep my number.', 'الجار الطيب أهم من الشرفة. احتفظ برقمي.', 'अच्छे पड़ोसी बालकनी से बढ़कर हैं। मेरा नंबर रखिए।')] },
    { id: 'plan-jvc', text: T('One bedroom in Jumeirah Village Circle', 'غرفة نوم في قرية جميرا الدائرية', 'Jumeirah Village Circle में एक बेडरूम'), note: T('6,600 a month. You need about 24,000 in the account, less your old deposit.', '6,600 في الشهر. تحتاج إلى نحو 24,000 في الحساب، ناقص تأمينك القديم.', '6,600 महीना। खाते में लगभग 24,000 चाहिए, पुराना डिपॉज़िट घटाकर।'), reply: [agent('First month, deposit, and two more months aside. Then a bad month is no problem.', 'الشهر الأول والتأمين، وشهران للاحتياط. عندها لا يخيفك شهر صعب.', 'पहला महीना, डिपॉज़िट, और दो महीने की बचत अलग। फिर मुश्किल महीना भी चल जाता है।')] },
    { id: 'plan-marina', text: T('One bedroom in Dubai Marina', 'غرفة نوم في دبي مارينا', 'Dubai Marina में एक बेडरूम'), note: T('8,600 a month. You need about 31,000 in the account, less your old deposit.', '8,600 في الشهر. تحتاج إلى نحو 31,000 في الحساب، ناقص تأمينك القديم.', '8,600 महीना। खाते में लगभग 31,000 चाहिए, पुराना डिपॉज़िट घटाकर।'), reply: [agent('First month, deposit, and two more months aside. The water view is worth the patience.', 'الشهر الأول والتأمين، وشهران للاحتياط. منظر الماء يستحق الصبر.', 'पहला महीना, डिपॉज़िट, और दो महीने की बचत अलग। पानी का नज़ारा सब्र के लायक है।')] }] },
  { id: 'full-circle', chapter: 'city', day: 160, t: 'drive', mission: 's-full-circle', pass: 0, title: T('Full circle', 'الدائرة تكتمل', 'पूरा चक्कर'), goal: T('Take Leena to the Dunes Driving Institute.', 'أوصل لينا إلى معهد ديونز للقيادة.', 'लीना को Dunes Driving Institute ले जाएँ।'),
    retry: T('Leena still wants to learn. Start again and signal before every move.', 'لينا ما زالت تريد أن تتعلم. ابدأ من جديد وأشر قبل كل حركة.', 'लीना अब भी सीखना चाहती हैं। फिर से शुरू करें और हर चाल से पहले इंडिकेटर दें।'), lines: [
      leena('I sat down on the wrong side of your car. No laughing.', 'جلست في الجهة الخطأ من سيارتك. ممنوع الضحك.', 'मैं आपकी गाड़ी में ग़लत तरफ़ बैठ गई। हँसना मना है।'),
      me('Everybody does. Watch: mirror, signal for three seconds, then move.', 'الجميع يفعل ذلك. انظري: المرآة، إشارة لثلاث ثوان، ثم الانتقال.', 'सब यही करते हैं। देखिए: शीशा, तीन सेकंड इंडिकेटर, फिर लेन।'),
      leena('You sound like a teacher.', 'كلامك مثل كلام المعلمين.', 'यह तो टीचर की बोली है।'),
      me('I sound like Salma. You meet her in ten minutes.', 'هذا كلام سلمى. ستقابلينها بعد عشر دقائق.', 'यह सलमा की बोली है। दस मिनट में आप उनसे मिलेंगी।')] },
  { id: 'handover', chapter: 'city', day: 160, t: 'scene', at: SP.school, hour: 16.4, title: T('The next learner', 'المتعلمة التالية', 'अगली सीखने वाली'), goal: T('Bring Leena to Salma.', 'عرّف لينا على سلمى.', 'लीना को सलमा से मिलवाएँ।'),
    cast: [{ who: 'hero', pose: 'talk', right: .7, ahead: 0, turn: 90 }, { who: 'hr', pose: 'listen', right: .1, ahead: .75, turn: 170 }, { who: 'instructor', pose: 'clipboard', right: -.7, ahead: 0, turn: -90 }], lines: [
    salma('{name}. No scratches on your car. I checked.', '{name}. لا خدوش على سيارتك. تأكدت بنفسي.', '{name}। तुम्हारी कार पर कोई खरोंच नहीं। मैंने देख लिया।'),
    me('Salma, this is Leena. She wants to start from zero.', 'سلمى، هذه لينا. تريد أن تبدأ من الصفر.', 'सलमा, ये लीना हैं। शुरू से सीखना चाहती हैं।'),
    salma('Zero is a good place. Belt, mirrors, signal. Sit in, Leena.', 'الصفر مكان جيد. الحزام، المرايا، الإشارة. اركبي يا لينا.', 'शून्य अच्छी जगह है। बेल्ट, शीशे, इंडिकेटर। बैठिए, लीना।'),
    leena('Which door?', 'أي باب؟', 'कौन सा दरवाज़ा?')] },
  { id: 'your-dubai', chapter: 'city', day: 160, t: 'chat', from: 'friend', title: T('Your Dubai', 'دبي كما تعرفها', 'आपका दुबई'), goal: T('Read the last message from Arjun.', 'اقرأ آخر رسالة من أرجون.', 'अर्जुन का आख़िरी संदेश पढ़ें।'),
    opens: T('The whole city: 99 places, missions, track days, new homes', 'المدينة كلها: 99 مكاناً، مهام، أيام الحلبة، وبيوت جديدة', 'पूरा शहर: 99 जगहें, मिशन, ट्रैक डे, नए घर'), lines: [
    arjun('One licence, one car, one door. Not bad for half a year.', 'رخصة وسيارة وباب. ليس سيئاً في نصف عام.', 'एक लाइसेंस, एक गाड़ी, एक दरवाज़ा। आधे साल में बुरा नहीं।'),
    me('And 99 places on the map are still waiting.', 'و99 مكاناً على الخريطة ما زالت تنتظر.', 'और नक़्शे पर 99 जगहें अब भी इंतज़ार में हैं।', 'map'),
    arjun('My cousin lands on Sunday. First time here. I gave him your number.', 'ابن عمي يصل يوم الأحد لأول مرة. أعطيته رقمك.', 'मेरा कज़िन रविवार को पहली बार यहाँ आ रहा है। उसे तुम्हारा नंबर दिया है।'),
    me('Tell him: the official taxi rank. And the other door.', 'قل له: موقف الأجرة الرسمي. والباب الآخر.', 'उससे कहना: सरकारी टैक्सी की लाइन। और दूसरा दरवाज़ा।')] },
];

/** Parts of the older, longer script and where a save that waits at one of them goes on. */
const MOVED: Record<string, string> = {
  dubai: 'one-year', landed: 'one-year', 'arjun-first': 'one-year', 'taxi-rank': 'taxi-ride', 'check-in': 'contract', nol: 'contract', 'office-ride': 'contract', medical: 'medical-blood', 'result-medical': 'biometrics', coffee: 'first-home',
  'hotel-ends': 'first-home', 'flat-ride': 'first-home', viewing: 'first-home', 'move-in': 'first-night', 'kitchen-list': 'visa', month: 'visa', 'the-plan': 'file-open', hours: 'file-open', permit: 'lesson-start', 'theory-call': 'theory-test',
  'theory-passed': 'lesson-start', 'training-car': 'lesson-start', 'yard-talk': 'yard-training', 'yard-call': 'yard-test', feedback: 'lesson-highway', eve: 'examiner', 'keys-call': 'burj-drive', 'the-offer': 'payday-three', 'flat-check': 'club-way',
  'club-plan': 'club-way', 'studio-plan': 'studio-drive', 'studio-viewing': 'first-studio', 'new-door': 'safari-drive', 'safari-plan': 'safari-drive', winter: 'airport-drive', 'safari-edge': 'safari-camp', 'safari-sunset': 'safari-camp', 'hatta-plan': 'hatta-drive', hatta: 'raise', 'leena-asks': 'full-circle',
};

export const SCRIPT: Script = { chapters: CHAPTERS, beats: [...LANDING, ...WEEK, ...HOME, ...LEARNER, ...WHEEL, ...TEST, ...CAR, ...CITY], moved: MOVED };
