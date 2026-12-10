import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {
  buildFlow, renderHtml, renderMarkdown, redactSecrets, parseUnifiedDiff, remoteWebUrl, permalinkFor, safeJson,
} from '../skills/code-flow/scripts/lib.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const CLI = path.join(here, '..', 'skills', 'code-flow', 'scripts', 'build-flow.mjs');

function tmpRepo(files, { git = false } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'code-flow-'));
  for (const [rel, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
    fs.writeFileSync(path.join(dir, rel), text);
  }
  if (git) {
    const g = (...a) => execFileSync('git', a, { cwd: dir, stdio: 'ignore' });
    g('init', '-q');
    g('-c', 'user.email=t@t', '-c', 'user.name=t', 'add', '.');
    g('-c', 'user.email=t@t', '-c', 'user.name=t', 'commit', '-qm', 'init');
  }
  return dir;
}

const SRC = ['function a() {', '  return b();', '}', '', 'function b() {', '  return 42;', '}', ''].join('\n');
const spec = (extra = {}) => ({
  title: 'T',
  entry: {
    id: 'a', title: 'A', file: 'src/x.js', symbol: 'a', lines: [1, 3], highlight: [2],
    children: [{ id: 'b', title: 'B', file: 'src/x.js', symbol: 'b', lines: [5, 7], ...extra }],
  },
});

test('extrae el código real con contexto y resaltado', () => {
  const dir = tmpRepo({ 'src/x.js': SRC });
  const { data, errors, warnings } = buildFlow(spec(), { specDir: dir, context: 1 });
  assert.deepEqual(errors, []);
  assert.deepEqual(warnings, []);
  assert.equal(data.entry.code, ['function a() {', '  return b();', '}', ''].join('\n'));
  assert.deepEqual(data.entry.highlight, [[2, 2]]);
  assert.equal(data.stats.nodes, 2);
});

test('error si el fichero no existe y aviso si el símbolo no está', () => {
  const dir = tmpRepo({ 'src/x.js': SRC });
  const s = spec();
  s.entry.children[0].file = 'src/nope.js';
  assert.match(buildFlow(s, { specDir: dir }).errors[0], /no existe el fichero/);
  const s2 = spec({ symbol: 'zzz' });
  assert.match(buildFlow(s2, { specDir: dir }).warnings[0], /"zzz" no aparece/);
});

test('ref a un id inexistente es error', () => {
  const dir = tmpRepo({ 'src/x.js': SRC });
  const s = spec();
  s.entry.children.push({ ref: 'fantasma' });
  assert.match(buildFlow(s, { specDir: dir }).errors[0], /ref "fantasma"/);
});

test('--pin añade anclas y reubica rangos cuando el código se mueve', () => {
  const dir = tmpRepo({ 'src/x.js': SRC });
  const s = spec({ highlight: [6], annotations: { 6: 'nota' } });
  const first = buildFlow(s, { specDir: dir, pin: true });
  assert.equal(first.specChanged, true);
  assert.equal(s.entry.children[0].anchor, 'function b() {');

  // Se insertan 3 líneas al principio: todo baja 3.
  fs.writeFileSync(path.join(dir, 'src/x.js'), '// a\n// b\n// c\n' + SRC);
  const second = buildFlow(s, { specDir: dir, pin: true });
  assert.ok(second.drift.some((d) => /reubicado \+3/.test(d)));
  assert.deepEqual(s.entry.children[0].lines, [8, 10]);
  assert.deepEqual(s.entry.children[0].highlight, [9]);
  assert.deepEqual(s.entry.children[0].annotations, { 9: 'nota' });
  const b = second.data.entry.children[0];
  assert.deepEqual(b.annotations, [[9, 'nota']]);
});

test('ancla perdida cuenta como deriva', () => {
  const dir = tmpRepo({ 'src/x.js': SRC });
  const s = spec({ anchor: 'function inexistente()' });
  assert.ok(buildFlow(s, { specDir: dir }).drift.some((d) => /ya no está/.test(d)));
});

