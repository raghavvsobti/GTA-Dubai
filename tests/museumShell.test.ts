import { afterEach, expect, test, vi } from 'vitest';
import type { WebGLRenderer } from 'three';

const { fetchScript, upload } = vi.hoisted(() => ({ fetchScript: vi.fn(), upload: vi.fn() }));
vi.mock('../src/render/ktx', () => ({ unpacker: () => ({ loadAsync: fetchScript }) }));
vi.mock('../src/render/send', () => ({ Blocks: { of: upload } }));

afterEach(() => { vi.restoreAllMocks(); vi.resetAllMocks(); vi.resetModules(); });

test('the museum shell has windows offline, then switches only after the last upload', async () => {
  const { default: icons } = await import('../src/render/models/sights/icons');
  const shell = icons.glsl!.split('kind == 109')[1].split('kind == 110')[0];
  expect(shell).toContain('strokes( vWall.xy )');
  expect(shell).toContain('textureGrad( uScript');
  const u = icons.uniforms!();
  const r = { info: { render: { frame: 1 } } };
  const draw = () => icons.draw!(r as unknown as WebGLRenderer);
  const t = {}, blocks = { send: vi.fn(), done: false };
  upload.mockReturnValue(blocks);
  fetchScript.mockResolvedValue(t);
  draw(); draw(); await new Promise(resolve => setTimeout(resolve, 0));
  expect(fetchScript).toHaveBeenCalledTimes(1);
  draw(); draw();
  expect(blocks.send).toHaveBeenCalledTimes(1);
  expect(u.uInk.value).toBe(0);
  blocks.done = true;
  r.info.render.frame++;
  draw();
  expect(u.uInk.value).toBe(1);
  expect(u.uScript.value).toBe(t);
});

test('an offline visit makes only three requests with backoff, even on many draws', async () => {
  const { default: icons } = await import('../src/render/models/sights/icons');
  const now = vi.spyOn(performance, 'now').mockReturnValue(0);
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  fetchScript.mockRejectedValue(new Error('offline'));
  const r = {} as WebGLRenderer;
  for (const [time, count] of [[0, 1], [1999, 1], [2000, 2], [9999, 2], [10000, 3], [90000, 3]]) {
    now.mockReturnValue(time);
    for (let i = 0; i < 10; i++) icons.draw!(r);
    await new Promise(resolve => setTimeout(resolve, 0));
    expect(fetchScript).toHaveBeenCalledTimes(count);
    expect(icons.uniforms!().uInk.value).toBe(0);
  }
});
