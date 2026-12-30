import type { Lang } from '../../game/api';
import type { Text, Who } from '../../game/story/types';

const T = (en: string, ar: string, hi: string): Text => ({ en, ar, hi });

const WORDS = {
  step_of: T('Step {n} of {of}', 'الخطوة {n} من {of}', 'कदम {n}, कुल {of}'),
  hold_how: T('Press and hold, or press once.', 'اضغط مع الاستمرار، أو اضغط مرة واحدة.', 'दबाकर रखें, या एक बार दबाएँ।'), hold_on: T('Good. Stay like this.', 'جيد. ابقَ هكذا.', 'अच्छा। ऐसे ही रहें।'), hold_rest: T('Take your time. Press again to go on.', 'خذ وقتك. اضغط مرة أخرى للمتابعة.', 'आराम से। आगे बढ़ने के लिए फिर दबाएँ।'),
  fin_how: T('Put four fingers on the glass, or use the button.', 'ضع أربع أصابع على الزجاج، أو استخدم الزر.', 'चार उँगलियाँ काँच पर रखें, या बटन दबाएँ।'), fin_n: T('Fingers on the glass: {n} of 4', 'الأصابع على الزجاج: {n} من 4', 'काँच पर उँगलियाँ: 4 में से {n}'), fin_check: T('The glass reads your prints.', 'يقرأ الجهاز بصماتك.', 'मशीन आपके निशान पढ़ रही है।'),
  fin_now: T('Now the thumb.', 'الآن الإبهام.', 'अब अँगूठा।'), fin_thumb: T('Put the thumb down', 'ضع الإبهام', 'अँगूठा रखें'),
  look_how: T('Look at the camera and hold still.', 'انظر إلى الكاميرا ولا تتحرك.', 'कैमरे की ओर देखें और स्थिर रहें।'), look_now: T('Hold still', 'لا تتحرك', 'स्थिर रहें'), look_done: T('The photo is good.', 'الصورة جيدة.', 'फ़ोटो अच्छी है।'),
  sign_how: T('Sign on the line, or use the button.', 'وقّع على الخط، أو استخدم الزر.', 'लाइन पर साइन करें, या बटन दबाएँ।'), sign_clear: T('Clear', 'مسح', 'मिटाएँ'), sign_here: T('Signature', 'التوقيع', 'हस्ताक्षर'), sign_take: T('Hand it over', 'سلّم الورقة', 'काग़ज़ दें'),
  bag_yours: T('Got it', 'أمسكتها', 'मिल गया'),
  look_at: T('Look at thing {n} of {of}', 'انظر إلى الشيء {n} من {of}', 'चीज़ {n} देखें, कुल {of}'), look_next: T('Next thing, {n} of {of} seen', 'الشيء التالي، رأيت {n} من {of}', 'अगली चीज़, {of} में से {n} देखी'),
  pour_how: T('Hold for three seconds. No clock. Count.', 'اضغط ثلاث ثوانٍ. بلا ساعة. عُدّ.', 'तीन सेकंड दबाएँ। घड़ी नहीं है। गिनें।'), pour_right: T('{n} seconds. The foam stands. Perfect.', '{n} ثانية. الرغوة واقفة. مثالي.', '{n} सेकंड। झाग खड़ा है। एकदम सही।'), pour_short: T('{n} seconds. Half a cup, half a friend.', '{n} ثانية. نصف كوب، نصف صديق.', '{n} सेकंड। आधा कप, आधा दोस्त।'), pour_long: T('{n} seconds. The table drinks too.', '{n} ثانية. الطاولة تشرب أيضاً.', '{n} सेकंड। मेज़ भी पी रही है।'), pour_enough: T('{n} seconds. Drinkable. Next time you count aloud.', '{n} ثانية. يمكن شربه. عُدّ بصوت عالٍ في المرة القادمة.', '{n} सेकंड। चल जाएगा। अगली बार ज़ोर से गिनना।'),
  rock_how: T('Rock the tray: drag from side to side, or press in rhythm.', 'هزّ الصينية: اسحب يميناً ويساراً، أو اضغط بإيقاع.', 'ट्रे हिलाएँ: दाएँ-बाएँ खींचें, या लय में दबाएँ।'), hang_up_pic: T('Hang it up to dry', 'علّقها لتجف', 'सूखने के लिए टाँगें'),
  line_how: T('Drag the city under the old picture.', 'اسحب المدينة تحت الصورة القديمة.', 'शहर को पुरानी तस्वीर के नीचे खींचें।'), line_now: T('Now! Take the picture.', 'الآن! التقط الصورة.', 'अब! तस्वीर लें।'), line_free: T('Pull the line through the years.', 'اسحب الخط عبر السنين.', 'रेखा को सालों के पार खींचें।'),
  line_help: T('Help me', 'ساعدني', 'मदद'), then_now: T('Between 1994 and today', 'بين 1994 واليوم', '1994 और आज के बीच'), made_for_game: T('Picture made for the game', 'صورة صُنعت للعبة', 'गेम के लिए बनाई गई तस्वीर'),
  menu_karak: T('Karak', 'كرك', 'कड़क'), menu_plain: T('No sugar', 'بلا سكر', 'बिना चीनी'), menu_toast: T('Toast', 'توست', 'टोस्ट'), guest_of: T('Guest {n} of {of}', 'الضيف {n} من {of}', 'मेहमान {n}, कुल {of}'), serve_wrong: T('Wrong hand. The guest shakes the head.', 'ليس هذا. الضيف يهز رأسه.', 'यह नहीं। मेहमान सिर हिलाता है।'), serve_ok: T('Thank you! Keep the change.', 'شكراً! احتفظ بالباقي.', 'शुक्रिया! छुट्टे रखो।'),
  album: T('Album', 'الألبوم', 'ऐल्बम'), album_n: T('{n} of 12 pictures found', '{n} من 12 صورة', '12 में से {n} तस्वीरें मिलीं'), album_empty: T('Not found yet', 'لم توجد بعد', 'अभी नहीं मिली'),
  papers: T('Your papers', 'أوراقك', 'आपके काग़ज़'), p_contract: T('Work contract', 'عقد العمل', 'नौकरी का अनुबंध'), p_medical: T('Medical test', 'الفحص الطبي', 'मेडिकल टेस्ट'), p_result: T('Test result', 'نتيجة الفحص', 'टेस्ट का नतीजा'), p_prints: T('Fingerprints and photo', 'البصمات والصورة', 'उँगलियों के निशान और फ़ोटो'), p_visa: T('Residence visa', 'تأشيرة الإقامة', 'रेज़िडेंस वीज़ा'), p_eid: T('Emirates ID', 'الهوية الإماراتية', 'एमिरेट्स आईडी'),
  day: T('Day {n}', 'اليوم {n}', 'दिन {n}'),
  you: T('You', 'أنت', 'आप'),
  next: T('Next', 'التالي', 'आगे'),
  cont: T('Continue', 'متابعة', 'जारी रखें'),
  close: T('Close', 'إغلاق', 'बंद करें'),
  back: T('Back', 'رجوع', 'वापस'),
  seat: T('Change view', 'غيّر زاوية الرؤية', 'नज़ारा बदलें'),
  skip: T('Skip', 'تخطي', 'छोड़ें'), skip_scene: T('Skip the scene', 'تخطي المشهد', 'दृश्य छोड़ें'),
  run: T('Hold to go faster', 'اضغط مطوّلاً للتسريع', 'तेज़ी से बढ़ने के लिए दबाए रखें'), won_car: T('Your own car', 'سيارتك الخاصة', 'आपकी अपनी कार'), won_next: T('Next', 'التالي', 'आगे'),
  log: T('Past lines', 'الجمل السابقة', 'पिछली बातें'),
  line_of: T('Line {n} of {of}', 'الجملة {n} من {of}', 'बात {n}, कुल {of}'),
  goal: T('Your next step', 'خطوتك التالية', 'आपका अगला कदम'),
  phone: T('Phone', 'الهاتف', 'फ़ोन'),
  close_phone: T('Close phone', 'إغلاق الهاتف', 'फ़ोन बंद करें'),
  apps: T('Apps', 'التطبيقات', 'ऐप'),
  unread: T('Unread messages: {n}', 'رسائل غير مقروءة: {n}', 'बिना पढ़े मैसेज: {n}'),
  story_over: T('The story is complete. All roads of Dubai are open to you.', 'اكتملت القصة. كل طرق دبي مفتوحة لك.', 'कहानी पूरी हुई। दुबई की सभी सड़कें आपके लिए खुली हैं।'),
  progress: T('Story progress', 'تقدّم القصة', 'कहानी की प्रगति'),
  hero_turn: T('Drag to turn', 'اسحب للتدوير', 'घुमाने के लिए खींचें'),
  for_family: T('{m} for your family', '{m} لعائلتك', 'परिवार के लिए {m}'),
  costs: T('Costs {m}', 'التكلفة {m}', 'खर्च {m}'),
  pays: T('You receive {m}', 'ستحصل على {m}', 'आपको {m} मिलेंगे'),
  pay: T('You pay {m}', 'ستدفع {m}', 'आप {m} देंगे'),
  new_home: T('Your new home', 'منزلك الجديد', 'आपका नया घर'),
  failed: T('This try did not count. Take a break, then go again.', 'هذه المحاولة لم تُحتسب. خذ استراحة ثم حاول من جديد.', 'यह कोशिश नहीं गिनी गई। थोड़ा रुकें, फिर शुरू करें।'),
  again: T('Try again', 'محاولة جديدة', 'फिर कोशिश करें'),

  go_card: T('Continue', 'متابعة', 'जारी रखें'), go_scene: T('Go there', 'الذهاب إلى هناك', 'वहाँ जाएँ'), go_task: T('Go there', 'الذهاب إلى هناك', 'वहाँ जाएँ'), go_call: T('Call back', 'معاودة الاتصال', 'वापस कॉल करें'), go_chat: T('Read message', 'قراءة الرسالة', 'मैसेज पढ़ें'),
  go_choice: T('Choose', 'الاختيار', 'चुनें'), go_ride: T('Get in the car', 'ركوب السيارة', 'गाड़ी में बैठें'), go_drive: T('Start driving', 'بدء القيادة', 'गाड़ी चलाएँ'), go_exam: T('Start road test', 'بدء اختبار الطريق', 'रोड टेस्ट शुरू करें'),
  go_practice: T('Practise theory', 'التدرب على النظري', 'थ्योरी का अभ्यास करें'), go_theory: T('Start theory test', 'بدء الاختبار النظري', 'थ्योरी टेस्ट शुरू करें'), go_yard: T('Practise in the yard', 'التدرب في الساحة', 'यार्ड में अभ्यास करें'), go_yardtest: T('Start yard test', 'بدء اختبار الساحة', 'यार्ड टेस्ट शुरू करें'),

  messages: T('Messages', 'الرسائل', 'मैसेज'), calls: T('Calls', 'المكالمات', 'कॉल'), documents: T('Documents', 'المستندات', 'दस्तावेज़'), todo: T('To do', 'المهام', 'काम'),
  no_messages: T('No messages yet. Arjun writes to you soon.', 'لا توجد رسائل بعد. سيكتب لك أرجون قريبًا.', 'अभी कोई मैसेज नहीं है। अर्जुन जल्द लिखेंगे।'),
  no_calls: T('No calls yet. Arjun calls you soon.', 'لا توجد مكالمات بعد. سيتصل بك أرجون قريبًا.', 'अभी कोई कॉल नहीं है। अर्जुन जल्द कॉल करेंगे।'),
  new_message: T('New message', 'رسالة جديدة', 'नया मैसेज'),
  wants_call: T('Wants to talk to you', 'مكالمة بانتظارك', 'आपसे बात करनी है'),
  typing: T('{who} is typing', '{who}: جارٍ الكتابة', '{who} की ओर से मैसेज आ रहा है'),
  send: T('Send', 'إرسال', 'भेजें'),
  skip_wait: T('Show next message', 'عرض الرسالة التالية', 'अगला मैसेज दिखाएँ'),
  your_answer: T('Your answer', 'إجابتك', 'आपका जवाब'),
  chat_with: T('Chat with {who}', 'محادثة مع {who}', '{who} से चैट'),
  call_with: T('Call with {who}', 'مكالمة مع {who}', '{who} से कॉल'),

  incoming: T('Incoming call', 'مكالمة واردة', 'कॉल आ रहा है'), on_call: T('On the call', 'المكالمة جارية', 'कॉल चालू है'),
  answer: T('Answer', 'رد', 'जवाब दें'), decline: T('Later', 'لاحقًا', 'बाद में'), hang_up: T('Hang up', 'إنهاء المكالمة', 'कॉल काटें'), beside: T('In the car with you', 'معك في السيارة', 'गाड़ी में आपके साथ'), handsfree: T('Hands-free', 'بدون استخدام اليدين', 'हैंड्स-फ़्री'),

  game_item: T('Game item, not a real document', 'عنصر في اللعبة، وليس مستندًا حقيقيًا', 'खेल की चीज़, असली दस्तावेज़ नहीं'),
  doc_visa: T('Residence visa', 'تأشيرة الإقامة', 'रेज़िडेंस वीज़ा'), doc_eid: T('Emirates ID', 'الهوية الإماراتية', 'एमिरेट्स आईडी'), doc_contract: T('Work contract', 'عقد العمل', 'नौकरी का अनुबंध'), doc_learner: T('Learner permit', 'تصريح التعلّم', 'लर्नर परमिट'), doc_licence: T('Driving licence', 'رخصة القيادة', 'ड्राइविंग लाइसेंस'),
  doc_none: T('Not in your wallet yet', 'ليس في محفظتك بعد', 'अभी आपके वॉलेट में नहीं है'), wallet: T('{n} of {of} in your wallet', '{n} من {of} في محفظتك', 'आपके वॉलेट में {n}, कुल {of}'),
  issued: T('Issued', 'الإصدار', 'जारी'), holder: T('Holder', 'صاحب المستند', 'धारक'), light: T('Light vehicle', 'مركبة خفيفة', 'हल्का वाहन'), with_instructor: T('With an instructor', 'مع مدرّب', 'प्रशिक्षक के साथ'), job: T('Noor Freight', 'نور للشحن', 'Noor Freight में नौकरी'), resident: T('Resident of Dubai', 'مقيم في دبي', 'दुबई निवासी'),
  ph_keys: T('House keys', 'مفاتيح المنزل', 'घर की चाबियाँ'), ph_eye: T('Eye test passed', 'اجتياز فحص النظر', 'आँखों की जाँच पास'), ph_theory: T('Theory test passed', 'اجتياز الاختبار النظري', 'थ्योरी टेस्ट पास'), ph_car: T('Car', 'سيارة', 'गाड़ी'), ph_map: T('Map', 'خريطة', 'नक्शा'),

  path: T('Your way to the licence', 'طريقك إلى الرخصة', 'लाइसेंस तक आपका रास्ता'), story: T('Your story', 'قصتك', 'आपकी कहानी'),
  s_file: T('Open your file', 'فتح الملف', 'अपनी फ़ाइल खोलें'), s_eye: T('Eye test', 'فحص النظر', 'आँखों की जाँच'), s_lectures: T('Lectures', 'المحاضرات', 'लेक्चर'), s_theory: T('Theory test', 'الاختبار النظري', 'थ्योरी टेस्ट'), s_yard: T('Yard test', 'اختبار الساحة', 'यार्ड टेस्ट'), s_road: T('Road test', 'اختبار الطريق', 'रोड टेस्ट'), s_licence: T('Driving licence', 'رخصة القيادة', 'ड्राइविंग लाइसेंस'),
  st_done: T('Done', 'تم', 'हो गया'), st_now: T('Now', 'الآن', 'अभी'), st_later: T('Later', 'لاحقًا', 'बाद में'),
  tries: T('Tries: {n}. Best: {b}%', 'المحاولات: {n}. الأفضل: {b}%', 'कोशिशें: {n}। सबसे अच्छा: {b}%'), lessons: T('Driven in lessons: {d}, {t}', 'القيادة في الدروس: {d}، {t}', 'पाठों में चलाया: {d}, {t}'),
  not_rta: T('This game is no official RTA product. Real steps, fees and times differ.', 'هذه اللعبة ليست منتجًا رسميًا لهيئة الطرق والمواصلات. الخطوات والرسوم والمواعيد الحقيقية تختلف.', 'यह खेल RTA का आधिकारिक उत्पाद नहीं है। असली कदम, शुल्क और समय अलग हैं।'),

  hero_title: T('Your look', 'مظهرك', 'आपका रूप'), hero_go: T('This is me', 'هذا أنا', 'यह मैं हूँ'), hero_usual: T('Standard look', 'المظهر الأصلي', 'मूल रूप'), hero_view: T('View', 'المنظر', 'नज़ारा'), view_whole: T('Whole figure', 'الجسم كاملًا', 'पूरा शरीर'), view_face: T('Face', 'الوجه', 'चेहरा'), hero_random: T('Mix a look', 'مظهر عشوائي', 'नया रूप बनाएँ'),
  g_body: T('Body', 'الجسم', 'शरीर'), g_hair: T('Hair', 'الشعر', 'बाल'), g_clothes: T('Clothes', 'الملابس', 'कपड़े'),
  l_body: T('Build', 'البنية', 'कद-काठी'), l_skin: T('Skin', 'البشرة', 'त्वचा'), l_hair: T('Hairstyle', 'تسريحة الشعر', 'हेयरस्टाइल'), l_hairColour: T('Hair colour', 'لون الشعر', 'बालों का रंग'), l_beard: T('Beard', 'اللحية', 'दाढ़ी'), l_outfit: T('Outfit', 'الزي', 'पोशाक'), l_colour: T('Colour', 'اللون', 'रंग'), l_glasses: T('Glasses', 'النظارات', 'चश्मा'),
  body_a: T('Broad', 'عريضة', 'चौड़ी'), body_b: T('Slim', 'نحيفة', 'पतली'),
  skin_n: T('Skin tone {n}', 'درجة البشرة {n}', 'त्वचा का रंग {n}'),
  hair_0: T('Cropped', 'قصير جدًا', 'बहुत छोटे'), hair_1: T('Side part', 'مفروق', 'साइड पार्ट'), hair_2: T('Curly', 'مجعّد', 'घुंघराले'), hair_3: T('Long', 'طويل', 'लंबे'), hair_4: T('Bun', 'كعكة', 'जूड़ा'), hair_6: T('Swept back', 'مرفوع إلى الخلف', 'पीछे की ओर उठे'), hair_7: T('Loose, swept back', 'منساب إلى الخلف', 'पीछे की ओर खुले'), hair_5a: T('Embroidered cap', 'طاقية مطرّزة', 'कढ़ाई वाली टोपी'), hair_5b: T('Headscarf', 'حجاب', 'हेडस्कार्फ़'),
  hairColour_0: T('Black', 'أسود', 'काला'), hairColour_1: T('Dark brown', 'بني داكن', 'गहरा भूरा'), hairColour_2: T('Auburn', 'كستنائي', 'लाल-भूरा'), hairColour_3: T('Grey', 'رمادي', 'धूसर'),
  beard_0: T('None', 'بدون', 'नहीं'), beard_1: T('Short', 'قصيرة', 'छोटी'), beard_2: T('Full', 'كاملة', 'पूरी'),
  outfit_0: T('Shirt', 'قميص', 'शर्ट'), outfit_1: T('T-shirt', 'تيشيرت', 'टी-शर्ट'), outfit_2: T('Polo', 'بولو', 'पोलो'), outfit_3: T('Kurta', 'كورتا', 'कुर्ता'), outfit_4: T('Blazer', 'بليزر', 'ब्लेज़र'), outfit_5: T('Hoodie', 'هودي', 'हुडी'), outfit_6: T('Denim jacket', 'سترة جينز', 'डेनिम जैकेट'), outfit_7: T('Open shirt', 'قميص مفتوح', 'खुली शर्ट'),
  colour_0: T('White', 'أبيض', 'सफ़ेद'), colour_1: T('Teal', 'أخضر مزرق', 'हरा-नीला'), colour_2: T('Navy', 'كحلي', 'गहरा नीला'), colour_3: T('Brick', 'قرميدي', 'ईंट जैसा लाल'), colour_4: T('Mustard', 'خردلي', 'सरसों'), colour_5: T('Olive', 'زيتوني', 'जैतूनी'),
  glasses_0: T('Without', 'بدون', 'बिना'), glasses_1: T('With', 'مع نظارات', 'चश्मे के साथ'),

  lic_title: T('You passed', 'نجحت', 'आप पास हो गए'), lic_text: T('{name}, your driving licence is here. From now on you drive on your own.', '{name}، وصلت رخصة قيادتك. من الآن تقود وحدك.', '{name}, आपका ड्राइविंग लाइसेंस आ गया है। अब आप अकेले गाड़ी चलाते हैं।'), lic_go: T('Take the car keys', 'استلام مفاتيح السيارة', 'गाड़ी की चाबी लें'),

  yard: T('Training yard', 'ساحة التدريب', 'ट्रेनिंग यार्ड'), yard_test: T('Yard test', 'اختبار الساحة', 'यार्ड टेस्ट'), yard_help: T('You have more tries.', 'لديك محاولات أخرى.', 'आपके पास और कोशिशें हैं।'), yard_strict: T('One failed task ends it.', 'مهمة فاشلة واحدة تنهيه.', 'एक काम असफल होने पर यह ख़त्म होता है।'), task_of: T('Task {n} of {of}', 'المهمة {n} من {of}', 'काम {n}, कुल {of}'), try_n: T('Try {n}', 'المحاولة {n}', 'कोशिश {n}'), points: T('{n} points', '{n} نقطة', '{n} अंक'),
  left: T('{t} left', 'المتبقي {t}', '{t} बाकी'), reach: T('Reach {n}', 'الوصول إلى {n}', '{n} तक पहुँचें'),
  ride: T('You are a passenger', 'أنت راكب', 'आप यात्री हैं'), ride_skip: T('Skip the ride', 'تخطي الرحلة', 'सफ़र छोड़ें'),
} satisfies Record<string, Text>;

