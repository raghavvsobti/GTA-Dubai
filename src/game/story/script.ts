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
  { id: 'dubai', chapter: 'landing', day: 1, t: 'card', title: T('Dubai', 'دبي', 'दुबई'), goal: T('Start your first evening.', 'ابدأ أمسيتك الأولى.', 'अपनी पहली शाम शुरू करें।'),
    text: T('An evening in early September. One suitcase, one job offer, 36 degrees.', 'مساء في أول سبتمبر. حقيبة واحدة، عرض عمل واحد، و36 درجة.', 'सितंबर की शुरुआत की एक शाम। एक सूटकेस, एक नौकरी, 36 डिग्री।') },
  { id: 'landed', chapter: 'landing', day: 1, t: 'chat', from: 'family', title: T('Message from Ma', 'رسالة من أمي', 'माँ का संदेश'), goal: T('Tell your mother about the landing.', 'طمئن أمك على وصولك.', 'माँ को पहुँचने की ख़बर दें।'), lines: [
    ma('Has the plane landed? The app says yes. I want to hear it from you.', 'هل هبطت الطائرة؟ التطبيق يقول نعم. أريد أن أسمعها منك.', 'जहाज़ उतर गया? ऐप कहता है हाँ। मुझे तुमसे सुनना है।'),
    me('Landed, Ma. Passport done, suitcase found.', 'هبطت يا أمي. انتهى ختم الجواز ووجدت الحقيبة.', 'जहाज़ उतर गया, माँ। पासपोर्ट का काम हो गया, सूटकेस भी मिल गया।'),
    ma('Did you eat?', 'هل أكلت شيئاً؟', 'कुछ खाया?'),
    me('A sandwich on the plane.', 'شطيرة في الطائرة.', 'जहाज़ में एक सैंडविच।'),
    ma('A sandwich is not food. Call Arjun. His mother says he knows everything there.', 'الشطيرة ليست طعاماً. اتصل بأرجون. أمه تقول إنه يعرف كل شيء هناك.', 'सैंडविच खाना नहीं होता। अर्जुन को फ़ोन करो। उसकी माँ कहती हैं, वहाँ का सब उसे पता है।'),
    me('He is calling me now.', 'إنه يتصل بي الآن.', 'उसी का फ़ोन आ रहा है।')] },
  { id: 'arjun-first', chapter: 'landing', day: 1, t: 'call', from: 'friend', title: T('Arjun calls', 'أرجون يتصل', 'अर्जुन का फ़ोन'), goal: T('Answer the phone.', 'أجب عن الهاتف.', 'फ़ोन उठाएँ।'), lines: [
    arjun('{name}! Welcome to Dubai. How hot is it outside?', '{name}! أهلاً بك في دبي. كيف الحر في الخارج؟', '{name}! दुबई में स्वागत है। बाहर कितनी गर्मी है?'),
    me('My phone screen fogged up at the door.', 'غطى البخار شاشة هاتفي عند الباب.', 'दरवाज़े पर ही फ़ोन की स्क्रीन पर भाप जम गई।'),
    arjun('September. The worst month to land, and I did the same six years ago.', 'سبتمبر أصعب شهر للوصول. أنا وصلت فيه قبل ست سنوات.', 'सितंबर, आने के लिए सबसे मुश्किल महीना। छह साल पहले मैंने भी यही किया था।'),
    arjun('Listen. Go to the official taxi rank, not to a man with a sign. The meter starts at 25 dirhams there.', 'اسمع. اذهب إلى موقف الأجرة الرسمي فقط. العداد هناك يبدأ من 25 درهماً.', 'सुनो। सिर्फ़ सरकारी टैक्सी की लाइन में जाओ। वहाँ मीटर 25 दिरहम से शुरू होता है।'),
    arjun('Your hotel is in Al Rigga, about four kilometres away. The company pays for ten nights.', 'فندقك في الرقة، على بعد أربعة كيلومترات تقريباً. الشركة تدفع عشر ليالٍ.', 'तुम्हारा होटल Al Rigga में है, लगभग चार किलोमीटर दूर। दस रात का पैसा कंपनी देती है।'),
    me('And you? When do we meet?', 'وأنت؟ متى نلتقي؟', 'और तुम? हम कब मिलेंगे?'),
    arjun('Friday. I work late this week. Until then I am the voice in your phone.', 'يوم الجمعة. دوامي متأخر هذا الأسبوع. حتى ذلك الوقت أنا معك على الهاتف.', 'शुक्रवार को। इस हफ़्ते मेरी शिफ़्ट देर की है। तब तक फ़ोन पर साथ हूँ।')] },
  { id: 'taxi-rank', chapter: 'landing', day: 1, t: 'scene', at: P.dxb1, hour: 19.8, title: T('The taxi rank', 'موقف سيارات الأجرة', 'टैक्सी की लाइन'), goal: T('Talk to the taxi driver.', 'تحدث مع سائق الأجرة.', 'टैक्सी ड्राइवर से बात करें।'),
    cast: pair('driver', 'talk', 'luggage', [extra(3, 'luggage', 2.2, 1.6, 180), extra(8, 'phone', -1.8, 2.4, 180)]), lines: [
    cabbie('Good evening. Where to?', 'مساء الخير. إلى أين؟', 'नमस्ते। कहाँ जाना है?'),
    me('Al Rigga, please. This is the address.', 'إلى الرقة من فضلك. هذا هو العنوان.', 'Al Rigga, प्लीज़। यह रहा पता।'),
    cabbie('You are at my door. The steering wheel is on the left here.', 'هذا باب السائق. المقود هنا على اليسار.', 'यह मेरा दरवाज़ा है। यहाँ स्टीयरिंग बाईं तरफ़ होता है।'),
    me('Sorry. At home we sit there.', 'عفواً. في بلدي هذا مقعد الراكب.', 'माफ़ कीजिए। हमारे यहाँ सवारी इधर बैठती है।'),
    cabbie('Every week I meet someone at my door. Do you want to drive? No? Then other side, please.', 'كل أسبوع أجد أحداً عند بابي. الجهة الأخرى من فضلك.', 'हर हफ़्ते कोई न कोई मेरे दरवाज़े पर मिलता है। दूसरी तरफ़ से आइए।')] },
  { id: 'taxi-ride', chapter: 'landing', day: 1, t: 'ride', mission: 's-airport-hotel', money: -35, title: T('Ride to Deira', 'الطريق إلى ديرة', 'Deira का रास्ता'), goal: T('Sit back and look at the city.', 'انظر إلى المدينة من النافذة.', 'आराम से बैठें और शहर देखें।'), lines: [
    cabbie('First time in Dubai?', 'أول مرة في دبي؟', 'पहली बार दुबई आना हुआ?'),
    me('First time. I start a new job on Monday.', 'أول مرة. أبدأ عملاً جديداً يوم الاثنين.', 'पहली बार। सोमवार से नई नौकरी है।'),
    cabbie('Good. This is Airport Road. The old part of the city starts here.', 'جميل. هذا شارع المطار. هنا تبدأ المدينة القديمة.', 'बढ़िया। यह Airport Road है। पुराना शहर यहीं से शुरू होता है।'),
    me('Everybody drives on the right side. It looks wrong to me.', 'الجميع يقود على الجهة اليمنى. الأمر غريب علي.', 'सब दाईं तरफ़ चलाते हैं। मुझे अजीब लग रहा है।'),
    cabbie('After two weeks your own country looks wrong. Here is your hotel.', 'بعد أسبوعين يصبح بلدك هو الغريب. وصلنا إلى الفندق.', 'दो हफ़्ते बाद अपना देश अजीब लगेगा। लीजिए, आपका होटल।')] },
  { id: 'check-in', chapter: 'landing', day: 1, t: 'scene', at: SP.hotel, hour: 20.6, title: T('Hotel in Al Rigga', 'فندق في الرقة', 'Al Rigga का होटल'), goal: T('Check in at the hotel.', 'سجل دخولك في الفندق.', 'होटल में चेक-इन करें।'),
    cast: pair('clerk', 'clipboard', 'luggage', [extra(12, 'walk', 2.4, -1.5, 0)]), lines: [
    clerk('Welcome. Booking for {name}, ten nights, paid by Noor Freight.', 'أهلاً بك. حجز باسم {name}، عشر ليالٍ، على حساب نور للشحن.', 'स्वागत है। {name} के नाम दस रात, भुगतान Noor Freight की ओर से।'),
    me('Ten nights. And after?', 'عشر ليالٍ. وبعد ذلك؟', 'दस रात। और उसके बाद?'),
    clerk('After ten nights you have a flat. Everybody says so on day one.', 'بعدها تكون لديك شقة. الجميع يقول ذلك في اليوم الأول.', 'उसके बाद आपके पास फ़्लैट होगा। पहले दिन सब यही कहते हैं।'),
    me('And on day nine?', 'وفي اليوم التاسع؟', 'और नौवें दिन?'),
    clerk('On day nine they ask me for one more night. Breakfast is until ten.', 'في اليوم التاسع يطلبون ليلة أخرى. الفطور حتى العاشرة.', 'नौवें दिन वे एक और रात माँगते हैं। नाश्ता दस बजे तक है।')] },
];

const WEEK: Beat[] = [
  { id: 'nol', chapter: 'week', day: 2, t: 'chat', from: 'friend', money: -25, title: T('Metro plan', 'خطة المترو', 'मेट्रो का रास्ता'), goal: T('Read the plan for the first morning.', 'اقرأ خطة الصباح الأول.', 'पहली सुबह की योजना पढ़ें।'), lines: [
    arjun('Morning! Buy a silver nol card at Al Rigga station. 25 dirhams, 19 of them are credit.', 'صباح الخير! اشترِ بطاقة نول الفضية من محطة الرقة. سعرها 25 درهماً، منها 19 رصيد.', 'सुप्रभात! Al Rigga स्टेशन से सिल्वर nol कार्ड लो। 25 दिरहम, उसमें 19 क्रेडिट।'),
    arjun('Red Line to Business Bay. Do not eat or drink on the metro, there is a fine.', 'الخط الأحمر إلى الخليج التجاري. الأكل والشرب في المترو عليهما غرامة.', 'रेड लाइन से Business Bay। मेट्रो में खाना पीना मना है, जुर्माना लगता है।'),
    me('And from the station?', 'وبعد المحطة؟', 'और स्टेशन से आगे?'),
    arjun('Take a taxi today. In October you walk it. In September nobody walks it twice.', 'خذ سيارة أجرة اليوم. المشي في أكتوبر ممكن، وفي سبتمبر متعب.', 'आज टैक्सी लो। अक्टूबर में पैदल चलना। सितंबर में कोई दूसरी बार पैदल नहीं जाता।'),
    arjun('Bring your passport, the entry permit and six photos. HR always wants one photo more.', 'خذ جواز السفر وإذن الدخول وست صور. الموارد البشرية تطلب دائماً صورة إضافية.', 'पासपोर्ट, एंट्री परमिट और छह फ़ोटो रखना। HR को हमेशा एक फ़ोटो और चाहिए।')] },
  { id: 'office-ride', chapter: 'week', day: 2, t: 'ride', mission: 's-metro-office', money: -15, title: T('To the office', 'إلى المكتب', 'दफ़्तर की ओर'), goal: T('Ride to your first day of work.', 'اذهب إلى يوم عملك الأول.', 'काम के पहले दिन के लिए निकलें।'), lines: [
    cabbie('Business Bay. Every year a new tower, and the entrance moves.', 'الخليج التجاري. كل عام برج جديد ومدخل في مكان آخر.', 'Business Bay। हर साल नई इमारत, और रास्ता बदल जाता है।'),
    me('How long did you need to learn the roads?', 'كم احتجت من الوقت لتعرف الطرق؟', 'रास्ते सीखने में कितना समय लगा?'),
    cabbie('One year. Learn the exit first, then the lane. The building comes last.', 'سنة. تعلم المخرج أولاً، ثم المسار، والمبنى في النهاية.', 'एक साल। पहले निकास याद करो, फिर लेन। इमारत आख़िर में।'),
    me('Exit, lane, building. I will remember.', 'المخرج، المسار، المبنى. سأتذكر ذلك.', 'निकास, लेन, इमारत। याद रहेगा।')] },
  { id: 'contract', chapter: 'week', day: 2, t: 'scene', at: SP.office, hour: 8.6, money: 3000, gives: 'contract', title: T('Noor Freight', 'نور للشحن', 'Noor Freight'), goal: T('Meet Leena from HR and sign the contract.', 'قابل لينا من الموارد البشرية ووقّع العقد.', 'HR की लीना से मिलें और कॉन्ट्रैक्ट पर दस्तख़त करें।'),
    cast: pair('hr', 'clipboard', 'listen', [extra(21, 'phone', -2, 1.8, 180), extra(5, 'walk', 2.4, 2.2, 0)]), lines: [
    leena('{name}, good to see you. I am Leena. You wrote me forty emails, now you have a face.', '{name}، سعيدة بلقائك. أنا لينا. كتبت لي أربعين رسالة، والآن نلتقي.', '{name}, मिलकर अच्छा लगा। मैं लीना हूँ। चालीस ईमेल के बाद आज मुलाक़ात हुई।'),
    me('Sorry about the emails.', 'أعتذر عن كثرة الرسائل.', 'इतने ईमेल के लिए माफ़ी।'),
    leena('I liked them. Here is your contract. AED 8,500 a month, the first three months are a trial.', 'أعجبتني. هذا عقدك. 8,500 درهم في الشهر، وفترة التجربة ثلاثة أشهر.', 'मुझे अच्छे लगे। यह आपका कॉन्ट्रैक्ट है। महीने के 8,500 दिरहम, तीन महीने परिवीक्षा।', 'contract'),
    leena('Rent comes before the first salary here. The company gives you AED 3,000 for the start.', 'الإيجار هنا يسبق الراتب الأول. تعطيك الشركة 3,000 درهم للبداية.', 'यहाँ किराया पहली तनख़्वाह से पहले आता है। शुरुआत के लिए कंपनी 3,000 दिरहम देती है।'),
    leena('Next: medical test, then fingerprints for the Emirates ID. We pay both.', 'بعد ذلك الفحص الطبي، ثم البصمات للهوية الإماراتية. الشركة تدفع الاثنين.', 'आगे मेडिकल टेस्ट, फिर Emirates ID के लिए उँगलियों के निशान। दोनों का ख़र्च हमारा।'),
    me('Do you drive to work?', 'هل تأتين إلى العمل بسيارتك؟', 'क्या आप गाड़ी से आती हैं?'),
    leena('Nine years in Dubai and no licence. The metro and I are happy.', 'تسع سنوات في دبي بلا رخصة. المترو يكفيني.', 'नौ साल से दुबई में हूँ, लाइसेंस नहीं है। मेट्रो से काम चल जाता है।')] },
  { id: 'medical', chapter: 'week', day: 4, t: 'task', at: SP.medical, room: 'medical-hall', hour: 9.2, title: T('Medical test', 'الفحص الطبي', 'मेडिकल टेस्ट'), goal: T('Take a token at the medical centre.', 'خذ رقماً في المركز الطبي.', 'मेडिकल सेंटर में टोकन लें।'), cast: pair('clerk', 'clipboard', 'stand'), steps: [
    step('token', 'press', T('Take a token', 'خذ رقماً', 'टोकन लें'), clerk('Good morning. Your first visa? A token first, please.', 'صباح الخير. أول تأشيرة؟ خذ رقماً أولاً من فضلك.', 'सुप्रभात। पहला वीज़ा? पहले टोकन लीजिए।'), clerk('Number 214. The board shows 209. Sit where it is cool.', 'الرقم 214. اللوحة تعرض 209. اجلس حيث الجو بارد.', 'नंबर 214। बोर्ड पर 209 है। जहाँ ठंडक है, वहाँ बैठिए।')),
    step('form', 'press', T('Hand over the papers', 'سلّم الأوراق', 'काग़ज़ दें'), clerk('214! Passport, entry permit and one photo, please.', '214! جواز السفر وإذن الدخول وصورة من فضلك.', '214! पासपोर्ट, एंट्री परमिट और एक फ़ोटो दीजिए।'), me('Here. I have five more photos, to be safe.', 'تفضلي. معي خمس صور أخرى للاحتياط.', 'यह लीजिए। पाँच फ़ोटो और हैं, सुरक्षा के लिए।'))] },
  { id: 'medical-blood', chapter: 'week', day: 4, t: 'task', at: SP.medical, room: 'blood-room', hour: 9.6, title: T('Blood test', 'فحص الدم', 'ख़ून की जाँच'), goal: T('Give a small blood sample.', 'أعطِ عينة دم صغيرة.', 'ख़ून का छोटा नमूना दें।'), cast: desk(1.2), steps: [
    step('sit', 'press', T('Sit down', 'اجلس', 'बैठें'), clerk('Sit down, please. Which arm do you like less?', 'تفضل بالجلوس. أي ذراع أقل أهمية عندك؟', 'बैठिए। कौन सी बाँह कम प्यारी है?'), me('Today both are important to me.', 'اليوم كلتاهما مهمة عندي.', 'आज तो दोनों प्यारी हैं।')),
    step('cushion', 'press', T('Rest your arm on the cushion', 'ضع ذراعك على الوسادة', 'बाँह तकिए पर रखें')),
    step('tourniquet', 'press', T('Make a fist', 'اقبض يدك', 'मुट्ठी बनाएँ'), clerk('Make a fist. The band is a little tight.', 'اقبض يدك. الرباط مشدود قليلاً.', 'मुट्ठी बनाइए। पट्टी थोड़ी कसी होगी।')),
    step('sample', 'hold', T('Hold still', 'اثبت مكانك', 'हिलें नहीं'), clerk('Look at me, not at the needle. Where are you from?', 'انظر إلي، لا إلى الإبرة. من أي بلد أنت؟', 'मेरी ओर देखिए, सुई की ओर नहीं। आप कहाँ से हैं?'), me('From India, from a small. Oh. Is it over?', 'من الهند، من مدينة. هل انتهينا؟', 'भारत से, एक छोटे। अरे। हो गया?'), 3),
    step('plaster', 'press', T('Press the plaster', 'اضغط على اللاصق', 'पट्टी दबाएँ'), clerk('It is over. Press here for a minute.', 'انتهينا. اضغط هنا دقيقة.', 'हो गया। यहाँ एक मिनट दबाकर रखिए।'), clerk('Well done. Now the X-ray, next door.', 'أحسنت. الآن الأشعة، في الغرفة المجاورة.', 'बहुत अच्छे। अब एक्स-रे, बगल के कमरे में।'))] },
  { id: 'medical-xray', chapter: 'week', day: 4, t: 'task', at: SP.medical, room: 'xray-room', hour: 9.9, title: T('Chest X-ray', 'أشعة الصدر', 'छाती का एक्स-रे'), goal: T('Hold your breath for the X-ray.', 'احبس نفسك أثناء الأشعة.', 'एक्स-रे के लिए साँस रोकें।'), cast: desk(-1.6), steps: [
    step('stand', 'press', T('Stand at the plate', 'قف عند اللوح', 'प्लेट के सामने खड़े हों'), clerk('Chest to the plate, chin up, shoulders forward.', 'الصدر على اللوح، الذقن إلى الأعلى، الكتفان إلى الأمام.', 'छाती प्लेट से लगाइए, ठोड़ी ऊपर, कंधे आगे।'), me('The plate is the coldest place in Dubai.', 'هذا اللوح أبرد مكان في دبي.', 'यह प्लेट दुबई की सबसे ठंडी जगह है।')),
    step('hold', 'hold', T('Hold your breath', 'احبس نفسك', 'साँस रोकें'), clerk('Deep breath in. And hold.', 'خذ نفساً عميقاً. واحبسه.', 'गहरी साँस लीजिए। और रोकिए।'), clerk('Breathe out. The picture is sharp.', 'أخرج النفس. الصورة واضحة.', 'साँस छोड़िए। तस्वीर साफ़ है।'), 4),
    step('done', 'press', T('Take your receipt', 'خذ الإيصال', 'रसीद लें'), clerk('The result takes about a day. Without it there is no residence visa.', 'تظهر النتيجة خلال يوم تقريباً. لا إقامة بدونها.', 'रिपोर्ट में लगभग एक दिन लगता है। इसके बिना रेज़िडेंस वीज़ा नहीं बनता।'), me('Thank you. First I eat something. My mother will ask.', 'شكراً. سآكل شيئاً أولاً. أمي ستسأل.', 'शुक्रिया। पहले कुछ खाना है। माँ पूछेंगी।'))] },
  { id: 'result-medical', chapter: 'week', day: 5, t: 'chat', from: 'system', title: T('Your result', 'نتيجتك', 'आपकी रिपोर्ट'), goal: T('Read the result of the medical test.', 'اقرأ نتيجة الفحص الطبي.', 'मेडिकल टेस्ट की रिपोर्ट पढ़ें।'), lines: [
    sms('Medical fitness test: your result is ready. Result: fit.', 'فحص اللياقة الطبية: نتيجتك جاهزة. النتيجة: لائق.', 'मेडिकल फ़िटनेस टेस्ट: रिपोर्ट तैयार है। नतीजा: फ़िट।'),
    sms('Next step: fingerprints and photo for the Emirates ID.', 'الخطوة التالية: البصمات والصورة للهوية الإماراتية.', 'अगला क़दम: Emirates ID के लिए उँगलियों के निशान और फ़ोटो।'),
    me('Fit. I send this one word to Ma.', 'لائق. سأرسل هذه الكلمة إلى أمي.', 'फ़िट। यह एक शब्द माँ को भेजना है।'),
    sms('This message belongs to the game. It is not from an authority.', 'هذه الرسالة جزء من اللعبة وليست من جهة رسمية.', 'यह संदेश खेल का हिस्सा है। यह किसी सरकारी विभाग से नहीं है।')] },
  { id: 'biometrics', chapter: 'week', day: 6, t: 'task', at: SP.eid, room: 'id-counter', hour: 10.4, title: T('Fingerprints', 'البصمات', 'उँगलियों के निशान'), goal: T('Give fingerprints, photo and signature for the Emirates ID.', 'سجّل البصمات والصورة والتوقيع للهوية الإماراتية.', 'Emirates ID के लिए उँगलियों के निशान, फ़ोटो और दस्तख़त दें।'), cast: desk(1.5), steps: [
    step('passport', 'press', T('Hand over your passport', 'سلّم جواز سفرك', 'पासपोर्ट दें'), clerk('Good morning. Passport, please. Your medical result is here already.', 'صباح الخير. جواز السفر من فضلك. نتيجة فحصك وصلت.', 'सुप्रभात। पासपोर्ट दीजिए। आपकी मेडिकल रिपोर्ट आ चुकी है।')),
    step('fingers', 'fingers', T('Put your fingers on the glass', 'ضع أصابعك على الزجاج', 'उँगलियाँ काँच पर रखें'), clerk('Right hand, four fingers. Then the thumb.', 'اليد اليمنى، أربعة أصابع. ثم الإبهام.', 'दायाँ हाथ, चार उँगलियाँ। फिर अँगूठा।'), me('It says try again.', 'الشاشة تطلب إعادة المحاولة.', 'यह फिर से करने को कह रहा है।')),
    step('cream', 'press', T('Use the cream', 'استخدم الكريم', 'क्रीम लगाएँ'), clerk('Everybody comes in from the heat with dry hands. Take some cream.', 'الجميع يدخل من الحر بيدين جافتين. خذ قليلاً من الكريم.', 'गर्मी में सबके हाथ सूखे होते हैं। थोड़ी क्रीम लीजिए।'), me('It smells of coconut. Now I am hungry again.', 'رائحته جوز هند. عاد إلي الجوع.', 'नारियल की ख़ुशबू है। फिर भूख लग आई।')),
    step('fingers', 'fingers', T('Try once more', 'حاول مرة أخرى', 'एक बार फिर'), clerk('Once more. Take your time.', 'مرة أخرى. خذ وقتك.', 'एक बार फिर। आराम से।'), clerk('Green. Now the machine knows you.', 'ضوء أخضر. الجهاز يعرفك الآن.', 'हरी बत्ती। अब मशीन आपको पहचानती है।')),
    step('look', 'look', T('Look at the camera', 'انظر إلى الكاميرا', 'कैमरे में देखें'), clerk('Look at the camera. You will carry this photo for two years.', 'انظر إلى الكاميرا. ستبقى هذه الصورة معك سنتين.', 'कैमरे में देखिए। यह फ़ोटो दो साल साथ रहेगी।'), me('Did I close my eyes?', 'هل أغمضت عيني؟', 'आँखें तो बंद नहीं थीं?')),
    step('sign', 'sign', T('Sign', 'وقّع', 'दस्तख़त करें'), clerk('Your eyes are fine. Sign here, please.', 'عيناك مفتوحتان. وقّع هنا من فضلك.', 'आँखें ठीक हैं। यहाँ दस्तख़त कीजिए।'), clerk('Done. First comes the visa, then the card. An SMS tells you when.', 'انتهينا. تأتي التأشيرة أولاً ثم البطاقة. تصلك رسالة نصية.', 'हो गया। पहले वीज़ा, फिर कार्ड। SMS से पता चल जाएगा।'))] },
  { id: 'coffee', chapter: 'week', day: 6, t: 'scene', at: SP.cafe, hour: 17.4, title: T('Filter coffee', 'قهوة هندية مصفّاة', 'फ़िल्टर कॉफ़ी'), goal: T('Meet Arjun in Karama.', 'قابل أرجون في الكرامة.', 'Karama में अर्जुन से मिलें।'),
    cast: pair('friend', 'wave', 'talk', [extra(9, 'sit', 2.1, .6, 180), extra(14, 'talk', 2.1, 1.8, 180)]), lines: [
    arjun('There you are! Taller on the phone, but fine.', 'أخيراً! ظننتك أطول على الهاتف، لا بأس.', 'आख़िर मिल ही लिए! फ़ोन पर क़द ज़्यादा लगता था, चलेगा।'),
    me('Is this coffee from home?', 'هل هذه قهوة من بلدنا؟', 'यह अपने यहाँ वाली कॉफ़ी है?'),
    arjun('Same powder, same steel cup. Six dirhams. On bad days this cup is cheaper than a flight.', 'البن نفسه والكوب المعدني نفسه. ستة دراهم. في الأيام الصعبة هي أرخص من تذكرة طيران.', 'वही पाउडर, वही स्टील का गिलास। छह दिरहम। मुश्किल दिनों में हवाई टिकट से सस्ती है।'),
    me('I have an Indian licence. When do I start to drive here?', 'لدي رخصة هندية. متى أقود هنا؟', 'मेरे पास भारत का लाइसेंस है। यहाँ गाड़ी कब से चलेगी?'),
    arjun('Not with this one. Dubai swaps licences from a list of countries. India is not on it.', 'ليس بهذه الرخصة. دبي تستبدل رخص دول محددة، والهند ليست منها.', 'उससे नहीं चलेगी। दुबई कुछ ही देशों के लाइसेंस बदलता है। भारत उस सूची में नहीं है।'),
    arjun('Residents need a UAE licence. For the licence you need the Emirates ID. So first we find you a home.', 'المقيم يحتاج إلى رخصة إماراتية، والرخصة تحتاج إلى الهوية. لذلك نبحث عن سكن أولاً.', 'यहाँ रहने वालों को UAE लाइसेंस चाहिए। उसके लिए Emirates ID चाहिए। तो पहले घर ढूँढते हैं।')] },
];

