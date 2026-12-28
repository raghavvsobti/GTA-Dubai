/** The Falcon: a bird with a tracker, dune after dune, and who follows whom. */
import { medal, sees, Trail } from './parts';
import { hyp, lim, Pull, type Run } from './run';
import type { Def, Play, T3 } from './types';

const L = {
  sig: ['Falcon in sight', 'الصقر في مرمى النظر', 'बाज़ नज़र में'], follow: ['Follow the falcon. Keep it in sight.', 'اتبع الصقر وأبقه أمام عينيك.', 'बाज़ का पीछा करें। उसे नज़र में रखें।'], calm: ['It sits on your roof. Drive gently to the camp.', 'إنه على سقف سيارتك. قد بلطف إلى المخيم.', 'वह आपकी छत पर बैठा है। आराम से कैंप तक चलें।'], camp: ['the camp of Hamad', 'مخيم حمد', 'हमद का कैंप'],
  a1: ['My falcon Barq has a tracker, a passport and no manners. Follow her!', 'صقرتي برق لها جهاز تتبع وجواز سفر وليس لها أدب. اتبعها!', 'मेरी बाज़ बर्क़ के पास ट्रैकर है, पासपोर्ट है, तमीज़ नहीं। पीछा कीजिए!'], a2: ['She flies from crest to crest. If you lose her, look where the sun is.', 'تطير من قمة إلى قمة. إن ضاعت منك فانظر نحو الشمس.', 'वह टीले से टीले तक उड़ती है। खो जाए तो सूरज की ओर देखिए।'],
  low: [['She is teasing you. She does that to me too.', 'إنها تمازحك. تفعل ذلك معي أيضا.', 'वह आपको चिढ़ा रही है। मेरे साथ भी यही करती है।'], ['Go around the dune, not through it.', 'در حول الكثيب لا خلاله.', 'टीले के किनारे से जाइए, उसके आर-पार नहीं।'], ['The signal says: up. That does not help, I know.', 'الإشارة تقول: فوق. أعرف أن هذا لا يفيد.', 'सिग्नल कहता है: ऊपर। पता है, इससे मदद नहीं मिलती।']] as T3[],
  t1: ['Strange. The tracker says she is exactly where you are.', 'غريب. الجهاز يقول إنها في مكانك تماما.', 'अजीब है। ट्रैकर कहता है वह ठीक वहीं है जहाँ आप हैं।'], t2: ['She is on your roof! She is tired. You are her taxi now.', 'إنها على سقفك! تعبت. أنت سيارة أجرتها الآن.', 'वह आपकी छत पर है! थक गई है। अब आप उसकी टैक्सी हैं।'], off: ['Too wild! She took off. Slow down, she comes back.', 'بعنف شديد! طارت. تمهل وستعود.', 'बहुत झटके! वह उड़ गई। धीरे चलें, लौट आएगी।'],
  e3: ['She has never sat still for anyone. She wants to know your star sign.', 'لم تهدأ لأحد من قبل. تريد أن تعرف برجك.', 'वह किसी के लिए चुप नहीं बैठी। आपकी राशि जानना चाहती है।'], e2: ['She is home. She looks at you, not at me. We will talk about it.', 'عادت إلى البيت. تنظر إليك لا إليّ. سنتحدث في الأمر.', 'वह घर आ गई। आपको देख रही है, मुझे नहीं। इस पर बात करेंगे।'], e1: ['Home at last. She says you drive like a camel. A nice camel.', 'وصلت أخيرا. تقول إنك تقود كجمل، جمل لطيف.', 'आख़िर घर। कहती है आप ऊँट जैसे चलाते हैं। अच्छे ऊँट जैसे।'], bad: ['She is in Oman now. She sent a picture. Come back and try again.', 'صارت في عمان وأرسلت صورة. عد وحاول مرة أخرى.', 'वह अब ओमान में है। उसने फ़ोटो भेजी है। लौटकर फिर कोशिश करें।'],
} satisfies Record<string, T3 | T3[]>;
/** Her way over the dunes: crest to crest, and the camp at the end. */
export const FLIGHT = [[31690, -21930], [31740, -22060], [31850, -22160], [32010, -22200], [32120, -22330], [32090, -22480], [31960, -22560], [31900, -22700], [32010, -22830], [32170, -22880], [32300, -22780], [32420, -22830]].map(([x, y]) => ({ x, y }));
export const CAMP = { x: 32480, y: -22960 };

/** Larger than a real one: you have to see her over fifty metres of sand. */
const BIG = 4.6;

