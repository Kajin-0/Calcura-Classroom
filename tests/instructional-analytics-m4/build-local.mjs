import { execFileSync } from 'node:child_process';
import process from 'node:process';
import fs from 'node:fs';
import path from 'node:path';
import { config } from './localHarness.mjs';
const out = process.env.CALCURA_M4_EVIDENCE;
if (!out) throw Error('Evidence directory required');
const env = {
  ...process.env,
  VITE_SUPABASE_URL: config.API_URL,
  VITE_SUPABASE_PUBLISHABLE_KEY: config.PUBLISHABLE_KEY,
  VITE_CLASSROOM_ASSIGNMENTS_ENABLED: 'true',
  VITE_CLASSROOM_PREVIEW_ORIGINS: 'http://127.0.0.1:48375',
  VITE_CALCURA_APP_URL: 'http://127.0.0.1:48376/',
};
for (const [name, cwd, args] of [
  ['student', '/home/User/Calcura', ['--mode', 'development']],
  ['classroom', '/home/User/Calcura-Classroom', []],
]) {
  if (
    process.env.CALCURA_M4_BUILD_TARGET &&
    process.env.CALCURA_M4_BUILD_TARGET !== name
  )
    continue;
  const fd = fs.openSync(path.join(out, `compiled-${name}-build.log`), 'w');
  try {
    execFileSync(
      process.execPath,
      [
        path.join(cwd, 'node_modules/vite/bin/vite.js'),
        'build',
        ...args,
        '--outDir',
        path.join(out, `compiled-${name}`),
      ],
      { cwd, env, timeout: 180000, stdio: ['ignore', fd, fd] },
    );
  } finally {
    fs.closeSync(fd);
  }
}
