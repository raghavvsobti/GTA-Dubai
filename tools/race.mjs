// node tools/race.mjs public/world/race.json.gz [ids]: lays the race courses along the roads of the map
import { createServer } from 'vite';
const s = await createServer({ configFile: false, logLevel: 'error', server: { middlewareMode: true, hmr: false, watch: null }, appType: 'custom', optimizeDeps: { noDiscovery: true, include: [] } });
process.env.RACE = process.argv.slice(2, 4).join(' '); try { await s.ssrLoadModule('/tools/race/run.ts'); } finally { await s.close(); }