export const FALCON: Def = {
  id: 'falcon', name: ['The Falcon', 'الصقر', 'बाज़'], hook: ['She has a tracker, a passport and no manners.', 'لها جهاز تتبع وجواز سفر وليس لها أدب.', 'उसके पास ट्रैकर है, पासपोर्ट है, तमीज़ नहीं।'], rule: ['Keep the falcon in sight over the dunes.', 'أبق الصقر أمام عينيك فوق الكثبان.', 'टीलों पर बाज़ को नज़र में रखें।'],
  bonus: ['The signal never falls below half', 'لا تنزل الإشارة تحت النصف', 'सिग्नल कभी आधे से नीचे नहीं'], at: { x: 31653, y: -21820, h: -1.6, place: ['The dunes at Lahbab', 'كثبان لهباب', 'लहबाब के टीले'] }, car: 'patrol', colour: '#d2cdc1', hour: 16.6, empty: true, mins: 5, pay: 900, item: { id: 'falcon', name: ['Falcon for your roof', 'صقر لسقف سيارتك', 'आपकी छत के लिए बाज़'] },
  *play(r: Run): Play {
    const T = new Trail(FLIGHT, 2, 3), c = r.car; c.slides = true; r.put({ x: 31677, y: -21892, h: -1.25 }); const p0 = T.at(0), bird = r.add('falcon', p0.x, p0.y, p0.h, { z: r.height(p0.x, p0.y) + 5, n: { fly: 1 }, s: BIG }), bar = r.meter = { kind: 'signal', label: L.sig, v: 1 };
    const camp = CAMP, z = (x: number, y: number) => r.g.world.terrain(x, y); r.add('tent', camp.x, camp.y, 2.4, { solid: { l: 7, w: 5 } }); r.add('tent', camp.x + 9, camp.y - 6, 1.2, { solid: { l: 7, w: 5 }, n: { alt: 1 } }); r.add('fire', camp.x - 5, camp.y + 5); r.add('perch', camp.x - 8, camp.y + 2); r.add('car', camp.x + 2, camp.y + 9, .6, { model: 'lc300', tint: 1, solid: { l: 5, w: 2 } }); const hamad = r.add('man', camp.x - 7, camp.y + 4.2, 2, { clip: 'phone', figure: 0 });
    r.say('hamad', L.a1); r.say('hamad', L.a2); r.task = L.follow; r.goal = { x: p0.x, y: p0.y, r: 0, name: L.sig, way: false, post: false }; let s = 0, v = 0, low = 1, sum = 0, n = 0, said = 0, calm = 16;
    // She flies ahead, waits in circles when nobody comes, and dips behind the crests.
    while (s < T.len) {
      const me = T.near(c, Math.max(0, s - 38)), ahead = s - me, want = ahead > 54 ? 0 : ahead > 34 ? 8 : 15.5; v += (want - v) * Math.min(1, r.dt * 1.4); s += v * r.dt; const q = T.at(s), wait = lim(1 - v / 5), a = r.t * 1.5, X = q.x + Math.cos(a) * 7 * wait, Y = q.y + Math.sin(a) * 7 * wait;
      bird.h = wait > .5 ? a + Math.PI / 2 : q.h; bird.x += (X - bird.x) * Math.min(1, r.dt * 4); bird.y += (Y - bird.y) * Math.min(1, r.dt * 4); const g = z(bird.x, bird.y) + 4.6 + Math.sin(r.t * .7) * 1.2; bird.z! += (g - bird.z!) * Math.min(1, r.dt * 2.2); bird.roll = wait > .5 ? -.5 : 0; bird.n.fly = 1;
      const see = sees(r, bird, bird.z!, 130, 1.0); bar.v = lim(bar.v + (see ? .16 : -.052) * r.dt); if (r.goal) { r.goal.x = bird.x; r.goal.y = bird.y; } low = Math.min(low, bar.v); sum += bar.v * r.dt; n += r.dt; calm -= r.dt; if (bar.v < .45 && calm < 0) { calm = 14; r.say('hamad', L.low[said++ % 3]); } if (bar.v <= 0) { yield* r.lose('hamad', L.bad); return; } yield;
    }
    // The signal stands still: she has landed on the roof.
    r.goal = null; bird.n.fly = 1; for (let t = 0; t < 1; t += r.dt / 1.6) { bird.s = BIG + (1.25 - BIG) * t; bird.x += (c.x - bird.x) * t; bird.y += (c.y - bird.y) * t; bird.z! += (c.z + c.spec.length * .37 - bird.z!) * t; bird.h = c.heading; yield; } const seat = { a: -.35, l: 0, u: 1.93 }; bird.ride = seat; bird.n.fly = 0; bird.roll = 0; r.sound('screech'); r.say('hamad', L.t1); r.say('hamad', L.t2); r.task = L.calm; const P = new Pull(); let gone = 0, flew = 0;
    const stop = r.every(dt => { P.step(dt, c); const wild = hyp(P.along, P.across) > 5.5 || c.airborne || c.speed > 15; if (bird.ride && wild && (gone += dt) > .35) { bird.ride = undefined; bird.n.fly = 1; flew++; gone = 0; r.shout('hamad', L.off); r.sound('screech'); } else if (bird.ride && !wild) gone = Math.max(0, gone - dt); if (!bird.ride) { bird.x += (c.x - bird.x) * dt * 1.5; bird.y += (c.y - bird.y) * dt * 1.5; bird.z! += (c.z + 5 - bird.z!) * dt * 2; bird.h = c.heading; bar.v = lim(bar.v - dt * .04, .05); low = Math.min(low, bar.v); if (c.speed < 6 && (gone += dt) > 1.2) { gone = 0; bird.ride = seat; bird.n.fly = 0; } } });
    yield* r.goTo({ x: camp.x - 14, y: camp.y + 6 }, L.camp, { r: 12, way: false }); stop(); hamad.clip = 'talk'; hamad.h = Math.atan2(c.y - hamad.y, c.x - hamad.x); if (!bird.ride) { bird.ride = seat; bird.n.fly = 0; }
    const a = sum / n - flew * .07, s3 = medal(a, .72, .5); yield* r.win(s3, low >= .5, 'hamad', s3 === 3 ? L.e3 : s3 === 2 ? L.e2 : L.e1, { view: { x: c.x, y: c.y, z: c.z + 1.7, h: c.heading, az: Math.PI - .6, el: .03, dist: 6.4, turn: .06 } });
  },
};
