// Tests of generate.mjs as a script. Usage: npm test, in scripts/
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { CONTRACT } from './lib.mjs';

test('runs as a script from a path with a space', (t) => {
  const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'viz contract ')));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  fs.cpSync(CONTRACT, tmp, {
    recursive: true,
    filter: (src) => !['.git', 'node_modules'].includes(path.basename(src)),
  });
  fs.symlinkSync(path.join(CONTRACT, 'scripts', 'node_modules'), path.join(tmp, 'scripts', 'node_modules'), 'junction');

  const run = spawnSync(process.execPath, [path.join(tmp, 'scripts', 'generate.mjs')], { encoding: 'utf8' });

  assert.equal(run.status, 0, run.stderr);
  assert.match(run.stdout, /^wrote \d+ files/);
});
