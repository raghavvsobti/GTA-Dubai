/** Mango, a fixer who sends short notes and never answers any. Made up. He speaks when it is quiet, never twice the same line in a row. No three.js. */
import type { Lang } from '../api';

type Three = readonly [en: string, ar: string, hi: string];
export const NAME: Three = ['Mango', 'مانجو', 'मैंगो'];
export const LINES = {
  hello: [['I arrange things. Mostly chairs.', 'أنا أرتّب الأمور. الكراسي غالبًا.', 'मैं चीज़ें जमाता हूँ। ज़्यादातर कुर्सियाँ।'], ['New number, same excuses.', 'رقم جديد والأعذار نفسها.', 'नंबर नया, बहाने वही।']],
  van: [['A van full of cash is near {n}. The driver thinks nobody knows. Everybody knows.', 'شاحنة مليئة بالنقود قرب {n}. السائق يظن أن لا أحد يعرف. الجميع يعرف.', '{n} के पास नकद से भरी वैन है। ड्राइवर सोचता है किसी को पता नहीं। सबको पता है।'], ['Cash van near {n}. It is late for the bank. Help it be later.', 'شاحنة نقود قرب {n}. متأخرة على البنك. ساعدها على التأخر أكثر.', '{n} के पास कैश वैन। बैंक के लिए देर हो रही है। और देर करा दो।']],
  open: [['The back doors are open. Pick it up on foot, like a gentleman.', 'الأبواب الخلفية مفتوحة. اجمعها ماشيًا، كرجل محترم.', 'पीछे के दरवाज़े खुले हैं। पैदल उठाओ, शरीफ़ों की तरह।'], ['Five bundles on the road. I counted from my sofa.', 'خمس رزم على الطريق. عددتها من أريكتي.', 'सड़क पर पाँच गड्डियाँ। मैंने सोफ़े से गिनीं।']],
  jump: [['{m} metres. The ramp was for a goat show, but fine.', '{m} مترًا. كان المنحدر لعرض ماعز، لكن لا بأس.', '{m} मीटर। रैंप बकरी के शो के लिए था, पर ठीक है।'], ['{m} metres in the air. Your suspension called me in tears.', '{m} مترًا في الهواء. نظام التعليق اتصل بي باكيًا.', '{m} मीटर हवा में। तुम्हारे सस्पेंशन ने रोते हुए फ़ोन किया।']],
  jumps: [['All six ramps. I will tell the goats.', 'المنحدرات الستة كلها. سأخبر الماعز.', 'छहों रैंप। बकरियों को बता दूँगा।']],
  won: [['Good work. I told my mother it was me.', 'عمل جيد. قلت لأمي إنه أنا.', 'बढ़िया काम। माँ को बताया कि मैंने किया।'], ['Clean. I had a bet against you, so also expensive.', 'نظيف. راهنت ضدك، لذا كان مكلفًا أيضًا.', 'साफ़ काम। शर्त तुम्हारे ख़िलाफ़ थी, तो महँगा भी।']],
  lost: [['The boards send their regards.', 'اللوحات تسلّم عليك.', 'तख़्तों ने सलाम भेजा है।'], ['Close. Not very close. But the word is friendly.', 'قريب. ليس قريبًا جدًا. لكنها كلمة لطيفة.', 'क़रीब था। बहुत नहीं। पर शब्द अच्छा है।']],
  free: [['The police lost you. They blame the roundabout. So do I.', 'أضاعتك الشرطة. يلومون الدوّار. وأنا أيضًا.', 'पुलिस तुम्हें खो बैठी। दोष गोलचक्कर को दे रही है। मैं भी।']],
  woke: [['They kept a tenth and gave you a biscuit. Fair.', 'أخذوا العُشر وأعطوك بسكويتة. عادل.', 'दसवाँ हिस्सा रखा और एक बिस्कुट दिया। ठीक है।']],
  rank: [['New rank. The badge costs extra and does not exist.', 'رتبة جديدة. الشارة بثمن إضافي وهي غير موجودة.', 'नया दर्जा। बैज का पैसा अलग है, और बैज है नहीं।']],
  plot: [['There is waste ground in {n}. Boards, old cars, no neighbours. Follow the big dot.', 'هناك أرض خالية في {n}. لوحات وسيارات قديمة بلا جيران. اتبع النقطة الكبيرة.', '{n} में ख़ाली ज़मीन है। तख़्ते, पुरानी कारें, कोई पड़ोसी नहीं। बड़े बिंदु के पीछे चलो।']],
  ramp: [['Somebody left a ramp in {n}. Do not ask who. It was me.', 'أحدهم ترك منحدرًا في {n}. لا تسأل من. كنت أنا.', '{n} में कोई रैंप छोड़ गया है। मत पूछो कौन। मैं ही था।']],
  idle: [['I am in a meeting. The meeting is lunch.', 'أنا في اجتماع. الاجتماع هو الغداء.', 'मैं मीटिंग में हूँ। मीटिंग लंच है।'], ['My cousin says you drive well. My cousin has no licence.', 'ابن عمي يقول إنك تقود جيدًا. ابن عمي بلا رخصة.', 'चचेरा भाई कहता है तुम अच्छा चलाते हो। उसके पास लाइसेंस नहीं है।'], ['If anybody asks, we sell curtains.', 'إن سأل أحد، نحن نبيع الستائر.', 'कोई पूछे तो हम पर्दे बेचते हैं।'], ['Parking is free after ten. That is my whole plan.', 'المواقف مجانية بعد العاشرة. هذه خطتي كلها.', 'दस बजे के बाद पार्किंग मुफ़्त है। यही मेरी पूरी योजना है।']],
} as const satisfies Record<string, readonly Three[]>;
export type Topic = keyof typeof LINES;
const AT = { en: 0, ar: 1, hi: 2 } as const; /** seconds between two notes, how long a waiting one is still news, and until he is bored */ export const GAP = 26, STALE = 45, BORED = 240;

export class Fixer {
  private wait: { k: Topic; p: Record<string, string | number>; t: number }[] = []; private last: Partial<Record<Topic, number>> = {}; private gap = 14; private quiet = 0;
  constructor(private rnd: () => number = Math.random) {}
  /** Something has happened. now = it does not wait for its turn. */
  tell(k: Topic, p: Record<string, string | number> = {}, now = false) { this.wait = this.wait.filter(q => q.k !== k); this.wait.push({ k, p, t: 0 }); if (now) this.gap = Math.min(this.gap, .8); }
  /** calm = nobody is after you and no other note is on the screen. Returns a line now and then. */
  step(dt: number, calm: boolean, l: Lang): string | null {
    this.gap -= dt; this.quiet += dt; for (const q of this.wait) q.t += dt; this.wait = this.wait.filter(q => q.t < STALE); if (!calm || this.gap > 0) return null; if (!this.wait.length && this.quiet > BORED) this.tell('idle'); const q = this.wait.shift(); if (!q) return null; this.gap = GAP; this.quiet = 0;
    const list = LINES[q.k] as readonly Three[], was = this.last[q.k] ?? -1; let i = Math.floor(this.rnd() * list.length); if (i === was && list.length > 1) i = (i + 1) % list.length; this.last[q.k] = i; return `${NAME[AT[l]]}: ${list[i][AT[l]].replace(/\{(\w+)\}/g, (_, n: string) => String(q.p[n] ?? ''))}`;
  }
  end() { this.wait.length = 0; this.gap = 14; this.quiet = 0; }
}
