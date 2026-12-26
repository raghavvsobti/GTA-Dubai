import type { ComponentChildren } from 'preact';
import data from './cover.json';
import { useUi } from './ctx';
import { dict, languages } from './i18n';
import { Credit } from './parts';

type Form = 'wide' | 'tall';
const url = (q: string) => q ? `url(${q})` : 'none';
/** The picture covers the screen, so a narrow window needs more pixels than its width. The page asks for the same sizes in index.html. */
const SIZES: Record<Form, string> = { wide: 'max(100vw, 177.8vh)', tall: 'max(100vw, 56.3vh)' };
const Source = ({ form, type }: { form: Form; type: 'avif' | 'webp' }) => <source media={form === 'tall' ? '(orientation: portrait)' : '(orientation: landscape)'} type={`image/${type}`} srcset={data[form].sizes.map(w => `./assets/cover/${form}-${w}.${type} ${w}w`).join(', ')} sizes={SIZES[form]} />;

/** A picture taken from the game: a car on a street of Dubai late in the day. tools/coverPhoto.mjs takes it again. Shown while no 3D view exists: loading, account, first start and errors. */
export function Cover() {
  return <picture class="cover" aria-hidden="true" style={{ '--wide': url(data.wide.tiny), '--tall': url(data.tall.tiny) }}>
    {(['tall', 'wide'] as const).map(f => (['avif', 'webp'] as const).map(t => <Source key={f + t} form={f} type={t} />))}
    <img src="./assets/cover/wide-1280.webp" alt="" decoding="async" fetchpriority="high" draggable={false} />
  </picture>;
}

/** Cover, name of the game and one panel. bar = something at the lower edge. plain = the panel has the heading of the page. */
export function Front({ children, bar, plain }: { children?: ComponentChildren; bar?: ComponentChildren; plain?: boolean }) {
  const { tr, lang } = useUi(), Name = plain ? 'p' : 'h1';
  return <main class={`front ${children ? 'front-panel' : ''}`}><Cover />
    <header class="front-name"><Name class="front-app">{tr('app')}</Name><p class="front-also" aria-hidden="true">{languages.filter(l => l !== lang).map(l => <span key={l} lang={l} dir={dict(l).dir}>{dict(l).ui.app}</span>)}</p><p>{tr('tagline')}</p></header>
    {bar}{children}<Credit />
  </main>;
}
