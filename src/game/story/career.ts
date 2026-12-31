import type { Beat, Text } from './types';

const T = (en: string, ar: string, hi: string): Text => ({ en, ar, hi });

/** A year in Dubai. The first payslip comes only after the player leaves
 * the story. All amounts are fictional game income in AED after work costs. */
export const CAREER = {
  id: 'second-year', chapter: 'city', day: 365, t: 'choice', from: 'hr',
  title: T('The second year', 'السنة الثانية', 'दूसरा साल'),
  goal: T('Choose your next job.', 'اختر عملك القادم.', 'अपना अगला काम चुनें।'),
  ask: T('Three offers. Which one will you take? Payday comes every 30 drives.',
    'ثلاثة عروض. أيها ستختار؟ يصلك الدخل كل 30 رحلة.',
    'तीन प्रस्ताव हैं। किसे चुनेंगे? हर 30 ड्राइव के बाद पैसे मिलेंगे।'),
  options: [
    { id: 'dispatch', text: T('Plan routes for the fleet', 'خطّط مسارات الأسطول', 'गाड़ियों के रास्ते तय करें'),
      note: T('AED 12,000 in month one, then 10,000 a month.',
        '12,000 درهم في الشهر الأول، ثم 10,000 شهرياً.',
        'पहले महीने 12,000 दिरहम, फिर हर महीने 10,000।') },
    { id: 'mentor', text: T('Train new drivers', 'درّب السائقين الجدد', 'नए ड्राइवरों को सिखाएँ'),
      note: T('A steady AED 10,500 every month.', 'دخل ثابت قدره 10,500 درهم شهرياً.', 'हर महीने तय 10,500 दिरहम।') },
    { id: 'delivery', text: T('Start a delivery business', 'أسّس مشروع توصيل', 'अपना डिलीवरी का काम शुरू करें'),
      note: T('After costs, AED 8,000 in month one, 10,000 in month two, then 12,000 a month.',
        'بعد التكاليف، 8,000 درهم في الشهر الأول و10,000 في الثاني، ثم 12,000 شهرياً.',
        'ख़र्च के बाद पहले महीने 8,000 दिरहम, दूसरे में 10,000, फिर हर महीने 12,000।') },
  ],
} satisfies Extract<Beat, { t: 'choice' }>;

/** Use the keys already in the ledger so a reload never repeats a bonus.
 * Historical accounts without an offer keep the old wage. */
export function careerPay(choice: string | undefined, ledger: Record<string, number>, base: number) {
  const first = Object.hasOwn(ledger, 'm1');
  switch (choice) {
    case 'dispatch': return first ? 10000 : 12000;
    case 'mentor': return 10500;
    case 'delivery': return !first ? 8000 : Object.hasOwn(ledger, 'm2') ? 12000 : 10000;
    default: return base;
  }
}
