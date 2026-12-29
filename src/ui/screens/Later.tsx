/** A screen that is not part of the first load. It is asked for as soon as the city stands (early), so it is there long before it is needed. Without a line a button asks again. */
import type { ComponentType } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { Btn } from '../parts';
import { Front } from '../Cover';
import { useUi } from '../ctx';
import { Loading } from './Start';

export function later<P extends object>(get: () => Promise<ComponentType<P>>) {
  let have: ComponentType<P> | null = null, asked: Promise<void> | null = null;
  /* a request that failed is forgotten, so the next one asks again */ const load = () => asked ??= get().then(c => { have = c; }, e => { asked = null; throw e; });
  function Later(p: P) {
    const { api, tr } = useUi(), [, show] = useState(0), [lost, setLost] = useState(false), ask = () => { setLost(false); load().then(() => show(n => n + 1), () => setLost(true)); };
    useEffect(() => { if (!have) ask(); }, []);
    if (have) { const C = have; return <C {...p} />; }
    return lost ? <Front><div class="front-card" role="alert"><p>{tr('error_help')}</p>
      <div class="acts"><Btn look="go" ic="restart" onClick={ask}>{tr('retry')}</Btn><Btn look="quiet" onClick={() => api.go('menu')}>{tr('open_menu')}</Btn></div></div></Front> : <Loading />;
  }
  return Object.assign(Later, { early: () => { load().catch(() => { }); } });
}
