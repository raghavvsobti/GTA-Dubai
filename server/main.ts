import { createApp } from '#app';
import { loadConfig } from '#config';
import { openStorage } from '#open';

const cfg = loadConfig(), app = await createApp(cfg, await openStorage(cfg)), port = await app.listen();
console.log(`Drive Dubai server on http://${cfg.host}:${port}, saves in ${cfg.postgres ? 'PostgreSQL' : cfg.db}`);
if (cfg.host !== '127.0.0.1' && cfg.host !== 'localhost' && cfg.host !== '::1') console.warn('The server accepts connections from other machines. Put it behind HTTPS.');
for (const s of ['SIGINT', 'SIGTERM'] as const) process.once(s, () => { void app.close().then(() => process.exit(0)); });