const HOME: Beat[] = [
  { id: 'hotel-ends', chapter: 'home', day: 9, t: 'chat', from: 'friend', title: T('Two nights left', 'بقيت ليلتان', 'दो रातें बची हैं'), goal: T('Plan the search for a room with Arjun.', 'خطط مع أرجون للبحث عن سكن.', 'अर्जुन के साथ कमरा ढूँढने की योजना बनाएँ।'), lines: [
    me('The hotel asked if I want one more night.', 'سألني الفندق إن كنت أريد ليلة إضافية.', 'होटल वालों ने पूछा, एक रात और चाहिए?'),
    arjun('It is day nine. Of course they did.', 'إنه اليوم التاسع. طبعاً سألوك.', 'आज नौवाँ दिन है। पूछना ही था।'),
    arjun('For now your budget is a partition: a bed behind a light wall in a shared flat. I started in one too.', 'ميزانيتك الآن غرفة مقسّمة: سرير خلف جدار خفيف في شقة مشتركة. أنا أيضاً بدأت هكذا.', 'अभी बजट में पार्टीशन है: साझे फ़्लैट में हल्की दीवार के पीछे एक बिस्तर। मेरी शुरुआत भी वहीं हुई थी।'),
    arjun('Ask three things: who pays water and power, how much is the deposit, is there a permit for the wall.', 'اسأل عن ثلاثة أمور: من يدفع الماء والكهرباء، كم التأمين، وهل للجدار تصريح.', 'तीन बातें पूछना: बिजली पानी कौन देता है, डिपॉज़िट कितना है, और दीवार का परमिट है या नहीं।'),
    me('A permit for a wall?', 'تصريح لجدار؟', 'दीवार का परमिट?'),
    arjun('A dividing wall needs one from Dubai Municipality. So we ask. I pick you up at half past five.', 'الجدار الفاصل يحتاج إلى تصريح من بلدية دبي. لذلك نسأل. أمرّ عليك في الخامسة والنصف.', 'बीच की दीवार के लिए Dubai Municipality का परमिट चाहिए। इसलिए पूछेंगे। साढ़े पाँच बजे लेने आता हूँ।')] },
  { id: 'flat-ride', chapter: 'home', day: 9, t: 'ride', mission: 's-flat-tour', title: T('Over the creek', 'عبر الخور', 'क्रीक के पार'), goal: T('Ride with Arjun to Al Karama.', 'اذهب مع أرجون إلى الكرامة.', 'अर्जुन के साथ Al Karama जाएँ।'), lines: [
    arjun('Please admire the car. 2019, one owner, one dent from a shopping trolley.', 'هذه سيارتي. موديل 2019، مالك واحد، وخدش واحد من عربة تسوق.', 'मेरी गाड़ी देखो। 2019 मॉडल, एक मालिक, और शॉपिंग ट्रॉली का एक निशान।'),
    me('You signal for a long time.', 'تستخدم الإشارة وقتاً طويلاً.', 'तुम इंडिकेटर बहुत देर तक देते हो।'),
    arjun('Three seconds before I move. My instructor said it every day. Her voice is still in my head.', 'ثلاث ثوانٍ قبل الحركة. كانت مدربتي تكررها كل يوم، وما زلت أسمع صوتها.', 'मुड़ने से तीन सेकंड पहले। मेरी टीचर रोज़ कहती थीं। आवाज़ आज भी याद है।'),
    arjun('This bridge has a Salik gate. No barrier, no coin. The toll comes off my account.', 'على هذا الجسر بوابة سالك. لا حاجز ولا نقود. الرسم يُخصم من حسابي.', 'इस पुल पर Salik गेट है। न बैरियर, न सिक्का। टोल खाते से कटता है।'),
    arjun('And here is Karama. Parking takes longer than the drive.', 'وهذه الكرامة. إيجاد موقف أطول من الطريق نفسه.', 'और यह रहा Karama। गाड़ी चलाने से ज़्यादा समय पार्किंग में लगता है।')] },
  { id: 'viewing', chapter: 'home', day: 9, t: 'scene', at: P.karama, room: 'partition', hour: 18.1, title: T('The viewing', 'المعاينة', 'कमरा देखना'), goal: T('Look at the partition and ask your questions.', 'عاين الغرفة المقسّمة واطرح أسئلتك.', 'पार्टीशन देखें और सवाल पूछें।'),
    cast: pair('agent', 'clipboard', 'talk', [{ who: 'friend', pose: 'listen', right: 1.05, ahead: .12, turn: 90 }]), lines: [
    agent('One flat, five beds behind light walls, one kitchen for all. This corner is free.', 'شقة واحدة، خمسة أسرّة خلف جدران خفيفة، ومطبخ للجميع. هذه الزاوية فارغة.', 'एक फ़्लैट, हल्की दीवारों के पीछे पाँच बिस्तर, सबकी एक रसोई। यह कोना ख़ाली है।'),
    me('With open arms I touch both walls.', 'إن فتحت ذراعي لمست الجدارين.', 'बाँहें फैलाने पर दोनों दीवारें हाथ में आ जाती हैं।'),
    arjun('Then you never lose your keys.', 'إذن لن تضيع مفاتيحك أبداً.', 'तो चाबी कभी नहीं खोएगी।'),
    me('Is water and power in the rent?', 'هل الماء والكهرباء ضمن الإيجار؟', 'बिजली पानी किराए में है?'),
    agent('In all three places, yes. You pay the first month and a deposit of five percent of the year.', 'نعم، في الأماكن الثلاثة. تدفع الشهر الأول وتأميناً قدره خمسة بالمئة من إيجار السنة.', 'तीनों जगह, हाँ। पहला महीना और साल के किराए का पाँच प्रतिशत डिपॉज़िट देना है।'),
    me('And is there a permit for this wall?', 'وهل لهذا الجدار تصريح؟', 'और इस दीवार का परमिट है?'),
    agent('The owner says it is on the way. I have not seen the paper, so I do not promise it.', 'يقول المالك إنه في الطريق. لم أرَ الورقة، لذلك لا أعدك بها.', 'मालिक कहते हैं, आने वाला है। काग़ज़ मैंने नहीं देखा, इसलिए वादा नहीं करता।'),
    arjun('Thank you for the honest answer. So this is a home for some months, not for years.', 'شكراً على الصراحة. إذن هذا سكن لأشهر، لا لسنوات.', 'सच बताने का शुक्रिया। तो यह कुछ महीनों का घर है, सालों का नहीं।'),
    me('It is clean, it is cool, and I pay for it myself. For now it is enough.', 'المكان نظيف وبارد، وأدفع ثمنه بنفسي. هذا يكفي الآن.', 'साफ़ है, ठंडा है, और किराया अपनी जेब से है। अभी इतना काफ़ी है।')] },
  { id: 'first-home', chapter: 'home', day: 10, t: 'choice', from: 'friend', title: T('Choose your home', 'اختر سكنك', 'अपना घर चुनें'), goal: T('Choose one of the three partitions.', 'اختر واحدة من الغرف الثلاث.', 'तीन में से एक पार्टीशन चुनें।'),
    ask: T('Three corners, three compromises. Which one do you take?', 'ثلاث زوايا، ولكل منها عيب. أيها تختار؟', 'तीन कोने, हर एक में कुछ कमी। कौन सा लेना है?'), options: [
    { id: 'part-rigga', home: 'part-rigga', money: -2080, text: T('Partition in Al Rigga', 'غرفة مقسّمة في الرقة', 'Al Rigga में पार्टीशन'), note: T('First month 1,300, deposit 780. Close to the metro, loud until late.', 'الشهر الأول 1,300 والتأمين 780. قرب المترو، وصاخبة حتى وقت متأخر.', 'पहला महीना 1,300, डिपॉज़िट 780। मेट्रो के पास, देर रात तक शोर।'),
      reply: [arjun('Good choice. The metro is so close, you hear if it is on time.', 'اختيار جيد. المترو قريب لدرجة أنك تسمع إن تأخر.', 'अच्छा चुना। मेट्रो इतनी पास है कि देर हो तो सुनाई देता है।'), me('Then I never need a watch.', 'إذن لا حاجة إلى ساعة.', 'तो घड़ी की ज़रूरत ही नहीं।')] },
    { id: 'part-karama', home: 'part-karama', money: -2560, text: T('Partition with a window in Al Karama', 'غرفة مقسّمة بنافذة في الكرامة', 'Al Karama में खिड़की वाला पार्टीशन'), note: T('First month 1,600, deposit 960. Daylight, near Arjun.', 'الشهر الأول 1,600 والتأمين 960. ضوء النهار، وقرب أرجون.', 'पहला महीना 1,600, डिपॉज़िट 960। दिन की रोशनी, अर्जुन के पास।'),
      reply: [arjun('Neighbour! My mother will tell your mother in four minutes.', 'صرنا جيراناً! ستخبر أمي أمك خلال أربع دقائق.', 'पड़ोसी! मेरी माँ चार मिनट में तुम्हारी माँ को बता देंगी।'), me('She already sent a list for the kitchen.', 'لقد أرسلت لي قائمة بأغراض المطبخ.', 'रसोई के सामान की सूची आ भी चुकी है।')] },
    { id: 'part-intl', home: 'part-intl', money: -1600, text: T('Partition in International City', 'غرفة مقسّمة في المدينة العالمية', 'International City में पार्टीशन'), note: T('First month 1,000, deposit 600. Cheapest, longest way to work.', 'الشهر الأول 1,000 والتأمين 600. الأرخص، وأطول طريق إلى العمل.', 'पहला महीना 1,000, डिपॉज़िट 600। सबसे सस्ता, काम से सबसे दूर।'),
      reply: [arjun('The cheapest! And a long bus ride to think about life.', 'الأرخص! ورحلة طويلة في الحافلة للتفكير.', 'सबसे सस्ता! और बस में सोचने के लिए लंबा समय।'), me('A good reason to get the licence soon.', 'سبب جيد للحصول على الرخصة بسرعة.', 'जल्दी लाइसेंस लेने की अच्छी वजह है।')] }] },
  { id: 'move-in', chapter: 'home', day: 11, t: 'call', from: 'family', title: T('First evening at home', 'أول مساء في البيت', 'घर की पहली शाम'), goal: T('Show your mother the new home.', 'اعرض البيت الجديد على أمك.', 'माँ को नया घर दिखाएँ।'), lines: [
    ma('Turn the camera. More. Is this all?', 'أدر الكاميرا. أكثر. هل هذا كل شيء؟', 'कैमरा घुमाओ। और। बस इतना ही?'),
    me('A bed, a shelf, a lamp. And a key, Ma.', 'سرير ورف ومصباح. ومفتاح يا أمي.', 'बिस्तर, ताक़, लैंप। और एक चाबी, माँ।', 'keys'),
    ma('And who coughs there behind the wall?', 'ومن يسعل خلف الجدار؟', 'और दीवार के पीछे कौन खाँस रहा है?'),
    me('My neighbour. The wall is thin, Ma. He hears every word.', 'جاري. الجدار رقيق يا أمي. يسمع كل كلمة.', 'पड़ोसी। दीवार पतली है, माँ। उसे हर बात सुनाई देती है।'),
    ma('Good. Then somebody knows if you eat. Tell him good evening.', 'جيد. إذن هناك من يعرف إن كنت تأكل. سلّم لي عليه.', 'अच्छा है। कोई तो देखेगा कि तुम खाते हो या नहीं। उसे नमस्ते कहना।'),
    ma('And one day you have a table with a chair for me.', 'ويوماً ما ستكون عندك طاولة وكرسي لي.', 'और एक दिन तुम्हारे घर मेज़ होगी, और मेरे लिए कुर्सी।'),
    me('In winter you visit, Ma. First I learn to drive, then I pick you up.', 'تزورينني في الشتاء يا أمي. أتعلم القيادة أولاً، ثم أستقبلك في المطار.', 'सर्दियों में आना, माँ। पहले गाड़ी सीखनी है, फिर एयरपोर्ट से लाना है।')] },
  { id: 'first-night', chapter: 'home', day: 11, t: 'scene', at: P.karama, room: 'partition', hour: 22.6, title: T('Behind the thin wall', 'خلف الجدار الرقيق', 'पतली दीवार के पीछे'), goal: T('Meet your neighbour.', 'تعرّف على جارك.', 'अपने पड़ोसी से मिलें।'),
    cast: pair('flatmate', 'talk', 'listen'), lines: [
    joel('Knock, knock. I am Joel, your neighbour. Four centimetres of wall are between us.', 'طق طق. أنا جويل، جارك. بيننا أربعة سنتيمترات من الجدار.', 'ठक ठक। मैं जोएल, तुम्हारा पड़ोसी। हमारे बीच चार सेंटीमीटर की दीवार है।'),
    me('I am {name}. Was I too loud on the phone?', 'أنا {name}. هل كان صوتي عالياً في الهاتف؟', 'मैं {name}। फ़ोन पर आवाज़ ज़्यादा तो नहीं थी?'),
    joel('Not you. Your mother. I said good evening back, did she hear it?', 'لا، بل صوت أمك. رددت عليها السلام، هل سمعتني؟', 'तुम्हारी नहीं, माँ की थी। मैंने भी नमस्ते कहा था, उन्होंने सुना?'),
    joel('One thing. I bake bread, so my alarm rings at four. I am sorry already.', 'أمر واحد. أنا خباز، والمنبه يرن في الرابعة. أعتذر من الآن.', 'एक बात। मैं ब्रेड बनाता हूँ, अलार्म चार बजे बजता है। अभी से माफ़ी।'),
    me('No problem. I sleep like a stone.', 'لا مشكلة. نومي ثقيل.', 'कोई बात नहीं। मेरी नींद पक्की है।'),
    joel('Everybody says so on the first night. The kitchen has a list. Your day is Tuesday.', 'الجميع يقول ذلك في الليلة الأولى. للمطبخ جدول، ويومك الثلاثاء.', 'पहली रात सब यही कहते हैं। रसोई की एक सूची है। तुम्हारा दिन मंगलवार है।'),
    me('I have one pot and no plan.', 'معي قدر واحد ولا خطة.', 'मेरे पास एक बर्तन है और कोई योजना नहीं।'),
    joel('We have soup and five spoons. Nobody here goes to bed hungry on the first night. Come.', 'عندنا حساء وخمس ملاعق. لا أحد ينام جائعاً هنا في ليلته الأولى. تعال.', 'हमारे पास सूप है और पाँच चम्मच। पहली रात यहाँ कोई भूखा नहीं सोता। आओ।')] },
  { id: 'kitchen-list', chapter: 'home', day: 12, t: 'chat', from: 'flatmate', title: T('The kitchen list', 'جدول المطبخ', 'रसोई की सूची'), goal: T('Answer Joel.', 'رد على جويل.', 'जोएल को जवाब दें।'), lines: [
    joel('Good morning! Did you hear the alarm?', 'صباح الخير! هل سمعت المنبه؟', 'सुप्रभात! अलार्म सुना?'),
    me('The whole street heard it. I know the song by heart now.', 'سمعه الشارع كله. حفظت الأغنية.', 'पूरी गली ने सुना। अब वह गाना ज़बानी याद है।'),
    joel('We left bread for you. It is on the shelf with your name.', 'تركنا لك خبزاً. هو على الرف الذي عليه اسمك.', 'तुम्हारे लिए ब्रेड रखी है। उस ताक़ पर जिस पर तुम्हारा नाम है।'),
    me('I have a shelf with my name?', 'عندي رف عليه اسمي؟', 'मेरे नाम का ताक़ है?'),
    joel('Since last night. The lamp too. Who had your bed before left it for the next person.', 'منذ البارحة. والمصباح أيضاً. تركه من سكن قبلك لمن يأتي بعده.', 'कल रात से। लैंप भी। तुमसे पहले जो यहाँ था, वह अगले के लिए छोड़ गया।'),
    me('Then on Tuesday I cook lemon rice for five. My mother sends the recipe in eleven messages.', 'إذن أطبخ يوم الثلاثاء أرز الليمون لخمسة. ترسل أمي الوصفة في إحدى عشرة رسالة.', 'तो मंगलवार को पाँच लोगों का लेमन राइस मेरी तरफ़ से। माँ ग्यारह मैसेज में विधि भेजेंगी।')] },
];

