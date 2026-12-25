import { render } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { current, signIn, signOut, whenExpired, type Session } from './api';
import { MapPage } from './map-page';
import { Audit, CoveragePage, Missions, Performance, Releases, Reports, Review, Rules } from './pages';
import './style.css';
import { cx, Field, Problem, useAction } from './ui';

const PAGES: [string, string, boolean][] = [['map', 'Map', false], ['review', 'Corrections', false], ['reports', 'Player reports', true], ['coverage', 'Coverage', false], ['missions', 'Missions', false], ['rules', 'Rules', false], ['releases', 'Releases', false], ['performance', 'Performance', true], ['audit', 'Audit log', true]];
const route = () => { const [page, id] = location.hash.replace(/^#\/?/, '').split('?')[0].split('/'); return { page: page || 'map', id: id ? decodeURIComponent(id) : null, full: location.hash }; };

function Login({ done, expired }: { done: (s: Session) => void; expired: boolean }) {
  const [u, setU] = useState(''), [p, setP] = useState(''), a = useAction();
  return <main class="login"><form onSubmit={e => { e.preventDefault(); void a.run(async () => done(await signIn(u, p))); }}>
    <h1>Drive Dubai map desk</h1>{expired && <p class="warn">Your session ended. Sign in again.</p>}
    <Field label="Username"><input required autofocus autocomplete="username" autocapitalize="none" spellcheck={false} value={u} onInput={e => setU(e.currentTarget.value)} /></Field>
    <Field label="Password"><input required type="password" autocomplete="current-password" value={p} onInput={e => setP(e.currentTarget.value)} /></Field>
    <Problem e={a.error} /><button class="primary" disabled={a.busy}>{a.busy ? 'Signing in…' : 'Sign in'}</button>
  </form></main>;
}

function App() {
  const [s, setS] = useState(current()), [expired, setExpired] = useState(false), [r, setR] = useState(route());
  useEffect(() => { const h = () => setR(route()); addEventListener('hashchange', h); whenExpired(() => { setS(null); setExpired(true); }); return () => removeEventListener('hashchange', h); }, []);
  const pages = PAGES.filter(p => !p[2] || s?.user.role === 'admin'), page = pages.find(p => p[0] === r.page) ?? pages[0];
  useEffect(() => { document.title = `${s ? page[1] : 'Sign in'}, Drive Dubai map desk`; }, [page, s]);
  if (!s) return <Login expired={expired} done={v => { setS(v); setExpired(false); }} />;
  const review = (id: string | null) => { location.hash = id ? `#/review/${id}` : '#/review'; };
  return <><a class="skip" href="#main" onClick={e => { e.preventDefault(); document.getElementById('main')?.focus(); }}>Skip to content</a>
    <nav aria-label="Sections"><strong>Drive Dubai<small>Map desk</small></strong><ul>{pages.map(([k, t]) => <li><a href={`#/${k}`} class={cx(page[0] === k && 'on')} aria-current={page[0] === k ? 'page' : undefined}>{t}</a></li>)}</ul>
      <div class="who"><span>{s.user.name}<small>{s.user.role}</small></span><button class="small" onClick={() => void signOut().then(() => { setS(null); setExpired(false); })}>Sign out</button></div></nav>
    <main id="main" tabIndex={-1}>{page[0] === 'map' ? <MapPage key={r.full} open={review} /> : page[0] === 'review' ? <Review id={r.id} open={review} /> : page[0] === 'reports' ? <Reports /> : page[0] === 'coverage' ? <CoveragePage /> : page[0] === 'missions' ? <Missions /> : page[0] === 'rules' ? <Rules /> : page[0] === 'releases' ? <Releases /> : page[0] === 'performance' ? <Performance /> : <Audit />}</main></>;
}
render(<App />, document.getElementById('app')!);
