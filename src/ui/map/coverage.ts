import { useEffect, useState } from 'preact/hooks';
import type { CoverageRow, GameApi } from '../../game/api';
import { useUi } from '../ctx';

const cache = new WeakMap<GameApi, Promise<CoverageRow[]>>();
/** Districts with coverage figures, largest road length first. The map also uses them as district labels. */
export function useCoverage(): CoverageRow[] {
  const { api } = useUi(), [rows, set] = useState<CoverageRow[]>([]);
  useEffect(() => {
    let live = true, p = cache.get(api);
    if (!p) { p = api.coverage().then(r => [...r].sort((a, b) => b.km - a.km)); cache.set(api, p); p.catch(() => cache.delete(api)); }
    p.then(r => { if (live) set(r); }, () => { /* labels are optional, the map still works */ });
    return () => { live = false; };
  }, [api]);
  return rows;
}
