import { resolve } from 'node:path';

interface Info { importedIds: readonly string[] } interface Ctx { getModuleInfo(id: string): Info | null }
const MAIN = resolve('index.html'), ADMIN = resolve('admin/index.html');

/**
 * Which file of the build a module goes into. Without this the page asks for more than 40 small files, because everything that a later part shares with the start gets a file of its own.
 * shared: what the admin page uses too. three: the library, it stays the same from release to release. game: all the start needs. Everything else, the city (src/render/city.ts), the rooms or the people for example, still comes when it is needed.
 */
export function chunkGroups() {
  let sets: Record<'shared' | 'three' | 'game', (id: string) => boolean> | null = null;
  const sort = (ctx: Ctx) => {
    const reach = (root: string) => { const s = new Set<string>(), l = [root]; for (let q = l.pop(); q; q = l.pop()) if (!s.has(q)) { s.add(q); l.push(...ctx.getModuleInfo(q)?.importedIds ?? []); } return s; };
    const main = reach(MAIN), admin = reach(ADMIN);
    return sets = { shared: id => main.has(id) && admin.has(id), three: id => main.has(id) && /[\\/]node_modules[\\/]three[\\/]/.test(id), game: id => main.has(id) && !/[\\/]src[\\/]main\.ts$|\.html$/.test(id) };
  };
  return (['shared', 'three', 'game'] as const).map((name, i) => ({ debugName: name, priority: 9 - i, name: (id: string, ctx: Ctx) => (sets ?? sort(ctx))[name](id) ? name : null }));
}
