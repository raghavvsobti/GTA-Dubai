import type { Lang } from '../../game/api';
import { useUi } from '../ctx';
import { dict } from '../i18n';
import { pw, type PlayWord } from './words';

type P = Record<string, string | number>;
export const usePlay = () => { const { lang } = useUi(), other = dict(lang).companion as Lang; return { w: (k: PlayWord, p?: P) => pw(k, lang, p), both: { lang: other, dir: dict(other).dir, w: (k: PlayWord, p?: P) => pw(k, other, p) } }; };
