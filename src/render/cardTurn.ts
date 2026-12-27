type Gl = Pick<WebGL2RenderingContext, 'fenceSync' | 'getSyncParameter' | 'deleteSync' | 'flush' | 'SYNC_GPU_COMMANDS_COMPLETE' | 'SYNC_STATUS' | 'UNSIGNALED'>;

/** Pictures that nobody sees wait for their turn: the next one is sent when the card is through with the last one.
 *  Handing over a picture takes a few milliseconds even when the card needs ten seconds to draw it. Without this a slow phone collects a queue of minutes, and the page stands still at the next question to the card. */
export class CardTurn {
  private mark: WebGLSync | null = null; private at = 0; private next = 0;
  constructor(private gl: Gl, private now = () => performance.now()) {}
  /** May the next hidden picture go out? */
  free(): boolean {
    if (this.mark) {
      if (this.gl.getSyncParameter(this.mark, this.gl.SYNC_STATUS) === this.gl.UNSIGNALED) return false; /* a lost card answers null and goes on */
      const t = this.now(), took = t - this.at; this.gl.deleteSync(this.mark); this.mark = null; this.next = t + (this.more ? Math.max(250, took) : Math.max(1000, took * 4));
    }
    return this.now() >= Math.max(this.next, this.quiet);
  }
  private more = false; private quiet = 0;
  /** No hidden picture for so many ms. */ rest(ms: number) { this.quiet = this.now() + ms; }
  /** began: when the picture was started. more: there is more to warm up, so the pause is short. */
  sent(began: number, more: boolean) { this.at = began; this.more = more; this.mark = this.gl.fenceSync(this.gl.SYNC_GPU_COMMANDS_COMPLETE, 0); this.gl.flush(); if (!this.mark) this.next = this.now() + 1000; }
}

/** The pictures you see while you drive. A card that is behind gets no new one: at most four are on the way, and one only as soon as a picture took longer than `late` ms.
 *  A normal card is through within two or three pictures and never notices. A very slow one would collect a queue: the wheel answers seconds late, and in the end the device stands still. */
export class InFlight {
  private marks: { m: WebGLSync; at: number }[] = []; private took = 0; private done = 0;
  constructor(private gl: Gl, private now = () => performance.now(), private late = 300) {}
  behind(): boolean {
    const L = this.marks, t = this.now(); while (L.length && this.gl.getSyncParameter(L[0].m, this.gl.SYNC_STATUS) !== this.gl.UNSIGNALED) { const o = L.shift()!; this.gl.deleteSync(o.m); this.took = t - Math.max(o.at, this.done); this.done = t; }
    return L.length >= (this.took > this.late || L.length > 0 && t - L[0].at > this.late ? 1 : 4);
  }
  /** began: when the picture was started. */
  sent(began: number) { const m = this.gl.fenceSync(this.gl.SYNC_GPU_COMMANDS_COMPLETE, 0); if (m) { this.marks.push({ m, at: began }); this.gl.flush(); } }
}
