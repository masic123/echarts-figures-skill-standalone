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

function assertSvgQuotesAreSafe(file) {
  if (!fs.existsSync(file)) return; // extension examples are PNG only
  const svg = fs.readFileSync(file, 'utf8');
  if (!svg.includes('<svg')) throw new Error(`Not an SVG: ${file}`);
  if (/<parsererror/i.test(svg)) throw new Error(`Parser error marker in SVG: ${file}`);
  const tags = svg.match(/<[^>]*>/g) || [];
  for (const tag of tags) {
    const rest = tag.replace(/\s+[A-Za-z_:][-A-Za-z0-9_.:]*\s*=\s*"[^"]*"/g, ' ');
    if (rest.includes('"')) {
      throw new Error(
        `SVG contains an unescaped quote inside an attribute (invalid XML): ${file}. ` +
        'Use single quotes in fontFamily declarations.'
      );
    }
  }
}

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
    continue;
  }
  try {
    assertSvgQuotesAreSafe(path.join(previewsDir, name + '.svg'));
  } catch (err) {
    failed++;
    console.error(`SVG VALIDATION FAILED: ${err.message}`);
  }
}

console.log(`\n${files.length - failed}/${files.length} examples rendered.`);
process.exitCode = failed ? 1 : 0;
