// Run with node tests/e2e/museum.mjs. Exercise the actual facade equations
// on a flat UV swatch so clouds, traffic and weather cannot mask a regression.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)('playwright');
const source = readFileSync(new URL('../../src/render/models/landmarks.ts', import.meta.url), 'utf8');
const helpers = ['h21', 'seg', 'cover', 'strokes'].map(name => {
  const start = source.indexOf('float ' + name + '(');
  assert.ok(start >= 0, name);
  let depth = 0;
  for (let i = source.indexOf('{', start); i < source.length; i++) {
    if (source[i] === '{') depth++;
    if (source[i] === '}' && --depth === 0) return source.slice(start, i + 1);
  }
  throw Error('Missing closing brace in ' + name);
}).join('\n');
const body = source.split('else if ( kind == 10 ) {')[1].split('} else if ( kind == 11 )')[0];
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage();
  const samples = await page.evaluate(({ helpers, body }) => {
    const canvas = document.createElement('canvas');
    canvas.width = 192; canvas.height = 96;
    const gl = canvas.getContext('webgl2');
    const program = gl.createProgram();
    function attach(type, code) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, '#version 300 es\n' + code);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
      gl.attachShader(program, shader);
    }
    attach(gl.VERTEX_SHADER, 'void main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);}');
    attach(gl.FRAGMENT_SHADER, `precision highp float;
      uniform vec2 scale;
      out vec4 pixel;
      ${helpers}
      void main(){
        vec3 vWall = vec3(gl_FragCoord.xy * scale, 0.);
        float fRough = 0.28, fMetal = 0.88, fGlass = 0.;
        vec3 fF0 = vec3(.04), fEmit = vec3(0.);
        vec4 diffuseColor = vec4(.6,.6,.6,1.);
        ${body}
        pixel = vec4(diffuseColor.r, fMetal, fGlass, fEmit.r);
      }`);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    return [[0.1, 0.1], [0.7, 0.7], [1.6, 0.4]].map(scale => {
      gl.uniform2fv(gl.getUniformLocation(program, 'scale'), scale);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      const pixels = new Uint8Array(canvas.width * canvas.height * 4);
      gl.readPixels(0, 0, canvas.width, canvas.height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
      let glass = 0, steel = 0;
      for (let i = 0; i < pixels.length; i += 4) {
        if (pixels[i] < 40 && pixels[i+1] < 55 && pixels[i+2] > 200 && pixels[i+3] > 220) glass++;
        if (pixels[i] > 90 && pixels[i+1] > 155 && pixels[i+2] < 60 && pixels[i+3] < 90) steel++;
      }
      return { scale, glass: glass * 4 / pixels.length, steel: steel * 4 / pixels.length };
    });
  }, { helpers, body });
  console.table(samples);
  for (const sample of samples) {
    assert.ok(sample.glass > .10, 'Museum has lost dark script windows at ' + sample.scale);
    assert.ok(sample.steel > .40, 'Museum has lost steel panels at ' + sample.scale);
  }
} finally { await browser.close(); }
