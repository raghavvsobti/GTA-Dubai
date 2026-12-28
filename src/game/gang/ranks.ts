import type { Lang } from '../api';
/** Eight names for how much has come in. */
export const RANKS: readonly { from: number; name: Record<Lang, string> }[] = [
  { from: 0, name: { en: 'Double Parker', ar: 'راكن في الصف الثاني', hi: 'डबल पार्कर' } },
  { from: 1500, name: { en: 'Karak Runner', ar: 'مرسال الكرك', hi: 'कड़क रनर' } },
  { from: 6000, name: { en: 'Roundabout Rogue', ar: 'مشاغب الدوّار', hi: 'गोलचक्कर का शरारती' } },
  { from: 20000, name: { en: 'Creek Captain', ar: 'نوخذة الخور', hi: 'क्रीक का कप्तान' } },
  { from: 60000, name: { en: 'Sultan of the Slip Road', ar: 'سلطان المخارج', hi: 'सर्विस रोड का सुल्तान' } },
  { from: 150000, name: { en: 'Duke of the Dunes', ar: 'دوق الكثبان', hi: 'टीलों का ड्यूक' } },
  { from: 350000, name: { en: 'Baron of Barsha', ar: 'بارون البرشاء', hi: 'बरशा का बैरन' } },
  { from: 800000, name: { en: 'Emperor of Empty Parking', ar: 'إمبراطور المواقف الفارغة', hi: 'ख़ाली पार्किंग का सम्राट' } },
];
export const rankOf = (earned: number) => { let i = 0; while (i + 1 < RANKS.length && earned >= RANKS[i + 1].from) i++; return i; };
/** AED until the next name, 0 at the last. */
export const toNext = (earned: number) => { const n = RANKS[rankOf(earned) + 1]; return n ? n.from - earned : 0; };
