import { careerPay, CAREER } from './story/career';
/** Homes to rent, months and evenings out. Plain functions on the profile, no DOM, no three.js. The plan and the facts are in docs/EXPAT_LIFE.md. */
import type { PlacePoint, Profile } from './api';
import { ASSESSMENTS, HAZARDS, JOURNEYS, PROPERTIES } from './content';
import type { RoomId, Text } from './story/types';

export type HomeStep = 1 | 2 | 3 | 4 | 5;
export interface Home { id: string; /** 1 partition, 2 studio, 3 one bedroom, 4 two bedrooms, 5 a home to buy */ step: HomeStep; name: Text; /** English, for districtName() */ district: string; x: number; y: number; room: RoomId; /** AED a month, 0 for a home to buy */ rent: number; /** AED, only for a home to buy */ price?: number; /** parking spaces */ garage: number }
export type OutingId = 'club' | 'safari' | 'dhow' | 'skydeck' | 'beachclub';
export type Way = 'drive' | 'taxi';
interface Place { id: OutingId; name: Text; what: Text; at: PlacePoint; cost: number; from: number; rest: number; story?: string; taxi?: number }
export interface Outing {
  id: OutingId; name: Text; what: Text; at: PlacePoint; /** AED for one evening */ cost: number; /** hour the doors open */ from: number; /** AED for a taxi both ways. Without it a guide picks the player up */ taxi?: number; picture: string;
  /** story = after the same evening of the story */ needs: { id: 'licence' | 'story'; ok: boolean }[]; /** visits so far */ been: number; /** drives to go until the next visit */ wait: number;
}
/** What the player reads when a month after the story ends. */
export interface MonthNote { /** number of the month */ n: number; wage: number; rent: number; /** food, phone and the car */ food: number; /** what stays of the wage, below zero when it was not enough */ rest: number; /** money after it */ balance: number; /** the money was not enough. The second time in a row the player moves */ late?: boolean; /** the home after a step down */ movedTo?: Text }
export interface LifeState {
  v: 1;
  /** rented home, '' = no rent: an own home, or the hotel of the first days */ home: string; /** the owner of the rented home holds it */ deposit: number;
  /** finished drives since the licence. After the story one drive is one day */ drives: number;
  /** value of drives on the last day of the story, -1 while it runs */ from: number;
  /** month -> money that went in or out with it, also `buy-` and the id of a bought home. Each is in here once, so nothing counts it twice */ months: Record<string, number>;
  /** money that came back from moves between rented homes, less what they cost */ moved: number;
  /** months in a row without enough money */ late: number;
  /** outing -> number of visits */ out: Record<string, number>; /** outing -> value of drives at the last visit */ seen: Record<string, number>;
  note: MonthNote | null;
}
/** Money of the game. FOOD is food, phone and metro, CAR the rate of the loan, fuel and insurance. */
export const WAGE = 8500, RAISED = 10000, FOOD = 1700, CAR = 900, MONTH = 30;

