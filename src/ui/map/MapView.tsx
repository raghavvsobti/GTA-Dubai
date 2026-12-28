import { useEffect, useMemo, useRef } from 'preact/hooks';
import type { CoverageRow } from '../../game/api';
import type { PoliceView } from '../../game/police/types';
import { useSize, useUi } from '../ctx';
import { dict } from '../i18n';
import { Icon } from '../icons';
import { useCoverage } from './coverage';
import { MapEngine, type Insets, type MapLine, type Pin } from './view';

export const COVERAGE_MARK: Record<string, string> = { unverified: '?', partial: '/', verified: '✓' };
const NONE: Insets = { l: 40, t: 50, r: 40, b: 30 };

interface Props {
  routes?: MapLine[]; pins?: Pin[]; coverage?: boolean; still?: boolean; label: string;
  /** points to show. The camera moves when focusKey changes */ focus?: ArrayLike<number>; focusKey?: string; /** l is the side where lines of text start */ inset?: Insets; maxK?: number;
  onTap?: (x: number, y: number, k: number) => void; /** shows the zone and the units of a running chase */ police?: PoliceView | null; locate?: () => ArrayLike<number>; /** key that shows the whole route again */ whole?: { label: string; on: () => void };
}

/** Road map drawn from the routing graph. */
export function MapView({ routes = [], pins = [], coverage = false, still = false, label, focus, focusKey = '', inset: logical = NONE, maxK, onTap, locate, whole, police = null }: Props) {
  const { api, lang, settings, tr } = useUi(), [box, size] = useSize<HTMLDivElement>(), canvas = useRef<HTMLCanvasElement>(null), engine = useRef<MapEngine | null>(null), districts = useCoverage(), fitted = useRef('');
  const g = api.graph, inset = dict(lang).dir === 'rtl' ? { ...logical, l: logical.r, r: logical.l } : logical;
  useEffect(() => { if (!g || !canvas.current) return; const e = engine.current = new MapEngine(canvas.current, g, !still); return () => { e.dispose(); engine.current = null; }; }, [g, still]);
  useEffect(() => { engine.current?.resize(size.w, size.h); }, [size, g]);
  const layer = useMemo(() => ({ lang, districts, coverage, routes, pins, police, gulf: tr('gulf'), statusMark: (r: CoverageRow) => COVERAGE_MARK[r.status] ?? '?' }), [lang, districts, coverage, routes, pins, police]);
  useEffect(() => { engine.current?.setLayer(layer); }, [layer, g]);
  useEffect(() => { const e = engine.current; if (e) { e.onTap = onTap ?? null; e.still = settings.reduceMotion; } });
  useEffect(() => {
    if (!focus?.length || !size.w || !engine.current) return;
    const id = `${focusKey}/${size.w}x${size.h}/${Object.values(inset).map(Math.round).join()}` /* the panel is measured after the map */; if (fitted.current === id) return;
    engine.current.fit(focus, inset, fitted.current ? 550 : 0, maxK); fitted.current = id;
  }, [focusKey, size, g, focus, inset.l, inset.r, inset.t, inset.b]);
  return <div class="map" ref={box}>
    <canvas ref={canvas} tabIndex={still ? -1 : 0} role={still ? 'img' : 'application'} aria-label={label} />
    {!still && <div class="map-tools">
      {whole && <button class="tool" aria-label={whole.label} title={whole.label} onClick={whole.on}><Icon n="road" /></button>}
      {locate && <button class="tool" aria-label={tr('centre')} onClick={() => engine.current?.fit(locate(), inset, 550, .35)}><Icon n="locate" /></button>}
      <button class="tool" aria-label={tr('zoom_in')} onClick={() => engine.current?.zoomBy(1.8)}><Icon n="plus" /></button>
      <button class="tool" aria-label={tr('zoom_out')} onClick={() => engine.current?.zoomBy(1 / 1.8)}><Icon n="minus" /></button>
    </div>}
  </div>;
}
