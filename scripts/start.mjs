#!/usr/bin/env node
// `npm start`: one command from a fresh clone to a running production server.
//   1. install dependencies if missing (npm ci)
//   2. build if there is no build yet, or sources changed since the last one
//   3. start `next start` on PORT, or the first free port from 3000
// Node built-ins only, so it runs before anything is installed.
import { spawnSync, spawn } from 'node:child_process';
import { existsSync, readdirSync, statSync } from 'node:fs';
import net from 'node:net';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const nextBin = path.join(root, 'node_modules', 'next', 'dist', 'bin', 'next');
const buildId = path.join(root, '.next', 'BUILD_ID');

function run(cmd, args) {
  const r = spawnSync(cmd, args, { cwd: root, stdio: 'inherit', shell: process.platform === 'win32' });
  if (r.status !== 0) process.exit(r.status ?? 1);
}

function newestMtime(p) {
  if (!existsSync(p)) return 0;
  const st = statSync(p);
  if (!st.isDirectory()) return st.mtimeMs;
  return Math.max(st.mtimeMs, ...readdirSync(p).map((f) => newestMtime(path.join(p, f))));
}

function portFree(port) {
  return new Promise((resolve) => {
    const s = net.createServer().once('error', () => resolve(false));
    s.listen(port, () => s.close(() => resolve(true)));
  });
}

if (!existsSync(nextBin)) {
  console.log('▸ Installing dependencies (first run)…');
  run(npm, ['ci', '--no-audit', '--no-fund']);
}

const sources = ['app', 'components', 'lib', 'data', 'next.config.ts', 'package-lock.json'].map((p) => path.join(root, p));
if (!existsSync(buildId) || Math.max(...sources.map(newestMtime)) > statSync(buildId).mtimeMs) {
  console.log('▸ Building for production…');
  run(process.execPath, [nextBin, 'build']);
}

let port;
if (process.env.PORT) {
  port = Number(process.env.PORT);
  if (!(await portFree(port))) {
    console.error(`✗ Port ${port} is already in use. Run with another port, e.g.  PORT=4000 npm start`);
    process.exit(1);
  }
} else {
  for (port = 3000; port < 3010 && !(await portFree(port)); port++) console.log(`Port ${port} is in use, trying ${port + 1}…`);
}

console.log(`▸ Starting on http://localhost:${port}`);
const child = spawn(process.execPath, [nextBin, 'start', '-p', String(port)], { cwd: root, stdio: 'inherit' });
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => child.kill(sig));
child.on('exit', (code) => process.exit(code ?? 0));
