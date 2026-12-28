/** The Cake: five floors of wedding cake on the back of a pickup, two hotels, one aunt. */
import { medal, Tower } from './parts';
import type { Run } from './run';
import type { Def, Play, T3 } from './types';

const AT = { shop: { x: 372, y: 1385 }, wrong: { x: -443, y: 1077 }, right: { x: 394, y: 1100 } };
const L = {
  hot: ['the hotel in Al Mankhool', 'الفندق في المنخول', 'अल मनख़ूल का होटल'], right: ['the hotel at BurJuman', 'الفندق عند برجمان', 'बुरजुमान वाला होटल'],
  cake: ['Cake', 'الكعكة', 'केक'], task: ['Take the cake to the wedding in Al Mankhool.', 'أوصل الكعكة إلى العرس في المنخول.', 'केक अल मनख़ूल की शादी में पहुँचाएँ।'], task2: ['Take the cake to the right wedding.', 'أوصل الكعكة إلى العرس الصحيح.', 'केक सही शादी में पहुँचाएँ।'],
  a1: ['Five floors. Three days of work. Zero seat belts. Drive like it is asleep.', 'خمسة طوابق، ثلاثة أيام عمل، ولا حزام أمان. قد كأنها نائمة.', 'पाँच मंज़िलें, तीन दिन की मेहनत, सीट बेल्ट एक भी नहीं। ऐसे चलाएँ जैसे वह सो रहा हो।'],
  a2: ['Brake early. Curves gently. It leans, and it remembers.', 'اكبح مبكرا وانعطف بلطف. إنها تميل ولا تنسى.', 'पहले से ब्रेक लगाएँ, धीरे मुड़ें। यह झुकता है और याद भी रखता है।'],
  s: [['That was the second floor sighing.', 'هذا الطابق الثاني يتنهد.', 'यह दूसरी मंज़िल की आह थी।'], ['A sugar rose has left us.', 'غادرتنا وردة من السكر.', 'चीनी का एक गुलाब हमें छोड़ गया।'], ['I felt that. I am eight kilometres away.', 'شعرت بذلك وأنا على بعد ثمانية كيلومترات.', 'मुझे यहाँ महसूस हुआ, आठ किलोमीटर दूर।'], ['The little groom is now looking at the road.', 'العريس الصغير ينظر الآن إلى الطريق.', 'छोटा दूल्हा अब सड़क की ओर देख रहा है।']] as T3[],
  red: [['A red light? Good. The cake is catching its breath.', 'إشارة حمراء؟ جيد. الكعكة تلتقط أنفاسها.', 'लाल बत्ती? अच्छा है। केक साँस ले रहा है।'], ['The man in the next car is looking at my cake. Do not let him.', 'الرجل في السيارة المجاورة ينظر إلى كعكتي. لا تسمح له.', 'बग़ल की गाड़ी वाला मेरे केक को देख रहा है। उसे देखने मत दीजिए।'], ['While you wait: the second floor is pistachio. The fourth is a secret.', 'بينما تنتظر: الطابق الثاني بالفستق. والرابع سر.', 'जब तक रुके हैं: दूसरी मंज़िल पिस्ते की है। चौथी एक राज़ है।'], ['I once sent a cake by camel. It arrived as soup.', 'أرسلت مرة كعكة على جمل. وصلت حساء.', 'एक बार मैंने केक ऊँट से भेजा था। वह सूप बनकर पहुँचा।']] as T3[],
  w1: ['A cake! But we have cut ours already. Yours is taller.', 'كعكة! لكننا قطعنا كعكتنا. كعكتكم أطول.', 'केक! पर हमने अपना काट दिया। आपका ज़्यादा ऊँचा है।'],
  w2: ['Where are you? Al Mankhool? Who is getting married in Al Mankhool?', 'أين أنت؟ في المنخول؟ من يتزوج في المنخول؟', 'कहाँ हैं आप? अल मनख़ूल? वहाँ किसकी शादी है?'],
  w3: ['Same flowers, same swan of ice, wrong bride. We are at BurJuman!', 'الورد نفسه والبجعة الجليدية نفسها، لكن العروس ليست عروسنا. نحن عند برجمان!', 'वही फूल, वही बर्फ़ का हंस, दुल्हन ग़लत। हम बुरजुमान पर हैं!'],
  q: ['The wrong bride asks for the top floor. It would lean less.', 'العروس الأخرى تطلب الطابق الأعلى. سيقل الميلان.', 'ग़लत दुल्हन सबसे ऊपर की मंज़िल माँग रही है। झुकाव कम होगा।'], q1: ['Give it to her', 'أعطها إياه', 'दे दें'], q2: ['Five floors or nothing', 'خمسة طوابق أو لا شيء', 'पाँच मंज़िलें या कुछ नहीं'],
  t1: ['She cried. Good tears. Go, go, slowly.', 'بكت من الفرح. انطلق، انطلق، ببطء.', 'वह रो पड़ी, ख़ुशी से। चलिए, चलिए, धीरे।'], t2: ['Brave. The top floor is where the drama lives.', 'شجاعة. الطابق الأعلى هو بيت الدراما.', 'हिम्मत है। सारा ड्रामा ऊपर की मंज़िल में रहता है।'],
  e3: ['It stands like a tower in the Marina. I cried on the swan.', 'تقف كبرج في المارينا. بكيت على البجعة.', 'मरीना की इमारत जैसा खड़ा है। मैं हंस पर रो पड़ी।'], e2: ['It leans a little. So does my husband. Beautiful.', 'تميل قليلا، وزوجي كذلك. جميلة.', 'थोड़ा झुका है, मेरे पति भी। सुंदर।'], e1: ['I ordered a cake. This is a view. We call it modern.', 'طلبت كعكة وهذا منظر طبيعي. سنسميه فنا حديثا.', 'केक माँगा था, यह तो नज़ारा है। इसे मॉडर्न कहेंगे।'],
  bad: ['It is a pudding now. Come back, I bake faster than I cry.', 'صارت مهلبية. عد إليّ، فأنا أخبز أسرع مما أبكي.', 'अब यह पुडिंग है। लौट आइए, मैं रोने से तेज़ केक बनाता हूँ।'], late: ['The guests are leaving. They ate the swan.', 'الضيوف يغادرون. أكلوا البجعة.', 'मेहमान जा रहे हैं। उन्होंने हंस खा लिया।'],
} satisfies Record<string, T3 | T3[]>;