test('redacta secretos sin cambiar el número de líneas', () => {
  const src = 'const apiKey = "abcd1234efgh";\nconst k = "AKIAABCDEFGHIJKLMNOP";\nconst ok = process.env.X;\n'
    + '-----BEGIN RSA PRIVATE KEY-----\nMIIB\nxyz\n-----END RSA PRIVATE KEY-----\n';
  const r = redactSecrets(src);
  assert.equal(r.count, 3);
  assert.equal(r.text.split('\n').length, src.split('\n').length);
  assert.doesNotMatch(r.text, /abcd1234efgh|AKIAABCDEFGHIJKLMNOP|MIIB/);
  assert.match(redactSecrets('password: "process.env.PASS"').text, /process\.env\.PASS/);
});

test('el JSON incrustado no puede cerrar el <script>', () => {
  const dir = tmpRepo({ 'src/x.js': 'const s = "</script><script>alert(1)</script>";\n' });
  const { data } = buildFlow({ title: '</title>', entry: { title: 'x', file: 'src/x.js', lines: [1, 1] } }, { specDir: dir });
  const html = renderHtml(data, '<title>__FLOW_TITLE__</title><script>__FLOW_DATA__</script>');
  assert.equal(html.match(/<\/script>/g).length, 1);
  assert.match(html, /<title>&lt;\/title&gt;<\/title>/);
  assert.doesNotThrow(() => JSON.parse(safeJson({ s: '</x>' + String.fromCharCode(0x2028) })));
});

test('parsea diffs unificados', () => {
  const d = parseUnifiedDiff('diff --git a/x b/x\n--- a/x\n+++ b/x\n@@ -2 +2,2 @@\n-  return b();\n+  const v = b();\n+  return v;\n');
  assert.equal(d.hunks.length, 1);
  assert.deepEqual([d.hunks[0].newStart, d.hunks[0].newCount], [2, 2]);
  assert.equal(d.hunks[0].lines.length, 3);
});

test('--since marca solo los pasos cuyo rango cambió', () => {
  const dir = tmpRepo({ 'src/x.js': SRC }, { git: true });
  fs.writeFileSync(path.join(dir, 'src/x.js'), SRC.replace('return 42;', 'return 43;'));
  const { data } = buildFlow(spec(), { specDir: dir, since: 'HEAD' });
  assert.equal(data.entry.changed, false);
  assert.equal(data.entry.children[0].changed, true);
  assert.equal(data.since.changed, 1);
  assert.ok(data.entry.children[0].diff[0].lines.some((l) => l.t === '+' && l.s.includes('43')));
  assert.equal(data.entry.children[0].dirty, true);
});

test('URLs de remoto y permalinks', () => {
  assert.equal(remoteWebUrl('git@github.com:o/r.git'), 'https://github.com/o/r');
  assert.equal(remoteWebUrl('https://user@gitlab.com/g/p.git'), 'https://gitlab.com/g/p');
  assert.equal(remoteWebUrl('/ruta/local'), null);
  assert.equal(permalinkFor({ web: 'https://github.com/o/r', sha: 'abc' }, 'src/x.js', 1, 3), 'https://github.com/o/r/blob/abc/src/x.js#L1-L3');
  assert.equal(permalinkFor({ web: 'https://gitlab.com/g/p', sha: 'abc' }, 'a.js', 1, 3), 'https://gitlab.com/g/p/-/blob/abc/a.js#L1-3');
});

