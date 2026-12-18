#!/usr/bin/env node
'use strict';

/* Re-render every example option in assets/examples and refresh assets/previews. */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const root = path.resolve(__dirname, '..');
const examplesDir = path.join(root, 'assets', 'examples');
const previewsDir = path.join(root, 'assets', 'previews');
const renderer = path.join(__dirname, 'render-chart.cjs');

fs.mkdirSync(previewsDir, { recursive: true });
const files = fs.readdirSync(examplesDir).filter(f => f.endsWith('.option.cjs')).sort();
let failed = 0;

for (const file of files) {
  const name = file.replace(/\.option\.cjs$/i, '');
  const scale = name.startsWith('paper-') ? '3' : '2';
  console.log(`\n== ${file} ==`);
  const res = spawnSync(process.execPath, [
    renderer,
    '--option', path.join(examplesDir, file),
    '--out', path.join(previewsDir, name + '.png'),
    '--scale', scale
  ], { stdio: 'inherit' });
  if (res.status !== 0) {
    failed++;
    console.error(`FAILED: ${file}`);
  }
}

console.log(`\n${files.length - failed}/${files.length} examples rendered.`);
process.exitCode = failed ? 1 : 0;
