#!/usr/bin/env node
'use strict';

/*
 * ECharts figure renderer.
 *
 * Built-in ECharts charts: Node SSR -> SVG -> (Chrome/Edge headless) PNG.
 * Extension charts (liquidFill, wordCloud, echarts-gl): browser page -> PNG.
 *
 * Usage:
 *   node render-chart.cjs --option figure.option.cjs --out figure.png --theme paper --scale 3
 *   node render-chart.cjs --help
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { pathToFileURL } = require('url');
const { spawnSync } = require('child_process');

const SKILL_DIR = path.resolve(__dirname, '..');
const VENDOR_DIR = path.join(SKILL_DIR, 'assets', 'vendor');
const THEME_DIR = path.join(SKILL_DIR, 'assets', 'themes');

const THEME_DIMS = {
  paper: { width: 680, height: 420 },
  ppt: { width: 1280, height: 720 },
  report: { width: 1100, height: 620 }
};

const GL_TYPES = new Set([
  'bar3D', 'line3D', 'scatter3D', 'lines3D', 'polygons3D', 'surface', 'map3D',
  'scatterGL', 'graphGL', 'flowGL', 'linesGL'
]);
const EXT_TYPES = new Set(['liquidFill', 'wordCloud', ...GL_TYPES]);

const HELP = `
ECharts figure renderer (bundled ECharts 6.1.0)

Usage:
  node render-chart.cjs --option <option file> [options]

Required:
  --option <file>     .json, .cjs, .mjs or .js. Export an ECharts option object,
                      or a descriptor { option, width, height, theme },
                      or a function (ctx) => option|descriptor.

Options:
  --out <file>        Output stem; writes <stem>.svg and <stem>.png.
                      Default: next to the option file, same base name.
  --theme <name>      paper | ppt | report | none | path-to-theme.json
                      Default: descriptor.theme, else paper.
  --width <px>        CSS pixel width. Default: descriptor.width or theme default.
  --height <px>       CSS pixel height. Default: descriptor.height or theme default.
  --scale <n>         PNG pixel-density multiplier (1-4). Default: 2.
  --mode <mode>       auto | ssr | browser. Default auto:
                      extension series (liquidFill / wordCloud / *3D / *GL) -> browser,
                      everything else -> SSR.
  --svg-only          Do not take a PNG screenshot.
  --png-only          Do not write the SVG (SSR mode).
  --transparent       Transparent background for the PNG (and SVG page wrapper).
  --runtime <file>    Override ECharts UMD bundle (default: bundled echarts.min.js).
  --chrome <file>     Override Chrome/Edge executable (or set CHROME_PATH).
  --help              Show this help.

Notes:
  * SSR mode injects animation:false and only covers built-in ECharts series.
  * Browser mode uses the bundled extension builds; GL charts additionally enable
    software WebGL, so they also work in headless environments without a GPU.
  * Extension charts currently produce PNG only; --svg-only with them is an error.
  * --transparent (or option.backgroundColor set to transparent) makes PNG alpha transparent.
`;

function parseArgs(argv) {
  const out = { scale: 2, mode: 'auto', svg: true, png: true };
  const valueOpts = new Set([
    'option', 'out', 'theme', 'width', 'height', 'scale', 'mode', 'runtime', 'chrome'
  ]);
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') {
      out.help = true;
    } else if (arg === '--svg-only') {
      out.png = false;
    } else if (arg === '--png-only') {
      out.svg = false;
    } else if (arg === '--transparent') {
      out.transparent = true;
    } else if (arg.startsWith('--')) {
      const key = arg.slice(2);
      if (!valueOpts.has(key)) {
        throw new Error(`Unknown argument: ${arg} (use --help)`);
      }
      const value = argv[++i];
      if (value === undefined) {
        throw new Error(`Missing value for ${arg}`);
      }
      out[key] = value;
    } else {
      throw new Error(`Unexpected positional argument: ${arg}`);
    }
  }
  return out;
}

function toPositiveInt(value, name) {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 40 || n > 20000) {
    throw new Error(`${name} must be a number between 40 and 20000`);
  }
  return Math.round(n);
}

function resolveTheme(spec, cwd) {
  if (spec === undefined || spec === null || spec === '' || spec === 'none' || spec === 'default') {
    return {
      name: 'none',
      theme: null,
      palette: null,
      dims: { width: 1000, height: 600 }
    };
  }
  const text = String(spec);
  const looksLikePath = /[\\/]/.test(text) || /\.json$/i.test(text);
  const file = looksLikePath
    ? path.resolve(cwd, text)
    : path.join(THEME_DIR, `${text}.json`);
  if (!fs.existsSync(file)) {
    throw new Error(`Theme not found: ${spec} (looked at ${file})`);
  }
  const theme = JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
  const base = path.basename(file, '.json');
  return {
    name: base,
    theme,
    palette: Array.isArray(theme.color) ? theme.color : [],
    dims: THEME_DIMS[base] || { width: 1000, height: 600 }
  };
}

function isDescriptor(v) {
  return !!v && typeof v === 'object' && !Array.isArray(v)
    && Object.prototype.hasOwnProperty.call(v, 'option');
}

async function importOptionFile(absPath) {
  if (absPath.toLowerCase().endsWith('.json')) {
    const raw = fs.readFileSync(absPath, 'utf8').replace(/^\uFEFF/, '');
    return JSON.parse(raw);
  }
  const url = pathToFileURL(absPath).href + `?v=${Date.now()}`;
  const mod = await import(url);
  return mod && mod.default !== undefined ? mod.default : mod;
}

function seriesTypes(option) {
  const s = option && option.series;
  const arr = Array.isArray(s) ? s : (s ? [s] : []);
  return arr.map(item => item && item.type).filter(Boolean);
}

function findChrome(explicit) {
  if (explicit) {
    if (!fs.existsSync(explicit)) throw new Error(`Chrome/Edge not found: ${explicit}`);
    return explicit;
  }
  if (process.env.CHROME_PATH && fs.existsSync(process.env.CHROME_PATH)) {
    return process.env.CHROME_PATH;
  }
  const candidates = [];
  if (process.platform === 'win32') {
    const pf = process.env.ProgramFiles || 'C:\\Program Files';
    const pf86 = process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)';
    const local = process.env.LOCALAPPDATA || '';
    candidates.push(
      path.join(pf, 'Google', 'Chrome', 'Application', 'chrome.exe'),
      path.join(pf86, 'Google', 'Chrome', 'Application', 'chrome.exe'),
      path.join(local, 'Google', 'Chrome', 'Application', 'chrome.exe'),
      path.join(pf, 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
      path.join(pf86, 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
      path.join(pf, 'Chromium', 'Application', 'chrome.exe')
    );
  } else if (process.platform === 'darwin') {
    candidates.push(
      '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
      '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
      '/Applications/Chromium.app/Contents/MacOS/Chromium'
    );
  } else {
    candidates.push(
      '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable',
      '/usr/bin/chromium', '/usr/bin/chromium-browser',
      '/usr/bin/microsoft-edge', '/snap/bin/chromium'
    );
    for (const name of ['google-chrome', 'chromium', 'chromium-browser', 'microsoft-edge']) {
      const probe = spawnSync('which', [name], { encoding: 'utf8' });
      if (probe.status === 0 && probe.stdout.trim()) candidates.push(probe.stdout.trim());
    }
  }
  return candidates.find(p => p && fs.existsSync(p)) || null;
}

function pngDimensions(buffer) {
  if (buffer.length >= 24 && buffer.toString('ascii', 1, 4) === 'PNG') {
    return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
  }
  return null;
}

function takeScreenshot({ htmlPath, pngPath, width, height, scale, chromePath, webgl, transparent }) {
  const chrome = findChrome(chromePath);
  if (!chrome) {
    throw new Error(
      'PNG output needs Chrome or Edge. Set CHROME_PATH to the executable, ' +
      'or rerun with --svg-only to keep the SVG only.'
    );
  }
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'echarts-fig-'));
  const userDataDir = path.join(tmp, 'profile');
  const flags = [
    '--headless=new',
    '--hide-scrollbars',
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-background-networking',
    '--disable-component-update',
    '--disable-sync',
    '--disable-extensions',
    `--user-data-dir=${userDataDir}`,
    `--window-size=${width},${height}`,
    `--force-device-scale-factor=${scale}`,
    `--screenshot=${pngPath}`,
    '--virtual-time-budget=5000',
    '--run-all-compositor-stages-before-draw'
  ];
  if (webgl) {
    flags.push('--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist');
  } else {
    flags.push('--disable-gpu');
  }
  if (transparent) flags.push('--default-background-color=00000000');
  flags.push(pathToFileURL(htmlPath).href);

  let result;
  try {
    result = spawnSync(chrome, flags, {
      timeout: 120000,
      windowsHide: true,
      encoding: 'utf8',
      maxBuffer: 16 * 1024 * 1024
    });
  } finally {
    // Chrome may still hold a lock for a moment on Windows; cleanup is best-effort.
    try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (_) { /* ignore */ }
  }
  if (result.error) throw new Error(`Failed to launch Chrome/Edge: ${result.error.message}`);
  if (result.status !== 0) {
    throw new Error(`Chrome/Edge exited with code ${result.status}: ${(result.stderr || '').slice(-1500)}`);
  }
  if (!fs.existsSync(pngPath) || fs.statSync(pngPath).size === 0) {
    throw new Error(
      `Chrome/Edge did not write the screenshot. stderr: ${(result.stderr || '').slice(-1500)}`
    );
  }
  return pngDimensions(fs.readFileSync(pngPath));
}

