import { useState } from 'preact/hooks';
import type { InputKind, Lang, Settings } from '../../game/api';
import { useStore, useUi } from '../ctx';
import { dict, languages, type Key } from '../i18n';
import { Bi, Btn, Credit } from '../parts';
import { Icon, type IconName } from '../icons';
import { Scene } from '../Scene';

export function Loading() {
  const { api, tr, fmt } = useUi(), { stage, pct } = useStore(api.loading), p = Math.max(0, Math.min(100, pct));
  return <main class="splash"><Scene dashes={p / 100} />
    <div class="splash-sign sign hang"><h1><Bi k="app" /></h1><p>{tr('tagline')}</p>
      <div class="splash-load" role="progressbar" aria-valuenow={Math.round(p)} aria-valuemin={0} aria-valuemax={100} aria-label={tr('loading')}><span>{stage ? tr(`load_${stage}` as Key) : tr('load_wait')}</span><b>{fmt.num(p)}%</b></div>
    </div>
    <Credit />
  </main>;
}

export function ErrorScreen() {
  const { api, tr, tx } = useUi(), text = useStore(api.error);
  return <main class="splash"><Scene />
    <div class="splash-sign sign hang" role="alert"><h1>{tr('error_title')}</h1><p>{tx(text)}</p><p>{tr('error_help')}</p>
      <div class="acts"><Btn look="go" ic="restart" onClick={() => location.reload()}>{tr('retry')}</Btn><Btn look="quiet" onClick={() => api.go('menu')}>{tr('open_menu')}</Btn></div>
    </div>
  </main>;
}

type Exp = 'new' | 'some' | 'local';
const EXPERIENCE: Record<Exp, Partial<Settings>> = { new: { coach: 'full', density: 'light' }, some: { coach: 'full', density: 'normal' }, local: { coach: 'errors', density: 'normal' } };
const INPUTS: { id: InputKind; ic: IconName }[] = [{ id: 'touch', ic: 'phone' }, { id: 'keyboard', ic: 'keyboard' }, { id: 'gamepad', ic: 'gamepad' }, { id: 'wheel', ic: 'wheel' }];

export function Onboarding() {
  const { api, tr, lang, input } = useUi(), [step, setStep] = useState(1), [name, setName] = useState(''), [exp, setExp] = useState<Exp>('some'), [dev, setDev] = useState<InputKind>(input), [story, setStory] = useState(true);
  const next = (e: Event) => {
    e.preventDefault(); if (step < 4) { setStep(step + 1); return; }
    api.settings.patch({ ...EXPERIENCE[exp], input: dev === input ? 'auto' : dev }); api.createProfile(name.trim(), story);
  };
  const choice = (on: boolean, pick: () => void, title: string, sub?: string, ic?: IconName) => <button type="button" class="choice" role="radio" aria-checked={on} onClick={pick}>{ic && <Icon n={ic} />}<span><b>{title}</b>{sub && <small>{sub}</small>}</span><Icon n="check" size={20} /></button>;
  return <main class="splash splash-form"><Scene dashes={step / 4} />
    <form class="ob" onSubmit={next}>
      <header class="sign ob-sign"><h1><Bi k={step === 1 ? 'app' : step === 2 ? 'm_story' : step === 3 ? 'm_drive' : 'ob_notice'} /></h1><span>{tr('ob_step', { n: step, of: 4 })}</span></header>
      <div class="ob-body" key={step}>
        {step === 1 && <><h2>{tr('ob_hello')}</h2><div class="choices choices-row" role="radiogroup" aria-label={tr('ob_hello')}>{languages.map((l: Lang) => <span key={l} lang={l}>{choice(l === lang, () => api.settings.patch({ lang: l }), dict(l).name)}</span>)}</div>
          <label class="text-field"><h2>{tr('ob_name')}</h2><input required maxLength={24} autocomplete="nickname" placeholder={tr('ob_name_ph')} value={name} onInput={e => setName(e.currentTarget.value)} /></label></>}
        {step === 2 && <><h2>{tr('ob_how')}</h2><div class="choices" role="radiogroup" aria-label={tr('ob_how')}>{choice(story, () => setStory(true), tr('ob_story'), tr('ob_story_d'), 'phone')}{choice(!story, () => setStory(false), tr('ob_free'), tr('ob_free_d'), 'road')}</div></>}
        {step === 3 && <><h2>{tr('ob_exp')}</h2><div class="choices" role="radiogroup" aria-label={tr('ob_exp')}>{(['new', 'some', 'local'] as const).map(x => choice(x === exp, () => setExp(x), tr(`exp_${x}`), tr(`exp_${x}_d`)))}</div>
          <h2>{tr('ob_controls')}</h2><div class="choices choices-row choices-4" role="radiogroup" aria-label={tr('ob_controls')}>{INPUTS.map(i => choice(i.id === dev, () => setDev(i.id), tr(`input_${i.id}`), undefined, i.ic))}</div></>}
        {step === 4 && <ul class="notice"><li><Icon n="shield" /><p>{tr('ob_notice_1')}</p></li><li><Icon n="road" /><p>{tr('ob_notice_2')}</p></li><li><Icon n="info" /><p>{tr('ob_notice_3')}</p></li></ul>}
      </div>
      <footer class="sheet-foot">{step > 1 && <Btn onClick={() => setStep(step - 1)}>{tr('back')}</Btn>}<Btn look="go" type="submit">{tr(step === 4 ? 'ob_agree' : 'next')}</Btn></footer>
    </form>
  </main>;
}