export type Word = keyof typeof WORDS;
export const words: Record<Word, Text> = WORDS;
/** A Latin name inside Arabic keeps to itself, so it does not turn the direction of the sentence. */
const apart = (v: string, lang: Lang) => lang === 'ar' && /[A-Za-z\u0900-\u097f]/.test(v) ? `\u2068${v}\u2069` : v;
const fill = (s: string, lang: Lang, p?: Record<string, string | number>) => p ? s.replace(/\{(\w+)\}/g, (_, k) => apart(String(p[k] ?? ''), lang)) : s;
/** One of the story interface's own strings. */
export const w = (key: Word, lang: Lang, p?: Record<string, string | number>) => fill(words[key][lang] ?? words[key].en, lang, p);
/** A line of the script with the player's name in it. */
export const say = (t: Text, lang: Lang, name = '') => (t[lang] ?? t.en).replaceAll('{name}', apart(name, lang));

/** Who writes, calls and speaks. The hero carries the player's own name. */
export const people: Record<Exclude<Who, 'hero'>, { name: Text; role: Text }> = {
  friend: { name: T('Arjun', 'أرجون', 'अर्जुन'), role: T('Your friend in Karama', 'صديقك في الكرامة', 'करामा में आपका दोस्त') },
  hr: { name: T('Leena', 'لينا', 'लीना'), role: T('Noor Freight', 'نور للشحن', 'Noor Freight में HR') },
  agent: { name: T('Property agent', 'الوسيط العقاري', 'प्रॉपर्टी एजेंट'), role: T('Apartments', 'الشقق', 'अपार्टमेंट') },
  instructor: { name: T('Ms. Salma', 'الأستاذة سلمى', 'सुश्री सलमा'), role: T('Dunes Driving Institute', 'معهد ديونز للقيادة', 'ड्यून्स ड्राइविंग इंस्टीट्यूट') },
  examiner: { name: T('Mr. Yousuf', 'السيد يوسف', 'श्री यूसुफ़'), role: T('Examiner', 'الفاحص', 'परीक्षक') },
  clerk: { name: T('Service desk', 'مكتب الخدمة', 'सेवा डेस्क'), role: T('Customer service', 'خدمة العملاء', 'ग्राहक सेवा') },
  driver: { /* his name is the solution of the story: only lines after who-is-r carry it */ name: T('Taxi driver', 'سائق الأجرة', 'टैक्सी ड्राइवर'), role: T('Dubai by night', 'دبي ليلاً', 'रात की दुबई') },
  family: { name: T('Ma', 'أمي', 'माँ'), role: T('Home in India', 'البيت في الهند', 'भारत में घर') },
  flatmate: { name: T('Joel', 'جويل', 'जोएल'), role: T('Behind the thin wall', 'خلف الجدار الرقيق', 'पतली दीवार के उस पार') },
  guide: { name: T('Saif', 'سيف', 'सैफ़'), role: T('Desert guide', 'مرشد الصحراء', 'रेगिस्तान का गाइड') },
  rival: { name: T('Zoya', 'زويا', 'ज़ोया'), role: T("Zoya's Karak", 'كرك زويا', 'ज़ोया का कड़क') },
  elder: { name: T('An old man', 'رجل مسن', 'एक बुज़ुर्ग'), role: T('Remembers 1994', 'يتذكر عام 1994', '1994 याद है') },
  auntie: { name: T('An old lady', 'سيدة مسنة', 'एक बुज़ुर्ग महिला'), role: T('Remembers 1994', 'تتذكر عام 1994', '1994 याद है') },
  system: { name: T('Text service', 'خدمة الرسائل', 'एसएमएस सेवा'), role: T('Automatic message', 'رسالة آلية', 'अपने-आप आया मैसेज') },
};
export const nameOf = (who: Who, lang: Lang, hero = '') => who === 'hero' ? hero || w('you', lang) : people[who].name[lang];
export const roleOf = (who: Who, lang: Lang) => who === 'hero' ? '' : people[who].role[lang];