function registerStatTransforms(echarts) {
  try {
    const stat = require(path.join(VENDOR_DIR, 'ecStat.js'));
    for (const key of ['histogram', 'regression', 'clustering']) {
      if (stat && stat.transform && stat.transform[key]) {
        echarts.registerTransform(stat.transform[key]);
      }
    }
  } catch (err) {
    console.warn(`[warn] could not register echarts-stat transforms: ${err.message}`);
  }
}

function sanitizeSvgFontFamilyQuotes(svg) {
  // ECharts 6.1's SSR output does not escape double quotes inside style="...".
  // A fontFamily like "Times New Roman", serif therefore produces invalid XML.
  // Convert those font-family declarations to CSS single quotes as a safety net.
  return svg.replace(/font-family:([^;]*);/g, (match, families) => {
    if (families.indexOf('"') === -1) return match;
    return 'font-family:' + families.replace(/"/g, "'") + ';';
  });
}

function svgHasUnsafeQuotes(svg) {
  const tagRe = /<[^>]*>/g;
  let tag;
  while ((tag = tagRe.exec(svg))) {
    const withoutQuotedAttrs = tag[0].replace(/\s+[A-Za-z_:][-A-Za-z0-9_.:]*\s*=\s*"[^"]*"/g, ' ');
    if (withoutQuotedAttrs.includes('"')) return true;
  }
  return false;
}

function writeSvgPage(svg, htmlPath, width, height, transparent) {
  const background = transparent ? 'transparent' : '#ffffff';
  const html = [
    '<!doctype html>',
    '<html><head><meta charset="utf-8">',
    `<style>html,body{margin:0;padding:0;background:${background};overflow:hidden}svg{display:block}</style>`,
    '</head><body>',
    svg,
    '</body></html>'
  ].join('\n');
  fs.writeFileSync(htmlPath, html, 'utf8');
}

function renderSsr({ runtime, option, theme, width, height, svgPath, htmlPath, writeSvgFile, transparent }) {
  const echarts = require(runtime);
  registerStatTransforms(echarts);
  const chart = echarts.init(null, theme || null, {
    renderer: 'svg',
    ssr: true,
    width,
    height
  });
  try {
    chart.setOption(option, { notMerge: true });
    let svg = chart.renderToSVGString();
    if (!svg || !svg.includes('<svg')) throw new Error('ECharts returned an empty SVG');
    svg = sanitizeSvgFontFamilyQuotes(svg);
    if (svgHasUnsafeQuotes(svg)) {
      throw new Error(
        'Generated SVG still contains unescaped quotes in an attribute. ' +
        'Use single-quoted font family names (fontFamily) and avoid double quotes inside style strings.'
      );
    }
    if (writeSvgFile) {
      fs.mkdirSync(path.dirname(svgPath), { recursive: true });
      fs.writeFileSync(svgPath, svg, 'utf8');
    }
    writeSvgPage(svg, htmlPath, width, height, transparent);
    return svg.length;
  } finally {
    chart.dispose();
  }
}

function browserExpr(value, seen) {
  if (value === null) return 'null';
  const t = typeof value;
  if (t === 'undefined') return 'undefined';
  if (t === 'string' || t === 'boolean') return JSON.stringify(value);
  if (t === 'number') return Number.isFinite(value) ? String(value) : (Number.isNaN(value) ? 'NaN' : (value > 0 ? 'Infinity' : '-Infinity'));
  if (t === 'bigint') return `${value}n`;
  if (t === 'function') return '(' + value.toString() + ')';
  if (value instanceof Date) return `new Date(${value.getTime()})`;
  if (value instanceof RegExp) return value.toString();
  if (t !== 'object') return 'undefined';
  if (seen.has(value)) throw new Error('Cannot serialize a cyclic option for the browser renderer');
  seen.add(value);
  let out;
  if (Array.isArray(value)) {
    out = '[' + value.map(v => browserExpr(v, seen)).join(',') + ']';
  } else {
    const parts = [];
    for (const k of Object.keys(value)) {
      const v = value[k];
      if (typeof v === 'function' || typeof v === 'undefined' || typeof v === 'bigint') {
        parts.push(JSON.stringify(k) + ':' + browserExpr(v, seen));
      } else if (typeof v === 'symbol') {
        continue;
      } else {
        parts.push(JSON.stringify(k) + ':' + browserExpr(v, seen));
      }
    }
    out = '{' + parts.join(',') + '}';
  }
  seen.delete(value);
  return out;
}

function writeBrowserPage({ htmlPath, option, theme, width, height, types, transformNeeded, runtime, transparent }) {
  const echartsUrl = pathToFileURL(runtime).href;
  const scripts = [echartsUrl];
  if (types.has('liquidFill')) scripts.push(pathToFileURL(path.join(VENDOR_DIR, 'echarts-liquidfill.min.js')).href);
  if (types.has('wordCloud')) scripts.push(pathToFileURL(path.join(VENDOR_DIR, 'echarts-wordcloud.min.js')).href);
  if ([...types].some(t => GL_TYPES.has(t))) scripts.push(pathToFileURL(path.join(VENDOR_DIR, 'echarts-gl.min.js')).href);
  if (transformNeeded) scripts.push(pathToFileURL(path.join(VENDOR_DIR, 'ecStat.js')).href);

  let optionExpr = browserExpr(option, new Set());
  optionExpr = optionExpr.replace(/<\/script/gi, '<\\/script');
  const themeExpr = theme ? browserExpr(theme, new Set()) : 'null';

  const inline = [
    'window.addEventListener("error", function (e) {',
    '  var pre = document.createElement("pre");',
    '  pre.style.cssText = "position:fixed;inset:0;margin:0;padding:16px;background:#fff;color:#b91c1c;font:14px/1.5 monospace;white-space:pre-wrap;z-index:99999";',
    '  pre.textContent = "Chart error: " + (e.message || e);',
    '  document.body.appendChild(pre);',
    '});',
    'try {',
    `  var __option = ${optionExpr};`,
    '  __option.animation = false;',
    '  var __series = Array.isArray(__option.series) ? __option.series : (__option.series ? [__option.series] : []);',
    '  __series.forEach(function (s) {',
    '    if (!s) return;',
    '    if (s.type === "wordCloud" && s.layoutAnimation === undefined) s.layoutAnimation = false;',
    '    if (s.type === "liquidFill" && s.waveAnimation === undefined) s.waveAnimation = false;',
    '  });',
    '  if (window.ecStat) {',
    '    ["histogram", "regression", "clustering"].forEach(function (k) {',
    '      if (ecStat.transform && ecStat.transform[k]) echarts.registerTransform(ecStat.transform[k]);',
    '    });',
    '  }',
    '  var __chart = echarts.init(document.getElementById("chart"), ' + themeExpr + ', {',
    '    renderer: "canvas", width: ' + width + ', height: ' + height + '});',
    '  __chart.setOption(__option);',
    '} catch (err) {',
    '  var pre = document.createElement("pre");',
    '  pre.style.cssText = "position:fixed;inset:0;margin:0;padding:16px;background:#fff;color:#b91c1c;font:14px/1.5 monospace;white-space:pre-wrap;z-index:99999";',
    '  pre.textContent = "Chart error: " + (err && err.stack || err);',
    '  document.body.appendChild(pre);',
    '}'
  ].join('\n');

  const scriptTags = scripts.map(src => `<script src="${src.replace(/&/g, '&amp;')}"></script>`).join('\n');
  const html = [
    '<!doctype html>',
    '<html><head><meta charset="utf-8">',
    `<style>html,body{margin:0;padding:0;background:${transparent ? 'transparent' : '#ffffff'};overflow:hidden}#chart{width:${width}px;height:${height}px}</style>`,
    '</head><body>',
    '<div id="chart"></div>',
    scriptTags,
    `<script>\n${inline}\n</script>`,
    '</body></html>'
  ].join('\n');
  fs.writeFileSync(htmlPath, html, 'utf8');
}

function detectTransformNeeded(option) {
  const datasets = option && option.dataset;
  const arr = Array.isArray(datasets) ? datasets : (datasets ? [datasets] : []);
  for (const d of arr) {
    if (!d) continue;
    const tr = d.transform;
    const types = Array.isArray(tr) ? tr : (tr ? [tr] : []);
    for (const t of types) {
      const name = typeof t === 'string' ? t : (t && t.type);
      if (typeof name === 'string' && name.startsWith('ecStat:')) return true;
    }
  }
  return false;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    console.log(HELP);
    return 0;
  }
  if (!args.option) throw new Error('Missing --option <file>. Use --help for usage.');

  const cwd = process.cwd();
  const optionPath = path.resolve(cwd, args.option);
  if (!fs.existsSync(optionPath)) throw new Error(`Option file not found: ${optionPath}`);

  let loaded = await importOptionFile(optionPath);

  const explicitTheme = args.theme !== undefined;
  let themeSpec = explicitTheme
    ? args.theme
    : (isDescriptor(loaded) && loaded.theme) || 'paper';
  let themeInfo = resolveTheme(themeSpec, cwd);

  let width = args.width !== undefined
    ? toPositiveInt(args.width, '--width')
    : ((isDescriptor(loaded) && loaded.width) || themeInfo.dims.width);
  let height = args.height !== undefined
    ? toPositiveInt(args.height, '--height')
    : ((isDescriptor(loaded) && loaded.height) || themeInfo.dims.height);
  width = toPositiveInt(width, 'width');
  height = toPositiveInt(height, 'height');

  if (typeof loaded === 'function') {
    loaded = await loaded({
      width,
      height,
      theme: themeInfo.name,
      palette: themeInfo.palette,
      scale: Number(args.scale) || 2
    });
  }

  let option;
  if (isDescriptor(loaded)) {
    option = loaded.option;
    if (!explicitTheme && loaded.theme && loaded.theme !== themeInfo.name) {
      const previousDims = themeInfo.dims;
      themeInfo = resolveTheme(loaded.theme, cwd);
      // If the caller did not choose a size, a theme returned by the descriptor
      // (including a function export) must also select that theme's default canvas.
      if (args.width === undefined && loaded.width === undefined && width === previousDims.width) {
        width = themeInfo.dims.width;
      }
      if (args.height === undefined && loaded.height === undefined && height === previousDims.height) {
        height = themeInfo.dims.height;
      }
    }
    if (args.width === undefined && loaded.width !== undefined) width = toPositiveInt(loaded.width, 'width');
    if (args.height === undefined && loaded.height !== undefined) height = toPositiveInt(loaded.height, 'height');
  } else {
    option = loaded;
  }
  if (!option || typeof option !== 'object' || Array.isArray(option)) {
    throw new Error('The option file must export an ECharts option object (or a descriptor with .option).');
  }

  const scale = Number(args.scale);
  if (!Number.isFinite(scale) || scale < 1 || scale > 4) {
    throw new Error('--scale must be a number between 1 and 4');
  }

  // Static output never needs animation; SSR in particular would otherwise freeze at frame 0.
  if (option.animation !== false) {
    option = Object.assign({}, option, { animation: false });
  }
  const background = option.backgroundColor;
  const backgroundIsTransparent = typeof background === 'string' && (
    background === 'transparent' ||
    background === 'none' ||
    /^rgba?\(\s*0\s*,\s*0\s*,\s*0\s*,\s*0\s*\)$/i.test(background)
  );
  const transparent = !!args.transparent || backgroundIsTransparent;
  if (args.transparent) {
    // Theme defaults (paper/ppt/report) set backgroundColor:'#ffffff'. The CLI flag
    // must override that, otherwise ECharts still paints an opaque white SVG/Canvas.
    option = Object.assign({}, option, { backgroundColor: 'transparent' });
  }

  const outArg = args.out || path.join(
    path.dirname(optionPath),
    path.basename(optionPath).replace(/(\.option)?\.(cjs|mjs|js|json)$/i, '') + '.png'
  );
  const outAbs = path.resolve(cwd, outArg);
  const stem = outAbs.replace(/\.(png|svg)$/i, '');
  const svgPath = stem + '.svg';
  const pngPath = stem + '.png';
  fs.mkdirSync(path.dirname(stem), { recursive: true });

  const types = new Set(seriesTypes(option));
  const hasExtensionSeries = [...types].some(t => EXT_TYPES.has(t));
  const mode = args.mode && args.mode !== 'auto' ? args.mode : (hasExtensionSeries ? 'browser' : 'ssr');
  if (!['ssr', 'browser', 'auto'].includes(args.mode || 'auto')) {
    throw new Error('--mode must be auto, ssr or browser');
  }
  if (mode === 'ssr' && hasExtensionSeries) {
    throw new Error(
      `Series type(s) ${[...types].filter(t => EXT_TYPES.has(t)).join(', ')} need --mode browser ` +
      '(or omit --mode and let auto choose).'
    );
  }
  if (mode === 'browser' && !args.png) {
    throw new Error(
      'Extension charts (liquidFill / wordCloud / *3D / *GL) use the browser/canvas pipeline and can only write PNG. ' +
      'Remove --svg-only and use the default output or --png-only; built-in chart types do support --svg-only.'
    );
  }

  const runtime = path.resolve(args.runtime || process.env.ECHARTS_RUNTIME || path.join(VENDOR_DIR, 'echarts.min.js'));
  if (!fs.existsSync(runtime)) throw new Error(`ECharts runtime not found: ${runtime}`);

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'echarts-fig-'));
  const htmlPath = path.join(tmpDir, 'page.html');
  let svgBytes = 0;
  let dims = null;

  try {
    if (mode === 'browser') {
      const transformNeeded = detectTransformNeeded(option);
      writeBrowserPage({
        htmlPath,
        option,
        theme: themeInfo.theme,
        width,
        height,
        types,
        transformNeeded,
        runtime,
        transparent
      });
      if (args.png) {
        dims = takeScreenshot({
          htmlPath,
          pngPath,
          width,
          height,
          scale,
          chromePath: args.chrome,
          webgl: [...types].some(t => GL_TYPES.has(t)),
          transparent
        });
      }
      console.log(`[theme] ${themeInfo.name}  [canvas] ${width}x${height} css px  [scale] ${scale}  [mode] browser`);
      if (args.svg) {
        console.log('[info] Extension charts use the browser/canvas pipeline; no SVG was written.');
      }
      if (args.png) {
        const d = dims ? `${dims.width}x${dims.height}px` : `${width * scale}x${height * scale}px`;
        console.log(`[png] ${pngPath} (${d})`);
      }
    } else {
      svgBytes = renderSsr({
        runtime,
        option,
        theme: themeInfo.theme,
        width,
        height,
        svgPath,
        htmlPath,
        writeSvgFile: args.svg,
        transparent
      });
      console.log(`[theme] ${themeInfo.name}  [canvas] ${width}x${height} css px  [scale] ${scale}  [mode] ssr`);
      if (args.svg) console.log(`[svg] ${svgPath} (${svgBytes} bytes)`);
      if (args.png) {
        dims = takeScreenshot({
          htmlPath,
          pngPath,
          width,
          height,
          scale,
          chromePath: args.chrome,
          webgl: false,
          transparent
        });
        const d = dims ? `${dims.width}x${dims.height}px` : `${width * scale}x${height * scale}px`;
        console.log(`[png] ${pngPath} (${d})`);
      }
    }
  } finally {
    try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch (_) { /* ignore */ }
  }
  return 0;
}

main().then(code => {
  process.exitCode = code || 0;
}).catch(err => {
  console.error(`[render-chart] ${err && err.stack ? err.stack : err}`);
  process.exitCode = 1;
});
