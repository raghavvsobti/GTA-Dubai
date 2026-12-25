/** A short story to work on the story interface without the game: the real engine, a sample script and no 3D. Open ?story=phone&at=chat-visa&lang=ar on the workbench, with &real for the script of the game. */
import { h, render, type ComponentChildren } from 'preact';
import { useMemo, useState } from 'preact/hooks';
import { Store } from '../../core/store';
import type { GameApi, Lang, PlacePoint } from '../../game/api';
import { newStory, Story } from '../../game/story/engine';
import { LOOK, type Look, type Script, type StoryState, type Text } from '../../game/story/types';
import { SCRIPT } from '../../game/story/script';
import { Ctx, makeText, useInput, useStore, type UiCtx } from '../ctx';
import { Hud } from '../hud/Hud';
import { dict } from '../i18n';
import { mountUI } from '../index';
import { Homes, MonthNote, Out } from '../life';
import { newLife } from '../../game/life';
import { Bi } from '../parts';
import { Icon } from '../icons';
import { Scene } from '../Scene';
import { CallBar, CallScreen, CreateHero, Face, LicenceMoment, Phone, RideBar, StoryCard, StoryPlate, StoryScene, TaskScene, YardPanel } from '../story';
import { CAST } from '../story/Face';
import { nameOf } from '../story/words';

