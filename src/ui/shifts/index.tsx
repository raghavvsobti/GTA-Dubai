/** Paid shifts and the car they pay for: the parts of the screens. The rules are in src/game/shifts.ts. */
import { useEffect } from 'preact/hooks';
import type { Lang } from '../../game/api';
import { useCount } from '../count';
import { bought, buyUsed, carGoal, USED } from '../../game/shifts';
import { useHud, useStore, useUi } from '../ctx';
import { Icon } from '../icons';
import { Bar, Btn } from '../parts';

const W = {
  menu: ['Paid shifts', 'ورديات مدفوعة', 'पैसे वाली शिफ़्ट'], menu_d: ['3 minutes, care pays', '3 دقائق، العناية تكسب', '3 मिनट, ध्यान के पैसे'],
  skip: ['Skip', 'تخطَّ', 'आगे बढ़ें'], paid: ['Paid: {m}', 'الأجر: {m}', 'मिले: {m}'],
  car: ['Your used car', 'سيارتك المستعملة', 'आपकी पुरानी कार'], of: ['{a} of {b} from shifts', '{a} من {b} من الورديات', 'शिफ़्ट से {b} में से {a}'],
  more: ['{n} more shifts', 'ورديات أخرى: {n}', '{n} शिफ़्ट और'], one: ['1 more shift', 'وردية أخرى واحدة', 'बस 1 शिफ़्ट और'], licence: ['Saved. You take it with your licence.', 'المبلغ جاهز. تأخذها مع رخصتك.', 'पैसे जमा हैं। लाइसेंस के साथ कार लें।'],
  full: ['Saved. No free parking space.', 'المبلغ جاهز. لا يوجد موقف فارغ.', 'पैसे जमा हैं। पार्किंग की जगह नहीं है।'], short: ['Saved. Your account needs {m}.', 'المبلغ جاهز. يحتاج حسابك إلى {m}.', 'पैसे जमा हैं। खाते में {m} चाहिए।'], take: ['Take the car for {m}', 'خذ السيارة مقابل {m}', '{m} में कार लें'],
  drive: ['Drive this car', 'قُد هذه السيارة', 'यह कार चलाएँ'], garage: ['In your garage', 'في مرآبك', 'आपके गैराज में'],
  note: ['2011 Sunny, 212,000 km. {m} down, the rest in the monthly costs.', 'صني 2011، 212,000 كم. دفعة أولى {m}، والباقي ضمن المصاريف الشهرية.', '2011 की Sunny, 212,000 किमी। पहले {m}, बाक़ी महीने के खर्च में।'],
};
const word = (k: keyof typeof W, lang: Lang, p: Record<string, string> = {}) => W[k][{ en: 0, ar: 1, hi: 2 }[lang]].replace(/\{(\w+)\}/g, (_, q) => p[q] ?? '');
export const SHIFT_WORDS = W, shiftWord = (k: keyof typeof W, lang: Lang) => word(k, lang);

/** The look ahead that opens the story can be left with one press, like the taxi ride. */
export function SkipAhead() {
  const { api, lang } = useUi(), on = useHud(h => !!h.ahead && !h.ride); return on ? <aside class="st-ride"><button type="button" onClick={() => api.endDrive()}><span>{word('skip', lang)}</span><Icon n="next" size={18} flip /></button></aside> : null;
}
/** On the result card of a yard shift. */
export function ShiftPaid({ aed }: { aed?: number }) { return aed ? <Pay aed={aed} /> : null; }
/** The amount runs up in big figures with the sound of a reward, and the bar of the used car stands below it. */
function Pay({ aed }: { aed: number }) {
  const { lang, fmt } = useUi(), n = useCount(aed, 0, 200); useEffect(() => { globalThis.dispatchEvent?.(new Event('dd-win')); }, []);
  return <div class="shift-pay" role="status" aria-label={word('paid', lang, { m: fmt.money(aed) })}><strong aria-hidden="true">+{fmt.money(Math.round(n))}</strong><CarFund small /></div>;
}

/** The bar in the garage and the showroom: how far the shifts have come towards the used car. */
/** A car you own is not for sale to you again: take it, or go to the one you already drive in the garage. */
export function OwnedAct({ index }: { index: number }) {
  const { lang, api, open } = useUi(), active = useStore(api.profile).activeCar === index;
  return active ? <Btn look="go" ic="garage" onClick={() => open('garage')}>{word('garage', lang)}</Btn> : <Btn look="go" ic="check" onClick={() => api.selectCar(index)}>{word('drive', lang)}</Btn>;
}

export function CarFund({ small }: { /** on the result card: the bar and what is missing, nothing to press */ small?: boolean }) {
  const { api, lang, fmt, toast } = useUi(), p = useStore(api.profile); if (bought(p)) return null;
  const g = carGoal(p), licensed = !p.story || p.story.licence === 'full', full = p.cars.length >= api.carSpaces(), money = fmt.money;
  const take = () => { const q = buyUsed(api.profile.value, api.carSpaces()); if (!q) return; api.profile.patch({ money: q.money, cars: q.cars, activeCar: q.activeCar, shifts: q.shifts, updated: new Date().toISOString() }); toast(word('car', lang)); };
  return <section class="car-fund" aria-label={word('car', lang)}>
    <p><b>{word('car', lang)}</b> <span>{g.left ? word(g.shifts === 1 ? 'one' : 'more', lang, { n: fmt.num(g.shifts) }) : ''}</span></p>
    <Bar value={g.have / g.of * 100} /><small dir="auto">{word('of', lang, { a: money(g.have), b: money(g.of) })}{small ? '' : `. ${word('note', lang, { m: money(USED.down) })}`}</small>
    {!small && !g.left && (!licensed ? <p>{word('licence', lang)}</p> : full ? <p>{word('full', lang)}</p> : p.money < USED.down ? <p>{word('short', lang, { m: money(USED.down) })}</p> : <Btn look="go" onClick={take}>{word('take', lang, { m: money(USED.down) })}</Btn>)}
  </section>;
}
