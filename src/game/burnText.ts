/** The line over a car that burns. */
import type { Lang } from './api';
const BURNS: Record<Lang, string> = { en: 'The engine burns. Get out.', ar: 'المحرك يحترق. انزل من السيارة.', hi: 'इंजन जल रहा है। बाहर निकलें।' };
const OUT: Record<Lang, string> = { en: 'The car is burnt out. Put car back to get a repaired one.', ar: 'احترقت السيارة. أعد السيارة إلى الطريق لتحصل على سيارة مصلحة.', hi: 'गाड़ी पूरी जल गई। ठीक गाड़ी के लिए गाड़ी वापस रखें।' };
const BLOWN: Record<Lang, string> = { en: 'You got out in one piece. The car did not.', ar: 'خرجت سالما. السيارة لم تخرج سالمة.', hi: 'आप सही-सलामत निकले। गाड़ी नहीं।' };
export const blastLine = (lang: Lang) => BLOWN[lang];
export const burnLine = (lang: Lang, out = false) => (out ? OUT : BURNS)[lang];
