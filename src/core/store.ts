/** Minimal observable value. The HUD reads `value` every frame; menus subscribe. */
export class Store<T> {
  private subs = new Set<(v: T) => void>();
  constructor(public value: T) {}
  set(v: T) { this.value = v; for (const f of this.subs) f(v); }
  patch(p: Partial<T>) { this.set({ ...this.value, ...p }); }
  subscribe(f: (v: T) => void) { this.subs.add(f); return () => { this.subs.delete(f); }; }
}