const T = (en: string, ar: string, hi: string): Text => ({ en, ar, hi });
const PART = T('Partition', 'غرفة مقسّمة', 'पार्टीशन'), WINDOW = T('Partition with a window', 'غرفة مقسّمة بنافذة', 'खिड़की वाला पार्टीशन'), STUDIO = T('Studio', 'استوديو', 'स्टूडियो'), ONE = T('One bedroom', 'غرفة نوم واحدة', 'एक बेडरूम'), TWO = T('Two bedrooms', 'غرفتا نوم', 'दो बेडरूम'), HIGH = T('Two bedrooms, 40th floor', 'غرفتا نوم في الطابق 40', 'दो बेडरूम, 40वीं मंज़िल');
const H = (id: string, step: HomeStep, name: Text, district: string, rent: number, room: RoomId, garage: number, x: number, y: number): Home => ({ id, step, name, district, x, y, room, rent, garage });
/** Rents a month follow the yearly asking rents of 2026 in docs/EXPAT_LIFE.md. No source gave a price for a partition, this one belongs to the game. */
export const RENTS: Home[] = [
  H('part-intl', 1, PART, 'International City', 1000, 'partition', 0, 10880, -8840), H('part-rigga', 1, PART, 'Al Rigga', 1300, 'partition', 0, 1700, 2150), H('part-karama', 1, WINDOW, 'Al Karama', 1600, 'partition', 0, 460, 330),
  H('deira', 2, STUDIO, 'Deira', 3300, 'studio', 1, 1500, 2300), H('jvc-studio', 2, STUDIO, 'Jumeirah Village Circle', 4500, 'studio', 1, -9284, -20868),
  H('jvc-one', 3, ONE, 'Jumeirah Village Circle', 6600, 'onebed', 1, -9050, -20350), H('marina-one', 3, ONE, 'Dubai Marina', 8600, 'onebed', 1, -15900, -18200),
  H('jvc-two', 4, TWO, 'Jumeirah Village Circle', 9400, 'twobed', 2, -9500, -20500), H('marina-two', 4, HIGH, 'Dubai Marina', 13100, 'twobed', 2, -16400, -18750),
];
const OWN: Record<string, Text> = {
  mirdif: T('Townhouse', 'تاون هاوس', 'टाउनहाउस'), bay: T('High floor apartment', 'شقة في طابق مرتفع', 'ऊँची मंज़िल का अपार्टमेंट'), marina: T('Apartment', 'شقة', 'अपार्टमेंट'),
  jumeirah: T('Garden villa', 'فيلا بحديقة', 'बगीचे वाला विला'), palm: T('Villa on the Palm', 'فيلا على النخلة', 'Palm पर विला'), downtown: T('Penthouse', 'بنتهاوس', 'पेंटहाउस'),
};
/** The small homes of older saves stay with their owners. Only the six big ones are for sale, else a studio for 24,000 ends the ladder. */
export const FOR_SALE: Home[] = PROPERTIES.filter(p => OWN[p.id]).map(p => ({ id: p.id, step: 5, name: OWN[p.id], district: p.district, x: p.x, y: p.y, room: 'penthouse', rent: 0, price: p.price, garage: p.garage }));
export const homes = (): Home[] => [...RENTS, ...FOR_SALE];
export const homeOf = (id: string): Home | null => RENTS.find(h => h.id === id) ?? null;
/** What the windows of a home show: the pictures homes_<name>_day and _night, taken in the game at the place of the home. A partition has no window. */
const VIEW: Record<string, string> = { deira: 'deira', 'jvc-studio': 'jvc', 'jvc-one': 'jvc', 'jvc-two': 'jvc', 'marina-one': 'marina', 'marina-two': 'canal', marina: 'marina', bay: 'bay', downtown: 'downtown', palm: 'palm', jumeirah: 'jumeirah', mirdif: 'mirdif' };
export const homeView = (id: string) => VIEW[id.replace(/^own-/, '')] ?? '';
/** Five percent of the rent of a year. */
export const depositFor = (h: Home) => Math.round(h.rent * 12 * .05);

const at = (name: string, ar: string, hi: string, x: number, y: number, kind: string, district: string): PlacePoint => ({ name, ar, hi, x, y, kind, district });
/** Every place is invented. rest = drives between two visits, story = the beat that shows it for the first time. */
const PLACES: Place[] = [
  { id: 'club', name: T('Night on the roof', 'ليلة على السطح', 'छत पर एक रात'), what: T('Music and dancing above Business Bay. From 21 years, doors open at nine in the evening.', 'موسيقى ورقص فوق الخليج التجاري. من عمر 21، والأبواب تفتح في التاسعة مساءً.', 'Business Bay के ऊपर संगीत और डांस। 21 साल से, दरवाज़ा रात नौ बजे खुलता है।'), at: at('Roof club, Business Bay', 'نادي السطح، الخليج التجاري', 'रूफ़ क्लब, Business Bay', -3009, -6905, 'nightlife', 'Business Bay'), cost: 250, from: 21, rest: 3, story: 'club-night', taxi: 70 },
  { id: 'safari', name: T('Desert safari', 'سفاري الصحراء', 'डेज़र्ट सफ़ारी'), what: T('A guide picks you up. Dunes at sunset, dinner in the camp, a camel and a lot of stars.', 'يأخذك المرشد من البيت. كثبان عند الغروب، وعشاء في المخيم، وجمل ونجوم كثيرة.', 'गाइड घर से ले जाता है। सूर्यास्त पर टीले, कैंप में खाना, ऊँट और ढेर सारे तारे।'), at: at('Desert near Al Lahbab', 'الصحراء قرب لهباب', 'Al Lahbab के पास रेगिस्तान', 29506, -22506, 'nature', 'Lahbab'), cost: 220, from: 15, rest: 5, story: 'safari-camp' },
  { id: 'dhow', name: T('Dinner on a dhow', 'عشاء على متن داو', 'ढो पर डिनर'), what: T('A wooden boat, a slow round through the Marina, dinner on the upper deck.', 'قارب خشبي وجولة هادئة في المارينا وعشاء على السطح العلوي.', 'लकड़ी की नाव, Marina का धीमा चक्कर, ऊपर के डेक पर खाना।'), at: at('Dhow pier, Dubai Marina', 'رصيف الداو، دبي مارينا', 'ढो घाट, Dubai Marina', -16400, -18480, 'marina', 'Dubai Marina'), cost: 180, from: 19.5, rest: 3, taxi: 130 },
  { id: 'skydeck', name: T('The view from the top', 'المنظر من الأعلى', 'ऊपर से नज़ारा'), what: T('The city at blue hour, when the streets switch on their lights.', 'المدينة ساعة الغسق، حين تضيء الشوارع.', 'शाम की नीली रोशनी में शहर, जब सड़कों की बत्तियाँ जलती हैं।'), at: at('View deck, Downtown', 'منصة المشاهدة، وسط المدينة', 'व्यू डेक, Downtown', -2605, -5294, 'landmark', 'Downtown Dubai'), cost: 190, from: 17, rest: 3, taxi: 60 },
  { id: 'beachclub', name: T('A day by the sea', 'يوم على البحر', 'समुद्र किनारे एक दिन'), what: T('A sunbed, warm water and nothing to do until the evening.', 'سرير شمسي وماء دافئ ولا شيء تفعله حتى المساء.', 'धूप वाली कुर्सी, गुनगुना पानी, और शाम तक कोई काम नहीं।'), at: at('Beach club, Umm Suqeim', 'نادي الشاطئ، أم سقيم', 'बीच क्लब, Umm Suqeim', -10690, -10830, 'beach', 'Umm Suqeim'), cost: 200, from: 10, rest: 3, taxi: 80 },
];

