// Renders the PNG icons from icon.svg with Chromium. NODE_PATH must hold Playwright.
const { chromium } = require('playwright'), fs = require('fs');
(async () => { const b = await chromium.launch(), svg = fs.readFileSync('public/icons/icon.svg', 'utf8');
  for (const [f, s, pad] of [['icon-192', 192, 0], ['icon-512', 512, 0], ['icon-1024', 1024, 0], ['icon-maskable-512', 512, 52]]) { const p = await b.newPage({ viewport: { width: s, height: s } }); await p.setContent(`<style>*{margin:0}body{background:${pad ? '#105a5e' : 'transparent'};padding:${pad}px;box-sizing:border-box;height:100vh}svg{display:block;width:100%;height:100%}</style>${svg}`); await p.screenshot({ path: `public/icons/${f}.png`, omitBackground: !pad }); await p.close(); } await b.close(); })();
