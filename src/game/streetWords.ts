/** What people call out of a car window or from the pavement: short, warm and a little funny, never an insult, and never a word that says who sits at the wheel. In the languages one hears in Dubai, with the meaning in the language of the game under it. */
import type { Lang } from './api';
import type { Why } from '../core/moods';

export type Tongue = 'en' | 'ar' | 'hi' | 'ur' | 'ml' | 'ta' | 'bn' | 'tl';
export interface Line { of: Tongue; text: string }
interface Say { on: readonly (Why | 'fist' | 'hail')[]; mean: readonly [en: string, ar: string, hi: string]; own: readonly (readonly [Tongue, string])[] }
export const SAYS: readonly Say[] = [
  { on: ['wrong'], mean: ['Everybody goes the other way!', 'الجميع في الاتجاه الآخر!', 'सब उधर जा रहे हैं!'], own: [['ur', 'سب اُدھر جا رہے ہیں!'], ['ta', 'எல்லாரும் அந்தப் பக்கம்!'], ['tl', 'Doon po ang punta ng lahat!'], ['ml', 'എല്ലാവരും അങ്ങോട്ടാ!']] },
  { on: ['wrong'], mean: ['Nice car, wrong side!', 'سيارة جميلة، والجهة خطأ!', 'गाड़ी बढ़िया, तरफ़ ग़लत!'], own: [['ur', 'گاڑی اچھی، طرف غلط!'], ['bn', 'গাড়ি সুন্দর, দিক ভুল!']] },
  { on: ['green'], mean: ['It will not get greener!', 'لن تصير أكثر خضرة!', 'इससे ज़्यादा हरी नहीं होगी!'], own: [['tl', 'Berde na po!'], ['ml', 'പച്ച ആയി!'], ['bn', 'সবুজ হয়ে গেছে!']] },
  { on: ['green', 'block'], mean: ['Yalla, my karak gets cold!', 'يلا، الكرك يبرد!', 'यल्ला, करक ठंडी हो रही है!'], own: [['ur', 'یلا، کڑک ٹھنڈی ہو رہی ہے!'], ['ml', 'യല്ലാ, കരക് തണുക്കുന്നു!']] },
  { on: ['block', 'foot'], mean: ['Is this a picnic?', 'هل هذه نزهة؟', 'यहाँ पिकनिक है क्या?'], own: [['ur', 'یہاں پکنک ہے کیا؟'], ['tl', 'Piknik po ba ito?'], ['bn', 'এখানে কি পিকনিক?']] },
  { on: ['block', 'foot', 'green'], mean: ['Some of us have a job!', 'عندنا دوام!', 'हमें काम पर जाना है!'], own: [['ur', 'ہمیں کام پر جانا ہے!'], ['ta', 'வேலைக்குப் போகணும்!'], ['tl', 'May trabaho pa po kami!']] },
  { on: ['cut', 'close'], mean: ['Hello, I am also here!', 'مرحبا، أنا هنا أيضا!', 'हैलो, हम भी यहाँ हैं!'], own: [['ur', 'ہیلو، ہم بھی یہاں ہیں!'], ['tl', 'Hello, nandito rin po ako!'], ['bn', 'হ্যালো, আমিও আছি!']] },
  { on: ['cut', 'close', 'red'], mean: ['Slowly, slowly!', 'شوي شوي!', 'आराम से, आराम से!'], own: [['ur', 'آرام سے، آرام سے!'], ['ml', 'പതുക്കെ, പതുക്കെ!'], ['ta', 'மெதுவா, மெதுவா!'], ['tl', 'Dahan-dahan lang po!']] },
  { on: ['red'], mean: ['Red is also a colour!', 'الأحمر لون أيضا!', 'लाल भी एक रंग है!'], own: [['ur', 'لال بھی ایک رنگ ہے!'], ['bn', 'লালও একটা রং!']] },
  { on: ['kerb', 'fist'], mean: ['The road is over there!', 'الطريق من هناك!', 'सड़क उधर है!'], own: [['ur', 'سڑک اُدھر ہے!'], ['ml', 'റോഡ് അവിടെയാ!'], ['ta', 'ரோடு அந்தப் பக்கம்!'], ['bn', 'রাস্তা ওই দিকে!'], ['tl', 'Doon po ang kalsada!']] },
  { on: ['fist'], mean: ['People walk here!', 'هنا يمشي الناس!', 'यहाँ लोग चलते हैं!'], own: [['ur', 'یہاں لوگ چلتے ہیں!'], ['ml', 'ആളുകൾ നടക്കുന്ന സ്ഥലമാ!'], ['tl', 'Dito po naglalakad ang mga tao!']] },
  { on: ['fist', 'kerb'], mean: ['I spilled my tea!', 'انسكب الشاي!', 'चाय गिर गई!'], own: [['ur', 'چائے گر گئی!'], ['ta', 'டீ கொட்டிப் போச்சு!'], ['bn', 'চা পড়ে গেল!']] },
  { on: ['hail'], mean: ['Hello, my friend!', 'أهلا يا صديقي!', 'और दोस्त, कैसे हो!'], own: [['ur', 'اور دوست، کیسے ہو!'], ['tl', 'Kumusta, kaibigan!'], ['bn', 'কী খবর, বন্ধু!']] },
  { on: ['hail'], mean: ['Karak? I pay!', 'كرك؟ على حسابي!', 'करक? मैं पिलाता हूँ!'], own: [['ur', 'کڑک؟ میری طرف سے!'], ['ml', 'കരക്? ഞാൻ വാങ്ങാം!'], ['tl', 'Karak? Libre ko!']] },
  { on: ['hail'], mean: ['See you tomorrow!', 'نلتقي غدا!', 'कल मिलते हैं!'], own: [['ur', 'کل ملتے ہیں!'], ['ta', 'நாளைக்குப் பார்ப்போம்!'], ['ml', 'നാളെ കാണാം!'], ['tl', 'Kita tayo bukas!']] },
  { on: ['hail'], mean: ['Yalla, the food is ready!', 'يلا، الأكل جاهز!', 'यल्ला, खाना तैयार है!'], own: [['ur', 'یلا، کھانا تیار ہے!'], ['bn', 'চলো, খাবার তৈরি!'], ['ta', 'வா, சாப்பாடு ரெடி!']] },
];
const I = { en: 0, ar: 1, hi: 2 } as const, UI: readonly Tongue[] = ['en', 'ar', 'hi'];
/** Any number gives a line for this reason; mean = what it says in the language of the game, '' when it is in that language already. */
export function callOut(why: Why | 'fist' | 'hail', n: number, lang: Lang): Line & { mean: string } | null {
  const l = SAYS.filter(s => s.on.includes(why)); if (!l.length) return null; const s = l[n % l.length], all = [...UI.map((t, i) => [t, s.mean[i]] as const), ...s.own], [of, text] = all[Math.floor(n / l.length) % all.length]; return { of, text, mean: of === lang ? '' : s.mean[I[lang]] };
}
export const RTL: ReadonlySet<Tongue> = new Set(['ar', 'ur']);