test('Markdown con ramas, refs y enlaces relativos', () => {
  const dir = tmpRepo({ 'src/x.js': SRC });
  const s = spec({ branch: 'si ok' });
  s.entry.children.push({ ref: 'a', title: 'Vuelve' });
  const { data } = buildFlow(s, { specDir: dir });
  const md = renderMarkdown(data, path.join(dir, '.code-flow'));
  assert.match(md, /_\[si ok\]_ \*\*B\*\*/);
  assert.match(md, /\(\.\.\/src\/x\.js#L5\)/);
  assert.match(md, /↪ Vuelve/);
});

test('CLI --check sale con 1 cuando el flujo ha derivado', () => {
  const dir = tmpRepo({ 'src/x.js': SRC, '.code-flow/f.json': JSON.stringify({ ...spec(), root: '..' }) });
  const f = path.join(dir, '.code-flow/f.json');
  assert.equal(spawnSync(process.execPath, [CLI, f, '--pin']).status, 0);
  assert.ok(fs.existsSync(path.join(dir, '.code-flow/f.html')));
  assert.ok(fs.existsSync(path.join(dir, '.code-flow/index.html')));
  assert.equal(spawnSync(process.execPath, [CLI, f, '--check']).status, 0);
  fs.writeFileSync(path.join(dir, 'src/x.js'), '\n\n' + SRC);
  const r = spawnSync(process.execPath, [CLI, f, '--check'], { encoding: 'utf8' });
  assert.equal(r.status, 1);
  assert.match(r.stdout, /derivado/);
});

test('modo foco: callers hacia arriba y callees hacia abajo', () => {
  const dir = tmpRepo({ 'src/x.js': SRC });
  const s = {
    title: 'Foco b',
    focus: { id: 'b', title: 'B', file: 'src/x.js', symbol: 'b', lines: [5, 7], children: [{ title: 'externo', kind: 'external' }] },
    callers: [{ id: 'a', title: 'A', file: 'src/x.js', symbol: 'a', lines: [1, 3], highlight: [2], children: [{ ref: 'b', title: 'ciclo' }] }],
  };
  const { data, errors } = buildFlow(s, { specDir: dir });
  assert.deepEqual(errors, []);
  assert.equal(data.mode, 'focus');
  assert.equal(data.entry.id, 'b');
  assert.equal(data.up.length, 1);
  assert.equal(data.up[0].code.split('\n')[1], '  return b();');
  assert.equal(data.stats.nodes, 3);
  const md = renderMarkdown(data, dir);
  assert.ok(md.indexOf('Cómo se llega') < md.indexOf('qué pasa después'));
});

test('callers sin focus avisa; formatSpec deja los arrays simples en una línea', async () => {
  const dir = tmpRepo({ 'src/x.js': SRC });
  const s = spec();
  s.callers = [];
  assert.ok(buildFlow(s, { specDir: dir }).warnings.some((w) => /solo se usa junto con "focus"/.test(w)));
  const { formatSpec } = await import('../skills/code-flow/scripts/lib.mjs');
  const out = formatSpec({ lines: [1, 3], highlight: [2, [4, 5]], children: [{ a: 1 }] });
  assert.match(out, /"lines": \[1, 3\]/);
  assert.match(out, /"highlight": \[2, \[4, 5\]\]/);
  assert.deepEqual(JSON.parse(out), { lines: [1, 3], highlight: [2, [4, 5]], children: [{ a: 1 }] });
});

test('CLI --portable no deja rutas absolutas en ningún nodo, tampoco en callers', () => {
  const dir = tmpRepo({
    'src/x.js': SRC,
    '.code-flow/f.json': JSON.stringify({
      title: 'F', root: '..',
      focus: { id: 'b', title: 'B', file: 'src/x.js', lines: [5, 7] },
      callers: [{ id: 'a', title: 'A', file: 'src/x.js', lines: [1, 3] }],
    }),
  });
  const r = spawnSync(process.execPath, [CLI, path.join(dir, '.code-flow/f.json'), '--portable']);
  assert.equal(r.status, 0);
  const html = fs.readFileSync(path.join(dir, '.code-flow/f.html'), 'utf8');
  assert.doesNotMatch(html, /"abs":/);
});