const LEARNER: Beat[] = [
  { id: 'month', chapter: 'learner', day: 31, t: 'card', title: T('One month later', 'بعد شهر', 'एक महीने बाद'), goal: T('Go on to the second month.', 'انتقل إلى الشهر الثاني.', 'दूसरे महीने में आगे बढ़ें।'),
    text: T('One month later. It is less hot now, and the neighbours know your name.', 'بعد شهر. خفّ الحر قليلاً، والجيران يعرفون اسمك.', 'एक महीने बाद। गर्मी कुछ कम है, और पड़ोसी आपका नाम जानते हैं।') },
  { id: 'visa', chapter: 'learner', day: 31, t: 'chat', from: 'hr', month: true, gives: 'visa', title: T('Visa and salary', 'التأشيرة والراتب', 'वीज़ा और तनख़्वाह'), goal: T('Read the good news from Leena.', 'اقرأ الأخبار الجيدة من لينا.', 'लीना की अच्छी ख़बर पढ़ें।'), lines: [
    leena('Your residence visa is approved. It is digital, there is no sticker in the passport any more.', 'تمت الموافقة على إقامتك. هي رقمية، ولم يعد هناك ملصق في الجواز.', 'आपका रेज़िडेंस वीज़ा मंज़ूर हो गया। यह डिजिटल है, अब पासपोर्ट में स्टिकर नहीं लगता।', 'visa'),
    leena('Your first salary is out too. AED 8,500.', 'وتم تحويل راتبك الأول أيضاً. 8,500 درهم.', 'पहली तनख़्वाह भी आ गई। 8,500 दिरहम।'),
    me('Thank you! My bed is cheap. After rent, food and phone more than 5,000 stay.', 'شكراً! سكني رخيص. بعد الإيجار والطعام والهاتف يبقى أكثر من 5,000.', 'शुक्रिया! किराया कम है। किराया, खाना और फ़ोन निकालकर 5,000 से ज़्यादा बचते हैं।'),
    leena('Then you do better than I did in my first month. I bought a coffee machine.', 'هذا أفضل من شهري الأول. أنا اشتريت آلة قهوة.', 'मेरे पहले महीने से बेहतर है। मैंने तो कॉफ़ी मशीन ख़रीद ली थी।'),
    leena('Your Emirates ID is ready at the counter tomorrow. With it you start the driving licence.', 'هويتك جاهزة غداً في المكتب. بها تبدأ إجراءات رخصة القيادة.', 'आपकी Emirates ID कल काउंटर पर तैयार होगी। उसी से लाइसेंस का काम शुरू होता है।'),
    leena('Tell me how it goes. I ask for a friend.', 'أخبرني كيف تسير الأمور. أسأل من أجل صديقة.', 'कैसा चल रहा है, बताते रहिए। एक सहेली के लिए पूछ रही हूँ।')] },
  { id: 'emirates-id', chapter: 'learner', day: 32, t: 'task', at: SP.eid, room: 'id-counter', hour: 12.8, gives: 'eid', title: T('Emirates ID', 'الهوية الإماراتية', 'Emirates ID'), goal: T('Collect your Emirates ID at the counter.', 'استلم هويتك من المكتب.', 'काउंटर से अपनी Emirates ID लें।'), cast: desk(1.5), steps: [
    step('passport', 'press', T('Show your passport', 'أظهر جواز سفرك', 'पासपोर्ट दिखाएँ'), clerk('Welcome back. How are the hands?', 'أهلاً بعودتك. كيف حال اليدين؟', 'फिर से स्वागत है। हाथ कैसे हैं?'), me('Soft. I bought the same cream.', 'ناعمتان. اشتريت الكريم نفسه.', 'मुलायम। वही क्रीम ख़रीद ली।')),
    step('card', 'press', T('Take your card', 'خذ بطاقتك', 'अपना कार्ड लें'), clerk('Here is your card. Check the name, please.', 'هذه بطاقتك. تأكد من الاسم من فضلك.', 'यह आपका कार्ड है। नाम देख लीजिए।'), me('The name is right. The photo needs sleep.', 'الاسم صحيح. أما الصورة فتحتاج إلى النوم.', 'नाम सही है। फ़ोटो को नींद चाहिए।', 'eid')),
    step('keep', 'press', T('Put it in a safe place', 'ضعها في مكان آمن', 'सँभालकर रखें'), clerk('Do not lose it. Bank, phone, driving school, everybody asks for it.', 'احرص عليها. البنك والهاتف ومعهد القيادة، الكل يطلبها.', 'खोइएगा नहीं। बैंक, फ़ोन, ड्राइविंग स्कूल, सब यही माँगते हैं।'), me('Driving school. I waited a month for these two words.', 'معهد القيادة. انتظرت هاتين الكلمتين شهراً.', 'ड्राइविंग स्कूल। इन दो शब्दों का एक महीने से इंतज़ार था।'))] },
  { id: 'money-home', chapter: 'learner', day: 33, t: 'call', from: 'family', money: -1500, title: T('Money for home', 'حوالة إلى البيت', 'घर के लिए पैसे'), goal: T('Send the first money home.', 'أرسل أول حوالة إلى أهلك.', 'घर पर पहली बार पैसे भेजें।'), lines: [
    ma('A message from the bank came. What is this money?', 'وصلتني رسالة من البنك. ما هذا المبلغ؟', 'बैंक से मैसेज आया। ये पैसे कैसे?'),
    me('From my first salary. 1,500 dirhams. I stood in line at the exchange with half of Karama.', 'من راتبي الأول. 1,500 درهم. وقفت في محل الصرافة مع نصف سكان الكرامة.', 'पहली तनख़्वाह से। 1,500 दिरहम। एक्सचेंज की लाइन में आधा Karama खड़ा था।'),
    ma('Keep it for yourself. You need shoes.', 'احتفظ به لنفسك. أنت بحاجة إلى حذاء.', 'अपने पास रखो। तुम्हें जूते चाहिए।'),
    me('I have shoes, Ma. I want to send it.', 'لدي حذاء يا أمي. أريد أن أرسله.', 'जूते हैं, माँ। भेजने का मन था।'),
    ma('Then I will save it for my ticket. In winter you said?', 'إذن سأدخره لتذكرتي. قلت في الشتاء، صحيح؟', 'तो मैं इसे अपने टिकट के लिए रखती हूँ। सर्दियों में कहा था न?')] },
  { id: 'the-plan', chapter: 'learner', day: 34, t: 'scene', at: SP.cafe, hour: 18.2, title: T('The licence plan', 'خطة الرخصة', 'लाइसेंस की योजना'), goal: T('Hear from Arjun how the licence works.', 'اسمع من أرجون خطوات الرخصة.', 'अर्जुन से लाइसेंस के चरण समझें।'),
    cast: pair('friend', 'talk', 'listen', [extra(9, 'sit', 2.1, .6, 180), extra(33, 'text', 2.1, 1.8, 180)]), lines: [
    arjun('Take a napkin and write. Traffic file, eye test, eight lectures, theory test.', 'خذ منديلاً واكتب. ملف مروري، فحص نظر، ثماني محاضرات، اختبار نظري.', 'नैपकिन लो और लिखो। ट्रैफ़िक फ़ाइल, आँखों की जाँच, आठ लेक्चर, थ्योरी टेस्ट।'),
    arjun('Then lessons, the yard test, the assessment, highway practice, and the road test.', 'ثم الدروس، واختبار الساحة، والتقييم، والتدريب على الطريق السريع، واختبار الطريق.', 'फिर लेसन, यार्ड टेस्ट, मूल्यांकन, हाईवे अभ्यास, और रोड टेस्ट।'),
    me('I drove at home for years. Is there a shortcut?', 'قدت في بلدي سنوات. هل من طريق أقصر؟', 'भारत में सालों गाड़ी चलाई है। कोई छोटा रास्ता?'),
    arjun('One. The golden chance: one direct test for people with a licence Dubai does not swap.', 'واحد. الفرصة الذهبية: اختبار مباشر واحد لمن لديه رخصة لا تستبدلها دبي.', 'एक है। गोल्डन चांस: जिनका लाइसेंस दुबई नहीं बदलता, उन्हें सीधे टेस्ट का एक मौक़ा।'),
    arjun('I took it. I went to the left side of the road after four minutes. Then I took the lessons.', 'جربتها. بعد أربع دقائق دخلت الجهة اليسرى من الطريق. ثم أخذت الدروس.', 'मैंने लिया था। चार मिनट में सड़क की बाईं तरफ़ चला गया। फिर लेसन लिए।'),
    me('Lessons, then.', 'الدروس إذن.', 'तो लेसन ही सही।'),
    arjun('Lessons. Count on two to four months. Ask for Salma at Dunes. Tell her I still signal.', 'الدروس. احسب من شهرين إلى أربعة. اسأل عن سلمى في معهد ديونز، وقل لها إني ما زلت أستخدم الإشارة.', 'लेसन। दो से चार महीने मानकर चलो। Dunes में सलमा से मिलना। कहना, मैं आज भी इंडिकेटर देता हूँ।')] },
  { id: 'file-open', chapter: 'learner', day: 37, t: 'scene', at: SP.school, hour: 17.2, title: T('The traffic file', 'الملف المروري', 'ट्रैफ़िक फ़ाइल'), goal: T('Open your traffic file at Dunes Driving Institute.', 'افتح ملفك المروري في معهد ديونز للقيادة.', 'Dunes Driving Institute में ट्रैफ़िक फ़ाइल खोलें।'),
    cast: pair('clerk', 'clipboard', 'talk', [extra(51, 'sit', 2, 1.6, 180), extra(52, 'text', 2, 2.6, 180)]), lines: [
    clerk('Welcome to Dunes. Emirates ID, please. I open your traffic file now.', 'أهلاً بك في معهد ديونز. الهوية من فضلك. أفتح ملفك المروري الآن.', 'Dunes में स्वागत है। Emirates ID दीजिए। आपकी ट्रैफ़िक फ़ाइल अभी खुल जाएगी।'),
    clerk('Manual or automatic? With an automatic licence you drive automatic cars only.', 'ناقل يدوي أم آلي؟ رخصة الآلي تسمح لك بالسيارات الآلية فقط.', 'मैनुअल या ऑटोमैटिक? ऑटोमैटिक लाइसेंस पर सिर्फ़ ऑटोमैटिक गाड़ी चलती है।'),
    me('Automatic, please.', 'آلي من فضلك.', 'ऑटोमैटिक, प्लीज़।'),
    clerk('Do you have a licence from home? The years on it decide your training hours.', 'هل لديك رخصة من بلدك؟ عدد سنواتها يحدد ساعات التدريب.', 'अपने देश का लाइसेंस है? उसके साल तय करते हैं कि कितने घंटे सीखना है।'),
    me('Yes, here. How many hours is it?', 'نعم، تفضلي. كم ساعة؟', 'हाँ, यह रहा। कितने घंटे बनते हैं?'),
    clerk('Let us look at the date.', 'لننظر إلى التاريخ.', 'तारीख़ देखते हैं।')] },
  { id: 'hours', chapter: 'learner', day: 37, t: 'choice', from: 'clerk', title: T('Training hours', 'ساعات التدريب', 'प्रशिक्षण के घंटे'), goal: T('Say how long you have your licence from home.', 'حدد عمر رخصتك من بلدك.', 'बताएँ कि आपका देश का लाइसेंस कितना पुराना है।'),
    ask: T('How old is your licence from home? The price includes the lessons and the first try of each test.', 'كم عمر رخصتك؟ السعر يشمل الدروس والمحاولة الأولى لكل اختبار.', 'आपका लाइसेंस कितना पुराना है? क़ीमत में लेसन और हर टेस्ट की पहली कोशिश शामिल है।'), options: [
    { id: 'new', money: -4645, text: T('Less than two years, or none', 'أقل من سنتين، أو لا رخصة', 'दो साल से कम, या नहीं है'), note: T('20 hours, AED 4,645', '20 ساعة، 4,645 درهماً', '20 घंटे, 4,645 दिरहम'), reply: [clerk('Twenty hours. You learn it from zero, and you learn it once.', 'عشرون ساعة. تتعلم من البداية، وتتعلم جيداً.', 'बीस घंटे। शुरू से सीखना, और ठीक से सीखना।')] },
    { id: 'some', money: -4025, text: T('Two to five years', 'من سنتين إلى خمس', 'दो से पाँच साल'), note: T('15 hours, AED 4,025', '15 ساعة، 4,025 درهماً', '15 घंटे, 4,025 दिरहम'), reply: [clerk('Fifteen hours. You know the pedals. You learn the side of the road.', 'خمس عشرة ساعة. القيادة معروفة لك، والجديد هو جهة الطريق.', 'पंद्रह घंटे। पैडल आते हैं। सड़क की दूसरी तरफ़ सीखनी है।')] },
    { id: 'old', money: -3445, text: T('More than five years', 'أكثر من خمس سنوات', 'पाँच साल से ज़्यादा'), note: T('10 hours, AED 3,445', '10 ساعات، 3,445 درهماً', '10 घंटे, 3,445 दिरहम'), reply: [clerk('Ten hours. Long habits, few hours. Salma will be busy.', 'عشر ساعات. عادات قديمة ووقت قصير. ستتعب سلمى معك.', 'दस घंटे। आदतें पुरानी, घंटे कम। सलमा को मेहनत करनी पड़ेगी।')] }] },
  { id: 'permit', chapter: 'learner', day: 38, t: 'chat', from: 'system', gives: 'learner', title: T('Learning permit', 'تصريح التعلم', 'लर्निंग परमिट'), goal: T('Open your digital learning permit.', 'افتح تصريح التعلم الرقمي.', 'अपना डिजिटल लर्निंग परमिट खोलें।'), lines: [
    sms('Your learning permit is ready. You drive only with an instructor and only in a training car.', 'تصريح التعلم جاهز. القيادة مع مدرب فقط وفي سيارة تدريب فقط.', 'आपका लर्निंग परमिट तैयार है। गाड़ी सिर्फ़ प्रशिक्षक के साथ और सिर्फ़ ट्रेनिंग कार में चलाएँ।', 'learner'),
    sms('Next step: eye test at an approved optician.', 'الخطوة التالية: فحص النظر لدى مركز معتمد.', 'अगला चरण: मान्य केंद्र पर आँखों की जाँच।'),
    sms('This message belongs to the game. It is not from RTA.', 'هذه الرسالة جزء من اللعبة وليست من هيئة الطرق والمواصلات.', 'यह संदेश खेल का हिस्सा है। यह RTA की ओर से नहीं है।')] },
  { id: 'eye-test', chapter: 'learner', day: 39, t: 'scene', at: SP.optician, hour: 19.1, money: -160, title: T('Eye test', 'فحص النظر', 'आँखों की जाँच'), goal: T('Do the eye test.', 'أجرِ فحص النظر.', 'आँखों की जाँच कराएँ।'),
    cast: pair('clerk', 'talk', 'stand'), lines: [
    clerk('Cover the left eye. Read the last line you see.', 'غطِّ العين اليسرى. اقرأ آخر سطر تراه.', 'बाईं आँख ढकिए। जो आख़िरी लाइन दिखे, पढ़िए।'),
    me('E, F, P, T, O, Z.', 'E، F، P، T، O، Z.', 'E, F, P, T, O, Z.'),
    clerk('Now the other eye. And the colours: which number is in the circle?', 'الآن العين الأخرى. ثم الألوان: ما الرقم في الدائرة؟', 'अब दूसरी आँख। और रंग: गोले में कौन सा नंबर है?'),
    me('Seventy-four.', 'أربعة وسبعون.', 'चौहत्तर।'),
    clerk('Good. AED 160. The result goes to your file, you carry no paper.', 'جيد. 160 درهماً. تصل النتيجة إلى ملفك مباشرة دون أوراق.', 'ठीक है। 160 दिरहम। नतीजा सीधे आपकी फ़ाइल में जाता है, काग़ज़ नहीं ले जाना।', 'eye'),
    clerk('If you wear glasses in the test, you wear them in the car.', 'إن نجحت بالنظارة، فالقيادة تكون بالنظارة.', 'जाँच चश्मे के साथ हुई तो गाड़ी भी चश्मे के साथ चलानी है।')] },
  { id: 'lectures', chapter: 'learner', day: 42, t: 'scene', at: SP.school, hour: 18.6, title: T('Eight lectures', 'ثماني محاضرات', 'आठ लेक्चर'), goal: T('Meet Salma and take the lectures.', 'قابل سلمى واحضر المحاضرات.', 'सलमा से मिलें और लेक्चर लें।'),
    cast: pair('instructor', 'clipboard', 'listen', [extra(61, 'listen', .9, -1, 0), extra(62, 'sit', 2, 0, 180)]), lines: [
    salma('I am Salma. Eight lectures, and I ask questions in every one.', 'أنا سلمى. ثماني محاضرات، وفي كل واحدة أسئلة.', 'मैं सलमा हूँ। आठ लेक्चर, और हर एक में सवाल पूछती हूँ।'),
    me('Arjun sends greetings. He says he still signals.', 'أرجون يسلم عليك. يقول إنه ما زال يستخدم الإشارة.', 'अर्जुन ने नमस्ते कहा है। कहता है, आज भी इंडिकेटर देता है।'),
    salma('Arjun. Left side of the road, four minutes. I remember.', 'أرجون. الجهة اليسرى بعد أربع دقائق. أتذكره.', 'अर्जुन। सड़क की बाईं तरफ़, चार मिनट में। याद है।'),
    salma('Rule one. Who is in the roundabout goes first. You wait for cars from the left.', 'القاعدة الأولى. الأولوية لمن في الدوار. انتظر السيارات القادمة من اليسار.', 'पहला नियम। जो गोल चक्कर में है, वह पहले जाएगा। बाईं ओर से आती गाड़ियों को रास्ता दें।'),
    salma('Rule two. Two seconds behind the next car. In rain or fog, more.', 'القاعدة الثانية. ثانيتان خلف السيارة التي أمامك. وأكثر في المطر والضباب.', 'दूसरा नियम। आगे की गाड़ी से दो सेकंड की दूरी। बारिश या कोहरे में और ज़्यादा।'),
    salma('Rule three. Look for the ball, then for the child behind it. The test shows you such videos.', 'القاعدة الثالثة. إذا رأيت كرة فتوقع طفلاً خلفها. في الاختبار مقاطع مثل هذه.', 'तीसरा नियम। गेंद दिखे तो उसके पीछे बच्चा भी होगा। टेस्ट में ऐसे वीडियो आते हैं।'),
    me('So I look for what comes next.', 'أي أنظر إلى ما سيحدث بعد ذلك.', 'यानी नज़र उस पर, जो आगे होने वाला है।')] },
  { id: 'theory-practice', chapter: 'learner', day: 48, t: 'theory', kind: 'practice', title: T('Theory practice', 'تدريب نظري', 'थ्योरी अभ्यास'), goal: T('Practise signs, rules and hazards.', 'تدرب على اللوحات والقواعد والمخاطر.', 'संकेत, नियम और ख़तरों का अभ्यास करें।') },
  { id: 'theory-call', chapter: 'learner', day: 51, t: 'call', from: 'friend', title: T('The night before', 'الليلة التي تسبق الاختبار', 'टेस्ट से पहले की रात'), goal: T('Talk to Arjun before the theory test.', 'تحدث مع أرجون قبل الاختبار النظري.', 'थ्योरी टेस्ट से पहले अर्जुन से बात करें।'), lines: [
    arjun('Theory test tomorrow. What do you do now?', 'الاختبار النظري غداً. ماذا تفعل الآن؟', 'कल थ्योरी टेस्ट है। अभी क्या चल रहा है?'),
    me('I read signs. My neighbour asks me about right of way in the lift.', 'أراجع اللوحات. وجاري يسألني عن الأولوية في المصعد.', 'संकेत याद करने हैं। पड़ोसी लिफ़्ट में भी पूछता है कि पहले कौन जाएगा।'),
    arjun('Good neighbour. The real test takes half an hour: questions first, then short videos.', 'جار ممتاز. الاختبار الحقيقي نصف ساعة: أسئلة ثم مقاطع قصيرة.', 'अच्छा पड़ोसी है। असली टेस्ट आधे घंटे का है: पहले सवाल, फिर छोटे वीडियो।'),
    arjun('Read the whole question. Two answers often look right, and one of them is safer.', 'اقرأ السؤال كاملاً. كثيراً ما يبدو جوابان صحيحين، وأحدهما أكثر أماناً.', 'पूरा सवाल पढ़ना। अक्सर दो जवाब सही लगते हैं, उनमें एक ज़्यादा सुरक्षित होता है।'),
    me('And the languages?', 'وماذا عن اللغات؟', 'और भाषा?'),
    arjun('Pick yours when you book. Now sleep. Tired people see fewer signs.', 'اختر لغتك عند الحجز. نم الآن. المتعب يرى لوحات أقل.', 'बुकिंग के समय अपनी भाषा चुनो। अब सो जाओ। थके लोगों को कम संकेत दिखते हैं।')] },
  { id: 'theory-test', chapter: 'learner', day: 52, t: 'theory', kind: 'test', title: T('Theory test', 'الاختبار النظري', 'थ्योरी टेस्ट'), goal: T('Pass the theory test of the game. It is not an official RTA test.', 'انجح في الاختبار النظري في اللعبة. هو ليس اختباراً رسمياً من هيئة الطرق والمواصلات.', 'खेल का थ्योरी टेस्ट पास करें। यह RTA का आधिकारिक टेस्ट नहीं है।') },
  { id: 'theory-passed', chapter: 'learner', day: 52, t: 'chat', from: 'friend', title: T('Theory passed', 'نجحت في النظري', 'थ्योरी पास'), goal: T('Tell Arjun about the result.', 'أخبر أرجون بالنتيجة.', 'अर्जुन को नतीजा बताएँ।'), lines: [
    me('Passed!', 'نجحت!', 'पास!', 'theory'),
    arjun('YES. Now you know more signs than half of the highway.', 'رائع! صرت تعرف لوحات أكثر من نصف السائقين.', 'वाह! अब आधे हाईवे से ज़्यादा संकेत तुम्हें पता हैं।'),
    arjun('Next is the car. Book lessons early in the morning. Less heat, less traffic.', 'الخطوة التالية هي السيارة. احجز دروسك في الصباح الباكر. الحر أقل والزحام أقل.', 'अब गाड़ी की बारी। लेसन सुबह जल्दी के बुक करो। कम गर्मी, कम ट्रैफ़िक।'),
    me('What do I wear?', 'ماذا ألبس؟', 'पहनकर क्या जाना है?'),
    arjun('Flat shoes. I went in sandals. Salma sent me home.', 'حذاءً مسطحاً. ذهبت مرة بالصندل فأعادتني سلمى إلى البيت.', 'सपाट जूते। मैं सैंडल में गया था। सलमा ने घर भेज दिया।')] },
];