export const newLife = (from = 0): LifeState => ({ v: 1, home: '', deposit: 0, drives: 0, from, months: {}, moved: 0, late: 0, out: {}, seen: {}, note: null });
const running = (p: Profile) => !!p.story && p.story.beat !== '';
export const lifeOf = (p: Profile): LifeState => p.life ?? newLife(running(p) ? -1 : 0);
/** Day of the player. storyDay = day of the waiting beat, or of the last one. */
export const dayOf = (p: Profile, storyDay = 160) => { const l = lifeOf(p); return (p.story ? storyDay : 1) + (l.from < 0 ? 0 : l.drives - l.from); };
/** Drives until the next month ends, null while the story counts. */
export const nextMonth = (p: Profile) => { const l = lifeOf(p); return l.from < 0 ? null : MONTH - (l.drives - l.from) % MONTH; };

export function wageOf(p: Profile): number {
  const s = p.story;
  if (!s?.done.raise) return WAGE;
  if (s.beat || !s.done[CAREER.id]) return RAISED;
  return careerPay(s.choices[CAREER.id], lifeOf(p).months, RAISED);
}
/** What one month brings and costs right now. */
export function month(p: Profile) { const wage = wageOf(p), rent = homeOf(lifeOf(p).home)?.rent ?? 0, food = FOOD + (p.cars.length ? CAR : 0); return { wage, rent, food, rest: wage - rent - food }; }
/** A month ends. The key keeps it from counting twice, on this device or on another one. */
export function payMonth(p: Profile, key: string, n = 0): Profile {
  const l = lifeOf(p); if (Object.hasOwn(l.months, key)) return p; const m = month(p), short = p.money + m.rest < 0, balance = Math.max(0, p.money + m.rest);
  const q: Profile = { ...p, money: balance, life: { ...l, months: { ...l.months, [key]: balance - p.money }, late: short ? l.late + 1 : 0, note: n ? { n, ...m, balance, ...(short ? { late: true } : {}) } : l.note } };
  return n && q.life!.late > 1 ? down(q) : q;
}
/** Two months without enough money: the cheapest home one step below. The old deposit pays the new one, the rest comes back. */
function down(p: Profile): Profile {
  const l = p.life!, now = homeOf(l.home), next = now && RENTS.filter(h => h.step === Math.max(1, now.step - 1) && h.rent < now.rent).sort((a, b) => a.rent - b.rent)[0]; if (!next) return p; const deposit = Math.min(l.deposit, depositFor(next)), back = l.deposit - deposit;
  return { ...p, money: p.money + back, life: { ...l, home: next.id, deposit, moved: l.moved + back, late: 0, note: l.note && { ...l.note, balance: p.money + back, movedTo: next.name } } };
}
/** A drive is over. After the story it is a day, and every 30 days a month. */
export function lived(p: Profile): Profile {
  const l = lifeOf(p), drives = l.drives + 1; let q: Profile = { ...p, life: { ...l, drives } }; if (l.from < 0) return q;
  for (let n = 1; n <= Math.floor((drives - l.from) / MONTH); n++) q = payMonth(q, `m${n}`, n); return q;
}
/** The last beat of the story: from here on the drives are the days. */
export const settled = (p: Profile): Profile => { const l = lifeOf(p); return l.from < 0 ? { ...p, life: { ...l, from: l.drives } } : { ...p, life: l }; };

