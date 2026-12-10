#!/usr/bin/env node
// code-flow CLI. Uso:
//   node build-flow.mjs <spec.json> [más specs…] [opciones]
//
// Opciones:
//   --out <f.html>     Ruta del HTML (solo con una spec). Por defecto, junto al JSON.
//   --context <n>      Líneas de contexto alrededor de cada rango (2).
//   --pin              Escribe anclas en la spec y guarda los rangos reubicados.
//   --check            Solo valida: sale con 1 si hay errores o deriva (para CI).
//   --since <ref>      Marca los pasos cuyo código cambió desde ese commit/rama.
//   --md               Genera también un Markdown navegable (<slug>.md).
//   --portable         Sin rutas absolutas locales en el HTML (para compartirlo).
//   --no-index         No regenera index.html en la carpeta de salida.
//   --no-redact        No oculta valores que parecen secretos.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildFlow, renderHtml, renderMarkdown, renderIndex, formatSpec } from './lib.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2);
const flags = new Set();
const values = {};
const specs = [];
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (['--out', '--context', '--since'].includes(a)) values[a.slice(2)] = argv[++i];
  else if (a.startsWith('--')) flags.add(a.slice(2));
  else specs.push(a);
}
if (!specs.length || flags.has('help')) {
  console.log(fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(1, 14).map((l) => l.replace(/^\/\/ ?/, '')).join('\n'));
  process.exit(specs.length ? 0 : 2);
}
if (values.out && specs.length > 1) {
  console.error('--out solo admite una especificación');
  process.exit(2);
}

const template = fs.readFileSync(path.join(here, '..', 'assets', 'viewer.html'), 'utf8');
const indexTemplate = fs.readFileSync(path.join(here, '..', 'assets', 'index.html'), 'utf8');
const list = (title, items) => items.length && console.log(`\n${title}\n` + items.map((x) => '  - ' + x).join('\n'));
let failed = false;
const outDirs = new Set();

for (const specPath of specs) {
  const abs = path.resolve(specPath);
  let spec;
  try {
    spec = JSON.parse(fs.readFileSync(abs, 'utf8'));
  } catch (e) {
    console.error(`✖ ${specPath}: no se puede leer como JSON (${e.message})`);
    failed = true;
    continue;
  }
  const res = buildFlow(spec, {
    specDir: path.dirname(abs),
    context: values.context ? Number(values.context) : 2,
    pin: flags.has('pin'),
    since: values.since || null,
    redact: !flags.has('no-redact'),
  });
  console.log(`\n■ ${spec.title || specPath}`);
  list('⚠ Avisos:', res.warnings);
  list(flags.has('pin') ? '↻ Deriva (corregida en la spec):' : '↻ Deriva respecto al código actual:', res.drift);
  list('✖ Errores:', res.errors);
  if (res.errors.length) { failed = true; continue; }

  if (res.specChanged) {
    fs.writeFileSync(abs, formatSpec(spec) + '\n');
    console.log('✔ Spec actualizada con anclas/rangos');
  }
  if (flags.has('check')) {
    const ok = res.drift.length === 0 || flags.has('pin');
    if (!ok) failed = true;
    console.log(ok ? '✔ Flujo vigente' : '✖ El flujo ha derivado del código: vuelve a generarlo con --pin o revísalo');
    continue;
  }

  const outPath = path.resolve(values.out || abs.replace(/\.json$/i, '') + '.html');
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  if (flags.has('md')) {
    const mdPath = outPath.replace(/\.html$/i, '.md');
    fs.writeFileSync(mdPath, renderMarkdown(res.data, path.dirname(mdPath)));
    console.log(`✔ Markdown: ${mdPath}`);
  }
  // --portable: sin rutas absolutas de esta máquina (para publicar o compartir el HTML).
  if (flags.has('portable')) {
    const strip = (n) => { if (n.ref) return; delete n.abs; delete n.dirty; n.children.forEach(strip); };
    strip(res.data.entry);
    (res.data.up || []).forEach(strip);
  }
  fs.writeFileSync(outPath, renderHtml(res.data, template));
  outDirs.add(path.dirname(outPath));
  const s = res.data.stats;
  console.log(`✔ ${s.nodes} nodos, ${s.files} ficheros, ${res.warnings.length} avisos${s.redacted ? `, ${s.redacted} secretos redactados` : ''}${res.data.since ? `, ${res.data.since.changed} pasos cambiados desde ${res.data.since.ref}` : ''}`);
  console.log(`✔ Visor: ${outPath}`);
}

if (!flags.has('check') && !flags.has('no-index')) {
  for (const dir of outDirs) {
    const p = path.join(dir, 'index.html');
    fs.writeFileSync(p, renderIndex(dir, indexTemplate));
    console.log(`✔ Índice: ${p}`);
  }
}
process.exit(failed ? 1 : 0);