const WHEEL: Beat[] = [
  { id: 'training-car', chapter: 'wheel', day: 55, t: 'scene', at: SP.school, hour: 8.4, title: T('The training car', 'سيارة التدريب', 'ट्रेनिंग कार'), goal: T('Get ready for the first lesson.', 'استعد للدرس الأول.', 'पहले लेसन की तैयारी करें।'),
    cast: pair('instructor', 'talk', 'stand', [extra(63, 'clipboard', -2, 2.6, 180)]), lines: [
    salma('Good morning. You walk to the right door. Interesting.', 'صباح الخير. أراك عند الباب الأيمن. لماذا؟', 'सुप्रभात। आप दाएँ दरवाज़े पर खड़े हैं। दिलचस्प।'),
    me('Not again.', 'مرة أخرى!', 'फिर वही ग़लती।'),
    salma('It stops after five lessons. Seat first, then mirrors, then belt. Always in this order.', 'هذا يزول بعد خمسة دروس. المقعد أولاً، ثم المرايا، ثم الحزام. دائماً بهذا الترتيب.', 'पाँच लेसन बाद आदत छूट जाती है। पहले सीट, फिर शीशे, फिर बेल्ट। हमेशा इसी क्रम में।'),
    me('Do you have your own brake?', 'هل لديك مكبح خاص بك؟', 'आपके पास अपना ब्रेक है?'),
    salma('Yes. And good ears. If I say brake, you brake first and ask later.', 'نعم. إذا قلت فرامل، اضغط أولاً واسأل بعد ذلك.', 'हाँ। मैं ब्रेक कहूँ तो पहले ब्रेक, सवाल बाद में।'),
    salma('One sentence for today: you sit in the middle of the road, the kerb is on the other side.', 'قاعدة اليوم: السائق قريب من وسط الطريق، والرصيف في الجهة الأخرى.', 'आज की एक बात: आप सड़क के बीच वाली ओर बैठे हैं, किनारा दूसरी ओर है।')] },
  { id: 'lesson-start', chapter: 'wheel', day: 55, t: 'drive', mission: 's-lesson-start', pass: 50, title: T('Move off and stop', 'الانطلاق والتوقف', 'चलना और रुकना'), goal: T('Drive the quiet streets of Al Quoz with Salma.', 'قُد مع سلمى في شوارع القوز الهادئة.', 'सलमा के साथ Al Quoz की शांत सड़कों पर चलाएँ।'), lines: [
    salma('Belt on. Mirror, signal, look over your shoulder. Now gently.', 'الحزام. المرآة، الإشارة، ثم نظرة فوق الكتف. والآن بهدوء.', 'बेल्ट लगाएँ। शीशा, इंडिकेटर, कंधे के पीछे नज़र। अब धीरे से।'),
    salma('Keep right. Your habit pulls you to the left. Stay right.', 'ابقَ على اليمين. العادة تدفعك إلى اليسار، لا تتبعها.', 'दाईं ओर रहें। आदत बाईं ओर ले जाएगी, उसे रोकें।'),
    salma('Look far ahead. The car follows your eyes.', 'انظر بعيداً إلى الأمام. السيارة تتبع عينيك.', 'दूर तक देखें। जहाँ नज़र, वहीं गाड़ी।'),
    salma('Brake early and softly. The tea in my cup is my examiner.', 'اضغط المكبح مبكراً وبلطف. يجب ألا ينسكب الشاي من كوبي.', 'जल्दी और हल्के से ब्रेक लगाएँ। मेरे कप की चाय नहीं गिरनी चाहिए।'),
    salma('Stop behind the line, not on it. Good. Breathe.', 'توقف قبل الخط لا فوقه. جيد. خذ نفساً.', 'लाइन के पीछे रुकें, लाइन पर नहीं। बढ़िया। साँस लें।')],
    retry: T('Salma smiles. "Everybody has this first lesson. Water, two minutes, and again."', 'سلمى تبتسم. "الجميع يمر بهذا الدرس. اشرب ماءً، دقيقتان، ثم نعيد."', 'सलमा मुस्कुराती हैं। "पहला लेसन सबका ऐसा होता है। पानी, दो मिनट, फिर से।"') },
  { id: 'lesson-lanes', chapter: 'wheel', day: 58, t: 'drive', mission: 's-lesson-lanes', pass: 55, title: T('Lanes and mirrors', 'المسارات والمرايا', 'लेन और शीशे'), goal: T('Hold your lane and change it in the right order.', 'الزم مسارك وغيّره بالترتيب الصحيح.', 'लेन में रहें और सही क्रम से लेन बदलें।'), lines: [
    salma('Today the road is wide. Wide roads make people lazy.', 'الطريق اليوم واسع. الطرق الواسعة تجعل الناس يهملون المرايا.', 'आज सड़क चौड़ी है। चौड़ी सड़क पर लोग शीशे देखना भूल जाते हैं।'),
    salma('Mirror. Signal for three seconds. Look. Then move, one lane only.', 'المرآة. الإشارة ثلاث ثوانٍ. انظر. ثم انتقل، مساراً واحداً فقط.', 'शीशा। तीन सेकंड इंडिकेटर। देखें। फिर बदलें, सिर्फ़ एक लेन।'),
    me('And if nobody lets me in?', 'وإن لم يفسح لي أحد؟', 'और अगर कोई जगह न दे?'),
    salma('Then you wait. A late exit costs four minutes. A bad move costs more.', 'إذن انتظر. المخرج الفائت يكلفك أربع دقائق. الحركة الخاطئة تكلف أكثر.', 'तो रुकें। छूटा निकास चार मिनट लेता है। ग़लत लेन बदलना उससे महँगा है।'),
    salma('Stay in the middle of the lane. Good, you leave space on both sides.', 'ابقَ في وسط المسار. جيد، تركت مسافة على الجانبين.', 'लेन के बीच में रहें। अच्छा, दोनों ओर जगह है।')],
    retry: T('Salma pours tea. "You looked at the bonnet. Look at the next junction. We go again."', 'سلمى تصب الشاي. "كنت تنظر قريباً جداً. انظر إلى التقاطع التالي. نعيد."', 'सलमा चाय डालती हैं। "नज़र बोनट पर थी। अगले चौराहे को देखें। फिर चलते हैं।"') },
  { id: 'lesson-signals', chapter: 'wheel', day: 61, t: 'drive', mission: 's-lesson-signals', pass: 55, title: T('Signals and turns', 'الإشارات والانعطاف', 'सिग्नल और मोड़'), goal: T('Take the right turn lane at each signal.', 'اختر مسار الانعطاف الصحيح عند كل إشارة.', 'हर सिग्नल पर सही लेन लें।'), lines: [
    salma('Old streets, many people. Read the pavement as well as the road.', 'شوارع قديمة ومشاة كثر. راقب الرصيف كما تراقب الطريق.', 'पुरानी सड़कें, बहुत लोग। सड़क के साथ फ़ुटपाथ भी देखें।'),
    salma('The arrow on the ground tells you your lane. Choose it before the solid line.', 'السهم على الأرض يحدد مسارك. اختره قبل الخط المتصل.', 'ज़मीन पर बना तीर लेन बताता है। ठोस लाइन से पहले लेन चुनें।'),
    salma('Amber means stop when it is safe. Do not race the red.', 'الأصفر يعني توقف إن كان التوقف آمناً. لا تسابق الأحمر.', 'पीली बत्ती यानी सुरक्षित हो तो रुकें। लाल से पहले निकलने की होड़ न करें।'),
    salma('Turn left into the near lane of your side. Your side is the right side.', 'عند الانعطاف يساراً ادخل جهتك من الطريق. جهتك هي اليمنى.', 'बाएँ मुड़कर अपनी तरफ़ की लेन में जाएँ। अपनी तरफ़ यानी दाईं तरफ़।')],
    retry: T('Salma draws the junction on paper. "See? One lane earlier. Now drive my drawing."', 'سلمى ترسم التقاطع على ورقة. "أترى؟ اختر المسار مبكراً. والآن نعيد."', 'सलमा काग़ज़ पर चौराहा बनाती हैं। "देखा? लेन थोड़ी पहले चुनें। अब फिर से।"') },
  { id: 'half-way', chapter: 'wheel', day: 62, t: 'chat', from: 'friend', month: true, title: T('Payday', 'يوم الراتب', 'तनख़्वाह का दिन'), goal: T('Tell Arjun about the lessons.', 'أخبر أرجون عن الدروس.', 'अर्जुन को लेसन के बारे में बताएँ।'), lines: [
    arjun('Salary day! How are the lessons?', 'يوم الراتب! كيف الدروس؟', 'आज तनख़्वाह आई! लेसन कैसे चल रहे हैं?'),
    me('I dream of mirrors. And I signal in supermarket aisles.', 'أحلم بالمرايا. وأبحث عن الإشارة وأنا أدفع عربة التسوق.', 'सपने में भी शीशे दिखते हैं। सुपरमार्केट में ट्रॉली मोड़ते हुए भी इंडिकेटर याद आता है।'),
    arjun('Then it works. After the bills you keep more than 5,000 again. Put it aside.', 'إذن الدروس تنفع. يبقى لك بعد المصاريف أكثر من 5,000 مرة أخرى. ادخرها.', 'मतलब असर हो रहा है। ख़र्चे के बाद फिर 5,000 से ज़्यादा बचेंगे। बचाकर रखो।'),
    arjun('Next: roundabouts. Salma takes everybody to Al Barsha South. Six in three kilometres.', 'الدرس التالي: الدوارات. سلمى تأخذ الجميع إلى البرشاء جنوب. ستة في ثلاثة كيلومترات.', 'अब गोल चक्कर। सलमा सबको Al Barsha South ले जाती हैं। तीन किलोमीटर में छह।'),
    arjun('Look left, wait, go. After the fourth one you stop counting.', 'انظر يساراً، انتظر، ثم انطلق. بعد الرابع ستعتاد عليها.', 'बाईं ओर देखो, रुको, चलो। चौथे के बाद गिनती भूल जाती है।')] },
  { id: 'lesson-rings', chapter: 'wheel', day: 65, t: 'drive', mission: 's-lesson-rings', pass: 55, title: T('Roundabouts', 'الدوارات', 'गोल चक्कर'), goal: T('Give way, choose the lane and signal your exit.', 'أعطِ الأولوية، واختر المسار، وأشّر عند الخروج.', 'रास्ता दें, लेन चुनें और निकलते समय इंडिकेटर दें।'), lines: [
    salma('Slow down before the line. Cars in the ring come from your left.', 'خفف السرعة قبل الخط. السيارات في الدوار تأتي من يسارك.', 'लाइन से पहले धीमे हों। गोल चक्कर की गाड़ियाँ बाईं ओर से आती हैं।'),
    salma('First exit or straight on: right lane. U-turn or left: left lane.', 'المخرج الأول أو إلى الأمام: المسار الأيمن. اليسار أو الدوران: المسار الأيسر.', 'पहला निकास या सीधा: दाईं लेन। बाएँ या यू-टर्न: बाईं लेन।'),
    salma('In the ring you do not stop and you do not change your mind.', 'داخل الدوار لا تتوقف ولا تغيّر قرارك.', 'गोल चक्कर के अंदर न रुकें, न इरादा बदलें।'),
    salma('Right signal after the exit before yours. Now everybody knows your plan.', 'أشّر يميناً بعد المخرج الذي يسبق مخرجك. هكذا يعرف الجميع قصدك.', 'अपने से पहले वाला निकास पार होते ही दायाँ इंडिकेटर दें। अब सबको आपका इरादा पता है।'),
    me('Missed it. I go round again?', 'فاتني المخرج. هل أدور مرة أخرى؟', 'निकास छूट गया। एक चक्कर और?'),
    salma('Always. A second round is free.', 'دائماً. الدورة الثانية مجانية.', 'हमेशा। दूसरा चक्कर मुफ़्त है।')],
    retry: T('Salma laughs. "The roundabout is still there. So are we. One more time."', 'سلمى تضحك. "الدوار ما زال في مكانه ونحن أيضاً. مرة أخرى."', 'सलमा हँसती हैं। "गोल चक्कर यहीं है, हम भी यहीं हैं। एक बार और।"') },
  { id: 'lesson-night', chapter: 'wheel', day: 67, t: 'drive', mission: 's-lesson-night', pass: 55, title: T('Night drive', 'القيادة ليلاً', 'रात की ड्राइव'), goal: T('Drive through Jumeirah after sunset.', 'قُد عبر جميرا بعد الغروب.', 'सूर्यास्त के बाद Jumeirah में गाड़ी चलाएँ।'), lines: [
    salma('Low beam on. Check it yourself, street lamps fool you.', 'شغّل الضوء المنخفض. تأكد بنفسك، فأضواء الشارع قد تخدعك.', 'लो बीम जलाएँ। ख़ुद जाँचें, सड़क की रोशनी में पता नहीं चलता।'),
    salma('People wait at the crossings. In dark clothes you see them late.', 'المشاة ينتظرون عند المعابر. الملابس الداكنة تظهر متأخراً.', 'क्रॉसिंग पर लोग खड़े होते हैं। गहरे कपड़ों में देर से दिखते हैं।'),
    salma('Drive so slowly you are able to stop inside your light.', 'اجعل سرعتك تسمح بالتوقف ضمن مسافة ضوئك.', 'इतनी गति रखें कि रोशनी की दूरी के अंदर रुक सकें।'),
    salma('Do not look into bright lights. Look at the right edge of the road.', 'لا تنظر إلى الأضواء القوية. انظر إلى حافة الطريق اليمنى.', 'तेज़ रोशनी में न देखें। सड़क के दाएँ किनारे को देखें।')],
    retry: T('Salma opens the window. "Night is another subject. We take it slower."', 'سلمى تفتح النافذة. "الليل درس مختلف. نعيد ببطء أكثر."', 'सलमा खिड़की खोलती हैं। "रात अलग विषय है। इस बार और धीरे।"') },
  { id: 'yard-talk', chapter: 'wheel', day: 70, t: 'scene', at: SP.school, hour: 8.2, title: T('The yard', 'ساحة التدريب', 'यार्ड'), goal: T('Learn what the yard test looks like.', 'تعرف على اختبار الساحة.', 'यार्ड टेस्ट के बारे में जानें।'),
    cast: pair('instructor', 'clipboard', 'listen', [extra(64, 'listen', .9, -1.1, 0)]), lines: [
    salma('Five tasks: parallel, garage, angle, hill, emergency brake.', 'خمسة تمارين: موازٍ، كراج، مائل، منحدر، وتوقف طارئ.', 'पाँच काम: समानांतर, गैराज, तिरछी पार्किंग, चढ़ाई, आपात ब्रेक।'),
    salma('Cameras and sensors watch the real test. No examiner sits beside you in the yard.', 'الكاميرات والمستشعرات تراقب الاختبار الحقيقي. لا يجلس فاحص إلى جانبك في الساحة.', 'असली टेस्ट में कैमरे और सेंसर देखते हैं। यार्ड में परीक्षक साथ नहीं बैठता।'),
    me('So the car reports me.', 'أي أن السيارة هي التي تبلّغ عني.', 'यानी शिकायत गाड़ी ही करती है।'),
    salma('It reports the line. Do not touch it. Slow is allowed, slow is good.', 'تبلّغ عن الخط. لا تلمسه. البطء مسموح ومفيد.', 'लाइन की ख़बर देती है। उसे छूना नहीं। धीरे चलना मना नहीं, अच्छा है।'),
    salma('On the hill: brake, hold, then gas. If you roll back, start again from calm.', 'على المنحدر: المكبح، ثبّت، ثم الوقود. إن تراجعت السيارة فاهدأ وأعد.', 'चढ़ाई पर: ब्रेक, रोकें, फिर गैस। पीछे लुढ़के तो शांत होकर फिर शुरू करें।')] },
  { id: 'yard-training', chapter: 'wheel', day: 70, t: 'yard', tasks: ['parallel', 'garage', 'angle', 'hill', 'brake'], test: false, title: T('Yard training', 'تدريب الساحة', 'यार्ड अभ्यास'), goal: T('Practise all five tasks with help.', 'تدرب على التمارين الخمسة مع المساعدة.', 'मदद के साथ पाँचों काम का अभ्यास करें।') },
  { id: 'yard-call', chapter: 'wheel', day: 74, t: 'call', from: 'friend', title: T('Arjun and the cone', 'أرجون والمخروط', 'अर्जुन और कोन'), goal: T('Talk to Arjun before the yard test.', 'تحدث مع أرجون قبل اختبار الساحة.', 'यार्ड टेस्ट से पहले अर्जुन से बात करें।'), lines: [
    arjun('Yard test tomorrow. All five in a row, on one day, without help.', 'اختبار الساحة غداً. الخمسة متتالية في يوم واحد وبلا مساعدة.', 'कल यार्ड टेस्ट है। पाँचों एक के बाद एक, एक ही दिन, बिना मदद के।'),
    me('What was hard for you?', 'ما الذي كان صعباً عليك؟', 'तुम्हें क्या मुश्किल लगा था?'),
    arjun('The garage. I took a cone with me to the exit. It was stuck under the bumper.', 'الكراج. خرجت ومعي مخروط عالق تحت الصدام.', 'गैराज। एक कोन बंपर में फँसकर मेरे साथ बाहर तक चला आया।'),
    me('And then?', 'ثم ماذا؟', 'फिर?'),
    arjun('Two more lessons, a new test, passed. Check both mirrors, then one small turn at a time.', 'درسان آخران واختبار جديد ثم نجاح. راقب المرآتين، ثم أدر المقود قليلاً في كل مرة.', 'दो और लेसन, नया टेस्ट, पास। दोनों शीशे देखो, फिर एक बार में थोड़ा सा मोड़ो।')] },
  { id: 'yard-test', chapter: 'wheel', day: 75, t: 'yard', tasks: ['parallel', 'garage', 'angle', 'hill', 'brake'], test: true, title: T('Yard test', 'اختبار الساحة', 'यार्ड टेस्ट'), goal: T('Pass five tasks in a row without help. Not an official RTA test.', 'اجتز خمسة تمارين متتالية بلا مساعدة. ليس اختباراً رسمياً من هيئة الطرق والمواصلات.', 'बिना मदद पाँचों काम एक साथ पूरे करें। यह RTA का आधिकारिक टेस्ट नहीं है।') },
];