const T = (en: string, ar: string, hi: string): Text => ({ en, ar, hi });
const at: PlacePoint = { name: 'Dubai International Airport', ar: 'مطار دبي الدولي', x: 5000, y: 1000, kind: 'landmark', district: 'Al Garhoud' };
const learn = { chapter: 'learn' }, MED = { chapter: 'home', day: 32, at: { ...at, name: 'Medical centre', ar: 'المركز الطبي', hi: 'मेडिकल सेंटर', district: 'Al Karama' }, hour: 10, cast: [] };
export const SAMPLE: Script = {
  chapters: [
    { id: 'land', title: T('First day', 'اليوم الأول', 'पहला दिन'), place: T('Dubai Airport and Deira', 'مطار دبي وديرة', 'दुबई एयरपोर्ट और देरा') },
    { id: 'home', title: T('A place to live', 'مكان للسكن', 'रहने की जगह'), place: T('Karama', 'الكرامة', 'करामा') },
    { id: 'learn', title: T('Learn to drive', 'تعلّم القيادة', 'गाड़ी चलाना सीखें'), place: T('Dunes Driving Institute', 'معهد ديونز لتعليم القيادة', 'ड्यून्स ड्राइविंग इंस्टीट्यूट') },
    { id: 'own', title: T('Your own way', 'طريقك الخاص', 'अपना रास्ता'), place: T('All of Dubai', 'كل دبي', 'पूरा दुबई') },
  ],
  beats: [
    { id: 'land-scene', t: 'scene', chapter: 'land', day: 1, title: T('Arrivals', 'صالة الوصول', 'आगमन'), goal: T('Meet Arjun at the arrivals door.', 'قابل أرجون عند باب الوصول.', 'आगमन द्वार पर अर्जुन से मिलें।'), at, hour: 19, cast: [{ who: 'friend', pose: 'wave', right: 0, ahead: 2, turn: 180 }, { who: 'hero', pose: 'luggage', right: 1, ahead: 0, turn: 0 }], lines: [
      { who: 'friend', text: T('{name}! Welcome to Dubai. You look tired. Give me the big bag, the taxi stand is right outside.', '{name}! أهلًا بك في دبي. يبدو عليك التعب. أعطني الحقيبة الكبيرة، موقف سيارات الأجرة في الخارج.', '{name}! दुबई में स्वागत है। आप थके हुए लग रहे हैं। बड़ा बैग मुझे दें, टैक्सी स्टैंड बाहर ही है।') },
      { who: 'hero', text: T('Four hours of flight and one hour in the queue. It is so warm, and it is already dark.', 'أربع ساعات في الطائرة وساعة في الطابور. الجو حار جدًا والليل قد حلّ.', 'चार घंटे की उड़ान और एक घंटा लाइन में। इतनी गर्मी है, और अंधेरा भी हो चुका है।') },
      { who: 'friend', text: T('You start at Noor Freight on Monday. First we bring you to your hotel in Deira.', 'تبدأ العمل في نور فريت يوم الاثنين. أولًا نوصلك إلى فندقك في ديرة.', 'सोमवार से नूर फ्रेट में काम शुरू है। पहले हम आपको देरा के होटल पहुँचाते हैं।'), photo: 'map' },
      { who: 'hero', text: T('Thank you, Arjun.', 'شكرًا يا أرجون.', 'शुक्रिया, अर्जुन।') },
    ] },
    { id: 'ride-hotel', t: 'ride', chapter: 'land', day: 1, title: T('Taxi to the hotel', 'سيارة أجرة إلى الفندق', 'होटल तक टैक्सी'), goal: T('Take a taxi to your hotel.', 'اركب سيارة أجرة إلى فندقك.', 'टैक्सी से होटल जाएँ।'), mission: 'ride-hotel', lines: [], money: -60 },
    { id: 'chat-contract', t: 'chat', from: 'hr', chapter: 'land', day: 2, title: T('Your contract', 'عقدك', 'आपका अनुबंध'), goal: T('Read the message from Leena.', 'اقرأ رسالة لينا.', 'लीना का मैसेज पढ़ें।'), gives: 'contract', lines: [
      { who: 'hr', text: T('Good morning {name}. Here is your signed contract. We start your visa today.', 'صباح الخير {name}. هذا عقدك الموقّع. نبدأ إجراءات تأشيرتك اليوم.', 'सुप्रभात {name}। यह आपका हस्ताक्षर किया हुआ अनुबंध है। आज हम वीज़ा शुरू करते हैं।'), photo: 'contract' },
      { who: 'hero', text: T('Thank you, Leena. See you on Monday.', 'شكرًا لينا. أراكِ يوم الاثنين.', 'शुक्रिया लीना। सोमवार को मिलते हैं।') }] },
    { id: 'call-flat', t: 'call', from: 'friend', chapter: 'home', day: 4, title: T('A flat near me', 'شقة قريبة مني', 'मेरे पास एक फ़्लैट'), goal: T('Talk to Arjun about the flats.', 'تحدث مع أرجون عن الشقق.', 'फ़्लैट के बारे में अर्जुन से बात करें।'), lines: [
      { who: 'friend', text: T('I found two flats for you. One is above a tailor in Karama, five minutes from my place.', 'وجدت لك شقتين. واحدة فوق محل خياطة في الكرامة، على بعد خمس دقائق مني.', 'मुझे आपके लिए दो फ़्लैट मिले हैं। एक करामा में दर्ज़ी की दुकान के ऊपर है, मेरे घर से पाँच मिनट दूर।') },
      { who: 'hero', text: T('And the other one?', 'والأخرى؟', 'और दूसरा?') }, { who: 'friend', text: T('In Jumeirah Lakes Towers. Bigger, but the rent is higher. I send you both.', 'في أبراج بحيرات الجميرا. أكبر، لكن الإيجار أعلى. سأرسل لك الاثنتين.', 'जुमेराह लेक्स टावर्स में। बड़ा है, लेकिन किराया ज़्यादा है। मैं दोनों भेजता हूँ।') }] },
    { id: 'choose-home', t: 'choice', from: 'friend', chapter: 'home', day: 4, title: T('Two flats', 'شقتان', 'दो फ़्लैट'), goal: T('Choose your first home.', 'اختر منزلك الأول.', 'अपना पहला घर चुनें।'), ask: T('Which one do you take?', 'أي شقة تختار؟', 'आप कौन सा लेंगे?'), options: [
      { id: 'karama', text: T('Karama studio', 'استوديو في الكرامة', 'करामा का स्टूडियो'), note: T('Close to Arjun and the metro.', 'قريب من أرجون والمترو.', 'अर्जुन और मेट्रो के पास।'), money: -9000, home: 'karama', reply: [{ who: 'friend', text: T('Good choice. Now we are neighbours. Dinner is on me.', 'اختيار جيد. صرنا جيرانًا. العشاء على حسابي.', 'अच्छा चुनाव। अब हम पड़ोसी हैं। खाना मेरी तरफ़ से।'), photo: 'keys' }] },
      { id: 'jlt', text: T('Lake view flat', 'شقة تطل على البحيرة', 'झील वाला फ़्लैट'), note: T('Two rooms, long way to work.', 'غرفتان، والعمل بعيد.', 'दो कमरे, काम दूर।'), money: -26000, home: 'jlt' }] },
    { id: 'card-month', t: 'card', chapter: 'home', day: 32, title: T('One month later', 'بعد شهر', 'एक महीने बाद'), goal: T('Continue.', 'تابع.', 'जारी रखें।'), text: T('One month later', 'بعد شهر واحد', 'एक महीने बाद') },
    { id: 'medical', t: 'task', room: 'medical-hall', ...MED, title: T('Medical test', 'الفحص الطبي', 'मेडिकल टेस्ट'), goal: T('Do the medical test for your visa.', 'أجرِ الفحص الطبي لتأشيرتك.', 'वीज़ा के लिए मेडिकल टेस्ट कराएँ।'), steps: [
      { id: 'ticket', do: 'press', text: T('Take a ticket', 'خذ تذكرة', 'टिकट लें'), say: { who: 'clerk', text: T('Good morning. Take a ticket and sit down, please. It goes fast today.', 'صباح الخير. خذ تذكرة وتفضل بالجلوس. الدور سريع اليوم.', 'सुप्रभात। टिकट लें और बैठ जाएँ। आज काम जल्दी हो रहा है।') }, after: { who: 'clerk', text: T('Number forty two. Room three, please.', 'الرقم اثنان وأربعون. الغرفة الثالثة من فضلك.', 'नंबर बयालीस। कमरा तीन में जाएँ।') } },
      { id: 'xray', do: 'hold', sec: 3, text: T('Hold your breath', 'احبس نفسك', 'साँस रोकें'), say: { who: 'clerk', text: T('Stand close to the plate. Breathe in, and hold it until I say stop.', 'قف قريباً من اللوحة. خذ نفساً واحبسه حتى أقول لك توقف.', 'प्लेट के पास खड़े हों। साँस लें, और मेरे कहने तक रोकें।') }, after: { who: 'clerk', text: T('Breathe out. That was all.', 'أخرج النفس. انتهينا.', 'साँस छोड़ें। बस हो गया।') } }] },
    { id: 'result-medical', t: 'chat', from: 'system', chapter: 'home', day: 32, title: T('Test result', 'نتيجة الفحص', 'टेस्ट का नतीजा'), goal: T('Read your result.', 'اقرأ نتيجتك.', 'अपना नतीजा पढ़ें।'), lines: [{ who: 'system', text: T('Medical fitness: fit.', 'اللياقة الطبية: لائق.', 'मेडिकल फ़िटनेस: फ़िट।') }] },
    { id: 'biometrics', t: 'task', room: 'id-counter', ...MED, title: T('Fingerprints and photo', 'البصمات والصورة', 'उँगलियों के निशान और फ़ोटो'), goal: T('Give your fingerprints for the Emirates ID.', 'سجّل بصماتك للهوية الإماراتية.', 'एमिरेट्स आईडी के लिए उँगलियों के निशान दें।'), steps: [
      { id: 'fingers', do: 'fingers', text: T('Put four fingers on the glass', 'ضع أربع أصابع على الزجاج', 'चार उँगलियाँ काँच पर रखें'), say: { who: 'clerk', text: T('Your right hand first. Four fingers together, flat on the glass.', 'اليد اليمنى أولاً. أربع أصابع معاً، مسطحة على الزجاج.', 'पहले दायाँ हाथ। चारों उँगलियाँ एक साथ, काँच पर सीधी।') } },
      { id: 'photo', do: 'look', text: T('Take the photo', 'التقط الصورة', 'फ़ोटो लें'), say: { who: 'clerk', text: T('Now the photo. Look here, please.', 'الآن الصورة. انظر إلى هنا من فضلك.', 'अब फ़ोटो। यहाँ देखें।') } },
      { id: 'sign', do: 'sign', text: T('Sign the form', 'وقّع الاستمارة', 'फ़ॉर्म पर साइन करें'), say: { who: 'clerk', text: T('One signature, and we are done.', 'توقيع واحد وننتهي.', 'एक साइन, और काम पूरा।') } }] },
    { id: 'chat-visa', t: 'chat', from: 'hr', chapter: 'home', day: 32, title: T('Your visa', 'تأشيرتك', 'आपका वीज़ा'), goal: T('Read the news about your visa.', 'اقرأ خبر تأشيرتك.', 'अपने वीज़ा की ख़बर पढ़ें।'), gives: 'visa', money: 4000, lines: [
      { who: 'hr', text: T('Good news, {name}. Your residence visa is ready.', 'خبر سار {name}. تأشيرة إقامتك جاهزة.', 'अच्छी ख़बर, {name}। आपका रेज़िडेंस वीज़ा तैयार है।'), photo: 'visa' }, { who: 'hr', text: T('Your salary is in your account too.', 'وراتبك في حسابك أيضًا.', 'आपका वेतन भी खाते में आ गया है।') },
      { who: 'hero', text: T('This is the best message of the month.', 'هذه أفضل رسالة في الشهر.', 'यह इस महीने का सबसे अच्छा मैसेज है।') }, { who: 'hr', text: T('Your Emirates ID follows this week.', 'تصل هويتك الإماراتية هذا الأسبوع.', 'आपकी एमिरेट्स आईडी इसी हफ़्ते आएगी।') }] },
    { id: 'sms-eid', t: 'chat', from: 'system', chapter: 'home', day: 34, title: T('Your ID', 'هويتك', 'आपकी आईडी'), goal: T('Pick up your Emirates ID.', 'استلم هويتك الإماراتية.', 'अपनी एमिरेट्स आईडी लें।'), gives: 'eid', lines: [{ who: 'system', text: T('Your Emirates ID is ready for collection.', 'هويتك الإماراتية جاهزة للاستلام.', 'आपकी एमिरेट्स आईडी लेने के लिए तैयार है।'), photo: 'eid' }] },
    { id: 'file-open', t: 'chat', from: 'instructor', ...learn, day: 36, title: T('Your file', 'ملفك', 'आपकी फ़ाइल'), goal: T('Open your file at the institute.', 'افتح ملفك في المعهد.', 'संस्थान में अपनी फ़ाइल खोलें।'), money: -2800, lines: [{ who: 'instructor', text: T('Welcome to Dunes. Your file is open. I am your instructor.', 'أهلًا بك في ديونز. ملفك مفتوح. أنا مدرّبتك.', 'ड्यून्स में स्वागत है। आपकी फ़ाइल खुल गई है। मैं आपकी प्रशिक्षक हूँ।') }] },
    { id: 'eye-test', t: 'chat', from: 'clerk', ...learn, day: 36, title: T('Eye test', 'فحص النظر', 'आँखों की जाँच'), goal: T('Do the eye test.', 'أجرِ فحص النظر.', 'आँखों की जाँच कराएँ।'), lines: [{ who: 'clerk', text: T('Your eye test is fine.', 'فحص نظرك سليم.', 'आपकी आँखों की जाँच ठीक है।'), photo: 'eye' }] },
    { id: 'lecture-1', t: 'theory', kind: 'practice', ...learn, day: 38, title: T('Lectures', 'المحاضرات', 'लेक्चर'), goal: T('Practise the theory questions.', 'تدرّب على أسئلة النظري.', 'थ्योरी के सवालों का अभ्यास करें।') },
    { id: 'theory-test', t: 'theory', kind: 'test', gives: 'learner', ...learn, day: 41, title: T('Theory test', 'الاختبار النظري', 'थ्योरी टेस्ट'), goal: T('Pass the theory test.', 'اجتز الاختبار النظري.', 'थ्योरी टेस्ट पास करें।') },
    { id: 'lesson-1', t: 'drive', mission: 'l-lanes', pass: 0, ...learn, day: 43, title: T('First lesson', 'الدرس الأول', 'पहला पाठ'), goal: T('Drive your first lesson with Ms. Salma.', 'قُد درسك الأول مع الأستاذة سلمى.', 'सुश्री सलमा के साथ पहला पाठ चलाएँ।'), lines: [{ who: 'instructor', text: T('Slow down before the crossing. A person waits on the left side, so we stop and let them walk first.', 'خفف السرعة قبل المعبر. شخص ينتظر على اليسار، لذلك نتوقف ونتركه يعبر أولًا.', 'क्रॉसिंग से पहले धीमे हों। बाईं तरफ़ एक व्यक्ति खड़ा है, इसलिए हम रुकते हैं और उन्हें पहले जाने देते हैं।') }] },
    { id: 'yard-test', t: 'yard', tasks: ['parallel', 'garage', 'angle', 'hill', 'brake'], test: true, ...learn, day: 50, title: T('Yard test', 'اختبار الساحة', 'यार्ड टेस्ट'), goal: T('Pass all five yard tasks.', 'اجتز مهام الساحة الخمس.', 'यार्ड के पाँचों काम पास करें।') },
    { id: 'road-test', t: 'drive', mission: 'karama-burj', pass: 75, exam: 'road', gives: 'licence', money: -200, ...learn, day: 56, title: T('Road test', 'اختبار الطريق', 'रोड टेस्ट'), goal: T('Pass the road test with Mr. Yousuf.', 'اجتز اختبار الطريق مع السيد يوسف.', 'श्री यूसुफ़ के साथ रोड टेस्ट पास करें।'), retry: T('You changed lanes without a signal. Mr. Yousuf gives you a new date.', 'غيّرت المسار دون إشارة. السيد يوسف يعطيك موعدًا جديدًا.', 'आपने बिना इंडिकेटर लेन बदली। श्री यूसुफ़ आपको नई तारीख़ देते हैं।') },
    { id: 'chat-car', t: 'chat', from: 'friend', chapter: 'own', day: 57, title: T('Your first car', 'سيارتك الأولى', 'आपकी पहली गाड़ी'), goal: T('Read what Arjun found for you.', 'اقرأ ما وجده أرجون لك.', 'देखें अर्जुन को क्या मिला।'), gives: 'car', lines: [{ who: 'friend', text: T('A small car, one owner, fair price.', 'سيارة صغيرة، مالك واحد، وسعر مناسب.', 'छोटी गाड़ी, एक मालिक, सही दाम।'), photo: 'car' }] },
  ],
};

