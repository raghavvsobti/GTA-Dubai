// Changes the page of a built test app so it opens a mission by itself and logs the drive.
import { readFileSync, writeFileSync } from 'node:fs';
const p = process.argv[2], s = readFileSync(p, 'utf8'); if (!s.includes('<head>')) throw new Error('no <head> in ' + p);
writeFileSync(p, s.replace('<head>', `<head><script>history.replaceState(0, '', '/index.html?test&fresh&auto&q=low&m=karama-burj'); setInterval(() => { const g = window.game; if (g) console.log('DD drive t=' + Math.floor(g.debug.drive?.t ?? 0) + ' speed=' + Math.round(g.hud.speed) + ' ' + g.screen.value); }, 4000)</script>`));