const TEST: Beat[] = [
  { id: 'yard-passed', chapter: 'test', day: 75, t: 'chat', from: 'friend', title: T('Yard passed', 'نجحت في الساحة', 'यार्ड पास'), goal: T('Read what comes next.', 'اقرأ الخطوة التالية.', 'आगे का चरण पढ़ें।'), lines: [
    me('Yard passed. No cones were hurt.', 'نجحت في الساحة. لم يُصب أي مخروط.', 'यार्ड पास। किसी कोन को चोट नहीं आई।'),
    arjun('A new family record! Two left: the assessment and the road test.', 'رقم قياسي جديد! بقي اثنان: التقييم الداخلي واختبار الطريق.', 'नया रिकॉर्ड! दो बाकी: संस्थान का मूल्यांकन और रोड टेस्ट।'),
    arjun('In the assessment the institute decides if you are ready. Salma sits there and says nothing.', 'في التقييم يقرر المعهد إن كان الوقت مناسباً للاختبار. سلمى تجلس ولا تقول شيئاً.', 'मूल्यांकन में संस्थान तय करता है कि तैयारी पूरी है या नहीं। सलमा बैठती हैं, बोलतीं कुछ नहीं।'),
    me('Salma says nothing? This is the scary part.', 'سلمى صامتة؟ هذا هو المخيف.', 'सलमा चुप? डर तो इसी से लगता है।'),
    arjun('Move your head when you check mirrors. She must see it.', 'حرّك رأسك عند النظر في المرايا. يجب أن ترى ذلك.', 'शीशे देखते समय सिर घुमाना। उन्हें दिखना चाहिए।')] },
  { id: 'assessment', chapter: 'test', day: 79, t: 'drive', mission: 's-assessment', pass: 70, title: T('Internal assessment', 'التقييم الداخلي', 'संस्थान का मूल्यांकन'), goal: T('Show Salma a clean drive. Score 70 or more.', 'أرِ سلمى قيادة نظيفة. اجمع 70 نقطة أو أكثر.', 'सलमा को साफ़ ड्राइव दिखाएँ। 70 या उससे ज़्यादा अंक लाएँ।'), lines: [
    salma('Today I am a passenger. Drive to Al Quoz 1.', 'اليوم أنا راكبة. قُد إلى القوز 1.', 'आज मैं सिर्फ़ सवारी हूँ। Al Quoz 1 चलिए।'),
    salma('Hm.', 'همم.', 'हम्म।'),
    salma('I write down good things too.', 'أكتب الأشياء الجيدة أيضاً.', 'मैं अच्छी बातें भी लिखती हूँ।')],
    retry: T('Salma closes the notebook. "Two things to fix, not ten. Extra practice, then we do it again."', 'سلمى تغلق الدفتر. "أمران للتصحيح، لا عشرة. تدريب إضافي ثم نعيد."', 'सलमा कॉपी बंद करती हैं। "दो बातें सुधारनी हैं, दस नहीं। थोड़ा अभ्यास, फिर दोबारा।"') },
  { id: 'feedback', chapter: 'test', day: 79, t: 'scene', at: SP.quoz1, hour: 10.2, title: T('Salma speaks again', 'سلمى تتكلم من جديد', 'सलमा फिर बोलीं'), goal: T('Hear the result of the assessment.', 'اسمع نتيجة التقييم.', 'मूल्यांकन का नतीजा सुनें।'),
    cast: pair('instructor', 'clipboard', 'listen'), lines: [
    me('You were quiet for ten minutes.', 'بقيت صامتة عشر دقائق.', 'आप दस मिनट चुप रहीं।'),
    salma('It was hard for me too. You passed.', 'كان ذلك صعباً علي أيضاً. لقد نجحت.', 'मेरे लिए भी मुश्किल था। आप पास हैं।'),
    salma('One more part: the highway. You join it at the speed of the traffic, even if you are afraid.', 'بقي جزء واحد: الطريق السريع. ادخله بسرعة السيارات من حولك، حتى لو شعرت بالخوف.', 'एक हिस्सा बाकी है: हाईवे। उसमें ट्रैफ़िक की गति से मिलें, डर लगे तब भी।'),
    me('What if the ramp ends?', 'وإن انتهى المدخل؟', 'और रैंप ख़त्म हो गया तो?'),
    salma('It ends for people who wait. Look early, find your gap, build speed, move.', 'ينتهي على من يتردد. انظر مبكراً، اختر الفراغ، ارفع السرعة، ثم انتقل.', 'वह रुकने वालों के लिए ख़त्म होता है। पहले देखें, जगह चुनें, गति बढ़ाएँ, मिल जाएँ।')] },
  { id: 'lesson-highway', chapter: 'test', day: 82, t: 'drive', mission: 's-lesson-highway', pass: 60, title: T('Highway', 'الطريق السريع', 'हाईवे'), goal: T('Join Sheikh Zayed Road and leave it cleanly.', 'ادخل شارع الشيخ زايد واخرج منه بأمان.', 'Sheikh Zayed Road पर आएँ और सही ढंग से निकलें।'), lines: [
    salma('First calm streets, then the ramp. Read the blue signs now, not at the exit.', 'شوارع هادئة أولاً ثم المدخل. اقرأ اللوحات الآن، لا عند المخرج.', 'पहले शांत सड़कें, फिर रैंप। संकेत अभी पढ़ें, निकास पर नहीं।'),
    salma('Gas. More. You need their speed before you join them.', 'زد السرعة. أكثر. يجب أن تصل إلى سرعتهم قبل أن تندمج.', 'गैस। और। मिलने से पहले उनकी गति चाहिए।'),
    salma('Good. Two seconds to the car ahead. Count: one, two.', 'جيد. ثانيتان خلف السيارة الأمامية. عُدّ: واحد، اثنان.', 'बढ़िया। आगे की गाड़ी से दो सेकंड। गिनें: एक, दो।'),
    salma('Someone flashes behind you? Move right when it is safe. Do not race, do not argue.', 'هل يومض أحد خلفك؟ انتقل إلى اليمين عندما يكون آمناً. لا تسابق ولا تجادل.', 'पीछे कोई लाइट मारे? सुरक्षित हो तो दाईं ओर जाएँ। न होड़, न बहस।'),
    salma('Our exit is near. Right lane now. Slow down on the ramp, not before it.', 'مخرجنا قريب. المسار الأيمن الآن. خفف السرعة على المخرج لا قبله.', 'हमारा निकास पास है। अब दाईं लेन। रैंप पर धीमे हों, उससे पहले नहीं।')],
    retry: T('Salma hands you water. "Now we know what to train next. Again."', 'سلمى تعطيك ماءً. "صرنا نعرف ما نحتاج إلى تدريبه. مرة أخرى."', 'सलमा पानी देती हैं। "अब पता है कि आगे क्या सीखना है। फिर से।"') },
  { id: 'eve', chapter: 'test', day: 92, t: 'call', from: 'friend', title: T('The evening before', 'مساء ما قبل الاختبار', 'टेस्ट से पहले की शाम'), goal: T('Talk to Arjun before the road test.', 'تحدث مع أرجون قبل اختبار الطريق.', 'रोड टेस्ट से पहले अर्जुन से बात करें।'), lines: [
    arjun('Tomorrow, half past nine, Al Qusais. Did you eat?', 'غداً في التاسعة والنصف في القصيص. هل أكلت؟', 'कल साढ़े नौ, Al Qusais। खाना खाया?'),
    me('You sound like my mother.', 'تتكلم مثل أمي.', 'तुम माँ जैसी बातें कर रहे हो।'),
    arjun('Your mother called me. She does not sleep until she knows the result.', 'أمك اتصلت بي. تقول إنها لن تنام قبل أن تعرف النتيجة.', 'तुम्हारी माँ का फ़ोन आया था। नतीजा आने तक वे सोने वाली नहीं हैं।'),
    arjun('The real drive takes ten to twenty minutes. Two or three people share the car.', 'الاختبار الحقيقي من عشر دقائق إلى عشرين. يتشارك السيارة شخصان أو ثلاثة.', 'असली ड्राइव दस से बीस मिनट की होती है। गाड़ी में दो तीन लोग साथ होते हैं।'),
    me('And if I fail?', 'وإن رسبت؟', 'और फ़ेल हो गए तो?'),
    arjun('Then you take four more lessons, pay again, and try again. Like me. Twice.', 'أربعة دروس إضافية ورسوم جديدة ثم محاولة أخرى. مثلي، مرتين.', 'तो चार और लेसन, फिर फ़ीस, फिर कोशिश। मेरी तरह। दो बार।'),
    arjun('Drive like Salma sits beside you. Good night, {name}.', 'قُد كأن سلمى إلى جانبك. ليلة سعيدة يا {name}.', 'ऐसे चलाना जैसे सलमा साथ बैठी हों। शुभ रात्रि, {name}।')] },
  { id: 'examiner', chapter: 'test', day: 93, t: 'scene', at: SP.test, hour: 9.4, title: T('Mr. Yousuf', 'السيد يوسف', 'श्री यूसुफ़'), goal: T('Meet the examiner.', 'قابل الفاحص.', 'परीक्षक से मिलें।'),
    cast: pair('examiner', 'clipboard', 'stand', [extra(71, 'stand', 2, -.6, 0), extra(72, 'stand', 2, -1.6, 0)]), lines: [
    yousuf('Good morning. I am Yousuf. Emirates ID and learning permit, please.', 'صباح الخير. أنا يوسف. الهوية وتصريح التعلم من فضلك.', 'सुप्रभात। मैं यूसुफ़ हूँ। Emirates ID और लर्निंग परमिट दीजिए।'),
    yousuf('I give directions early. If you do not hear me, ask. Asking costs no points.', 'أعطي التوجيهات مبكراً. إن لم تسمعني فاسأل. السؤال لا يخصم نقاطاً.', 'मैं रास्ता पहले बता दूँगा। सुनाई न दे तो पूछिए। पूछने पर अंक नहीं कटते।'),
    yousuf('You need 75 of 100 points and no dangerous mistake.', 'تحتاج إلى 75 نقطة من 100 ومن دون أي خطأ خطير.', '100 में से 75 अंक चाहिए और एक भी ख़तरनाक ग़लती नहीं।'),
    yousuf('A red light, a kerb, or my foot on the brake ends the test.', 'تجاوز الإشارة الحمراء، أو صدم الرصيف، أو تدخلي بالمكبح ينهي الاختبار.', 'लाल बत्ती तोड़ना, किनारे से टकराना, या मेरा ब्रेक लगाना, इनसे टेस्ट ख़त्म।'),
    me('Understood.', 'مفهوم.', 'समझ गए।'),
    yousuf('This is a game, not an official RTA test. The nerves are real. Take your time with the seat.', 'هذه لعبة وليست اختباراً رسمياً من هيئة الطرق والمواصلات. خذ وقتك في ضبط المقعد.', 'यह खेल है, RTA का आधिकारिक टेस्ट नहीं। घबराहट असली है। सीट आराम से ठीक कीजिए।')] },
  { id: 'road-test', chapter: 'test', day: 93, t: 'drive', mission: 's-road-test', pass: 75, exam: 'road', title: T('Road test', 'اختبار الطريق', 'रोड टेस्ट'), goal: T('Score 75 or more without a dangerous mistake.', 'اجمع 75 نقطة أو أكثر دون خطأ خطير.', 'बिना ख़तरनाक ग़लती के 75 या ज़्यादा अंक लाएँ।'), lines: [
    yousuf('Start when you are ready. There is a roundabout ahead.', 'انطلق عندما يكون كل شيء جاهزاً. أمامك دوار.', 'तैयार हों तो चलिए। आगे गोल चक्कर है।'),
    yousuf('At the main road, turn left, please.', 'عند الشارع الرئيسي انعطف يساراً من فضلك.', 'मुख्य सड़क पर बाएँ मुड़िए।'),
    yousuf('Now we go into the side streets. Mind the parked cars.', 'ندخل الآن الشوارع الجانبية. انتبه للسيارات المتوقفة.', 'अब अंदर की सड़कों पर चलते हैं। खड़ी गाड़ियों का ध्यान रखें।'),
    yousuf('Stop at a safe place at the end.', 'توقف في مكان آمن عند النهاية.', 'अंत में सुरक्षित जगह पर रुकिए।')],
    retry: T('Yousuf: "Not today. You were close, and now you know the point." Arjun, one minute later: "I failed twice and I still drive you home. Breakfast, then we try again."', 'يوسف: "ليس اليوم. كنت قريباً من النجاح، وصرت تعرف نقطة الضعف." أرجون بعد دقيقة: "أنا رسبت مرتين وما زلت أوصلك إلى البيت. نفطر ثم نعيد المحاولة."', 'यूसुफ़: "आज नहीं। कमी थोड़ी सी थी, और अब पता है कि कहाँ।" एक मिनट बाद अर्जुन: "मैं दो बार फ़ेल हुआ था, फिर भी घर तो मैं ही छोड़ता हूँ। नाश्ता करो, फिर कोशिश करते हैं।"') },
  { id: 'result', chapter: 'test', day: 93, t: 'scene', at: SP.testEnd, hour: 10, title: T('The result', 'النتيجة', 'नतीजा'), goal: T('Hear the result of the road test.', 'اسمع نتيجة اختبار الطريق.', 'रोड टेस्ट का नतीजा सुनें।'),
    cast: pair('examiner', 'handshake', 'handshake', [extra(71, 'cheer', 2, 1.2, 180)]), lines: [
    yousuf('Handbrake. Engine off. You did not look at me once.', 'فرامل اليد. أطفئ المحرك. لم تنظر إلي ولا مرة.', 'हैंडब्रेक। इंजन बंद। आपने एक बार भी मेरी ओर नहीं देखा।'),
    me('Was it wrong?', 'هل كان ذلك خطأ؟', 'क्या यह ग़लत था?'),
    yousuf('It was right. You looked at the road. You passed.', 'بل كان صحيحاً. كان نظرك على الطريق. لقد نجحت.', 'यही सही था। नज़र सड़क पर थी। आप पास हैं।'),
    me('Would you say it one more time?', 'هل تعيدها مرة أخرى؟', 'एक बार फिर कहेंगे?'),
    yousuf('You passed. And stay as careful in month six as you were today.', 'لقد نجحت. وبعد ستة أشهر حافظ على حرص اليوم نفسه.', 'आप पास हैं। छह महीने बाद भी आज जितनी ही सावधानी रखिए।')] },
  { id: 'licence', chapter: 'test', day: 94, t: 'chat', from: 'system', money: -320, gives: 'licence', title: T('Your licence', 'رخصتك', 'आपका लाइसेंस'), goal: T('Pay the fee and open your licence.', 'ادفع الرسوم وافتح رخصتك.', 'फ़ीस भरें और अपना लाइसेंस खोलें।'), lines: [
    sms('Road test passed. Licence fee: AED 320.', 'تم اجتياز اختبار الطريق. رسوم الرخصة: 320 درهماً.', 'रोड टेस्ट पास। लाइसेंस की फ़ीस: 320 दिरहम।'),
    sms('Paid. Your light vehicle licence is active. The first licence is valid for two years.', 'تم الدفع. رخصة المركبة الخفيفة سارية. الرخصة الأولى صالحة سنتين.', 'भुगतान हो गया। हल्के वाहन का लाइसेंस चालू है। पहला लाइसेंस दो साल के लिए मान्य है।', 'licence'),
    me('I read this message eleven times.', 'قرأت هذه الرسالة إحدى عشرة مرة.', 'यह मैसेज ग्यारह बार पढ़ा।'),
    sms('This message belongs to the game. It is not from RTA.', 'هذه الرسالة جزء من اللعبة وليست من هيئة الطرق والمواصلات.', 'यह संदेश खेल का हिस्सा है। यह RTA की ओर से नहीं है।')] },
];

