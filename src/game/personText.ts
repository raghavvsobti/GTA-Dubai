import type { Lang } from './api';

/** What is said when a car meets people. rules = the line of the story, school, tests and missions. */
const LINES = {
  jump: ['Hey!', 'انتبه!', 'अरे!'],
  scold: ['Watch where you drive!', 'انتبه وأنت تقود!', 'देखकर चलाओ!'],
  hard: ['My arm! Give me a minute.', 'ذراعي! أعطني دقيقة.', 'मेरा हाथ! ज़रा रुको।'],
  out: ['They do not get up.', 'لا ينهض.', 'वह नहीं उठ रहा।'],
  rules: ['You hit a person. Stop and help.', 'لقد صدمت شخصاً. توقف وساعده.', 'आपने एक व्यक्ति को टक्कर मार दी। रुकें और मदद करें।'],
} as const;
export type PersonLine = keyof typeof LINES;
export const personLine = (k: PersonLine, lang: Lang) => LINES[k][lang === 'ar' ? 1 : lang === 'hi' ? 2 : 0];
