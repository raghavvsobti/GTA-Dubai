/** A short, stable name for a text. 53 bits, the same in the game and in pipeline/voice/export.mjs. */
function hash(s: string): number {
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return 4294967296 * (2097151 & b) + (a >>> 0);
}
/** Who speaks in a clip that is no line of the story: the coach, the yard and the tour guide. The game knows only the text there. */
export const SAID = 'say';
/** Name of a spoken text in the manifest: who says it and the words as the screen shows them, in one language, with "{name}" still in place. */
export const lineKey = (who: string, text: string) => hash(`${who}|${text}`).toString(36);
