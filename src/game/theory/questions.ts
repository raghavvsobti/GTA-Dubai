import type { Question } from './engine';
import { care } from './bank/care';
import { lanes } from './bank/lanes';
import { road } from './bank/road';
import { signs } from './bank/signs';

/** Our own questions. None comes from another question bank. */
export const QUESTIONS: Question[] = [...signs, ...road, ...care, ...lanes];