/** The state of a player who waits at one beat, with everything before it done. */
export function stateAt(beat: string, look: Look = LOOK, script = SAMPLE): StoryState {
  const s = newStory(script, look), n = Math.max(0, script.beats.findIndex(b => b.id === beat)), b = script.beats[n]; s.beat = beat && b.id;
  script.beats.slice(0, beat ? n : undefined).forEach((x, i) => { s.done[x.id] = new Date(Date.UTC(2026, 11, 1, 9, i)).toISOString(); if (x.t === 'choice') s.choices[x.id] = x.options[0].id; if (x.gives === 'learner') { s.licence = 'learner'; s.tests.theory = { tries: 2, best: 89, passed: true }; } if (x.id === 'lesson-1') s.lessons = { km: 38, min: 170 }; });
  if (beat && (b.t === 'chat' || b.t === 'choice')) s.unread = [b.id]; return s;
}
/** The engine with a save in memory. */
export function sampleStory(beat = 'land-scene', look?: Look, script = SAMPLE) { let s: StoryState | null = stateAt(beat, look, script); const story = new Story(script, { load: () => s, save: n => { s = n; }, show: () => {}, drive: async () => {} }); return story; }

/** One part of the story interface on its own. */
export async function mountStory(root: HTMLElement, api: GameApi, q: URLSearchParams, world?: HTMLElement | null) {
  if (world) render(h(Scene, { dashes: 0 }), world);
  root.classList.add('dd'); const part = q.get('story')!, script = q.has('real') ? SCRIPT : SAMPLE, story = sampleStory(q.get('at') ?? script.beats[0].id, undefined, script), name = q.get('name') ?? 'Meera'; if (q.has('failed')) { story.failed = true; story.refresh(); }
  if (q.has('play')) await story.play(); if (q.has('answer')) story.answer(); for (let i = +(q.get('line') ?? 0); i > 0; i--) story.next(); if (q.has('pick')) story.choose(q.get('pick')!);
  api.profile.set({ ...api.profile.value, name, ...(q.has('home') ? { home: null, properties: q.has('own') ? ['deira', 'marina'] : [], money: +(q.get('money') ?? 14200), life: { ...newLife(), home: q.get('home')!, deposit: 780, out: { safari: 2 }, seen: { safari: 0 } } } : {}) }); Object.assign(window, { story });
  // The whole interface with this story in it: ?story=app&at=lesson-lanes&real&screen=driving&talkreal&screen=driving&talk, plus &ring for a ringing call
  if (part === 'app') {
    const st = story.view.value.state; Object.assign(api, { story, licensed: () => story.licence === 'full', skipScene() {} }); api.profile.patch({ story: st, ...(story.licence === 'full' ? {} : { cars: [], history: [], commutes: [], level: 1, xp: 0, money: 8200 }) });
    const to = (q.get('screen') ?? 'menu') as Parameters<GameApi['go']>[0]; mountUI(root, api); api.screen.set(to); if (to !== 'driving') return; (api as unknown as { drive(on: boolean): void }).drive(true); const b = story.beat, l = b && 'lines' in b ? b.lines?.[+(q.get('talk') || 0)] : null, r = b?.t === 'ride';
    Object.assign(api.hud, { ride: r, ...(b?.t === 'yard' ? { nav: null, yard: { task: 'parallel', title: { en: 'Parallel parking', ar: 'الوقوف الموازي', hi: 'पैरेलल पार्किंग' }[api.settings.value.lang], text: { en: 'Drive past the free bay and stop beside the front car. Then reverse in.', ar: 'تجاوز الموقف الفارغ وتوقف بجانب السيارة الأمامية. ثم ارجع إلى الخلف.', hi: 'ख़ाली जगह से आगे जाकर अगली गाड़ी के पास रुकें। फिर पीछे जाकर पार्क करें।' }[api.settings.value.lang], tries: 0, score: 92, test: b.test, at: 2, of: 5, left: 24 } } : {}) });
    if (l && q.has('talk')) story.view.set({ ...story.view.value, call: { from: l.who, ringing: q.has('ring'), line: q.has('ring') ? null : l } }); return;
  }
  const Bench = () => {
    const settings = useStore(api.settings), input = useInput(settings.input), view = useStore(story.view), [look, setLook] = useState<Look>(LOOK), [free, setFree] = useState({ x: 0, y: 0, w: 1, h: 1 }), { lang } = settings; document.documentElement.lang = lang; document.documentElement.style.setProperty('--text-scale', String(settings.textScale));
    Object.assign(root, { dir: dict(lang).dir, lang }); Object.assign(root.dataset, { contrast: String(settings.highContrast), still: String(settings.reduceMotion), large: String(settings.textScale > 1.1), screen: part });
    const ui = useMemo<UiCtx>(() => ({ api, settings, input, tab: '', ...makeText(lang as Lang, api), toast: console.info, watch() {}, open() {}, back() {} }), [settings, input]), log = (x: string) => () => { console.info(x); root.dataset.last = x; };
    const phone = { view, script, name, onPlay: () => void story.play(), onNext: () => story.next(), onChoose: (o: string) => story.choose(o), onRead: (b: string) => story.read(b), onClose: log('close'), onAnswer: () => story.answer(), onHangUp: () => story.hangUp() }, line = SAMPLE.beats.find(b => b.id === 'lesson-1')! as Extract<Script['beats'][number], { t: 'drive' }>;
    const parts: Record<string, () => ComponentChildren> = {
      task: () => h(TaskScene, { view, name, onAct: x => story.act(x), onNext: () => story.next(), onSkipScene: () => story.skipScene() }), homes: () => h(Homes, {}), out: () => h(Out, {}),
      month: () => h(MonthNote, { note: { n: 3, wage: 8500, rent: 4500, food: 2600, rest: 1400, balance: 12750, ...(q.has('late') ? { rest: -900, wage: 6200, late: true, balance: 0 } : {}), ...(q.has('down') ? { movedTo: T('Partition', 'غرفة مقسّمة', 'पार्टीशन') } : {}) }, onClose: log('close') }),
      scene: () => h(StoryScene, { view, name, onNext: () => story.next(), onSkipScene: log('skip') }), card: () => view.beat?.t === 'card' && h(StoryCard, { beat: view.beat, onNext: log('next') }), phone: () => h(Phone, phone),
      call: () => h(CallScreen, { who: 'friend', ringing: q.has('ring'), line: q.has('ring') ? null : (SAMPLE.beats[3] as { lines: typeof line.lines }).lines![0], name, onAnswer: log('answer'), onHangUp: log('hang'), onNext: log('next') }),
      callbar: () => [h(Hud, {}), h(CallBar, { who: q.has('friend') ? 'friend' : 'instructor', ringing: q.has('ring'), line: line.lines![0], name, onAnswer: log('answer'), onHangUp: log('hang') })], ride: () => [h(Hud, {}), h(RideBar, { onSkip: log('skip') })],
      yard: () => [h(Hud, {}), h(YardPanel, { yard: { task: 'parallel', title: { en: 'Parallel parking', ar: 'الوقوف الموازي', hi: 'पैरेलल पार्किंग' }[lang], text: { en: 'Stop inside the lines, close to the kerb.', ar: 'توقف داخل الخطوط بالقرب من الرصيف.', hi: 'लाइनों के अंदर, किनारे के पास रुकें।' }[lang], tries: 0, score: 92, test: q.has('test'), at: 2, of: 5, left: 74 } })],
      plate: () => h('main', { class: 'gantry' }, h('div', { class: 'gantry-beam' }), h('div', { class: 'gantry-signs' }, h('nav', { class: 'sign hang gantry-sign' }, (['m_map', 'm_free', 'm_missions', 'm_commute', 'm_school'] as const).map(k => h('button', { class: 'dest' }, h(Icon, { n: 'pin', size: 22 }), h(Bi, { k })))), h(StoryPlate, { view, onPlay: log('play'), onPhone: log('phone') }))),
      hero: () => [h('div', { id: 'free', style: { position: 'absolute', left: `${free.x * 100}%`, top: `${free.y * 100}%`, width: `${free.w * 100}%`, height: `${free.h * 100}%`, display: 'grid', placeItems: 'center' } }, h(Face, { who: 'hero', look, size: 12 })), h(CreateHero, { look, name, onChange: setLook, onDone: log('done'), onFree: setFree })],
      licence: () => h(LicenceMoment, { name, look, day: 56, onDone: log('done') }),
      faces: () => h('main', { style: { background: '#e7ebe6', position: 'absolute', inset: 0, padding: '1rem', display: 'flex', flexWrap: 'wrap', gap: '1rem', alignContent: 'start', overflow: 'auto' } }, [...Object.keys(CAST), 'system', 'hero'].map(who => h('div', { style: { display: 'grid', justifyItems: 'center' } }, h(Face, { who: who as 'friend', size: 9 }), h('small', {}, nameOf(who as 'friend', lang)))), [0, 1, 2, 3, 4, 5].flatMap(i => (['a', 'b'] as const).map(body => h(Face, { who: 'hero', size: 9, look: { body, skin: i, hair: i, hairColour: i % 4, beard: body === 'a' ? i % 3 : 0, outfit: i, colour: (i + 1) % 6, glasses: i === 2 } as Look })))),
    };
    return h(Ctx.Provider, { value: ui }, parts[part]?.());
  };
  render(h(Bench, {}), root);
}
