// Desktop shell. It serves the built web app from disk on a private scheme, so no server and no connection are needed.
const { app, BrowserWindow, protocol, net, session, shell, Menu } = require('electron'), path = require('node:path'), { pathToFileURL } = require('node:url'), fs = require('node:fs');
const ROOT = path.join(__dirname, '..', 'dist'), SMOKE = process.argv.includes('--smoke');
protocol.registerSchemesAsPrivileged([{ scheme: 'dd', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, codeCache: true } }]);
app.commandLine.appendSwitch('force_high_performance_gpu'); app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
// The software renderer does not start on Apple chips. They always have Metal, so they need no switch. A build machine with an Intel chip has no graphics chip.
if (SMOKE && !(process.platform === 'darwin' && process.arch === 'arm64')) { app.commandLine.appendSwitch('use-angle', 'swiftshader'); app.commandLine.appendSwitch('enable-unsafe-swiftshader'); app.commandLine.appendSwitch('ignore-gpu-blocklist'); }
if (!app.requestSingleInstanceLock() && !SMOKE) app.quit();
const asked = []; let win = null; app.on('second-instance', () => { win?.restore(); win?.focus(); });
app.whenReady().then(() => {
  protocol.handle('dd', async r => { const p = path.normalize(path.join(ROOT, decodeURIComponent(new URL(r.url).pathname))); if (p !== ROOT && !p.startsWith(ROOT + path.sep)) return new Response('', { status: 403 }); if (!fs.existsSync(p)) return new Response('', { status: 404 }); return net.fetch(pathToFileURL(p).href); });
  session.defaultSession.setPermissionRequestHandler((_, name, ok) => ok(['fullscreen', 'pointerLock', 'persistent-storage'].includes(name)));
  Menu.setApplicationMenu(process.platform === 'darwin' ? Menu.buildFromTemplate([{ role: 'appMenu' }, { role: 'editMenu' }, { role: 'windowMenu' }]) : null);
  // The check runs without a network: whatever the game asks of the internet is refused and counts as a fault, because the packed game holds all of its files.
  if (SMOKE) session.defaultSession.webRequest.onBeforeRequest({ urls: ['http://*/*', 'https://*/*', 'ws://*/*', 'wss://*/*'] }, (d, done) => { asked.push(d.url); done({ cancel: true }); });
  win = new BrowserWindow({ width: SMOKE ? 480 : 1440, height: SMOKE ? 300 : 810, ...(SMOKE ? {} : { minWidth: 800, minHeight: 450 }), backgroundColor: '#0f1a1c', title: 'Drive Dubai', icon: path.join(ROOT, 'icons', 'icon-512.png'), webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, backgroundThrottling: false, spellcheck: false /* its word list would come from the internet */ } });
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https:/.test(url)) void shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('dd://app/')) e.preventDefault(); });
  win.webContents.on('before-input-event', (_, i) => { if (i.type === 'keyDown' && (i.key === 'F11' || (i.alt && i.key === 'Enter'))) win.setFullScreen(!win.isFullScreen()); });
  void win.loadURL('dd://app/index.html' + (SMOKE ? '?test&fresh&auto&q=low&m=karama-burj' : '')); if (SMOKE) void smoke();
});
app.on('window-all-closed', () => app.quit());

/** Starts the packaged game, drives for a few seconds and reports. Used by the release checks on every desktop system. */
async function smoke() {
  win.webContents.on('console-message', e => { if (e.level === 'error' || e.level === 'warning') console.log('PAGE', e.message.slice(0, 300)); }); win.webContents.on('did-fail-load', (_, c, d) => console.log('LOAD', c, d)); win.webContents.on('render-process-gone', (_, d) => console.log('GONE', JSON.stringify(d)));
  const end = Date.now() + (+process.env.SMOKE_LIMIT || 240) * 1000, ask = () => Promise.race([new Promise(r => setTimeout(r, 8000, { error: 'page does not answer' })), win.webContents.executeJavaScript('(()=>{const g=window.game,h=g?.hud;return g?{screen:g.screen.value,error:g.error.value,t:g.debug.drive?.t??0,speed:h.speed,road:h.road,x:h.x,y:h.y}:null})()')]).catch(e => ({ error: String(e) })); let s = null;
  while (Date.now() < end) { await new Promise(r => setTimeout(r, 2000)); s = await ask(); if (process.env.SMOKE_TRACE) console.log(JSON.stringify(s)); if (s?.screen === 'error' || (s?.screen === 'driving' && s.t > 3)) break; }
  const ok = s?.screen === 'driving' && s.t > 3 && !s.error && !asked.length, shot = await win.webContents.capturePage().catch(() => null); if (process.env.SMOKE_SHOT && shot) fs.writeFileSync(process.env.SMOKE_SHOT, shot.toPNG());
  console.log('SMOKE', ok ? 'PASS' : 'FAIL', process.platform, process.arch, JSON.stringify(s), 'asked the internet for', asked.length, asked.slice(0, 5).join(' ')); if (process.env.SMOKE_LOG) fs.writeFileSync(process.env.SMOKE_LOG, JSON.stringify({ ok, platform: process.platform, arch: process.arch, state: s, asked })); app.exit(ok ? 0 : 1);
}
