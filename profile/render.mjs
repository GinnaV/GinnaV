// Draws every card in light and dark, then writes README.md
import { createHash } from 'node:crypto';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';
import sharp from 'sharp';
import * as icons from 'simple-icons';
import subsetFont from 'subset-font';

const here = new URL('./', import.meta.url);
const read = (path) => readFile(new URL(path, here)).catch(() => null);
const config = JSON.parse(await read('config.json'));
const saved = await read('data/github.json');

// The website's project list, so a project only has to be added once
async function readProjects() {
  const site = config.site;
  const page = String((await read('../docs/index.html')) ?? '');
  const taken = new Set([...page.matchAll(/ id="([^"$]+)"/g)].map((match) => match[1]));
  const sandbox = { window: {} };
  runInNewContext(String(await read('../docs/projects.js')), sandbox, { filename: 'docs/projects.js', timeout: 1000 });
  return sandbox.window.PROJECTS.filter((project) => project?.name).map((project, i) => {
    let id = (project.id || project.name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || `project-${i + 1}`;
    while (taken.has(id)) id += '-x';
    taken.add(id);
    const [language, ...tags] = project.tags ?? [];
    return { name: project.name, link: `${site}#${id}`, description: project.summary ?? '', language, tags: tags.slice(0, 3) };
  });
}
config.projects = [...(await readProjects()), config.portfolio];
const photo = await read(config.photo);

const fontPath = '../node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-';
const fonts = { 400: await read(`${fontPath}400-normal.woff2`), 700: await read(`${fontPath}700-normal.woff2`) };

const themes = {
  light: {
    card: '#F3F9FD', border: '#CBDFEA', text: '#08131F', dim: '#4C6577',
    squares: ['#DFEBF2', '#A6E3F4', '#45C2E2', '#0B86AB', '#0A4F6C'],
    ramp: ['#C4ECF7', '#8DDAEF', '#4FC1E0', '#1C9FC4', '#0B7FA3', '#0A607F', '#083F56'],
    accent: '#0A7596', second: '#5B46E0', languages: ['#0B86AB', '#6A55EE', '#45C2E2', '#0A4F6C', '#A89BF7', '#93A9B8'],
  },
  dark: {
    card: '#080D1A', border: '#22315A', text: '#EEF2FF', dim: '#9AA9CF',
    squares: ['#131C36', '#0C4059', '#12799B', '#22C4EE', '#9BEEFF'],
    ramp: ['#0D3147', '#0F4D69', '#116D8E', '#1594BA', '#22BDE6', '#63DCF8', '#BDF5FF'],
    accent: '#38E1FF', second: '#A694FF', languages: ['#22C4EE', '#8B75FF', '#9BEEFF', '#146F90', '#C9BFFF', '#5D6C98'],
  },
};

// Same "random" numbers on every run, so nothing changes without a reason
function seeded(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const LOOP = 13;
const esc = (value) => String(value).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const num = (value) => Number(value.toFixed(2));
const box = (x, y, size, fill, extra = '') =>
  `<rect x="${num(x)}" y="${num(y)}" width="${num(size)}" height="${num(size)}" rx="${num(size * 0.2)}" fill="${fill}" ${extra}/>`;
const at = (delay, name = 'pop') => `class="${name}" style="animation-delay:${num(delay)}s"`;
const text = (x, y, value, { size = 20, fill, bold, anchor, extra = '' } = {}) =>
  `<text x="${num(x)}" y="${num(y)}" font-size="${size}" fill="${fill}"${bold ? ' font-weight="700"' : ''}${anchor ? ` text-anchor="${anchor}"` : ''} ${extra}>${esc(value)}</text>`;

// Many squares drawn as one shape, which keeps the files small.
// The round corners come from the outline, so each square stays short.
const outline = (cells, size) => cells.map(([x, y]) => `M${num(x)} ${num(y)}h${num(size)}v${num(size)}h-${num(size)}z`).join('');
const squares = (cells, size, fill, extra = '') => {
  const edge = size * 0.36;
  const inner = cells.map(([x, y]) => [x + edge / 2, y + edge / 2]);
  return `<path d="${outline(inner, size - edge)}" fill="${fill}" stroke="${fill}" stroke-width="${num(edge)}" stroke-linejoin="round" ${extra}/>`;
};

const motion = `
.pop,.drop,.flip,.fade,.grow,.noise,.lit{animation:pop ${LOOP}s infinite both}
.pop,.flip{transform-box:fill-box;transform-origin:center}
.drop{animation-name:drop}.flip{animation-name:flip}.fade,.lit{animation-name:fade}
.grow{animation-name:grow;transform-box:fill-box;transform-origin:top}
.noise{opacity:0;animation-name:noise}
.sweep{opacity:0;animation:sweep ${LOOP}s infinite both}
.twinkle{opacity:0;animation:twinkle 3.2s infinite both}
@keyframes pop{0%{opacity:0;transform:scale(0)}2.5%{opacity:1;transform:scale(1.15)}4%,88%{opacity:1;transform:none}91%,100%{opacity:0;transform:scale(0)}}
@keyframes drop{0%{opacity:0;transform:translateY(-150px)}3%{opacity:1;transform:translateY(4px)}4.5%,88%{opacity:1;transform:none}91%,100%{opacity:0;transform:none}}
@keyframes flip{0%{opacity:0;transform:scaleX(0)}4%,88%{opacity:1;transform:none}91%,100%{opacity:0;transform:scaleX(0)}}
@keyframes fade{0%{opacity:0}3%,88%{opacity:1}91%,100%{opacity:0}}
@keyframes grow{0%{transform:scaleY(0)}14%,88%{transform:none;opacity:1}91%{transform:none;opacity:0}100%{transform:scaleY(0);opacity:0}}
@keyframes noise{0%{opacity:1}3%,88%{opacity:0}91%,100%{opacity:1}}
@keyframes sweep{0%{opacity:0;transform:translateX(-260px)}1%{opacity:1}16%{opacity:1;transform:translateX(var(--w))}17%,100%{opacity:0;transform:translateX(var(--w))}}
@keyframes twinkle{0%,60%,100%{opacity:0}75%{opacity:.75}}
@media(prefers-reduced-motion:reduce){*{animation:none!important}}`;

async function finish(width, height, theme, title, body, defs = '') {
  const strings = { 400: '', 700: '' };
  for (const [, attrs, value] of body.matchAll(/<text([^>]*)>(.*?)<\/text>/gs)) {
    strings[attrs.includes('font-weight="700"') ? 700 : 400] += value.replace(/<[^>]*>/g, '');
  }
  let faces = '';
  for (const weight of [400, 700]) {
    if (!strings[weight]) continue;
    const plain = strings[weight].replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"');
    const font = await subsetFont(fonts[weight], [...new Set(plain)].sort().join(''), { targetFormat: 'woff2' });
    faces += `@font-face{font-family:JB;font-weight:${weight};src:url(data:font/woff2;base64,${font.toString('base64')})}`;
  }
  const used = motion.replace(/^\n/, '');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="${esc(title)}"><title>${esc(title)}</title><style>${faces}text{font-family:JB,ui-monospace,monospace}${used}</style><defs>${defs}</defs><rect x="1" y="1" width="${width - 2}" height="${height - 2}" rx="18" fill="${theme.card}" stroke="${theme.border}" stroke-width="2"/>${body}</svg>\n`;
}

// ---------- data ----------

function makeSample() {
  const random = seeded(8);
  const start = new Date();
  start.setUTCDate(start.getUTCDate() - 364);
  const days = Array.from({ length: 365 }, (_, i) => {
    const date = new Date(start);
    date.setUTCDate(date.getUTCDate() + i);
    const busy = i > 200 && i < 216;
    const level = busy || random() > 0.55 ? 1 + Math.floor(random() * 4) : 0;
    return { date: date.toISOString().slice(0, 10), count: level * 2, level };
  });
  return {
    commits: 320, pullRequests: 24, issues: 9, stars: 12, repos: 8, days,
    contributions: days.reduce((sum, day) => sum + day.count, 0),
    languages: { Python: 46, TypeScript: 27, HTML: 14, Java: 8, CSS: 5 },
  };
}

const data = saved ? JSON.parse(saved) : makeSample();
const sampleLabel = (theme, right, y) =>
  saved ? '' : text(right, y, 'Sample data', { size: 15, fill: theme.second, anchor: 'end' });

function findStreaks(days) {
  let longest = { length: 0, start: 0 };
  let run = 0;
  days.forEach((day, i) => {
    run = day.count ? run + 1 : 0;
    if (run > longest.length) longest = { length: run, start: i - run + 1 };
  });
  // Today may still be empty, so a streak that reached yesterday counts
  let end = days.length - 1;
  if (!days[end].count) end -= 1;
  let current = 0;
  while (end - current >= 0 && days[end - current].count) current += 1;
  return { longest, current: { length: current, start: end - current + 1 } };
}

const shortDate = (date) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });

// ---------- header ----------

const letters = {
  A: '01110 10001 10001 11111 10001 10001 10001', B: '11110 10001 10001 11110 10001 10001 11110',
  C: '01111 10000 10000 10000 10000 10000 01111', D: '11110 10001 10001 10001 10001 10001 11110',
  E: '11111 10000 10000 11110 10000 10000 11111', F: '11111 10000 10000 11110 10000 10000 10000',
  G: '01111 10000 10000 10011 10001 10001 01111', H: '10001 10001 10001 11111 10001 10001 10001',
  I: '11111 00100 00100 00100 00100 00100 11111', J: '00111 00010 00010 00010 00010 10010 01100',
  K: '10001 10010 10100 11000 10100 10010 10001', L: '10000 10000 10000 10000 10000 10000 11111',
  M: '10001 11011 10101 10101 10001 10001 10001', N: '10001 11001 10101 10101 10011 10001 10001',
  O: '01110 10001 10001 10001 10001 10001 01110', P: '11110 10001 10001 11110 10000 10000 10000',
  Q: '01110 10001 10001 10001 10101 10010 01101', R: '11110 10001 10001 11110 10100 10010 10001',
  S: '01111 10000 10000 01110 00001 00001 11110', T: '11111 00100 00100 00100 00100 00100 00100',
  U: '10001 10001 10001 10001 10001 10001 01110', V: '10001 10001 10001 10001 10001 01010 00100',
  W: '10001 10001 10001 10101 10101 11011 10001', X: '10001 10001 01010 00100 01010 10001 10001',
  Y: '10001 10001 01010 00100 00100 00100 00100', Z: '11111 00001 00010 00100 01000 10000 11111',
};

const GRID = 40;

// Shade per cell from 0 (dark) to 6 (bright), or -1 for the background
async function readPhoto() {
  let image = sharp(photo).rotate();
  if (config.photoCrop) image = sharp(await image.toBuffer()).extract(config.photoCrop);
  const { data: rgb } = await image
    .resize(GRID, GRID, { fit: 'cover', position: config.photoCrop ? 'centre' : 'attention', kernel: 'lanczos3' })
    .flatten({ background: '#fff' }).toColourspace('srgb').removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const pixel = (i) => [rgb[i * 3], rgb[i * 3 + 1], rgb[i * 3 + 2]];
  const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

  // The background is whatever connects to the top corners in nearly the same colour
  const empty = new Set();
  const queue = [0, GRID - 1].map((i) => [i, pixel(i)]);
  while (queue.length) {
    const [i, from] = queue.pop();
    if (empty.has(i) || distance(pixel(i), from) > 26) continue;
    empty.add(i);
    const x = i % GRID;
    if (x > 0) queue.push([i - 1, pixel(i)]);
    if (x < GRID - 1) queue.push([i + 1, pixel(i)]);
    if (i >= GRID) queue.push([i - GRID, pixel(i)]);
    if (i < GRID * (GRID - 1)) queue.push([i + GRID, pixel(i)]);
  }
  const light = Array.from({ length: GRID * GRID }, (_, i) => {
    const [r, g, b] = pixel(i);
    return 0.299 * r + 0.587 * g + 0.114 * b;
  });
  const order = light.filter((_, i) => !empty.has(i)).sort((a, b) => a - b);
  const low = order[Math.floor(order.length * 0.03)];
  const high = order[Math.floor(order.length * 0.97)];
  return light.map((value, i) => (empty.has(i) ? -1 : Math.max(0, Math.min(6, Math.floor(((value - low) / (high - low || 1)) * 7)))));
}

// Until there is a photo: a crane lowering a container onto the stack
function drawQuay() {
  const still = Array(GRID * GRID).fill(-1);
  const lifted = Array(GRID * GRID).fill(-1);
  const fill = (grid, x, y, w, h, shade) => {
    for (let row = y; row < y + h; row += 1) for (let col = x; col < x + w; col += 1) grid[row * GRID + col] = shade(col - x, row - y);
  };
  const crate = (grid, x, y, w, tone) =>
    fill(grid, x, y, w, 6, (col, row) => (row === 0 ? tone + 1 : row === 5 ? tone - 1 : col % 3 === 1 ? tone - 1 : tone));
  fill(still, 3, 4, 34, 2, () => 3);
  fill(still, 5, 1, 2, 38, () => 3);
  fill(still, 2, 38, 36, 1, () => 2);
  crate(still, 9, 32, 14, 4); crate(still, 24, 32, 14, 2);
  crate(still, 9, 26, 14, 2); crate(still, 24, 26, 14, 5);
  fill(lifted, 26, 6, 1, 6, () => 2); fill(lifted, 35, 6, 1, 6, () => 2);
  fill(lifted, 25, 12, 12, 1, () => 3);
  crate(lifted, 24, 13, 14, 5);
  return { still, lifted };
}

const portrait = photo ? { still: await readPhoto() } : drawQuay();

async function drawHeader(theme, mode) {
  const random = seeded(21);
  const cell = 8.75;
  const size = 7.35;
  const left = 36;
  const top = 35;
  const shade = (value) => theme.ramp[mode === 'dark' || !photo ? (mode === 'dark' ? value : 6 - value) : 6 - value];

  const everywhere = Array.from({ length: GRID * GRID }, (_, i) => [left + (i % GRID) * cell, top + Math.floor(i / GRID) * cell]);
  let body = `${squares(everywhere, size, theme.squares[0])}`;

  const paint = (grid) => {
    const groups = new Map();
    grid.forEach((value, i) => {
      if (value < 0) return;
      const wave = Math.floor((i % GRID) * 0.5 + Math.floor(i / GRID) + random() * 9);
      const key = `${wave}|${value}`;
      groups.set(key, [...(groups.get(key) ?? []), everywhere[i]]);
    });
    return [...groups].map(([key, cells]) => {
      const [wave, value] = key.split('|').map(Number);
      return `${squares(cells, size, shade(value), at(wave * 0.034, 'fade'))}`;
    }).join('');
  };
  body += paint(portrait.still);
  if (portrait.lifted) body += `<g ${at(1.6, 'drop')}>${paint(portrait.lifted)}</g>`;

  // A light passes over the portrait and a few squares keep twinkling
  const filled = everywhere.filter((_, i) => portrait.still[i] >= 0);
  let defs = `<clipPath id="face"><path d="${outline(filled, size)}"/></clipPath>`;
  defs += `<linearGradient id="beam"><stop stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".6"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>`;
  body += `<g clip-path="url(#face)"><rect class="sweep" style="--w:420px;animation-delay:3.4s" x="${left}" y="${top}" width="150" height="350" fill="url(#beam)"/></g>`;
  for (let i = 0; i < 26; i += 1) {
    const [x, y] = filled[Math.floor(random() * filled.length)];
    body += box(x, y, size, theme.squares[mode === 'dark' ? 4 : 1], `class="twinkle" style="animation-delay:${num(2.6 + random() * 3.2)}s"`);
  }

  // The name
  const word = config.name.toUpperCase().replace(/[^A-Z ]/g, '');
  const columns = word.length * 6 + 1;
  const right = 432;
  const step = Math.min(17, (1244 - right) / columns);
  const dot = step * 0.84;
  const y0 = 62;
  const lit = new Set();
  [...word].forEach((letter, n) =>
    (letters[letter] ?? '').split(' ').forEach((row, y) => [...row].forEach((bit, x) => bit === '1' && lit.add(`${n * 6 + 1 + x},${y + 1}`))));
  const all = [];
  const named = [];
  for (let x = 0; x < columns; x += 1) {
    const noise = [[], [], [], []];
    const on = [];
    for (let y = 0; y < 9; y += 1) {
      const spot = [right + x * step, y0 + y * step];
      all.push(spot);
      const level = random() > 0.45 ? Math.ceil(random() * 3) : 0;
      if (level) noise[level].push(spot);
      if (lit.has(`${x},${y}`)) on.push(spot);
    }
    const delay = 1.1 + x * 0.034;
    noise.forEach((cells, level) => {
      if (cells.length) named.push(`${squares(cells, dot, theme.squares[level], at(delay, 'noise'))}`);
    });
    if (on.length) named.push(`${squares(on, dot, theme.squares[3], at(delay, 'lit'))}`);
  }
  body += `${squares(all, dot, theme.squares[0])}${named.join('')}`;
  const nameCells = [...lit].map((key) => key.split(',').map(Number)).map(([x, y]) => [right + x * step, y0 + y * step]);
  defs += `<clipPath id="name"><path d="${outline(nameCells, dot)}"/></clipPath>`;
  body += `<g clip-path="url(#name)"><rect class="sweep" style="--w:900px;animation-delay:3.6s" x="${right}" y="${y0}" width="180" height="${num(9 * step)}" fill="url(#beam)"/></g>`;

  const base = y0 + 9 * step + 52;
  body += text(right, base, config.role, { size: 32, fill: theme.text, bold: true, extra: at(2.4, 'fade') });
  body += text(right, base + 44, config.location, { size: 23, fill: theme.dim, extra: at(2.7, 'fade') });
  body += `<g ${at(3, 'fade')}>${box(right, base + 68, 15, theme.accent)}${text(right + 27, base + 83, config.status, { size: 23, fill: theme.accent })}</g>`;
  return finish(1280, 420, theme, `${config.fullName}. ${config.role}. ${config.location}. ${config.status}.`, body, defs);
}

// ---------- other cards ----------

const prompt = (theme, command, y = 52, x = 36) =>
  `<text x="${x}" y="${y}" font-size="21" fill="${theme.dim}">$ <tspan fill="${theme.text}">${esc(command)}</tspan></text>`;

async function drawAbout(theme) {
  const row = 54;
  const height = 92 + config.about.length * row + 14;
  let body = prompt(theme, 'git log --graph');
  body += `<rect x="46" y="100" width="4" height="${(config.about.length - 1) * row}" fill="${theme.squares[2]}" ${at(0.2, 'grow')}/>`;
  config.about.forEach((item, i) => {
    const y = 107 + i * row;
    const delay = 0.3 + i * 0.42;
    const hash = createHash('sha1').update(item.message).digest('hex').slice(0, 7);
    const head = i === 0 ? `<tspan fill="${theme.second}" font-weight="700"> (HEAD -&gt; main)</tspan>` : '';
    body += box(39, y - 16, 18, i ? theme.squares[3] : theme.second, at(delay));
    body += `<text x="80" y="${y}" font-size="22" fill="${theme.text}" ${at(delay + 0.1, 'fade')}><tspan fill="${theme.accent}">${hash}</tspan>${head} ${esc(item.message)}</text>`;
    body += text(1244, y, item.date, { size: 20, fill: theme.dim, anchor: 'end', extra: at(delay + 0.2, 'fade') });
  });
  return finish(1280, height, theme, `About me. ${config.about.map((a) => `${a.date}: ${a.message}`).join('. ')}`, body);
}

const line = (d, color) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`;
const drawn = {
  'C#': (c) => `${line('M12 1.8 20.8 7v10L12 22.2 3.200 17V7z', c)}${line('M10.800 9.300a3.600 3.600 0 1 0 0 5.400M14 9.800v4.400M16.400 9.800v4.400M12.800 11.100h4.800M12.800 12.900h4.800', c)}`,
  'Power BI': (c) => line('M4 13h4v8H4zM10 8h4v13h-4zM16 3h4v18h-4z', c),
  Java: (c) => line('M5 10h11v5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5zM16 11h1.500a2.500 2.500 0 0 1 0 5H16M8 7c0-2 2-2 2-4M12.500 7c0-2 2-2 2-4', c),
  globe: (c) => line('M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zM2 12h20M12 2c6 6 6 14 0 20M12 2c-6 6-6 14 0 20', c),
  mail: (c) => line('M2 5h20v14H2zM2 6l10 8 10-8', c),
  linkedin: (c) => line('M3 3h18v18H3zM7.500 10.500V17M7.500 7v.1M11.500 17v-6.500M11.500 13.500c0-4 5-4 5 0V17', c),
};
const slugs = { 'C++': 'cplusplus', 'Node.js': 'nodedotjs', 'D3.js': 'd3', 'Three.js': 'threedotjs' };

function drawIcon(name, x, y, size, color) {
  const slug = slugs[name] ?? name.toLowerCase().replace(/[^a-z0-9]/g, '');
  const found = icons[`si${slug[0].toUpperCase()}${slug.slice(1)}`];
  const shape = drawn[name]?.(color) ?? (found ? `<path d="${found.path}" fill="${color}"/>` : line('M8 6l-6 6 6 6M16 6l6 6-6 6', color));
  return `<g transform="translate(${num(x)} ${num(y)}) scale(${num(size / 24)})">${shape}</g>`;
}

async function drawStack(theme) {
  const tile = 141.5;
  const gap = 12;
  const tall = 128;
  const rows = Math.ceil(config.stack.length / 8);
  let body = prompt(theme, 'ls stack/');
  config.stack.forEach((name, i) => {
    const x = 32 + (i % 8) * (tile + gap);
    const y = 80 + Math.floor(i / 8) * (tall + gap);
    body += `<g ${at(0.2 + i * 0.13, 'flip')}><rect x="${num(x)}" y="${y}" width="${tile}" height="${tall}" rx="16" fill="${theme.squares[0]}"/>${drawIcon(name, x + tile / 2 - 23, y + 22, 46, theme.accent)}${text(x + tile / 2, y + 104, name, { size: 18, fill: theme.text, anchor: 'middle' })}</g>`;
  });
  return finish(1280, 80 + rows * (tall + gap) + 20, theme, `Tools I use: ${config.stack.join(', ')}`, body);
}

async function drawStats(theme) {
  const stats = [['Commits', data.commits], ['PRs', data.pullRequests], ['Issues', data.issues], ['Stars', data.stars], ['Repos', data.repos]];
  let body = prompt(theme, 'gh stats') + sampleLabel(theme, 598, 50);
  body += `<rect x="32" y="310" width="566" height="3" rx="1.5" fill="${theme.border}"/>`;
  stats.forEach(([label, value], i) => {
    const x = 42 + i * 113;
    const blocks = value ? Math.min(10, Math.max(1, Math.round(Math.log2(value + 1)))) : 0;
    for (let b = 0; b < blocks; b += 1) {
      const color = theme.squares[Math.min(4, 1 + Math.floor((b / 10) * 4))];
      body += `<rect x="${x}" y="${290 - b * 19}" width="94" height="16" rx="4" fill="${color}" ${at(0.2 + i * 0.22 + b * 0.09, 'drop')}/>`;
    }
    body += text(x + 47, 298 - blocks * 19 - 4, value.toLocaleString('en-GB'), { size: 25, fill: theme.text, bold: true, anchor: 'middle', extra: at(0.5 + i * 0.22 + blocks * 0.09, 'fade') });
    body += text(x + 47, 342, label, { size: 18, fill: theme.dim, anchor: 'middle' });
  });
  return finish(630, 370, theme, `GitHub stats: ${stats.map(([label, value]) => `${value} ${label.toLowerCase()}`).join(', ')}`, body);
}

function splitLanguages() {
  const sorted = Object.entries(data.languages).sort((a, b) => b[1] - a[1]);
  const total = sorted.reduce((sum, [, size]) => sum + size, 0);
  if (!total) return [];
  const rest = sorted.slice(5).reduce((sum, [, size]) => sum + size, 0);
  const shares = [...sorted.slice(0, 5), ...(rest ? [['Other', rest]] : [])].map(([name, size]) => {
    const exact = (size / total) * 100;
    return { name, count: Math.floor(exact), left: exact % 1 };
  });
  let missing = 100 - shares.reduce((sum, share) => sum + share.count, 0);
  for (const share of [...shares].sort((a, b) => b.left - a.left)) if (missing-- > 0) share.count += 1;
  return shares;
}

async function drawLanguages(theme) {
  const shares = splitLanguages();
  let body = prompt(theme, 'gh languages') + sampleLabel(theme, 598, 50);
  const cells = shares.flatMap((share, i) => Array(share.count).fill(theme.languages[i]));
  for (let i = 0; i < 100; i += 1) {
    const x = 36 + (i % 10) * 27;
    const y = 80 + Math.floor(i / 10) * 27;
    body += box(x, y, 23, theme.squares[0]);
    if (cells[i]) body += box(x, y, 23, cells[i], at(0.2 + i * 0.024));
  }
  shares.forEach((share, i) => {
    const y = 104 + i * 42;
    const name = share.name === 'Jupyter Notebook' ? 'Jupyter' : share.name;
    body += `<g ${at(0.4 + i * 0.4, 'fade')}>${box(340, y - 16, 19, theme.languages[i])}${text(372, y, name, { size: 20, fill: theme.text })}${text(594, y, share.count ? `${share.count}%` : '<1%', { size: 20, fill: theme.dim, anchor: 'end' })}</g>`;
  });
  return finish(630, 370, theme, `Languages in my public code: ${shares.map((s) => `${s.name} ${s.count || 'under 1'}%`).join(', ')}`, body);
}

async function drawStreak(theme) {
  const { longest, current } = findStreaks(data.days);
  const step = 18;
  const offset = new Date(`${data.days[0].date}T00:00:00Z`).getUTCDay();
  const spot = (i) => [36 + Math.floor((i + offset) / 7) * step, 106 + ((i + offset) % 7) * step];
  let body = prompt(theme, 'git streak --year') + sampleLabel(theme, 1244, 50);
  const groups = new Map();
  data.days.forEach((day, i) => {
    const key = `${Math.floor((i + offset) / 7)}|${day.level}`;
    groups.set(key, [...(groups.get(key) ?? []), spot(i)]);
  });
  for (const [key, cells] of groups) {
    const [week, level] = key.split('|').map(Number);
    body += `${squares(cells, 15, theme.squares[level], level ? at(week * 0.03, 'fade') : undefined)}`;
  }
  const pace = Math.min(0.14, 3 / Math.max(1, longest.length));
  for (let n = 0; n < longest.length; n += 1) {
    const [x, y] = spot(longest.start + n);
    body += box(x, y, 15, theme.second, at(2.2 + n * pace));
  }
  let month = -1;
  let lastX = -99;
  data.days.forEach((day, i) => {
    const date = new Date(`${day.date}T00:00:00Z`);
    const [x] = spot(i);
    if (date.getUTCMonth() !== month && x - lastX > 50 && x < 960) {
      if (date.getUTCDate() <= 7) {
        body += text(x, 94, date.toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' }), { size: 15, fill: theme.dim });
        lastX = x;
      }
      month = date.getUTCMonth();
    }
  });
  const range = (streak) => {
    if (!streak.length) return 'Starts with the next commit';
    const from = shortDate(data.days[streak.start].date);
    const to = shortDate(data.days[streak.start + streak.length - 1].date);
    return streak.length === 1 ? from : `${from} to ${to}`;
  };
  const plural = (n) => `${n} day${n === 1 ? '' : 's'}`;
  body += `<g ${at(1.5, 'fade')}>${box(36, 254, 15, theme.second)}${text(60, 267, `Longest streak: ${plural(longest.length)}, ${range(longest)}`, { size: 18, fill: theme.dim })}</g>`;
  [[data.contributions.toLocaleString('en-GB'), 'past year', theme.text], [plural(current.length), 'current streak', theme.accent], [plural(longest.length), 'longest streak', theme.second]].forEach(([value, label, color], i) => {
    const y = 114 + i * 66;
    body += `<g ${at(1.2 + i * 0.4, 'fade')}>${text(1030, y, value, { size: 30, fill: color, bold: true })}${text(1030, y + 24, label, { size: 17, fill: theme.dim })}</g>`;
  });
  return finish(1280, 292, theme, `${data.contributions} contributions in the past year. Current streak ${plural(current.length)}. Longest streak ${plural(longest.length)}, ${range(longest)}.`, body);
}

function wrap(value, limit) {
  const lines = [''];
  for (const word of value.split(' ')) {
    if (`${lines.at(-1)} ${word}`.trim().length > limit) lines.push('');
    lines[lines.length - 1] = `${lines.at(-1)} ${word}`.trim();
  }
  return lines;
}

async function drawHeading(theme) {
  let body = prompt(theme, 'ls projects/ --open', 53);
  for (let i = 0; i < 14; i += 1) body += box(1244 - (14 - i) * 22, 36, 18, theme.squares[1 + (i % 4)], at(0.1 + i * 0.09));
  return finish(1280, 90, theme, 'Projects', body);
}

async function drawProject(theme, project, width) {
  let lines = wrap(project.description, Math.floor((width - 72) / 11.5));
  const room = width > 1000 ? 2 : 4;
  if (lines.length > room) lines = [...lines.slice(0, room - 1), `${lines[room - 1].slice(0, 44)}…`];
  const height = width > 1000 ? 196 : 262;
  const main = theme.languages[project.language === 'Python' ? 0 : project.language === 'TypeScript' ? 1 : 2];
  let body = `<g ${at(0.1, 'fade')}>${text(36, 58, project.name, { size: Math.min(29, Math.floor((width - 150) / project.name.length / 0.6)), fill: theme.text, bold: true })}</g>`;
  for (let i = 0; i < 9; i += 1) body += box(width - 36 - (3 - (i % 3)) * 17, 31 + Math.floor(i / 3) * 17, 14, theme.squares[[2, 3, 4, 1, 2, 3, 0, 1, 2][i]], at(0.2 + (i % 3 + 2 - Math.floor(i / 3)) * 0.18));
  lines.forEach((value, i) => { body += text(36, 98 + i * 28, value, { size: 19, fill: theme.dim, extra: at(0.4 + i * 0.16, 'fade') }); });
  let x = 36;
  const y = height - 34;
  if (project.language) {
    body += `<g ${at(0.9, 'fade')}>${box(x, y - 14, 16, main)}${text(x + 25, y, project.language, { size: 18, fill: theme.text })}</g>`;
    x += 25 + project.language.length * 10.8 + 22;
  }
  project.tags.forEach((tag, i) => {
    const wide = tag.length * 10.2 + 24;
    if (x + wide > width - 30) return;
    body += `<g ${at(1.1 + i * 0.16)}><rect x="${num(x)}" y="${y - 22}" width="${num(wide)}" height="32" rx="8" fill="${theme.squares[0]}"/>${text(x + wide / 2, y, tag, { size: 17, fill: theme.accent, anchor: 'middle' })}</g>`;
    x += wide + 9;
  });
  return finish(width, height, theme, `${project.name}. ${project.description}`, body);
}

async function drawLink(theme, link) {
  const color = theme.accent;
  const body = `<g ${at(0.2, 'flip')}>${drawIcon(link.icon === 'github' ? 'GitHub' : link.icon, 40, 31, 34, color)}</g>${text(90, 57, link.label, { size: 25, fill: theme.text, bold: true })}`;
  return finish(290, 96, theme, link.label, body);
}

async function drawFooter(theme) {
  let body = prompt(theme, 'git push origin main', 54);
  const count = 50;
  for (let i = 0; i < count; i += 1) {
    const x = 36 + i * 24.3;
    body += box(x, 80, 19, theme.squares[0]) + box(x, 80, 19, theme.squares[Math.min(4, 1 + Math.floor((i / count) * 4))], at(0.4 + i * 0.05));
  }
  body += text(36, 140, 'Everything up-to-date', { size: 21, fill: theme.accent, bold: true, extra: at(3.1, 'fade') });
  return finish(1280, 168, theme, 'git push origin main. Everything up-to-date.', body);
}

// ---------- write the files ----------

const slug = (name) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
const cards = [
  { file: 'header', width: '100%', draw: drawHeader, alt: `${config.fullName}. ${config.role}, ${config.location}. ${config.status}.`, link: config.projects.at(-1).link },
  { file: 'about', width: '100%', draw: drawAbout, alt: `About me: ${config.about.map((a) => `${a.message} (${a.date})`).join('; ')}` },
  { file: 'stack', width: '100%', draw: drawStack, alt: `Tools I use: ${config.stack.join(', ')}` },
  { file: 'stats', width: '49%', draw: drawStats, live: true, alt: `${data.commits} commits, ${data.pullRequests} pull requests, ${data.issues} issues, ${data.stars} stars, ${data.repos} repos` },
  { file: 'languages', width: '49%', draw: drawLanguages, live: true, alt: `Languages: ${splitLanguages().map((s) => `${s.name} ${s.count}%`).join(', ')}` },
  { file: 'streak', width: '100%', draw: drawStreak, live: true, alt: `${data.contributions} contributions in the past year` },
  { file: 'projects', width: '100%', draw: drawHeading, alt: 'Projects' },
  ...config.projects.map((project, i) => {
    const alone = i === config.projects.length - 1 && i % 2 === 0;
    return { file: `project-${slug(project.name)}`, width: alone ? '100%' : '49%', draw: (theme) => drawProject(theme, project, alone ? 1280 : 630), alt: `${project.name}: ${project.description}`, link: project.link };
  }),
  ...config.links.map((link) => ({ file: `link-${slug(link.label)}`, width: '23%', draw: (theme) => drawLink(theme, link), alt: link.label, link: link.url })),
  { file: 'footer', width: '100%', draw: drawFooter, alt: 'git push origin main: everything up-to-date' },
];

const folder = new URL('cards/', here);
await rm(folder, { recursive: true, force: true });
await mkdir(folder, { recursive: true });
for (const card of cards) {
  for (const [mode, theme] of Object.entries(themes)) {
    await writeFile(new URL(`${card.file}-${mode}.svg`, folder), await card.draw(theme, mode));
  }
}

const tag = (card, only) => {
  const path = (mode) => `${only ? '' : 'profile/'}cards/${card.file}-${mode}.svg`;
  const image = only
    ? `<img src="${path(only)}" width="${card.width}" alt="${esc(card.alt)}">`
    : `<picture><source media="(prefers-color-scheme: dark)" srcset="${path('dark')}"><img src="${path('light')}" width="${card.width}" alt="${esc(card.alt)}"></picture>`;
  return card.link ? `<a href="${esc(card.link)}">${image}</a>` : image;
};
// Cards that need real numbers stay out of the README until there are some
const shown = cards.filter((card) => saved || !card.live);
await writeFile(new URL('../README.md', here), `<!-- Made by profile/render.mjs. Edit profile/config.json, not this file. -->\n<p align="center">\n${shown.map((card) => tag(card)).join('\n')}\n</p>\n`);

const column = (mode, back) => `<div style="background:${back};padding:24px"><p align="center" style="width:846px;margin:0;font:16px/1.5 sans-serif">${cards.map((card) => tag(card, mode)).join('\n')}</p></div>`;
await writeFile(new URL('preview.html', here), `<!DOCTYPE html><meta charset="utf-8"><title>Profile cards</title><body style="margin:0;display:flex">${column('dark', '#0d1117')}${column('light', '#ffffff')}`);
console.log(`Drew ${cards.length} cards in light and dark${saved ? '' : ', using sample data'}${photo ? '' : ', without a photo'}.`);
