import type { Lang } from './api';

/** Lines the simulation needs beyond the interface dictionaries. */
const T = {
  limit_down: ['The limit is {n} now. Ease off.', 'الحد الآن {n}. خفف السرعة.', 'अब सीमा {n} है। रफ़्तार घटाएँ।'],
  limit_ahead: ['The next road has a limit of {n}. Slow down in time.', 'حد الطريق التالي {n}. خفف مبكرًا.', 'अगली सड़क की सीमा {n} है। समय पर धीमे हों।'],
  roundabout_ahead: ['Roundabout ahead. Slow down and give way to the left.', 'دوار أمامك. خفف وأعط الأولوية لمن على يسارك.', 'आगे गोल चक्कर है। धीमे हों और बाईं ओर वालों को रास्ता दें।'],
  hazard_ok: ['Good reaction. You saw it in {n} seconds.', 'رد فعل جيد خلال {n} ثانية.', 'अच्छी प्रतिक्रिया। आपने {n} सेकंड में देख लिया।'],
  hazard_late: ['You reacted late. Look further ahead and cover the brake.', 'تأخر رد فعلك. انظر أبعد وجهز قدمك على المكبح.', 'प्रतिक्रिया देर से आई। दूर तक देखें और ब्रेक के लिए तैयार रहें।'],
  drive_to: ['Drive to {n}', 'توجه إلى {n}', '{n} तक जाएँ'], park: ['Park inside the bay', 'أوقف السيارة داخل الموقف', 'गाड़ी जगह के अंदर खड़ी करें'], free: ['Drive where you like', 'قد حيث تشاء', 'जहाँ चाहें चलाएँ'], stop_here: ['You are here. Stop at the side.', 'وصلت. توقف على الجانب.', 'आप पहुँच गए। किनारे रुकें।'],
  toll: ['Salik gate: {n}', 'بوابة سالك: {n}', 'सालिक गेट: {n}'], belt: ['Fasten your belt with {n} before you move', 'اربط حزام الأمان بالزر {n} قبل التحرك', 'चलने से पहले {n} दबाकर बेल्ट बाँधें'], recovered: ['We restored your last drive.', 'استعدنا رحلتك الأخيرة.', 'आपकी पिछली ड्राइव वापस आ गई।'],
  streaming: ['Loading the road ahead', 'جار تحميل الطريق', 'आगे की सड़क लोड हो रही है'], rent: ['Rent received: AED {n}', 'وصل الإيجار: {n} درهم', 'किराया मिला: AED {n}'], tow: ['Your car is badly damaged. Repair it in the garage.', 'سيارتك متضررة. أصلحها في المرآب.', 'गाड़ी को काफ़ी नुकसान हुआ है। गैराज में ठीक कराएँ।'],
  no_tiles: ['The map around you did not load. Check your connection.', 'لم يتم تحميل الخريطة من حولك. تحقق من اتصالك.', 'आपके आसपास का नक्शा लोड नहीं हुआ। अपना कनेक्शन जाँचें।'],
  report_sent: ['Report sent.', 'أُرسل البلاغ.', 'रिपोर्ट भेज दी गई।'], report_kept: ['Report stored on this device. It goes out when a server is reachable.', 'حُفظ البلاغ على هذا الجهاز. سيُرسل عندما يتوفر الخادم.', 'रिपोर्ट इस डिवाइस पर सहेजी गई। सर्वर मिलने पर यह भेज दी जाएगी।'],
  map_missing: ['A map file did not load. Check your connection, then try again.', 'لم يتم تحميل أحد ملفات الخريطة. تحقق من اتصالك ثم حاول مجددًا.', 'नक्शे की एक फ़ाइल लोड नहीं हुई। अपना कनेक्शन जाँचें, फिर दोबारा कोशिश करें।'],
  old_browser: ['This browser is too old for the game. Update it. You need Safari 16.4, Firefox 114, Chrome 94 or newer.', 'هذا المتصفح قديم على اللعبة. حدّثه. تحتاج إلى Safari 16.4 أو Firefox 114 أو Chrome 94 أو أحدث.', 'यह ब्राउज़र गेम के लिए बहुत पुराना है। इसे अपडेट करें। Safari 16.4, Firefox 114, Chrome 94 या नया चाहिए।'],
  no_bay: ['There is no free space for this bay here.', 'لا توجد مساحة خالية لهذا الموقف هنا.', 'यहाँ इस पार्किंग के लिए जगह नहीं है।'],
  gl_lost: ['The graphics stopped several times. Close other apps, then start again. Your drive is saved.', 'توقفت الرسومات عدة مرات. أغلق التطبيقات الأخرى ثم ابدأ من جديد. رحلتك محفوظة.', 'ग्राफ़िक्स कई बार रुक गए। दूसरे ऐप बंद करें, फिर दोबारा शुरू करें। आपकी ड्राइव सेव है।'],
  new_place: ['New place: {n}', 'مكان جديد: {n}', 'नई जगह: {n}'], no_webgl: ['This device or browser cannot start 3D graphics. Update your browser or graphics driver, or turn on hardware acceleration.', 'لا يستطيع هذا الجهاز أو المتصفح تشغيل الرسومات ثلاثية الأبعاد. حدّث المتصفح أو برنامج تشغيل الرسومات، أو فعّل تسريع الأجهزة.', 'यह डिवाइस या ब्राउज़र 3D ग्राफ़िक्स शुरू नहीं कर सकता। ब्राउज़र या ग्राफ़िक्स ड्राइवर अपडेट करें, या हार्डवेयर एक्सेलरेशन चालू करें।'], trip_lost: ['The route is not available from here.', 'لا يوجد مسار من هنا.', 'यहाँ से रास्ता उपलब्ध नहीं है।'], cruise_demo: ['The car is driving itself. Press any pedal to take over.', 'السيارة تقود نفسها. اضغط أي دواسة لتتولى القيادة.', 'गाड़ी खुद चल रही है। चलाने के लिए कोई पेडल दबाएँ।'],
  road_ramp: ['Ramp to {n}', 'مدخل إلى {n}', '{n} की ओर रैंप'], road_ramp2: ['Ramp to {n} or {m}', 'مدخل إلى {n} أو {m}', '{n} या {m} की ओर रैंप'], road_ramp0: ['Ramp', 'مدخل', 'रैंप'],
  road_roundabout: ['Roundabout at {n}', 'دوار عند {n}', '{n} पर गोल चक्कर'], road_roundabout0: ['Roundabout', 'دوار', 'गोल चक्कर'], road_service: ['Service road near {n}', 'طريق خدمة قرب {n}', '{n} के पास सर्विस रोड'], road_service0: ['Service road', 'طريق خدمة', 'सर्विस रोड'],
  road_street: ['Unnamed street near {n}', 'شارع بلا اسم قرب {n}', '{n} के पास बिना नाम की सड़क'], road_street0: ['Unnamed street', 'شارع بلا اسم', 'बिना नाम की सड़क'], road_track: ['Track near {n}', 'درب قرب {n}', '{n} के पास कच्चा रास्ता'], road_track0: ['Track', 'درب', 'कच्चा रास्ता'],
  belt_touch: ['Fasten your belt before you move', 'اربط حزام الأمان قبل التحرك', 'चलने से पहले बेल्ट बाँधें'],
  road_off: ['Off the road, near {n}', 'خارج الطريق، قرب {n}', 'सड़क से बाहर, {n} के पास'],
} as const;
export type TextKey = keyof typeof T;
export const say = (k: TextKey, lang: Lang, p: Record<string, string | number> = {}) => T[k][{ en: 0, ar: 1, hi: 2 }[lang]].replace(/\{(\w+)\}/g, (_, q) => String(p[q] ?? ''));
export const hasText = (k: string): k is TextKey => k in T;
