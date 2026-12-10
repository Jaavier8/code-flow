// code-flow: núcleo sin dependencias. Convierte una especificación de flujo en
// los datos del visor leyendo el código real del disco, y genera HTML y Markdown.

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

export const KINDS = ['entry', 'call', 'framework', 'branch', 'async', 'inferred', 'db', 'external', 'error'];

const LANG = {
  ts: 'ts', tsx: 'ts', mts: 'ts', cts: 'ts', js: 'js', jsx: 'js', mjs: 'js', cjs: 'js',
  py: 'py', go: 'go', java: 'java', kt: 'java', cs: 'java', rb: 'rb', php: 'php', rs: 'rs',
  swift: 'java', dart: 'java', scala: 'java', sql: 'sql', prisma: 'prisma', json: 'json',
  yml: 'yaml', yaml: 'yaml', vue: 'js', svelte: 'js', html: 'html', sh: 'sh',
};

// ───────────────────────── Redacción de secretos ─────────────────────────

const SECRET_PATTERNS = [
  /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/g,
  /\b(AKIA|ASIA)[0-9A-Z]{16}\b/g,
  /\b(sk|rk|pk)_(live|test)_[0-9a-zA-Z]{16,}\b/g,
  /\bsk-(ant-)?[A-Za-z0-9_-]{20,}\b/g,
  /\bgh[pousr]_[A-Za-z0-9]{30,}\b/g,
  /\bxox[abpr]-[A-Za-z0-9-]{10,}\b/g,
  /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g,
];
const ASSIGNMENT = /((?:pass(?:word|wd)?|secret|token|api[_-]?key|private[_-]?key|client[_-]?secret|access[_-]?key)["']?\s*[:=]\s*)(["'`])([^"'`\s]{6,})\2/gi;

/** Sustituye valores que parecen secretos. Devuelve { text, count }. */
export function redactSecrets(text) {
  let count = 0;
  let out = text;
  for (const re of SECRET_PATTERNS) {
    out = out.replace(re, (m) => {
      count++;
      // Conserva los saltos de línea para no descuadrar la numeración.
      return '«secreto redactado»' + '\n'.repeat((m.match(/\n/g) || []).length);
    });
  }
  out = out.replace(ASSIGNMENT, (m, pre, q, val) => {
    // Referencias a variables de entorno o placeholders no son secretos.
    if (/^(process\.env|\$\{|<|your|changeme|example|xxx)/i.test(val)) return m;
    count++;
    return `${pre}${q}«redactado»${q}`;
  });
  return { text: out, count };
}

// ───────────────────────── Git ─────────────────────────

function git(cwd, args) {
  try {
    return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trimEnd();
  } catch {
    return null;
  }
}

/** URL web del remoto (GitHub, GitLab, Bitbucket u otros con el mismo formato). */
export function remoteWebUrl(remote) {
  if (!remote) return null;
  let url = remote.trim();
  const ssh = url.match(/^(?:ssh:\/\/)?git@([^:/]+)[:/](.+?)(?:\.git)?\/?$/);
  if (ssh) url = `https://${ssh[1]}/${ssh[2]}`;
  url = url.replace(/^git\+/, '').replace(/\.git\/?$/, '').replace(/\/\/[^@/]+@/, '//');
  if (!/^https?:\/\//.test(url)) return null;
  return url;
}

export function permalinkFor(info, relFromGitRoot, a, b) {
  if (!info?.web || !info.sha) return null;
  const host = new URL(info.web).host;
  if (host.includes('gitlab')) return `${info.web}/-/blob/${info.sha}/${relFromGitRoot}#L${a}-${b}`;
  if (host.includes('bitbucket')) return `${info.web}/src/${info.sha}/${relFromGitRoot}#lines-${a}:${b}`;
  return `${info.web}/blob/${info.sha}/${relFromGitRoot}#L${a}-L${b}`;
}

// Ruta real: resuelve enlaces simbólicos y nombres cortos 8.3 de Windows (RUNNER~1),
// para que la ruta relativa a la raíz de git sea correcta.
const realPath = (p) => { try { return fs.realpathSync.native(p); } catch { return p; } };

export function gitInfo(root) {
  const top = git(root, ['rev-parse', '--show-toplevel']);
  if (!top) return null;
  return {
    top: realPath(path.resolve(top)),
    sha: git(root, ['rev-parse', 'HEAD']),
    branch: git(root, ['rev-parse', '--abbrev-ref', 'HEAD']),
    web: remoteWebUrl(git(root, ['remote', 'get-url', 'origin'])),
  };
}

/** Hunks de `git diff -U0 <ref> -- file` (árbol de trabajo frente a ref). */
export function parseUnifiedDiff(diffText) {
  const hunks = [];
  let cur = null;
  let newFile = false;
  for (const line of (diffText || '').split('\n')) {
    if (line.startsWith('new file mode')) newFile = true;
    const h = line.match(/^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@(.*)$/);
    if (h) {
      cur = {
        oldStart: +h[1], oldCount: h[2] === undefined ? 1 : +h[2],
        newStart: +h[3], newCount: h[4] === undefined ? 1 : +h[4],
        header: line, lines: [],
      };
      hunks.push(cur);
      continue;
    }
    if (cur && /^[-+ ]/.test(line) && !line.startsWith('+++') && !line.startsWith('---')) {
      cur.lines.push({ t: line[0], s: line.slice(1) });
    }
  }
  return { hunks, newFile };
}

function hunkTouches(h, a, b) {
  // Un borrado puro (newCount 0) queda "entre" newStart y newStart+1.
  const s = h.newStart;
  const e = h.newCount === 0 ? h.newStart + 1 : h.newStart + h.newCount - 1;
  return s <= b && e >= a;
}

// ───────────────────────── Construcción ─────────────────────────

function normHighlight(h) {
  const out = [];
  for (const item of h || []) {
    if (typeof item === 'number') out.push([item, item]);
    else if (Array.isArray(item) && item.length === 2) out.push([Math.min(...item), Math.max(...item)]);
  }
  return out;
}

function firstNonBlank(lines, a, b) {
  for (let i = a; i <= b; i++) if (lines[i - 1] && lines[i - 1].trim()) return i;
  return a;
}

/**
 * Construye los datos del visor.
 * opts: { specDir, context=2, pin=false, since=null, redact=true }
 * Devuelve { data, errors, warnings, drift, specChanged }.
 * Con `pin`, muta `spec` (añade anclas y reubica rangos) y marca specChanged.
 */
export function buildFlow(spec, opts = {}) {
  const context = opts.context ?? 2;
  const errors = [];
  const warnings = [];
  const drift = [];
  let specChanged = false;

  // Modo flujo: `entry`. Modo foco: `focus` (el punto elegido; sus hijos son lo que
  // pasa después) y `callers` (quién lo llama; los hijos de cada uno, quién lo llama a él).
  const rootNode = spec && (spec.focus || spec.entry);
  if (!spec || typeof spec !== 'object' || !spec.title || !rootNode) {
    return { data: null, errors: ['La especificación necesita "title" y "entry" (o "focus").'], warnings, drift, specChanged };
  }
  const root = path.resolve(opts.specDir || '.', spec.root || '.');
  const repo = gitInfo(root);
  const fileCache = new Map();
  const diffCache = new Map();
  const dirtyCache = new Map();
  const ids = new Set();
  let auto = 0;
  let redactedTotal = 0;

  const readLines = (rel) => {
    if (!fileCache.has(rel)) {
      let lines = null;
      try {
        lines = fs.readFileSync(path.resolve(root, rel), 'utf8').replace(/\r\n?/g, '\n').split('\n');
      } catch { /* no existe */ }
      fileCache.set(rel, lines);
    }
    return fileCache.get(rel);
  };
  const relFromGit = (abs) => (repo ? path.relative(repo.top, realPath(abs)).split(path.sep).join('/') : null);
  const fileDiff = (abs) => {
    if (!opts.since || !repo) return null;
    if (!diffCache.has(abs)) {
      const text = git(repo.top, ['diff', '-U0', '--no-color', opts.since, '--', relFromGit(abs)]);
      let parsed = parseUnifiedDiff(text);
      // Fichero sin seguimiento: es nuevo respecto a cualquier ref.
      if (!text && git(repo.top, ['ls-files', '--others', '--exclude-standard', '--', relFromGit(abs)])) {
        parsed = { hunks: [], newFile: true };
      }
      diffCache.set(abs, parsed);
    }
    return diffCache.get(abs);
  };
  const isDirty = (abs) => {
    if (!repo) return false;
    if (!dirtyCache.has(abs)) {
      const st = git(repo.top, ['status', '--porcelain', '--', relFromGit(abs)]);
      dirtyCache.set(abs, Boolean(st));
    }
    return dirtyCache.get(abs);
  };

  function collect(n) {
    if (!n || n.ref) return;
    if (n.id) {
      if (ids.has(n.id)) errors.push(`id duplicado: "${n.id}"`);
      ids.add(n.id);
    }
    (n.children || []).forEach(collect);
  }
  collect(rootNode);
  (spec.callers || []).forEach(collect);

  function processNode(node, trail) {
    const where = `${trail} › ${node.title || node.ref || '?'}`;
    if (node.ref) {
      if (!ids.has(node.ref)) errors.push(`${where}: ref "${node.ref}" no existe`);
      return { ref: node.ref, title: node.title || null, branch: node.branch || null };
    }
    if (!node.title) warnings.push(`${trail}: nodo sin "title"`);
    if (node.kind && !KINDS.includes(node.kind)) warnings.push(`${where}: kind desconocido "${node.kind}"`);
    let id = node.id;
    if (!id) {
      do id = `n${++auto}`; while (ids.has(id));
      ids.add(id);
    }
    const out = {
      id,
      title: node.title || '(sin título)',
      kind: KINDS.includes(node.kind) ? node.kind : 'call',
      branch: node.branch || null,
      symbol: node.symbol || null,
      summary: node.summary || '',
      notes: node.notes || '',
      io: node.io && (node.io.in || node.io.out) ? { in: node.io.in || null, out: node.io.out || null } : null,
      file: node.file ? node.file.replace(/\\/g, '/') : null,
      children: [],
    };

    if (out.file) {
      const lines = readLines(out.file);
      if (!lines) {
        errors.push(`${where}: no existe el fichero ${out.file}`);
      } else if (!Array.isArray(node.lines) || node.lines.length !== 2) {
        errors.push(`${where}: falta "lines": [inicio, fin]`);
      } else {
        let [a, b] = [Math.min(...node.lines), Math.max(...node.lines)];
        let hl = normHighlight(node.highlight);
        let notes = Object.entries(node.annotations || {}).map(([k, v]) => [Number(k), String(v)]);

        // Ancla: texto de la primera línea no vacía del rango. Si el código se ha
        // movido, se busca la ocurrencia más cercana y se desplaza todo el nodo.
        if (node.anchor) {
          const expected = firstNonBlank(lines, a, Math.min(b, lines.length));
          if (!(lines[expected - 1] || '').includes(node.anchor)) {
            const hits = [];
            lines.forEach((l, i) => l.includes(node.anchor) && hits.push(i + 1));
            if (!hits.length) {
              drift.push(`${where}: el ancla «${node.anchor}» ya no está en ${out.file}`);
            } else {
              const found = hits.reduce((p, c) => (Math.abs(c - expected) < Math.abs(p - expected) ? c : p));
              const delta = found - expected;
              a += delta; b += delta;
              hl = hl.map(([x, y]) => [x + delta, y + delta]);
              notes = notes.map(([k, v]) => [k + delta, v]);
              drift.push(`${where}: reubicado ${delta > 0 ? '+' : ''}${delta} líneas (${out.file}:${a}-${b})`);
              if (opts.pin) {
                node.lines = [a, b];
                if (node.highlight) node.highlight = hl.map(([x, y]) => (x === y ? x : [x, y]));
                if (node.annotations) node.annotations = Object.fromEntries(notes.map(([k, v]) => [String(k), v]));
                specChanged = true;
              }
            }
          }
        }

        if (a < 1 || b > lines.length) {
          warnings.push(`${where}: rango ${a}-${b} fuera del fichero (${lines.length} líneas); recortado`);
          drift.push(`${where}: rango fuera del fichero`);
          a = Math.max(1, a);
          b = Math.min(lines.length, b);
        }
        if (b - a > 150) warnings.push(`${where}: rango de ${b - a + 1} líneas; conviene acotarlo`);
        for (const [x, y] of hl) {
          if (x < a || y > b) warnings.push(`${where}: highlight ${x}-${y} fuera de lines ${a}-${b}`);
        }
        for (const [k] of notes) {
          if (!(k >= a && k <= b)) warnings.push(`${where}: anotación en línea ${k} fuera de lines ${a}-${b}`);
        }
        if (out.symbol) {
          const name = out.symbol.split(/[.#:]+/).pop().replace(/\(.*$/, '');
          const inRange = lines.slice(a - 1, b).join('\n').includes(name);
          const before = lines.slice(0, a - 1).join('\n').includes(name);
          if (name && !inRange && !before) {
            const msg = `${where}: "${name}" no aparece en ${out.file} hasta la línea ${b} (¿fichero o rango equivocado?)`;
            warnings.push(msg);
            drift.push(msg);
          }
        }
        if (opts.pin && !node.anchor) {
          const al = lines[firstNonBlank(lines, a, b) - 1].trim();
          if (al) { node.anchor = al.length > 120 ? al.slice(0, 120) : al; specChanged = true; }
        }

        const s = Math.max(1, a - context);
        const e = Math.min(lines.length, b + context);
        let code = lines.slice(s - 1, e).join('\n');
        if (opts.redact !== false) {
          const r = redactSecrets(code);
          code = r.text;
          redactedTotal += r.count;
        }
        const abs = path.resolve(root, out.file);
        Object.assign(out, {
          lines: [a, b],
          highlight: hl,
          annotations: notes.filter(([k]) => k >= a && k <= b).sort((x, y) => x[0] - y[0]),
          snippetStart: s,
          code,
          lang: LANG[path.extname(out.file).slice(1).toLowerCase()] || 'plain',
          abs: abs.replace(/\\/g, '/'),
        });
        if (repo) {
          out.dirty = isDirty(abs);
          out.permalink = out.dirty ? null : permalinkFor(repo, relFromGit(abs), a, b);
        }
        const d = fileDiff(abs);
        if (d) {
          const touching = d.newFile ? [] : d.hunks.filter((h) => hunkTouches(h, a, b));
          out.changed = d.newFile || touching.length > 0;
          if (touching.length) out.diff = touching.map((h) => ({ header: h.header, lines: h.lines }));
          if (d.newFile) out.diffNote = `Fichero nuevo desde ${opts.since}`;
        }
      }
    }
    out.children = (node.children || []).map((c) => processNode(c, where));
    return out;
  }

  const entry = processNode(rootNode, spec.title);
  const up = (spec.callers || []).map((c) => processNode(c, `${spec.title} ↑`));
  if (spec.callers && !spec.focus) warnings.push('"callers" solo se usa junto con "focus"');
  let count = 0;
  let changed = 0;
  const files = new Set();
  const walk = (n) => {
    if (n.ref) return;
    count++;
    if (n.changed) changed++;
    if (n.file) files.add(n.file);
    n.children.forEach(walk);
  };
  walk(entry);
  up.forEach(walk);

  const data = {
    title: spec.title,
    question: spec.question || '',
    summary: spec.summary || '',
    generatedAt: new Date().toISOString(),
    stats: { nodes: count, files: files.size, redacted: redactedTotal },
    git: repo ? { sha: repo.sha, branch: repo.branch, web: repo.web } : null,
    since: opts.since ? { ref: opts.since, changed } : null,
    mode: spec.focus ? 'focus' : 'flow',
    entry,
    up,
  };
  if (opts.since && !repo) warnings.push('--since ignorado: la raíz no está en un repositorio git');
  return { data, errors, warnings, drift, specChanged };
}

// ───────────────────────── Salidas ─────────────────────────

/** JSON con sangría, pero con los arrays simples en una línea (`"lines": [6, 9]`). */
export function formatSpec(value, indent = '') {
  const inner = indent + '  ';
  const flat = (v) => v === null || typeof v !== 'object' || (Array.isArray(v) && v.every((x) => x === null || typeof x !== 'object'));
  if (Array.isArray(value)) {
    if (value.every(flat)) return '[' + value.map((v) => (Array.isArray(v) ? formatSpec(v) : JSON.stringify(v))).join(', ') + ']';
    return '[\n' + value.map((v) => inner + formatSpec(v, inner)).join(',\n') + '\n' + indent + ']';
  }
  if (value && typeof value === 'object') {
    const entries = Object.entries(value).filter(([, v]) => v !== undefined);
    if (!entries.length) return '{}';
    return '{\n' + entries.map(([k, v]) => `${inner}${JSON.stringify(k)}: ${formatSpec(v, inner)}`).join(',\n') + '\n' + indent + '}';
  }
  return JSON.stringify(value);
}

export function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
}

/** JSON seguro dentro de <script>: escapa '<' y los separadores U+2028/U+2029. */
export function safeJson(value) {
  const LS = String.fromCharCode(0x2028);
  const PS = String.fromCharCode(0x2029);
  return JSON.stringify(value).split('<').join('\\u003c').split(LS).join('\\u2028').split(PS).join('\\u2029');
}

export function renderHtml(data, template) {
  return template
    .replace('__FLOW_TITLE__', () => escapeHtml(data.title))
    .replace('__FLOW_DATA__', () => safeJson(data));
}

/** Markdown navegable (para PRs, wikis o docs). Enlaza a permalinks o a rutas relativas. */
export function renderMarkdown(data, mdDir) {
  const out = [`# ${data.title}`, ''];
  if (data.question) out.push(`> ${data.question}`, '');
  if (data.summary) out.push(data.summary, '');
  if (data.since) out.push(`_Comparado con \`${data.since.ref}\`: ${data.since.changed} de ${data.stats.nodes} pasos cambiados._`, '');
  const byId = new Map();
  const idx = (n) => { if (n.ref) return; byId.set(n.id, n); n.children.forEach(idx); };
  idx(data.entry);
  (data.up || []).forEach(idx);
  const link = (n) => {
    if (!n.file) return '';
    const label = `${n.file}:${n.lines[0]}-${n.lines[1]}`;
    const href = n.permalink || path.relative(mdDir, n.abs).split(path.sep).join('/').replace(/ /g, '%20') + `#L${n.lines[0]}`;
    return ` — [\`${label}\`](${href})`;
  };
  function walk(n, depth) {
    const pad = '  '.repeat(depth);
    const br = n.branch ? `_[${n.branch}]_ ` : '';
    if (n.ref) {
      const t = byId.get(n.ref);
      out.push(`${pad}- ${br}↪ ${n.title || (t ? t.title : n.ref)}`);
      return;
    }
    const flag = n.changed ? ' 🔶' : '';
    out.push(`${pad}- ${br}**${n.title}**${flag}${link(n)}${n.symbol ? ` · \`${n.symbol}\`` : ''}`);
    if (n.summary) out.push(`${pad}  ${n.summary}`);
    n.children.forEach((c) => walk(c, depth + 1));
  }
  if (data.mode === 'focus') {
    out.push('## ↑ Cómo se llega aquí', '', '_Cada nivel de sangría es quién llama al de encima._', '');
    data.up.forEach((u) => walk(u, 0));
    out.push('', '## ◉ Foco y ↓ qué pasa después', '');
  }
  walk(data.entry, 0);
  out.push('', `<sub>Generado con code-flow · ${data.stats.nodes} pasos · ${data.stats.files} ficheros${data.git?.sha ? ` · ${data.git.sha.slice(0, 7)}` : ''}</sub>`, '');
  return out.join('\n');
}

/** Índice de todos los flujos de una carpeta. */
export function renderIndex(dir, template) {
  const flows = [];
  for (const f of fs.readdirSync(dir)) {
    if (!f.endsWith('.json')) continue;
    try {
      const spec = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
      const rootNode = spec.focus || spec.entry;
      if (!rootNode || !spec.title) continue;
      const html = f.replace(/\.json$/, '.html');
      if (!fs.existsSync(path.join(dir, html))) continue;
      let n = 0;
      const c = (x) => { if (!x || x.ref) return; n++; (x.children || []).forEach(c); };
      c(rootNode);
      (spec.callers || []).forEach(c);
      flows.push({ focus: Boolean(spec.focus), title: spec.title, question: spec.question || '', html, nodes: n, mtime: fs.statSync(path.join(dir, html)).mtime });
    } catch { /* json inválido: se ignora */ }
  }
  flows.sort((x, y) => y.mtime - x.mtime);
  const items = flows.map((f) => `<a class="card" href="${escapeHtml(encodeURI(f.html))}"><b>${escapeHtml(f.title)}</b><span>${escapeHtml(f.question)}</span><small>${f.focus ? "Foco · " : ""}${f.nodes} pasos · ${f.mtime.toISOString().slice(0, 10)}</small></a>`).join('\n');
  return template.replace('__INDEX_ITEMS__', () => items || '<p>No hay flujos todavía.</p>').replace('__INDEX_COUNT__', String(flows.length));
}
