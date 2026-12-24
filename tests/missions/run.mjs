// Drives every mission headless. Works the same on Windows, macOS and Linux.
import { spawn } from 'node:child_process';
spawn(process.execPath, ['node_modules/vitest/vitest.mjs', 'run', ...process.argv.slice(2)], { stdio: 'inherit', env: { ...process.env, MISSIONS: '1' } }).on('exit', c => process.exit(c ?? 1));