const CAR: Beat[] = [
  { id: 'keys-call', chapter: 'car', day: 95, t: 'call', from: 'friend', title: T('Arjun has a plan', 'خطة أرجون', 'अर्जुन की योजना'), goal: T('Answer Arjun.', 'أجب أرجون.', 'अर्जुन का फ़ोन उठाएँ।'), lines: [
    arjun('Show me. Hold it to the camera. Closer. Who is this serious person?', 'أرني إياها. قربها من الكاميرا. من هذا الشخص الجاد؟', 'दिखाओ। कैमरे के पास लाओ। और पास। फ़ोटो में इतनी गंभीरता?', 'licence'),
    me('A driver, Arjun. A driver.', 'شخص يحمل رخصة يا أرجون.', 'लाइसेंस वाली गंभीरता है, अर्जुन।'),
    arjun('Come down. The car is in front of the coffee house and I sit on the passenger side.', 'انزل. السيارة أمام المقهى، وأنا في مقعد الراكب.', 'नीचे आओ। गाड़ी कॉफ़ी हाउस के सामने है और मैं साथ वाली सीट पर हूँ।'),
    me('Your car? With me?', 'سيارتك؟ وأنا أقودها؟', 'तुम्हारी गाड़ी? मेरे हाथ में?'),
    arjun('To Burj Khalifa. Every new licence goes there first. I ask for one thing: no trolleys.', 'إلى برج خليفة. كل رخصة جديدة تبدأ من هناك. لي طلب واحد: ابتعد عن عربات التسوق.', 'Burj Khalifa तक। नया लाइसेंस पहले वहीं जाता है। बस ट्रॉली से दूर रहना।')] },
  { id: 'burj-drive', chapter: 'car', day: 95, t: 'drive', mission: 'karama-burj', pass: 0, title: T('Karama to Burj Khalifa', 'من الكرامة إلى برج خليفة', 'Karama से Burj Khalifa'), goal: T('Drive Arjun to Burj Khalifa.', 'أوصل أرجون إلى برج خليفة.', 'अर्जुन को Burj Khalifa ले जाएँ।'), lines: [
    arjun('Out of Karama first. Slow, people cross everywhere here.', 'نخرج من الكرامة أولاً. ببطء، المشاة في كل مكان.', 'पहले Karama से निकलो। धीरे, यहाँ लोग हर जगह सड़क पार करते हैं।'),
    arjun('I press the floor with my foot. Ignore it. Six years of habit.', 'قدمي تضغط على الأرض. لا تهتم. عادة ست سنوات.', 'मेरा पैर अपने आप फ़र्श दबा रहा है। ध्यान मत दो। छह साल की आदत है।'),
    arjun('Now find the highway lane. Early is easy, late is expensive.', 'ابحث الآن عن مسار الطريق السريع. الاختيار المبكر أسهل.', 'अब हाईवे वाली लेन लो। जल्दी लेना आसान है, देर से मुश्किल।'),
    arjun('Look up there. No, do not look. I look, you drive.', 'انظر إلى الأعلى. لا، لا تنظر. أنا أنظر وأنت تقود.', 'ऊपर देखो। नहीं, मत देखो। मैं देखता हूँ, तुम चलाओ।'),
    arjun('Downtown exit soon. Move right and stay calm.', 'مخرج وسط المدينة قريب. انتقل إلى اليمين بهدوء.', 'Downtown का निकास आने वाला है। आराम से दाईं ओर आओ।')],
    retry: T('Arjun: "First day, first story. Nobody at the coffee house hears it from me. Again?"', 'أرجون: "أول يوم وأول قصة. لن أخبر أحداً في المقهى. نعيد؟"', 'अर्जुन: "पहला दिन, पहला क़िस्सा। कॉफ़ी हाउस में किसी को नहीं बताऊँगा। फिर से?"') },
  { id: 'the-offer', chapter: 'car', day: 95, t: 'scene', at: P.burj, hour: 18.1, title: T('The offer', 'العرض', 'पेशकश'), goal: T('Listen to Arjun.', 'استمع إلى أرجون.', 'अर्जुन की बात सुनें।'),
    cast: pair('friend', 'talk', 'listen', [extra(81, 'phone', 2.2, 1.8, 180), extra(82, 'walk', -2.2, 2.4, 0)]), lines: [
    arjun('Six years ago I stood here with a bus ticket and took the same photo as everybody.', 'قبل ست سنوات وقفت هنا ومعي تذكرة حافلة، والتقطت الصورة التي يلتقطها الجميع.', 'छह साल पहले मैं यहीं बस का टिकट लेकर खड़ा था और सबके जैसी फ़ोटो खींची थी।'),
    me('And now?', 'والآن؟', 'और अब?'),
    arjun('Now someone drove me here. I did not touch the door handle even once.', 'والآن أوصلني شخص إلى هنا، ولم أتمسك بمقبض الباب ولا مرة.', 'आज कोई मुझे गाड़ी में लाया। मैंने एक बार भी हैंडल नहीं पकड़ा।'),
    arjun('Listen. My new car comes next week. I want this one to stay with a friend.', 'اسمع. سيارتي الجديدة تصل الأسبوع القادم. أريد أن تبقى هذه مع صديق.', 'सुनो। मेरी नई गाड़ी अगले हफ़्ते आ रही है। चाहता हूँ यह वाली किसी दोस्त के पास रहे।'),
    arjun('AED 25,000. The bank lends up to 80 percent. You bring 5,000 and I bring the papers.', 'السعر 25,000 درهم. البنك يموّل حتى 80 بالمئة. عليك 5,000 وعلي الأوراق.', '25,000 दिरहम। बैंक 80 प्रतिशत तक देता है। 5,000 तुम लाओ, काग़ज़ मैं लाता हूँ।'),
    me('With the dent?', 'مع الخدش؟', 'निशान के साथ?'),
    arjun('The dent is free.', 'الخدش هدية.', 'निशान मुफ़्त है।')] },
  { id: 'payday-three', chapter: 'car', day: 96, t: 'chat', from: 'hr', month: true, title: T('Trial period over', 'انتهت فترة التجربة', 'परिवीक्षा पूरी'), goal: T('Read the message from Leena.', 'اقرأ رسالة لينا.', 'लीना का संदेश पढ़ें।'), lines: [
    leena('Three months, {name}. The trial is over, you stay with us. Salary is out.', 'ثلاثة أشهر يا {name}. انتهت التجربة وأنت معنا. تم تحويل الراتب.', 'तीन महीने हुए, {name}। परिवीक्षा पूरी, आप हमारे साथ हैं। तनख़्वाह आ गई।'),
    me('I have a licence too!', 'ولدي رخصة أيضاً!', 'और मेरे पास लाइसेंस भी है!'),
    leena('On the first try? No, do not tell me. Tell my friend.', 'من أول محاولة؟ لا تخبرني. أخبر صديقتي.', 'पहली बार में? नहीं, मुझे नहीं। मेरी सहेली को बताइए।'),
    me('Who is this friend?', 'من هي هذه الصديقة؟', 'यह सहेली है कौन?'),
    leena('She takes the metro. Back to work now.', 'تركب المترو. لنعد إلى العمل الآن.', 'वह मेट्रो से आती है। चलिए, अब काम।')] },
  { id: 'first-car', chapter: 'car', day: 98, t: 'scene', at: SP.cafe, hour: 11, money: -7000, gives: 'car', title: T('Your car', 'سيارتك', 'आपकी गाड़ी'), goal: T('Buy the car from Arjun.', 'اشترِ السيارة من أرجون.', 'अर्जुन से गाड़ी ख़रीदें।'),
    cast: pair('friend', 'handshake', 'handshake', [extra(9, 'sit', 2.1, .6, 180)]), lines: [
    arjun('Vehicle test passed, insurance in your name, transfer done. 7,000 with the down payment.', 'اجتازت الفحص، والتأمين باسمك، وتم نقل الملكية. المجموع 7,000 مع الدفعة الأولى.', 'गाड़ी की जाँच पास, बीमा तुम्हारे नाम, ट्रांसफ़र पूरा। पहली किस्त के साथ 7,000।'),
    arjun('One key. One spare key. One tin of coffee powder, it lives in the glove box.', 'مفتاح، ومفتاح احتياطي، وعلبة بن مكانها في درج السيارة.', 'एक चाबी। एक और चाबी। और कॉफ़ी का एक डिब्बा, यह डैशबोर्ड में ही रहता है।', 'keys'),
    me('Are you sad?', 'هل أنت حزين؟', 'बुरा लग रहा है?'),
    arjun('She drove me to my first good job. Now it is your turn. Look after her.', 'هذه السيارة أوصلتني إلى أول عمل جيد. جاء دورك. اعتنِ بها.', 'पहली अच्छी नौकरी पर मैं इसी में गया था। अब तुम्हारी बारी। ध्यान रखना इसका।'),
    me('I will signal for three seconds. Every time.', 'سأستخدم الإشارة ثلاث ثوانٍ في كل مرة.', 'तीन सेकंड इंडिकेटर। हर बार। वादा।', 'car')] },
  { id: 'commute', chapter: 'car', day: 100, t: 'drive', mission: 's-first-commute', pass: 0, title: T('First drive to work', 'أول قيادة إلى العمل', 'काम पर पहली ड्राइव'), goal: T('Drive to the office and take Arjun along.', 'قُد إلى المكتب وخذ أرجون معك.', 'दफ़्तर जाएँ और अर्जुन को साथ ले जाएँ।'), lines: [
    arjun('Thank you for the lift. My new car arrives on Thursday.', 'شكراً على التوصيل. سيارتي الجديدة تصل يوم الخميس.', 'लिफ़्ट के लिए शुक्रिया। मेरी नई गाड़ी गुरुवार को आएगी।'),
    arjun('At seven everybody is polite. At half past seven everybody is late.', 'في السابعة الجميع لطيف، وفي السابعة والنصف الجميع متأخر.', 'सात बजे सब शालीन रहते हैं। साढ़े सात बजे सब जल्दी में।'),
    arjun('Exit, lane, building. Who taught you this?', 'المخرج، المسار، المبنى. من علمك هذا؟', 'निकास, लेन, इमारत। यह किसने सिखाया?'),
    me('A taxi driver on my second day.', 'سائق أجرة في يومي الثاني.', 'दूसरे दिन एक टैक्सी ड्राइवर ने।'),
    arjun('Drop me at the corner where stopping is allowed. Not here. There.', 'أنزلني حيث يُسمح بالوقوف. ليس هنا، هناك.', 'मुझे वहाँ उतारना जहाँ रुकना मना न हो। यहाँ नहीं। वहाँ।')],
    retry: T('Arjun: "We are late anyway. Turn round, we do it properly."', 'أرجون: "تأخرنا على أي حال. لنعد ونقدها بشكل صحيح."', 'अर्जुन: "देर तो हो ही गई। वापस चलो, इस बार ठीक से।"') },
  { id: 'flat-check', chapter: 'car', day: 101, t: 'scene', at: P.karama, room: 'partition', hour: 19.2, title: T('The wall', 'الجدار', 'दीवार'), goal: T('Come home. Joel and the agent wait for you.', 'عد إلى البيت. جويل والوسيط بانتظارك.', 'घर आएँ। जोएल और एजेंट इंतज़ार में हैं।'),
    cast: pair('agent', 'clipboard', 'listen', [{ who: 'flatmate', pose: 'talk', right: 1.05, ahead: .12, turn: 90 }]), lines: [
    agent('Two inspectors were here today. They check shared flats, for the safety of everybody.', 'زارنا اليوم مفتشان. يفحصان الشقق المشتركة من أجل سلامة الجميع.', 'आज दो इंस्पेक्टर आए थे। सबकी सुरक्षा के लिए साझे फ़्लैट देखते हैं।'),
    joel('They were kind. They liked the bread. They did not like the wall.', 'كانا لطيفين. أعجبهما الخبز. ولم يعجبهما الجدار.', 'भले लोग थे। ब्रेड पसंद आई। दीवार पसंद नहीं आई।'),
    agent('It has no permit, so it comes down. Nobody has to leave tonight. You all have a month.', 'ليس له تصريح، لذلك سيُزال. لا أحد يخرج الليلة. أمامكم جميعاً شهر.', 'इसका परमिट नहीं है, इसलिए हटेगी। आज रात किसी को नहीं जाना। सबके पास एक महीना है।'),
    me('And our deposit?', 'والتأمين؟', 'और हमारा डिपॉज़िट?'),
    agent('Everybody gets it back on the day of the move. The owner waited too long for a paper. He is sorry.', 'يسترده كل واحد يوم انتقاله. انتظر المالك الورقة طويلاً. وهو يعتذر.', 'जिस दिन घर बदलेंगे, सबको वापस मिलेगा। मालिक काग़ज़ का इंतज़ार ही करते रहे। उन्हें खेद है।'),
    me('Joel, where do you go?', 'جويل، إلى أين ستذهب؟', 'जोएल, तुम कहाँ जाओगे?'),
    joel('A room near the bakery, with my cousin. And a real door. I asked for the paper first!', 'غرفة قرب المخبز مع ابن عمي. ولها باب حقيقي. طلبت الورقة أولاً!', 'बेकरी के पास एक कमरा, कज़िन के साथ। असली दरवाज़ा भी है। काग़ज़ पहले देख लिया!'),
    me('I have a licence, a car and a salary. It is time for my own door too.', 'عندي رخصة وسيارة وراتب. حان وقت بابي أنا أيضاً.', 'लाइसेंस है, गाड़ी है, तनख़्वाह है। अब अपने दरवाज़े का समय है।'),
    joel('Then take the lamp. It belongs to the person who starts something new.', 'إذن خذ المصباح. هو لمن يبدأ شيئاً جديداً.', 'तो लैंप ले जाओ। यह उसका है जो कुछ नया शुरू करता है।')] },
  { id: 'club-plan', chapter: 'car', day: 103, t: 'chat', from: 'friend', title: T('Saturday', 'السبت', 'शनिवार'), goal: T('Read what Arjun plans for Saturday.', 'اقرأ خطة أرجون ليوم السبت.', 'शनिवार के लिए अर्जुन की योजना पढ़ें।'), lines: [
    arjun('You worked, you learned, you passed. On Saturday you dance. A roof in Business Bay, nine in the evening.', 'عملت وتعلمت ونجحت. يوم السبت ترقص. سطح في الخليج التجاري، التاسعة مساءً.', 'काम किया, सीखा, पास भी हुए। शनिवार को नाचना है। Business Bay की एक छत, रात नौ बजे।'),
    me('I dance the way I park. Slowly, with many corrections.', 'أرقص كما أركن السيارة. ببطء ومع تصحيحات كثيرة.', 'मेरा नाचना मेरी पार्किंग जैसा है। धीरे, और बार बार ठीक करके।'),
    arjun('One rule before the music. At the wheel the limit is zero. Not one glass, not half a glass.', 'قاعدة واحدة قبل الموسيقى. الحد خلف المقود صفر. لا كأس ولا نصف كأس.', 'संगीत से पहले एक नियम। गाड़ी चलाते समय सीमा शून्य है। एक गिलास नहीं, आधा भी नहीं।'),
    arjun('The fine is AED 20,000 to 100,000, or prison, or both.', 'الغرامة من 20,000 إلى 100,000 درهم، أو السجن، أو كلاهما.', 'जुर्माना 20,000 से 100,000 दिरहम, या जेल, या दोनों।'),
    me('Clear. And how do we get there?', 'واضح. وكيف نصل إلى هناك؟', 'समझ आ गया। और वहाँ जाएँगे कैसे?')] },
  { id: 'club-way', chapter: 'car', day: 104, t: 'choice', from: 'friend', title: T('There and back', 'ذهاباً وإياباً', 'जाना और आना'), goal: T('Choose how you go to the club.', 'اختر كيف تذهب إلى النادي.', 'चुनें कि क्लब कैसे जाना है।'),
    ask: T('Do you drive, or do we take a taxi both ways?', 'هل تقود أنت، أم نأخذ سيارة أجرة ذهاباً وإياباً؟', 'गाड़ी तुम चलाओगे, या आना जाना टैक्सी से?'), options: [
    { id: 'drive', money: -250, text: T('I drive and drink juice', 'أقود وأشرب العصير', 'गाड़ी मेरी, गिलास में जूस'), note: T('Entry and food AED 250. Juice all evening.', 'الدخول والطعام 250 درهماً. عصير طوال المساء.', 'एंट्री और खाना 250 दिरहम। पूरी शाम जूस।'), reply: [arjun('Then I drink juice too. Nobody drinks mango alone.', 'إذن أشرب العصير أنا أيضاً. لا أحد يشرب المانجو وحده.', 'तो मैं भी जूस पिऊँगा। आम का जूस कोई अकेले नहीं पीता।')] },
    { id: 'taxi', money: -320, text: T('Taxi both ways', 'سيارة أجرة ذهاباً وإياباً', 'आना जाना टैक्सी से'), note: T('Entry and food AED 250, taxi AED 70. The car stays at home.', 'الدخول والطعام 250 درهماً، والأجرة 70. السيارة تبقى في البيت.', 'एंट्री और खाना 250 दिरहम, टैक्सी 70। गाड़ी घर पर रहेगी।'), reply: [arjun('Good. Give me your car key until tomorrow. I sleep on it.', 'جيد. أعطني مفتاح سيارتك حتى الغد. سأنام فوقه.', 'बढ़िया। गाड़ी की चाबी कल तक मुझे दो। तकिए के नीचे रखूँगा।')] }] },
  { id: 'club-drive', chapter: 'car', day: 104, t: 'drive', mission: 's-club-drive', pass: 0, when: { choice: 'club-way', is: ['drive'] }, title: T('To the roof', 'إلى السطح', 'छत की ओर'), goal: T('Drive to the club in Business Bay.', 'قُد إلى النادي في الخليج التجاري.', 'Business Bay के क्लब तक गाड़ी ले जाएँ।'), lines: [
    arjun('Low beam on. At night the city shines, and you still need your own lights.', 'شغّل الضوء المنخفض. المدينة تلمع ليلاً، لكنك تحتاج إلى أضوائك.', 'लो बीम चालू करो। रात में शहर चमकता है, फिर भी अपनी बत्ती चाहिए।'),
    arjun('Leave a longer gap. Saturday evening makes some people quick.', 'اترك مسافة أطول. مساء السبت يجعل بعض الناس مستعجلين.', 'दूरी ज़्यादा रखो। शनिवार की शाम कुछ लोग जल्दी में रहते हैं।'),
    arjun('Exit, lane, building. The building is the one with the music.', 'المخرج، المسار، المبنى. المبنى هو الذي تأتي منه الموسيقى.', 'निकास, लेन, इमारत। इमारत वही है जहाँ से संगीत आ रहा है।')],
    retry: T('Arjun: "The music plays all night. We start again, and we arrive in one piece."', 'أرجون: "الموسيقى مستمرة طوال الليل. نعيد من البداية ونصل بسلام."', 'अर्जुन: "संगीत पूरी रात चलेगा। फिर से शुरू करते हैं, और सही सलामत पहुँचते हैं।"') },
  { id: 'club-night', chapter: 'car', day: 104, t: 'scene', at: SP.club, room: 'club', hour: 22, title: T('Night on the roof', 'ليلة على السطح', 'छत पर एक रात'), goal: T('Dance with Arjun above the city.', 'ارقص مع أرجون فوق المدينة.', 'शहर के ऊपर अर्जुन के साथ नाचें।'),
    cast: pair('friend', 'talk', 'listen', [{ who: 'hr', pose: 'dance3', right: 0, ahead: 1, turn: 180 }]), lines: [
    arjun('Your car key stays in my pocket tonight. House rule of every good friend.', 'مفتاح سيارتك في جيبي الليلة. هذه قاعدة كل صديق جيد.', 'आज रात तुम्हारी गाड़ी की चाबी मेरी जेब में। हर अच्छे दोस्त का नियम।'),
    me('Wait. Is this Leena?', 'لحظة. هل هذه لينا؟', 'रुको। यह लीना हैं क्या?'),
    leena('Nobody at the office hears about this. I dance every Saturday.', 'لا أحد في المكتب يعرف. أرقص كل سبت.', 'दफ़्तर में किसी को पता न चले। मैं हर शनिवार नाचती हूँ।'),
    me('And how do you get home?', 'وكيف تعودين إلى البيت؟', 'और आप घर कैसे जाती हैं?'),
    leena('Taxi. My friend with no licence always takes a taxi.', 'بسيارة أجرة. صديقتي التي بلا رخصة تفعل ذلك دائماً.', 'टैक्सी से। मेरी बिना लाइसेंस वाली सहेली भी यही करती है।'),
    arjun('{name}, before you turn: three seconds of signal, please.', '{name}، قبل أن تدور: ثلاث ثوانٍ من الإشارة من فضلك.', '{name}, घूमने से पहले: तीन सेकंड इंडिकेटर, प्लीज़।'),
    me('Down there is Sheikh Zayed Road. Two months ago I was afraid of it.', 'هناك في الأسفل شارع الشيخ زايد. قبل شهرين كان يخيفني.', 'नीचे Sheikh Zayed Road है। दो महीने पहले उससे डर लगता था।'),
    leena('And now you know its exits by name. Come, this is my song.', 'والآن تعرف مخارجه بالاسم. تعال، هذه أغنيتي.', 'और अब उसके निकास नाम से याद हैं। आइए, यह मेरा गाना है।')] },
  { id: 'studio-plan', chapter: 'car', day: 106, t: 'chat', from: 'agent', title: T('Two studios', 'استوديوهان', 'दो स्टूडियो'), goal: T('Read the offers of the agent.', 'اقرأ عروض الوسيط.', 'एजेंट के प्रस्ताव पढ़ें।'), lines: [
    agent('I looked for you. Two studios fit your salary. Deira, 3,300 a month. Jumeirah Village Circle, 4,500.', 'بحثت لك. استوديوهان يناسبان راتبك. ديرة بـ 3,300 في الشهر، وقرية جميرا الدائرية بـ 4,500.', 'आपके लिए ढूँढा है। दो स्टूडियो तनख़्वाह में बैठते हैं। Deira 3,300 महीना, Jumeirah Village Circle 4,500।'),
    me('With a permit for every wall?', 'مع تصريح لكل جدار؟', 'हर दीवार के परमिट के साथ?'),
    agent('These walls came with the building. And I send you the papers before you ask.', 'هذه الجدران من أصل المبنى. وسأرسل لك الأوراق قبل أن تسأل.', 'ये दीवारें इमारत के साथ ही बनी हैं। और काग़ज़ आपके पूछने से पहले भेज दूँगा।'),
    me('Then I drive over after work. I like this sentence.', 'إذن آتي بسيارتي بعد العمل. تعجبني هذه الجملة.', 'तो काम के बाद अपनी गाड़ी से आना होगा। यह वाक्य अच्छा लगता है।')] },
  { id: 'studio-drive', chapter: 'car', day: 107, t: 'drive', mission: 's-studio-view', pass: 0, title: T('To the viewing', 'إلى المعاينة', 'घर देखने'), goal: T('Drive to the studio in Jumeirah Village Circle.', 'قُد إلى الاستوديو في قرية جميرا الدائرية.', 'Jumeirah Village Circle के स्टूडियो तक जाएँ।'), lines: [
    arjun('In September I drove you to a viewing. Look who sits on the passenger side now.', 'في سبتمبر أوصلتك أنا إلى المعاينة. انظر من يجلس الآن في مقعد الراكب.', 'सितंबर में मैं तुम्हें घर दिखाने ले गया था। देखो, अब साथ वाली सीट पर कौन है।'),
    arjun('Early into the right lane, then nobody has to rush. Salma would nod now.', 'ادخل المسار الصحيح مبكراً، فلا يستعجل أحد. لو كانت سلمى هنا لأومأت برأسها.', 'सही लेन में पहले से आ जाओ, फिर जल्दी नहीं करनी पड़ती। सलमा होतीं तो सिर हिलातीं।'),
    arjun('Slow now, children live here. And look, a free parking space. In Karama people write songs about it.', 'ببطء الآن، هنا يسكن أطفال. وانظر، موقف فارغ. في الكرامة يكتبون عنه الأغاني.', 'अब धीरे, यहाँ बच्चे रहते हैं। और देखो, ख़ाली पार्किंग। Karama में इस पर गाने लिखे जाते हैं।')],
    retry: T('Arjun: "The studio does not run away. Once more, with a longer look in the mirror."', 'أرجون: "الاستوديو لن يهرب. مرة أخرى، ومع نظرة أطول في المرآة."', 'अर्जुन: "स्टूडियो कहीं भाग नहीं रहा। एक बार और, शीशे में ज़रा देर तक देखकर।"') },
  { id: 'studio-viewing', chapter: 'car', day: 107, t: 'scene', at: SP.jvc, room: 'studio', hour: 17.4, title: T('Four real walls', 'أربعة جدران حقيقية', 'चार असली दीवारें'), goal: T('Look at the studio and ask your questions.', 'عاين الاستوديو واطرح أسئلتك.', 'स्टूडियो देखें और सवाल पूछें।'),
    cast: pair('agent', 'clipboard', 'talk', [{ who: 'friend', pose: 'listen', right: .9, ahead: -.9, turn: 0 }]), lines: [
    agent('Your own door, your own kitchen, a parking space. And here are the papers.', 'باب لك وحدك، ومطبخ لك، وموقف سيارة. وهذه الأوراق.', 'अपना दरवाज़ा, अपनी रसोई, एक पार्किंग। और ये रहे काग़ज़।'),
    me('With open arms I touch nothing.', 'أفتح ذراعي ولا ألمس شيئاً.', 'बाँहें फैलाने पर कुछ भी हाथ नहीं आता।'),
    arjun('Now you lose your keys. Congratulations.', 'الآن ستضيع مفاتيحك. مبروك.', 'अब चाबी खोया करेगी। बधाई हो।'),
    me('How does the contract work?', 'كيف يتم العقد؟', 'कॉन्ट्रैक्ट कैसे होता है?'),
    agent('The first month and five percent of the year as a deposit. Then we register it, this is the Ejari.', 'الشهر الأول وخمسة بالمئة من إيجار السنة تأميناً. ثم نسجل العقد، وهذا هو إيجاري.', 'पहला महीना और साल का पाँच प्रतिशत डिपॉज़िट। फिर रजिस्टर करते हैं, इसे Ejari कहते हैं।'),
    agent('The studio in Deira is older, cheaper, and close to the creek. Look at the photos tonight.', 'الاستوديو في ديرة أقدم وأرخص، وقريب من الخور. انظر إلى الصور الليلة.', 'Deira वाला स्टूडियो पुराना है, सस्ता है, और क्रीक के पास है। रात को फ़ोटो देख लीजिए।'),
    arjun('Sleep on it. One last time to the sound of a baker.', 'فكّر الليلة. للمرة الأخيرة على صوت منبه الخباز.', 'रात भर सोच लो। आख़िरी बार बेकर के अलार्म के साथ।')] },
  { id: 'first-studio', chapter: 'car', day: 108, t: 'choice', from: 'agent', title: T('Your own door', 'باب لك وحدك', 'अपना दरवाज़ा'), goal: T('Choose your first studio.', 'اختر أول استوديو لك.', 'अपना पहला स्टूडियो चुनें।'),
    ask: T('Which studio do you take? The deposit of the old home comes back on the same day.', 'أي استوديو تأخذ؟ تأمين السكن القديم يعود إليك في اليوم نفسه.', 'कौन सा स्टूडियो लेना है? पुराने घर का डिपॉज़िट उसी दिन वापस मिलता है।'), options: [
    { id: 'deira', home: 'deira', money: -5280, text: T('Studio in Deira', 'استوديو في ديرة', 'Deira में स्टूडियो'), note: T('First month 3,300, deposit 1,980. Leaves more money each month.', 'الشهر الأول 3,300 والتأمين 1,980. يبقى مال أكثر كل شهر.', 'पहला महीना 3,300, डिपॉज़िट 1,980। हर महीने ज़्यादा बचत।'),
      reply: [agent('Good choice. If you stand on the chair, you see the creek.', 'اختيار جيد. إن وقفت على الكرسي رأيت الخور.', 'अच्छा चुनाव। कुर्सी पर खड़े होने से क्रीक दिखती है।'), me('Then the chair is the first thing I buy.', 'إذن الكرسي أول ما سأشتريه.', 'तो पहले कुर्सी ही ख़रीदनी है।')] },
    { id: 'jvc-studio', home: 'jvc-studio', money: -7200, text: T('Studio in Jumeirah Village Circle', 'استوديو في قرية جميرا الدائرية', 'Jumeirah Village Circle में स्टूडियो'), note: T('First month 4,500, deposit 2,700. Newer, quieter, little money left each month.', 'الشهر الأول 4,500 والتأمين 2,700. أحدث وأهدأ، ويبقى مال قليل كل شهر.', 'पहला महीना 4,500, डिपॉज़िट 2,700। नया, शांत, हर महीने बचत कम।'),
      reply: [agent('Good choice. Your car gets a parking space with a number on it.', 'اختيار جيد. لسيارتك موقف يحمل رقماً.', 'अच्छा चुनाव। गाड़ी को नंबर वाली अपनी पार्किंग मिलती है।'), me('My first address with a number for the car.', 'أول عنوان لي فيه رقم للسيارة.', 'पहला पता, जिसमें गाड़ी का भी नंबर है।')] }] },
  { id: 'studio-keys', chapter: 'car', day: 110, t: 'task', at: SP.jvc, room: 'studio', hour: 18, money: -220, title: T('Contract and Ejari', 'العقد وإيجاري', 'कॉन्ट्रैक्ट और Ejari'), goal: T('Sign the contract and take the keys.', 'وقّع العقد واستلم المفاتيح.', 'कॉन्ट्रैक्ट पर दस्तख़त करें और चाबी लें।'), cast: pair('agent', 'clipboard', 'stand'), steps: [
    step('read', 'press', T('Read the contract', 'اقرأ العقد', 'कॉन्ट्रैक्ट पढ़ें'), agent('Read first. Name, rent, deposit, and who fixes the AC.', 'اقرأ أولاً. الاسم والإيجار والتأمين ومن يصلح المكيف.', 'पहले पढ़िए। नाम, किराया, डिपॉज़िट, और AC कौन ठीक कराएगा।'), me('The owner fixes it. Page two.', 'المالك يصلحه. الصفحة الثانية.', 'मालिक ठीक कराएँगे। दूसरा पन्ना।')),
    step('sign', 'sign', T('Sign the contract', 'وقّع العقد', 'कॉन्ट्रैक्ट पर दस्तख़त करें'), agent('Then here, please. I register the Ejari today, about AED 220.', 'إذن هنا من فضلك. أسجل إيجاري اليوم، نحو 220 درهماً.', 'तो यहाँ, प्लीज़। Ejari आज ही रजिस्टर करता हूँ, लगभग 220 दिरहम।'), agent('Now this address has your name.', 'الآن هذا العنوان باسمك.', 'अब यह पता आपके नाम है।')),
    step('key', 'press', T('Take the keys', 'استلم المفاتيح', 'चाबी लें'), agent('Two keys. Most people give the second one to a friend.', 'مفتاحان. معظم الناس يعطون الثاني لصديق.', 'दो चाबियाँ। ज़्यादातर लोग दूसरी किसी दोस्त को देते हैं।'), me('I know who gets it.', 'أعرف لمن سأعطيه.', 'पता है, किसे देनी है।', 'keys'))] },
  { id: 'new-door', chapter: 'car', day: 111, t: 'chat', from: 'flatmate', title: T('Too quiet', 'هدوء زائد', 'बहुत शांति'), goal: T('Answer Joel.', 'رد على جويل.', 'जोएल को जवाब दें।'), lines: [
    joel('First night in the studio. How was it?', 'أول ليلة في الاستوديو. كيف كانت؟', 'स्टूडियो की पहली रात। कैसी रही?'),
    me('Quiet. I woke up at four and missed your alarm.', 'هادئة. صحوت في الرابعة واشتقت إلى منبهك.', 'शांत। चार बजे आँख खुली और तुम्हारे अलार्म की याद आई।'),
    joel('I recorded it for you. You are welcome.', 'سجلته لك. على الرحب والسعة.', 'मैंने रिकॉर्ड करके भेजा है। शुक्रिया की ज़रूरत नहीं।'),
    me('The lamp stands at the window. Tuesday is lemon rice, bring the others.', 'المصباح عند النافذة. الثلاثاء يوم أرز الليمون، أحضر الآخرين.', 'लैंप खिड़की के पास रखा है। मंगलवार को लेमन राइस है, बाक़ी सबको लाना।'),
    joel('We come. And we knock on the door this time.', 'سنأتي. وسنطرق الباب هذه المرة.', 'हम आएँगे। और इस बार दरवाज़ा खटखटाएँगे।')] },
  { id: 'safari-plan', chapter: 'car', day: 113, t: 'chat', from: 'friend', title: T('Friday is sand', 'الجمعة رمل', 'शुक्रवार रेत का'), goal: T('Read the plan for the desert.', 'اقرأ خطة الصحراء.', 'रेगिस्तान की योजना पढ़ें।'), lines: [
    arjun('Friday afternoon, the desert. A guide picks us up. AED 220 with dinner.', 'بعد ظهر الجمعة نذهب إلى الصحراء. يأخذنا مرشد. 220 درهماً مع العشاء.', 'शुक्रवार दोपहर बाद रेगिस्तान। गाइड लेने आएगा। खाने के साथ 220 दिरहम।'),
    me('I have a licence and a car. Do we not drive there on our own?', 'عندي رخصة وسيارة. لماذا لا نذهب وحدنا؟', 'लाइसेंस भी है, गाड़ी भी। ख़ुद क्यों नहीं चलते?'),
    arjun('To the shop, yes. Into the dunes, never alone. Sand is its own driving school.', 'إلى المتجر نعم. إلى الكثبان لا نذهب وحدنا أبداً. للرمل مدرسته الخاصة.', 'दुकान तक, हाँ। टीलों में अकेले कभी नहीं। रेत का अपना ही ड्राइविंग स्कूल है।'),
    arjun('Bring water, a jacket for the evening, and no white shoes.', 'أحضر ماءً وسترة للمساء، ولا تلبس حذاءً أبيض.', 'पानी लाना, शाम के लिए जैकेट, और सफ़ेद जूते नहीं।')] },
  { id: 'safari-edge', chapter: 'car', day: 115, t: 'scene', at: SP.desert, live: 'dune-edge', hour: 15.7, title: T('Air out of the tyres', 'هواء الإطارات', 'टायरों की हवा'), goal: T('Meet Saif at the edge of the dunes.', 'قابل سيف عند حافة الكثبان.', 'टीलों के किनारे सैफ़ से मिलें।'),
    cast: pair('guide', 'talk', 'listen', [{ who: 'friend', pose: 'listen', right: .9, ahead: -.9, turn: 0 }]), lines: [
    saif('Welcome. I am Saif. Do you hear it? First I let air out of the tyres.', 'أهلاً بكم. أنا سيف. هل تسمعون؟ أخرج الهواء من الإطارات أولاً.', 'स्वागत है। मैं सैफ़ हूँ। सुन रहे हैं? पहले टायरों से हवा निकालता हूँ।'),
    me('You do this on purpose?', 'هل تفعل ذلك عمداً؟', 'जानबूझकर?'),
    saif('A soft tyre is wide. It walks on the sand like a camel. A hard one digs a hole.', 'الإطار اللين عريض، ويمشي على الرمل كالجمل. أما القاسي فيحفر حفرة.', 'नरम टायर चौड़ा होता है। रेत पर ऊँट की तरह चलता है। सख़्त टायर गड्ढा खोदता है।'),
    me('And why does nobody go alone?', 'ولماذا لا يذهب أحد وحده؟', 'और अकेले कोई क्यों नहीं जाता?'),
    saif('One car gets stuck and waits. Two cars and a rope go home for dinner.', 'السيارة الواحدة تعلق وتنتظر. سيارتان وحبل يعودون للعشاء.', 'एक गाड़ी फँसती है और इंतज़ार करती है। दो गाड़ियाँ और एक रस्सी, खाने तक घर।'),
    saif('I drive, you look. Belts on, all the way. I check them like a grandmother.', 'أنا أقود وأنتم تنظرون. اربطوا الأحزمة طوال الطريق. أتأكد منها كما تفعل الجدات.', 'मैं चलाता हूँ, आप देखिए। बेल्ट पूरे रास्ते। दादी की तरह जाँचता हूँ।'),
    me('Exit, lane, building. Here I see none of them.', 'المخرج، المسار، المبنى. لا أرى هنا أياً منها.', 'निकास, लेन, इमारत। यहाँ तीनों में से कुछ नहीं दिखता।'),
    saif('Here it is sun, wind, and the second car.', 'هنا الشمس والريح والسيارة الثانية.', 'यहाँ सूरज, हवा, और दूसरी गाड़ी।')] },
  { id: 'safari-sunset', chapter: 'car', day: 115, t: 'scene', at: SP.desert, live: 'dune-crest', hour: 17.4, title: T('Sunset', 'الغروب', 'सूर्यास्त'), goal: T('Watch the sun go down from the high dune.', 'شاهد الغروب من أعلى الكثبان.', 'ऊँचे टीले से सूर्यास्त देखें।'),
    cast: pair('friend', 'listen', 'stand', [{ who: 'guide', pose: 'stand', right: .9, ahead: -.9, turn: 0 }]), lines: [
    arjun('My stomach is still on the last dune.', 'معدتي ما زالت على الكثيب الأخير.', 'मेरा पेट अभी पिछले टीले पर ही है।'),
    saif('Now nobody talks for one minute. It is my only rule up here.', 'الآن لا أحد يتكلم دقيقة. هذه قاعدتي الوحيدة هنا.', 'अब एक मिनट कोई नहीं बोलेगा। यहाँ ऊपर मेरा यही एक नियम है।'),
    me('I hear nothing. In Dubai I never heard nothing before.', 'لا أسمع شيئاً. لم يحدث لي ذلك في دبي من قبل.', 'कुछ सुनाई नहीं देता। दुबई में ऐसा पहली बार है।'),
    arjun('It was forty seconds.', 'كانت أربعين ثانية.', 'चालीस सेकंड हुए थे।'),
    saif('Forty is good. Most people from the city stop at ten.', 'أربعون جيدة. معظم أهل المدينة يتوقفون عند عشر.', 'चालीस अच्छा है। शहर के ज़्यादातर लोग दस पर रुक जाते हैं।')] },
  { id: 'safari-camp', chapter: 'car', day: 115, t: 'scene', at: SP.desert, live: 'camp', hour: 19.3, money: -220, title: T('Under the stars', 'تحت النجوم', 'तारों के नीचे'), goal: T('Eat dinner in the camp.', 'تناول العشاء في المخيم.', 'कैंप में खाना खाएँ।'),
    cast: [{ who: 'hero', pose: 'floor', right: .55, ahead: .25, turn: 12 }, { who: 'guide', pose: 'floortalk', right: -.55, ahead: .25, turn: -12 }, { who: 'friend', pose: 'floor', right: -1.6, ahead: .7, turn: -40 }], lines: [
    saif('Coffee first, then dinner. A guest here never has an empty cup.', 'القهوة أولاً ثم العشاء. فنجان الضيف هنا لا يبقى فارغاً.', 'पहले कॉफ़ी, फिर खाना। यहाँ मेहमान का प्याला ख़ाली नहीं रहता।'),
    arjun('The camel looked at me like Salma on day one.', 'نظر إلي الجمل كما نظرت إلي سلمى في اليوم الأول.', 'ऊँट ने मुझे वैसे ही देखा जैसे पहले दिन सलमा ने।'),
    me('How do you find the way at night?', 'كيف تجد الطريق ليلاً؟', 'रात में रास्ता कैसे मिलता है?'),
    saif('My grandfather used the stars. I use the stars and a radio.', 'كان جدي يهتدي بالنجوم. وأنا أهتدي بالنجوم وبجهاز اللاسلكي.', 'मेरे दादा तारों से रास्ता देखते थे। मैं तारों और रेडियो से।'),
    me('In my first weeks I had a wall in front of my nose. Now I have all of this.', 'في أسابيعي الأولى كان الجدار أمام أنفي. والآن أمامي كل هذا.', 'शुरू के हफ़्तों में नाक के आगे दीवार थी। अब सामने यह सब है।'),
    arjun('Take a picture for your mother. And eat, she will ask.', 'التقط صورة لأمك. وكُل، فهي ستسأل.', 'माँ के लिए फ़ोटो लो। और खाओ, वे पूछेंगी।')] },
];