export const CAKE: Def = {
  id: 'cake', name: ['The Cake', 'الكعكة', 'केक'], hook: ['Five floors of wedding cake. One pickup. No seat belt.', 'كعكة عرس من خمسة طوابق على بيك أب بلا حزام أمان.', 'शादी का पाँच मंज़िला केक, एक पिकअप, कोई सीट बेल्ट नहीं।'], rule: ['Drive softly: it leans with every curve.', 'قد بنعومة: إنها تميل مع كل منعطف.', 'नरमी से चलाएँ: हर मोड़ पर झुकता है।'],
  bonus: ['All five floors arrive', 'تصل الطوابق الخمسة كلها', 'पाँचों मंज़िलें पहुँचें'], at: { ...AT.shop, h: 0, place: ['Al Souk Al Kabeer', 'السوق الكبير', 'अल सूक़ अल कबीर'] }, car: 'hilux', colour: '#f1efe9', hour: 17.2, mins: 6, pay: 900, item: { id: 'cake', name: ['Tiny cake for your roof', 'كعكة صغيرة لسقف سيارتك', 'आपकी छत के लिए नन्हा केक'] },
  *play(r: Run): Play {
    r.put(r.g.lane(AT.shop.x, AT.shop.y)); const cake = r.add('cake', 0, 0, 0, { ride: { a: -1.62, l: 0, u: .86 }, n: { floors: 5 } }), T = new Tower(5), bar = r.meter = { kind: 'cake', label: L.cake, v: 1, layers: T.layers };
    let said = 0, calm = 6, stood = 0, red = 0, knocks = r.knocks; const stop = r.every(dt => {
      const hit = T.step(dt, r.car, r.knocks > knocks ? 1 : 0); if (r.knocks > knocks) { T.whole = Math.max(0, T.whole - .08); knocks = r.knocks; } bar.v = T.whole; bar.layers = T.layers;
      T.lean.forEach((q, i) => { cake.n[`x${i}`] = q.x + T.slip[i].x; cake.n[`y${i}`] = q.y + T.slip[i].y; }); cake.n.floors = T.floors; cake.n.whole = T.whole; calm -= dt; /* a red light is long, so somebody talks */ stood = r.goal && r.car.speed < .3 && r.t > 14 ? stood + dt : 0; if (stood > 5 && red < L.red.length && r.quiet) { stood = -9; r.say('baker', L.red[red++]); } if (hit) { r.sound('squash'); if (calm < 0 && r.quiet) { calm = 11; r.say('baker', L.s[said++ % L.s.length]); } }
    });
    r.task = L.task; r.say('baker', L.a1); r.say('baker', L.a2); const flop = () => T.whole <= 0 || r.t > 780;
    if (!(yield* r.goTo(AT.wrong, L.hot, { r: 16, end: flop }))) { stop(); yield* r.lose('baker', T.whole > 0 ? L.late : L.bad); return; }
    const c = r.car, side = c.heading - Math.PI / 2, bride = r.add('man', c.x + Math.cos(side) * 3.4, c.y + Math.sin(side) * 3.4, side + Math.PI, { clip: 'talk', figure: 13 }); r.task = null; r.sound('ring');
    yield* r.talk('aunt', L.w2, L.w3); r.say('guest', L.w1); const give = (yield* r.pick(L.q, [L.q1, L.q2], 14)) === 0;
    if (give) { T.floors = 4; T.lean.length = 4; T.slip.length = 4; r.say('aunt', L.t1); } else r.say('aunt', L.t2);
    r.task = L.task2; const ok = yield* r.goTo(AT.right, L.right, { r: 16, end: flop }); stop(); r.drop(bride); if (!ok) { yield* r.lose('baker', T.whole > 0 ? L.late : L.bad); return; }
    const s = medal(T.whole, .8, .5); yield* r.win(s, !give && T.whole > .5, 'aunt', s === 3 ? L.e3 : s === 2 ? L.e2 : L.e1, { view: { x: c.x, y: c.y, z: c.z + 1.5, h: c.heading, az: .75, el: .16, dist: 7.6, turn: .06 } });
  },
};