/** pay = first month + deposit - back, below zero = money comes back. keep has to stay in the account. short = what is missing for both, 0 = the player moves today. */
export function moveCost(p: Profile, id: string) {
  const h = homes().find(q => q.id === id), back = lifeOf(p).deposit, own = !!h && h.step === 5, first = !h || p.properties.includes(id) && own ? 0 : own ? h.price! : h.rent, deposit = h && !own ? depositFor(h) : 0, pay = first + deposit - back, keep = h && !own ? h.rent * 2 : 0;
  return { first, deposit, back, pay, keep, short: Math.max(0, pay + keep - p.money) };
}
/** Homes to rent open with the first studio of the story, or without a story. */
export const mayMove = (p: Profile) => !p.story || p.story.licence === 'full' && (!running(p) || (homeOf(lifeOf(p).home)?.step ?? 5) > 1);
/** The profile after the move, null when it is not possible. */
export function moveTo(p: Profile, id: string): Profile | null {
  const h = homes().find(q => q.id === id), l = lifeOf(p); if (!h) return p.properties.includes(id) ? homeAgain(p, id) : null; const c = moveCost(p, id), own = h.step === 5;
  if (c.short || !mayMove(p) || (own ? !l.home && p.home === id : l.home === id)) return null;
  return { ...p, money: p.money - c.pay, properties: own && !p.properties.includes(id) ? [...p.properties, id] : p.properties, home: own ? id : null, life: { ...l, home: own ? '' : id, deposit: c.deposit, moved: l.moved - c.pay + (own ? c.first : 0), late: 0, months: own && c.first ? { ...l.months, [`buy-${id}`]: -c.first } : l.months } };
}
/** Back into a home the player owns. The deposit of the rented one comes back. */
export const homeAgain = (p: Profile, id: string): Profile | null => { if (!p.properties.includes(id)) return null; const l = lifeOf(p); return { ...p, home: id, money: p.money + l.deposit, life: { ...l, home: '', deposit: 0, moved: l.moved + l.deposit, late: 0 } }; };
/** The story gives a home. Its option already took the first month and the deposit. The deposit of the old home comes back, but not a second time when the player answers `again` after a reload. */
export function housed(p: Profile, id: string, again = false): Profile { const h = homeOf(id), l = lifeOf(p); if (!h) return p; const back = again ? 0 : l.deposit; return { ...p, money: p.money + back, home: null, life: { ...l, home: id, deposit: depositFor(h), moved: l.moved + back } }; }

/** Average reward of the missions that are open now, for a good but not perfect drive. */
export function missionPay(p: Profile) { const open = [...JOURNEYS, ...ASSESSMENTS, ...HAZARDS].filter(m => m.level <= p.level); return Math.round(open.reduce((n, m) => n + m.reward, 0) / Math.max(1, open.length) * .9 / 10) * 10; }

export function outings(p: Profile): Outing[] {
  const l = lifeOf(p), licence = !p.story || p.story.licence === 'full';
  return PLACES.map(({ rest, story, ...o }) => ({ ...o, picture: `./assets/outings/${o.id}.webp`, been: l.out[o.id] ?? 0, wait: Object.hasOwn(l.seen, o.id) ? Math.max(0, l.seen[o.id] + rest - l.drives) : 0, needs: [{ id: 'licence' as const, ok: licence }, ...(story ? [{ id: 'story' as const, ok: !running(p) || !!p.story!.done[story] }] : [])] }));
}
export const outingCost = (o: Pick<Outing, 'cost' | 'taxi'>, way: Way) => o.cost + (way === 'taxi' ? o.taxi ?? 0 : 0);
export const mayGo = (p: Profile, id: string, way: Way = 'drive') => { const o = outings(p).find(q => q.id === id); return !!o && !o.wait && o.needs.every(n => n.ok) && p.money >= outingCost(o, way); };
/** After the evening: the player pays and remembers it. */
export function wentOut(p: Profile, id: string, way: Way = 'drive'): Profile { const o = PLACES.find(q => q.id === id); if (!o) return p; const l = lifeOf(p); return { ...p, money: Math.max(0, p.money - outingCost(o, way)), life: { ...l, out: { ...l.out, [id]: (l.out[id] ?? 0) + 1 }, seen: { ...l.seen, [id]: l.drives } } }; }

/** Older saves. Their homes stay. Who is still in the first weeks of the story moves to the partition of the same district and gets the difference back. */
const OLD: Record<string, [string, number]> = { karama: ['part-karama', 5600], deira: ['part-rigga', 4640], intl: ['part-intl', 4000] };
export function migrate(p: Profile): Profile {
  if (p.life) return p; const s = p.story, life = lifeOf(p); if (!s || !running(p) || s.done.commute) return { ...p, life };
  const was = s.choices['first-home'], h = homeOf(OLD[was]?.[0] ?? ''); if (!h) return { ...p, home: null, properties: [], life };
  const back = OLD[was][1] - h.rent - depositFor(h);
  return { ...p, money: p.money + back, home: null, properties: p.properties.filter(q => q !== was), life: { ...life, home: h.id, deposit: depositFor(h), months: { 'first-home': back } } };
}