const CITY: Beat[] = [
  { id: 'winter', chapter: 'city', day: 122, t: 'card', month: true, title: T('January', 'يناير', 'जनवरी'), goal: T('Go on to winter in Dubai.', 'انتقل إلى شتاء دبي.', 'दुबई की सर्दियों में चलें।'),
    text: T('January. 24 degrees, open windows, one more salary. Ma is on the plane.', 'يناير. 24 درجة، ونوافذ مفتوحة، وراتب جديد. أمك في الطائرة.', 'जनवरी। 24 डिग्री, खुली खिड़कियाँ, एक और तनख़्वाह। माँ जहाज़ में हैं।') },
  { id: 'airport-drive', chapter: 'city', day: 122, t: 'drive', mission: 'mankhool-dxb', pass: 0, title: T('To the airport', 'إلى المطار', 'एयरपोर्ट की ओर'), goal: T('Drive to Terminal 1 to pick up your mother.', 'قُد إلى المبنى 1 لاستقبال أمك.', 'माँ को लेने Terminal 1 जाएँ।'), lines: [
    arjun('Terminal 1. Follow the terminal signs early, the lanes split fast there.', 'المبنى 1. اتبع لوحات المبنى مبكراً، المسارات تتفرع هناك بسرعة.', 'Terminal 1। टर्मिनल के संकेत पहले से देखना, वहाँ लेन जल्दी बँट जाती हैं।'),
    arjun('Do not wait at the kerb. Park and go in. She said one bag. It will be four.', 'لا تنتظر عند الرصيف. أوقف السيارة وادخل. قالت حقيبة واحدة، وستكون أربعاً.', 'किनारे पर इंतज़ार मत करना। पार्क करके अंदर जाना। एक बैग कहा है, निकलेंगे चार।'),
    ma('I am in the line for passports. The line is long. Did you eat?', 'أنا في صف الجوازات. الصف طويل. هل أكلت؟', 'पासपोर्ट की लाइन में हूँ। लाइन लंबी है। कुछ खाया?'),
    me('On the road, Ma. On hands-free. See you at the exit.', 'أنا في الطريق يا أمي، والهاتف بلا يدين. نلتقي عند المخرج.', 'रास्ते में हूँ, माँ। फ़ोन हैंड्स-फ़्री पर है। बाहर मिलते हैं।'),
    ma('Then do not talk, drive.', 'إذن لا تتكلم، قُد.', 'तो बात मत करो, गाड़ी चलाओ।')],
    retry: T('Ma, on the phone: "The bags are not here yet. Drive slowly, I wait."', 'أمك على الهاتف: "الحقائب لم تصل بعد. قُد ببطء، أنا أنتظر."', 'माँ फ़ोन पर: "सामान अभी आया नहीं। आराम से आओ, मैं यहीं हूँ।"') },
  { id: 'arrivals', chapter: 'city', day: 122, t: 'scene', at: P.dxb1, hour: 17.6, title: T('Arrivals', 'القادمون', 'आगमन द्वार'), goal: T('Welcome your mother.', 'استقبل أمك.', 'माँ का स्वागत करें।'),
    cast: pair('family', 'luggage', 'wave', [extra(91, 'luggage', 2.2, 1.2, 180), extra(92, 'wave', 2.2, -1.2, 0)]), lines: [
    ma('Four months on a screen. Come here.', 'أربعة أشهر على الشاشة. أخيراً أراك أمامي.', 'चार महीने स्क्रीन पर देखा। इधर आओ।'),
    me('Four bags, Ma?', 'أربع حقائب يا أمي؟', 'चार बैग, माँ?'),
    ma('One is mine. Three are for Arjun, he likes pickle. Where is the bus?', 'واحدة لي وثلاث لأرجون، فهو يحب المخلل. أين الحافلة؟', 'एक मेरा है। तीन अर्जुन के लिए, उसे अचार पसंद है। बस कहाँ है?'),
    me('No bus. My car.', 'لا حافلة. سيارتي.', 'बस नहीं। अपनी गाड़ी है।'),
    ma('You are at the wrong door. No, wait. I am at the wrong door.', 'أنت عند الباب الخطأ. لا، أنا عند الباب الخطأ.', 'तुम ग़लत दरवाज़े पर हो। नहीं, रुको। ग़लत दरवाज़े पर तो मैं हूँ।')] },
  { id: 'ma-home', chapter: 'city', day: 122, t: 'drive', mission: 's-ma-home', pass: 0, title: T('Ma in the passenger seat', 'أمي في مقعد الراكب', 'साथ वाली सीट पर माँ'), goal: T('Drive your mother to Karama for coffee.', 'أوصل أمك إلى الكرامة لشرب القهوة.', 'माँ को कॉफ़ी के लिए Karama ले जाएँ।'), lines: [
    ma('Why is everybody on this side? Ah. I read about it.', 'لماذا الجميع في هذه الجهة؟ نعم، قرأت عن ذلك.', 'सब इस तरफ़ क्यों चल रहे हैं? अच्छा, पढ़ा था इसके बारे में।'),
    ma('You signal so early. Your father never did.', 'تستخدم الإشارة مبكراً. أبوك لم يفعل ذلك يوماً.', 'इंडिकेटर इतनी जल्दी? तुम्हारे पापा ने कभी नहीं दिया।'),
    ma('So this water is the creek. You wrote about it on your second day.', 'إذن هذا هو الخور. كتبت لي عنه في يومك الثاني.', 'तो यही क्रीक है। तुमने दूसरे दिन इसके बारे में लिखा था।'),
    ma('I was afraid for four months. Now I sit here and I am not afraid.', 'كنت قلقة أربعة أشهر. الآن أجلس هنا ولا أشعر بالقلق.', 'चार महीने डर लगा रहा। अब यहाँ बैठी हूँ और डर नहीं है।')],
    retry: T('Ma: "Stop, breathe, drink water. Then we go on. I have time for two weeks."', 'أمك: "توقف، خذ نفساً، اشرب ماءً، ثم نكمل. لدي أسبوعان."', 'माँ: "रुको, साँस लो, पानी पियो। फिर चलते हैं। मेरे पास दो हफ़्ते हैं।"') },
  { id: 'global-village', chapter: 'city', day: 127, t: 'drive', mission: 's-global-village', pass: 0, title: T('Global Village', 'القرية العالمية', 'Global Village'), goal: T('Take your mother and Arjun to Global Village.', 'خذ أمك وأرجون إلى القرية العالمية.', 'माँ और अर्जुन को Global Village ले जाएँ।'), lines: [
    arjun('It opens in the cool months only. Ma, there is a whole India pavilion.', 'تفتح في الأشهر الباردة فقط. يا خالتي، فيها جناح كامل للهند.', 'यह सिर्फ़ ठंडे महीनों में खुलता है। आंटी, इसमें पूरा इंडिया पवेलियन है।'),
    ma('I flew all this way to eat the food from home?', 'هل قطعت كل هذه المسافة لآكل طعام بلدي؟', 'इतनी दूर आकर भी घर का ही खाना खाऊँ?'),
    arjun('Brown sign, {name}. Brown is for places like this. Keep right.', 'اللوحة البنية يا {name}. البني للمعالم. ابقَ على اليمين.', 'भूरा संकेत, {name}। घूमने की जगहें भूरे पर होती हैं। दाईं ओर रहो।'),
    ma('Then first Turkey, then Yemen, then dessert.', 'إذن تركيا أولاً، ثم اليمن، ثم الحلوى.', 'तो पहले तुर्की, फिर यमन, फिर मीठा।')],
    retry: T('Ma: "Global Village waits. We drive this part again, and nobody talks."', 'أمك: "القرية العالمية تنتظر. نعيد هذا الجزء ولا أحد يتكلم."', 'माँ: "Global Village कहीं नहीं जा रहा। यह हिस्सा फिर से, और कोई बात नहीं करेगा।"') },
  { id: 'hatta-plan', chapter: 'city', day: 130, t: 'chat', from: 'friend', title: T('Mountains', 'الجبال', 'पहाड़'), goal: T('Plan the trip to Hatta.', 'خطط للرحلة إلى حتا.', 'Hatta की यात्रा की योजना बनाएँ।'), lines: [
    arjun('Saturday, six in the morning, Hatta. Mountains, a lake, no towers.', 'السبت، السادسة صباحاً، حتا. جبال وبحيرة وبلا أبراج.', 'शनिवार, सुबह छह बजे, Hatta। पहाड़, झील, कोई ऊँची इमारत नहीं।'),
    me('How far is it?', 'كم المسافة؟', 'कितना दूर है?'),
    arjun('More than 100 kilometres. I drive the desert part, you take over for the mountains.', 'أكثر من 100 كيلومتر. أقود أنا في الصحراء، والجبال لك.', '100 किलोमीटर से ज़्यादा। रेगिस्तान में मैं चलाता हूँ, पहाड़ में तुम।'),
    arjun('Long roads make you sleepy. We stop once, for karak and fuel.', 'الطرق الطويلة تجلب النعاس. نتوقف مرة للكرك والوقود.', 'लंबी सड़क पर नींद आती है। एक बार रुकेंगे, कड़क चाय और पेट्रोल के लिए।'),
    me('Ma packed food for eight people. We are three.', 'أمي أعدت طعاماً لثمانية أشخاص. نحن ثلاثة.', 'माँ ने आठ लोगों का खाना बाँध लिया है। हम तीन हैं।')] },
  { id: 'hatta-drive', chapter: 'city', day: 133, t: 'drive', mission: 's-hatta-last', pass: 0, title: T('The road to Hatta', 'الطريق إلى حتا', 'Hatta की सड़क'), goal: T('Drive the mountain part to Hatta.', 'قُد في الجزء الجبلي إلى حتا.', 'Hatta तक पहाड़ वाला हिस्सा चलाएँ।'), lines: [
    arjun('Your turn. Slow down before the bend, not in it.', 'دورك الآن. خفف السرعة قبل المنعطف لا داخله.', 'तुम्हारी बारी। मोड़ से पहले धीमे हो, मोड़ में नहीं।'),
    ma('It looks like the hills behind our town, without the trees.', 'تشبه التلال خلف مدينتنا، لكن بلا أشجار.', 'हमारे शहर के पीछे वाली पहाड़ियों जैसी हैं, बस पेड़ नहीं हैं।'),
    arjun('The limit changes near the town. Watch the signs.', 'السرعة المحددة تتغير قرب البلدة. راقب اللوحات.', 'क़स्बे के पास गति सीमा बदलती है। संकेतों पर नज़र रखना।'),
    arjun('Left at the last junction. Somebody open the lunch.', 'يساراً عند التقاطع الأخير. افتحوا الطعام.', 'आख़िरी चौराहे से बाएँ। कोई खाना खोलो।')],
    retry: T('Arjun: "The mountain does not run away. Back to the start of the bends."', 'أرجون: "الجبل باقٍ في مكانه. نعود إلى أول المنعطفات."', 'अर्जुन: "पहाड़ कहीं नहीं जाएगा। मोड़ों की शुरुआत से फिर चलते हैं।"') },
  { id: 'hatta', chapter: 'city', day: 133, t: 'scene', at: P.hatta, hour: 11.2, title: T('Lunch in Hatta', 'الغداء في حتا', 'Hatta में दोपहर का खाना'), goal: T('Eat lunch with Ma and Arjun.', 'تناول الغداء مع أمك وأرجون.', 'माँ और अर्जुन के साथ खाना खाएँ।'),
    cast: pair('family', 'talk', 'listen', [{ who: 'friend', pose: 'sit', right: 1, ahead: 0, turn: 180 }]), lines: [
    ma('Arjun, eat. You are too thin. Who cooks for you?', 'كُل يا أرجون. أنت نحيف. من يطبخ لك؟', 'अर्जुन, खाओ। बहुत दुबले हो गए हो। खाना कौन बनाता है?'),
    arjun('An app, Aunty.', 'تطبيق توصيل يا خالتي.', 'एक ऐप, आंटी।'),
    ma('On Monday I go home. I want to say one thing.', 'يوم الاثنين أعود إلى البيت. أريد أن أقول شيئاً.', 'सोमवार को मैं घर जा रही हूँ। एक बात कहनी है।'),
    ma('You came with one suitcase. Now you know the road, and people wait for you at the coffee house.', 'كانت معك حقيبة واحدة. الآن الطريق معروف لك، وهناك من ينتظرك في المقهى.', 'तुम्हारे पास बस एक सूटकेस था। अब रास्ते पता हैं, और कॉफ़ी हाउस में लोग राह देखते हैं।'),
    me('Come again in winter, Ma.', 'تعالي مرة أخرى في الشتاء يا أمي.', 'अगली सर्दी में फिर आना, माँ।'),
    ma('In winter. With five bags.', 'في الشتاء. بخمس حقائب.', 'सर्दियों में। पाँच बैग के साथ।')] },
  { id: 'raise', chapter: 'city', day: 152, t: 'scene', at: SP.office, hour: 16.8, money: 3000, month: true, title: T('Good news at work', 'أخبار جيدة في العمل', 'दफ़्तर में अच्छी ख़बर'), goal: T('Talk to Leena at the office.', 'تحدث مع لينا في المكتب.', 'दफ़्तर में लीना से बात करें।'),
    cast: pair('hr', 'talk', 'listen', [extra(21, 'phone', -2, 1.8, 180)]), lines: [
    leena('The Jebel Ali client asked for you by name. Sit down.', 'عميل جبل علي طلبك بالاسم. تفضل بالجلوس.', 'Jebel Ali वाले क्लाइंट ने आपका नाम लेकर पूछा है। बैठिए।'),
    me('Is it bad?', 'هل هناك مشكلة؟', 'कोई गड़बड़ है?'),
    leena('It is a raise. AED 10,000 a month from today, and a bonus of 3,000.', 'هي زيادة في الراتب. 10,000 درهم في الشهر من اليوم، ومكافأة قدرها 3,000.', 'तनख़्वाह बढ़ी है। आज से महीने के 10,000 दिरहम, और 3,000 का बोनस।'),
    leena('And your contract says you visit clients. Good to have a driver in the team.', 'وعقدك يشمل زيارة العملاء. جيد أن يكون في الفريق من يقود.', 'और आपके काम में क्लाइंट से मिलना भी है। टीम में कोई गाड़ी चलाने वाला हो तो अच्छा है।'),
    me('The team has eleven people and one licence.', 'في الفريق أحد عشر شخصاً ورخصة واحدة.', 'टीम में ग्यारह लोग हैं और एक लाइसेंस।'),
    leena('Yes. About this. Let us talk next week.', 'نعم. بخصوص هذا، لنتحدث الأسبوع القادم.', 'हाँ। इसी बारे में अगले हफ़्ते बात करते हैं।')] },
  { id: 'new-home', chapter: 'city', day: 154, t: 'choice', from: 'agent', title: T('The next door', 'الباب التالي', 'अगला दरवाज़ा'), goal: T('Tell the agent which home you save for.', 'أخبر الوسيط عن السكن الذي تدخر له.', 'एजेंट को बताएँ कि किस घर के लिए बचत करनी है।'),
    ask: T('I heard about the raise. Which home do you save for next?', 'سمعت عن الزيادة. لأي سكن تدخر الآن؟', 'तनख़्वाह बढ़ने की ख़बर मिली। अब किस घर के लिए बचत करनी है?'), options: [
    { id: 'stay', text: T('I like it where I am', 'أنا مرتاح في مكاني', 'जहाँ हूँ, वहीं अच्छा है'), note: T('No plan, no hurry. Your list of homes stays open.', 'بلا خطة وبلا استعجال. قائمة البيوت تبقى مفتوحة.', 'कोई योजना नहीं, कोई जल्दी नहीं। घरों की सूची खुली रहेगी।'), reply: [agent('Good neighbours are worth more than a balcony. Keep my number.', 'الجار الطيب أهم من الشرفة. احتفظ برقمي.', 'अच्छे पड़ोसी बालकनी से बढ़कर हैं। मेरा नंबर रखिए।')] },
    { id: 'plan-jvc', text: T('One bedroom in Jumeirah Village Circle', 'غرفة نوم في قرية جميرا الدائرية', 'Jumeirah Village Circle में एक बेडरूम'), note: T('6,600 a month. You need about 24,000 in the account, less your old deposit.', '6,600 في الشهر. تحتاج إلى نحو 24,000 في الحساب، ناقص تأمينك القديم.', '6,600 महीना। खाते में लगभग 24,000 चाहिए, पुराना डिपॉज़िट घटाकर।'), reply: [agent('First month, deposit, and two more months aside. Then a bad month is no problem.', 'الشهر الأول والتأمين، وشهران للاحتياط. عندها لا يخيفك شهر صعب.', 'पहला महीना, डिपॉज़िट, और दो महीने की बचत अलग। फिर मुश्किल महीना भी चल जाता है।'), agent('Every drive brings you closer. The day you have it, you move.', 'كل رحلة تقربك. يوم يكتمل المبلغ تنتقل.', 'हर ड्राइव आपको पास लाती है। जिस दिन रक़म पूरी, उस दिन नया घर।')] },
    { id: 'plan-marina', text: T('One bedroom in Dubai Marina', 'غرفة نوم في دبي مارينا', 'Dubai Marina में एक बेडरूम'), note: T('8,600 a month. You need about 31,000 in the account, less your old deposit.', '8,600 في الشهر. تحتاج إلى نحو 31,000 في الحساب، ناقص تأمينك القديم.', '8,600 महीना। खाते में लगभग 31,000 चाहिए, पुराना डिपॉज़िट घटाकर।'), reply: [agent('First month, deposit, and two more months aside. The water view is worth the patience.', 'الشهر الأول والتأمين، وشهران للاحتياط. منظر الماء يستحق الصبر.', 'पहला महीना, डिपॉज़िट, और दो महीने की बचत अलग। पानी का नज़ारा सब्र के लायक है।'), agent('Your salary is not enough for it. Your extra drives close the gap.', 'راتبك وحده لا يكفي. رحلاتك الإضافية تسد الفرق.', 'सिर्फ़ तनख़्वाह से नहीं होगा। अतिरिक्त ड्राइव से कमी पूरी होती है।')] }] },
  { id: 'leena-asks', chapter: 'city', day: 160, t: 'call', from: 'hr', title: T('Leena asks', 'لينا تسأل', 'लीना का सवाल'), goal: T('Answer Leena. She has a question.', 'أجب لينا. لديها سؤال.', 'लीना का फ़ोन उठाएँ। उन्हें कुछ पूछना है।'), lines: [
    leena('{name}, do you have a minute? The friend with the metro card. It is me.', '{name}، هل لديك دقيقة؟ الصديقة التي تركب المترو هي أنا.', '{name}, एक मिनट है? मेट्रो वाली वह सहेली मैं ही हूँ।'),
    me('I had a small suspicion.', 'كان لدي شك صغير.', 'थोड़ा शक तो था।'),
    leena('Nine years I said tomorrow. How does it work? From the start.', 'تسع سنوات وأنا أؤجل. كيف تسير الأمور؟ من البداية.', 'नौ साल से टाल रही हूँ। यह सब कैसे होता है? शुरू से बताइए।'),
    me('Take a napkin and write. Traffic file, eye test, eight lectures, theory test.', 'خذي منديلاً واكتبي. ملف مروري، فحص نظر، ثماني محاضرات، اختبار نظري.', 'नैपकिन लीजिए और लिखिए। ट्रैफ़िक फ़ाइल, आँखों की जाँच, आठ लेक्चर, थ्योरी टेस्ट।'),
    me('Then lessons, the yard, the assessment, the highway, the road test. Wear flat shoes.', 'ثم الدروس والساحة والتقييم والطريق السريع واختبار الطريق. البسي حذاءً مسطحاً.', 'फिर लेसन, यार्ड, मूल्यांकन, हाईवे, रोड टेस्ट। जूते सपाट पहनिए।'),
    leena('And if I am afraid?', 'وإن شعرت بالخوف؟', 'और अगर डर लगे?'),
    me('Then you sit next to Salma. I drive you there this afternoon.', 'ستجلسين إلى جانب سلمى. سأوصلك إليها بعد ظهر اليوم.', 'तो सलमा साथ बैठेंगी। आज दोपहर बाद वहाँ छोड़ना मेरा काम।')] },
  { id: 'full-circle', chapter: 'city', day: 160, t: 'drive', mission: 's-full-circle', pass: 0, title: T('You know the way', 'الطريق معروف لك', 'रास्ता आपको पता है'), goal: T('Drive Leena to Dunes Driving Institute.', 'أوصل لينا إلى معهد ديونز للقيادة.', 'लीना को Dunes Driving Institute ले जाएँ।'), lines: [
    leena('I went to the left door. You saw nothing.', 'ذهبت إلى الباب الأيسر. لم ترَ شيئاً.', 'मैं बाएँ दरवाज़े पर चली गई थी। आपने कुछ नहीं देखा।'),
    me('Everybody does it once.', 'الجميع يفعلها مرة.', 'एक बार सबसे होता है।'),
    leena('Why do you signal now? The lane is empty.', 'لماذا تستخدم الإشارة الآن؟ المسار فارغ.', 'अभी इंडिकेटर क्यों? लेन तो ख़ाली है।'),
    me('For the car I do not see. Three seconds, every time.', 'من أجل السيارة التي لا أراها. ثلاث ثوانٍ في كل مرة.', 'उस गाड़ी के लिए जो दिख नहीं रही। तीन सेकंड, हर बार।'),
    leena('It feels slow. And safe.', 'تبدو القيادة هادئة وآمنة.', 'धीमा लगता है। और सुरक्षित भी।')],
    retry: T('Leena: "So good drivers repeat things too? I like this. Again, please."', 'لينا: "إذن حتى من لديه خبرة يعيد؟ هذا يريحني. مرة أخرى من فضلك."', 'लीना: "यानी अनुभवी लोग भी दोहराते हैं? यह अच्छा लगा। फिर से, प्लीज़।"') },
  { id: 'handover', chapter: 'city', day: 160, t: 'scene', at: SP.school, hour: 16.4, title: T('Next learner', 'متعلمة جديدة', 'अगली विद्यार्थी'), goal: T('Bring Leena to Salma.', 'عرّف لينا على سلمى.', 'लीना को सलमा से मिलाएँ।'),
    cast: [{ who: 'hero', pose: 'talk', right: .7, ahead: 0, turn: 90 }, { who: 'hr', pose: 'listen', right: .1, ahead: .75, turn: 170 }, { who: 'instructor', pose: 'clipboard', right: -.7, ahead: 0, turn: -90 }], lines: [
    salma('{name}. You parked inside the lines. I saw it from my window.', '{name}. أوقفت السيارة داخل الخطوط. رأيت ذلك من نافذتي.', '{name}। गाड़ी लाइनों के अंदर खड़ी की। मैंने खिड़की से देखा।'),
    me('Salma, this is Leena. She starts from zero.', 'سلمى، هذه لينا. ستبدأ من البداية.', 'सलमा, ये लीना हैं। शुरू से सीखना है।'),
    salma('Zero is good. Zero has no bad habits. Flat shoes, excellent.', 'البداية جيدة، فلا عادات سيئة. وحذاء مسطح، ممتاز.', 'शुरू से अच्छा है। कोई ग़लत आदत नहीं। सपाट जूते, बहुत बढ़िया।'),
    leena('I had good advice.', 'تلقيت نصيحة جيدة.', 'सलाह अच्छी मिली थी।'),
    salma('From somebody who came to the wrong door for five lessons.', 'من شخص وقف عند الباب الخطأ خمسة دروس.', 'उनसे, जो पाँच लेसन तक ग़लत दरवाज़े पर आते रहे।'),
    me('Four. The fifth one was a joke.', 'أربعة. الخامس كان مزاحاً.', 'चार। पाँचवीं बार मज़ाक था।')] },
  { id: 'your-dubai', chapter: 'city', day: 160, t: 'chat', from: 'friend', title: T('Your Dubai', 'دبي كما تعرفها', 'आपका दुबई'), goal: T('Read the last message, then choose your own roads.', 'اقرأ الرسالة الأخيرة، ثم اختر طرقك.', 'आख़िरी संदेश पढ़ें, फिर अपने रास्ते चुनें।'), lines: [
    arjun('Leena told HR, HR is Leena, so the whole office knows. You are a teacher now.', 'لينا أخبرت المكتب كله. صرت الآن مرجعاً للجميع.', 'लीना ने पूरे दफ़्तर को बता दिया। अब सब तुमसे ही सलाह लेंगे।'),
    me('I repeat what a friend told me.', 'أكرر ما قاله لي صديق.', 'दोस्त ने जो बताया, वही दोहराया है।'),
    arjun('The map is open. Marina at night, the coast road, the whole way to Hatta. All yours.', 'الخريطة مفتوحة. المارينا ليلاً، وطريق الساحل، والطريق كله إلى حتا. كلها لك.', 'पूरा नक़्शा खुला है। रात का Marina, समुद्र वाली सड़क, Hatta तक पूरा रास्ता। सब तुम्हारा।', 'map'),
    arjun('From now on one drive is one day. After thirty the salary comes, and the rent goes.', 'من الآن كل رحلة يوم. بعد ثلاثين يأتي الراتب ويذهب الإيجار.', 'अब से एक ड्राइव एक दिन है। तीस के बाद तनख़्वाह आती है और किराया जाता है।'),
    arjun('My cousin lands on Sunday. First time here. I gave him your number.', 'ابن عمي يصل يوم الأحد لأول مرة. أعطيته رقمك.', 'मेरा कज़िन रविवार को पहली बार यहाँ आ रहा है। उसे तुम्हारा नंबर दिया है।'),
    me('Tell him: the official taxi rank. And the other door.', 'قل له: موقف الأجرة الرسمي. والباب الآخر.', 'उससे कहना: सरकारी टैक्सी की लाइन। और दूसरा दरवाज़ा।')] },
];

export const SCRIPT: Script = { chapters: CHAPTERS, beats: [...LANDING, ...WEEK, ...HOME, ...LEARNER, ...WHEEL, ...TEST, ...CAR, ...CITY] };
