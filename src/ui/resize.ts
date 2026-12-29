/** Tells when one of these elements has a new size, in the picture after. An answer inside the observer changes the layout again in the same picture, and Safari reports that as an error. Returns the end of it. */
export function onResize(els: (Element | null | undefined)[], tell: () => void): () => void {
  if (typeof ResizeObserver === 'undefined') return () => { };
  let id = 0; const o = new ResizeObserver(() => { id ||= requestAnimationFrame(() => { id = 0; tell(); }); }); for (const e of els) if (e) o.observe(e);
  return () => { o.disconnect(); cancelAnimationFrame(id); };
}
