// Prints my GitHub profile as a newspaper, with a day edition for light mode and
// a night edition for dark mode, then writes README.md
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';
import * as icons from 'simple-icons';
import subsetFont from 'subset-font';

const here = new URL('./', import.meta.url);
const read = (path) => readFile(new URL(path, here)).catch(() => null);
const config = JSON.parse(await read('config.json'));
const widths = JSON.parse(await read('fonts/widths.json'));
const saved = await read('data/github.json');
const skyline = JSON.parse(await read('art/skyline.json'));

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
const listed = [...(await readProjects()), ...(config.moreProjects ?? [])];
listed.sort((a, b) => (b.name === config.first) - (a.name === config.first));
config.projects = [...listed, config.portfolio];

// GitHub shows the day edition in light mode and the night edition in dark mode
const EDITIONS = {
  light: { name: 'Day edition', paper: '#e6e5e0', light: '#f3f2ee', ink: '#14161c', soft: '#474b55', blue: '#1c3fa8', faint: '#b9b8b1', pale: '#8ea3da', grey: '#7d808a', grain: 0.09, hills: ['#e4e6ec', '#dadfec', '#ccd5ee', '#f3f2ee', '#dfe3ee'] },
  dark: { name: 'Night edition', paper: '#10141f', light: '#0a0e18', ink: '#eeece5', soft: '#aeb7cb', blue: '#8fb0ff', faint: '#3b4662', pale: '#4b69b8', grey: '#8a90a0', grain: 0.05, hills: ['#0d1530', '#0c1328', '#0b1020', '#070a14', '#05070d'] },
};
let theme = 'dark';
let C = EDITIONS[theme];

// Same "random" numbers on every run, so nothing changes without a reason
function seeded(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const esc = (value) => String(value).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const num = (value) => Number(value.toFixed(2));
const at = (delay, name = 'ink') => `class="${name}" style="animation-delay:${num(delay)}s"`;
let used = {};
const text = (x, y, value, { size = 22, font = 'copy', fill = C.ink, anchor, extra = '' } = {}) => {
  used[font] = (used[font] ?? '') + value;
  return `<text x="${num(x)}" y="${num(y)}" font-family="${font}" font-size="${num(size)}" fill="${fill}"${anchor ? ` text-anchor="${anchor}"` : ''} ${extra}>${esc(value)}</text>`;
};
const measure = (value, font, size) => [...value].reduce((sum, letter) => sum + (widths[font][letter] ?? 0.6), 0) * size;
const rule = (x1, x2, y, width = 2, color = C.ink) => `<path d="M${num(x1)} ${num(y)}H${num(x2)}" stroke="${color}" stroke-width="${width}"/>`;
const double = (x1, x2, y) => rule(x1, x2, y, 4) + rule(x1, x2, y + 6, 1.5);

// Many dots drawn as one shape: a line of no length with round ends is a circle
const dots = (cells, size, fill, extra = '') => `<path d="${cells.map(([x, y]) => `M${num(x)} ${num(y)}h.01`).join('')}" stroke="${fill}" stroke-width="${num(size)}" stroke-linecap="round" fill="none" ${extra}/>`;

// Breaks text into lines; the first few can start further in, to leave room for a big letter
function wrap(value, font, size, room, inset = 0, deep = 0) {
  const lines = [''];
  for (const word of value.split(' ')) {
    const longer = `${lines.at(-1)} ${word}`.trim();
    if (lines.at(-1) && measure(longer, font, size) > room - (lines.length <= deep ? inset : 0)) lines.push(word);
    else lines[lines.length - 1] = longer;
  }
  return lines;
}

const css = `.ink{animation:ink .7s both}.press{animation:press 1.1s both cubic-bezier(.5,0,.3,1)}.stamp{transform-box:fill-box;transform-origin:center;animation:stamp .45s both cubic-bezier(.3,0,.6,1.5)}
@keyframes ink{from{opacity:0}}@keyframes press{from{clip-path:inset(0 0 100% 0)}to{clip-path:inset(0 0 -10% 0)}}@keyframes stamp{from{opacity:0;transform:scale(2.6)}60%{opacity:1}}
@media(prefers-reduced-motion:reduce){*{animation:none!important}}`;

async function finish(width, height, title, body, { coupon = false } = {}) {
  let faces = '';
  for (const [font, letters] of Object.entries(used)) {
    const small = await subsetFont(await read(`fonts/${font}.woff2`), [...new Set(letters)].sort().join(''), { targetFormat: 'woff2' });
    faces += `@font-face{font-family:${font};src:url(data:font/woff2;base64,${small.toString('base64')})}`;
  }
  used = {};
  const edge = `<rect x="1.500" y="1.500" width="${width - 3}" height="${height - 3}" fill="none" stroke="${C.ink}" stroke-width="${coupon ? 3 : 1.5}" ${coupon ? 'stroke-dasharray="11 8"' : 'stroke-opacity=".55"'}/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="${esc(title)}"><title>${esc(title)}</title><style>${faces}${css}</style><defs><pattern id="hatch" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 3.500h7" stroke="${C.ink}" stroke-width="2.400"/></pattern><pattern id="grain" width="6" height="6" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".8" fill="${C.ink}" opacity="${C.grain}"/></pattern></defs><rect width="${width}" height="${height}" fill="${C.paper}"/><rect width="${width}" height="${height}" fill="url(#grain)"/>${body}${edge}</svg>\n`;
}
const heading = (title, width, side = '') => `${double(36, width - 36, 30)}${text(36, 82, title, { size: 46, font: 'head' })}${side ? text(width - 36, 78, side, { size: 20, font: 'lab', fill: C.soft, anchor: 'end' }) : ''}`;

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
const sample = saved ? '' : 'Sample data';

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

// ---------- front page ----------

const GRID = 40;

// Edinburgh Castle: shades from 0 (dark) to 6 (bright), and the moon on its own
function drawCastle() {
  const still = Array(GRID * GRID).fill(-1);
  const lifted = Array(GRID * GRID).fill(-1);
  const random = seeded(5);
  const fill = (x, y, w, h, shade) => {
    for (let row = y; row < y + h; row += 1) for (let col = x; col < x + w; col += 1) if (col >= 0 && col < GRID && row < GRID) still[row * GRID + col] = shade;
  };
  for (let row = 23; row < GRID; row += 1) {
    const left = Math.round(6.5 - (row - 23) * 0.55 + random());
    const right = Math.round(34.5 + (row - 23) * 0.4 - random());
    for (let col = left; col <= right; col += 1) fill(col, row, 1, 1, random() > 0.93 ? 1 : 0);
    if (row < 33) { fill(left, row, 1, 1, 3); fill(right, row, 1, 1, 3); }
  }
  const block = (x, y, w, h) => { fill(x, y, w, h, 2); fill(x, y, w, 1, 4); };
  const teeth = (x, y, w) => { for (let col = x; col < x + w; col += 2) fill(col, y, 1, 1, 4); };
  block(7, 15, 8, 8); fill(8, 14, 6, 1, 4); fill(8, 12, 1, 2, 4); fill(13, 12, 1, 2, 4);
  block(15, 19, 5, 4); teeth(15, 18, 5);
  block(20, 11, 5, 12); teeth(20, 10, 5); fill(22, 5, 1, 5, 4); fill(23, 5, 3, 2, 6);
  block(25, 16, 6, 7); fill(26, 15, 4, 1, 4);
  block(31, 19, 4, 4); teeth(31, 18, 4);
  for (const [x, y] of [[9, 17], [12, 17], [9, 20], [12, 20], [17, 21], [22, 13], [22, 16], [21, 19], [23, 19], [27, 18], [29, 18], [27, 21], [29, 21]]) fill(x, y, 1, 1, 6);
  // a street of gabled houses with chimneys and lit windows
  for (const [x, y, w] of [[0, 34, 7], [7, 32, 7], [14, 35, 5], [19, 33, 7], [26, 34, 7], [33, 32, 7]]) {
    const mid = x + (w - 1) / 2;
    for (let col = x; col < x + w; col += 1) { const roof = y + Math.abs(col - mid); fill(col, roof, 1, GRID, 1); fill(col, roof, 1, 1, 5); }
    fill(x + w - 2, y, 1, 2, 5);
    fill(mid, y + 2, 1, 1, 6); if (w > 5) { fill(mid - 1, y + 4, 1, 1, 6); fill(mid + 1, y + 4, 1, 1, random() > 0.4 ? 6 : 2); }
  }
  for (let row = 0; row < 16; row += 1) for (let col = 20; col < GRID; col += 1) {
    if (Math.hypot(col - 30, row - 8) < 3.6 && still[row * GRID + col] < 0) lifted[row * GRID + col] = random() > 0.85 ? 5 : 6;
  }
  return { still, lifted };
}


// At night the bright spots get the big dots; by day the dark ones do, and the moon is bare paper
function printCastle(left, top, cell) {
  const { still, lifted } = drawCastle();
  const random = seeded(21);
  const groups = new Map();
  for (let i = 0; i < GRID * GRID; i += 1) {
    const col = i % GRID;
    const row = Math.floor(i / GRID);
    const day = theme === 'light';
    if (day && (lifted[i] >= 0 || still[i] === 6)) continue;
    const sky = still[i] < 0 && lifted[i] < 0;
    const night = (lifted[i] >= 0 ? 1 : sky ? 0.2 + (row / 40) * 0.24 : [0.17, 0.24, 0.36, 0.62, 0.86, 0.8, 1][still[i]]) * cell;
    const size = day ? (sky ? 0.25 + (1 - row / 30) * 0.36 : [0.48, 0.78, 1.04, 0.97, 1.04, 1.04][still[i]]) * cell : night;
    const key = `${lifted[i] >= 0 ? 12 : Math.floor(row / 3 + random() * 2)}|${sky ? C.blue : C.ink}|${num(Math.round(size * 2) / 2)}`;
    groups.set(key, [...(groups.get(key) ?? []), [left + (col + 0.5) * cell, top + (row + 0.5) * cell]]);
  }
  return [...groups].map(([key, cells]) => { const [wave, color, size] = key.split('|'); return dots(cells, Number(size), color, at(0.2 + Number(wave) * 0.1)); }).join('');
}

const stamp = (x, y) => `<g transform="translate(${x} ${y}) rotate(-7)"><g ${at(1.7, 'stamp')}><rect x="-142" y="-67" width="284" height="134" rx="8" fill="${C.paper}" stroke="${C.blue}" stroke-width="6"/><rect x="-132" y="-57" width="264" height="114" rx="4" fill="none" stroke="${C.blue}" stroke-width="2"/>${text(0, -10, 'Available from', { size: 27, font: 'lab', fill: C.blue, anchor: 'middle' })}${text(0, 39, 'summer 2027', { size: 46, font: 'head', fill: C.blue, anchor: 'middle' })}</g></g>`;

async function drawHeader() {
  const x = 462;
  let body = text(640, 100, config.fullName, { size: 118, font: 'black', anchor: 'middle' });
  body += rule(36, 1244, 124, 1.5) + [C.name, config.location, 'Printed fresh every day'].map((value, i) => text([38, 640, 1242][i], 147, value, { size: 20, font: 'lab', anchor: ['start', 'middle', 'end'][i] })).join('') + rule(36, 1244, 158, 1.5) + rule(36, 1244, 162, 1.5);
  body += `<rect x="36" y="178" width="390" height="390" fill="${C.light}" stroke="${C.ink}" stroke-width="2"/>${printCastle(41, 183, 9.5)}`;
  body += text(x - 2, 280, config.role, { size: Math.min(110, 780 / measure(config.role, 'head', 1)), font: 'head' }) + rule(x, 1244, 322, 1.5);
  body += wrap(config.lead, 'copy', 33, 440).map((value, i) => text(x, 376 + i * 45, value, { size: 33 })).join('');
  return finish(1280, 592, `${config.fullName}. ${config.role}. ${config.status}.`, body + stamp(1085, 462));
}

// ---------- headlines ----------

async function drawAbout() {
  const row = 62;
  let body = heading('Latest headlines', 1280);
  config.headlines.forEach((item, i) => {
    const y = 148 + i * row;
    body += `${i ? rule(36, 1244, y - 41, 1, C.faint) : rule(36, 1244, y - 41, 1.5)}<g ${at(0.2 + i * 0.18)}>${text(38, y, item.date, { size: 24, font: 'lab', fill: i < 3 ? C.blue : C.soft })}${text(150, y + 2, item.text, { size: 36, font: 'head' })}</g>`;
  });
  return finish(1280, 148 + config.headlines.length * row - 24, `Latest headlines. ${config.headlines.map((a) => `${a.date}: ${a.text}`).join('. ')}`, body);
}

const line = (d, color) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`;
const drawn = {
  'C#': (c) => `${line('M12 1.8 20.8 7v10L12 22.2 3.200 17V7z', c)}${line('M10.800 9.300a3.600 3.600 0 1 0 0 5.400M14 9.800v4.400M16.400 9.800v4.400M12.800 11.100h4.800M12.800 12.900h4.800', c)}`,
  'Power BI': (c) => line('M4 13h4v8H4zM10 8h4v13h-4zM16 3h4v18h-4z', c),
  SQL: (c) => line('M4 6c0-4.500 16-4.500 16 0v12c0 4.500-16 4.500-16 0zM4 6c0 4.500 16 4.500 16 0M4 12c0 4.500 16 4.500 16 0', c),
  'Power Automate': (c) => line('M2 5h12l8 7-8 7H2l7-7zM9 12h7', c),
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

async function drawStack() {
  const across = 5;
  const wide = 1208 / across;
  const tall = 74;
  const top = 108;
  const rows = Math.ceil(config.stack.length / across);
  let body = heading('Tools of the trade', 1280);
  for (let r = 0; r <= rows; r += 1) body += rule(36, 1244, top + r * tall, 1.5);
  config.stack.forEach((name, i) => {
    const x = 36 + (i % across) * wide;
    const y = top + Math.floor(i / across) * tall;
    if (i % across) body += `<path d="M${num(x)} ${y}v${tall}" stroke="${C.ink}" stroke-width="1"/>`;
    body += `<g ${at(0.2 + i * 0.05)}>${drawIcon(name, x + 16, y + 18, 38, i % 4 === 2 ? C.blue : C.ink)}${text(x + 66, y + 46, name, { size: Math.min(26, (wide - 78) / measure(name, 'lab', 1)), font: 'lab' })}</g>`;
  });
  return finish(1280, top + rows * tall + 30, `Tools I use: ${config.stack.join(', ')}`, body);
}

// ---------- GitHub numbers ----------

async function drawStats() {
  const stats = [['Commits', data.commits], ['Issues', data.issues], ['Repos', data.repos], ['Pull requests', data.pullRequests], ['Stars', data.stars]];
  const most = Math.max(1, ...stats.map(([, value]) => Math.sqrt(value)));
  let body = heading('Market report', 630, sample);
  stats.forEach(([label, value], i) => {
    const y = 138 + i * 47;
    body += `${rule(36, 594, y - 31, i ? 1 : 1.5, i ? C.faint : C.ink)}${text(38, y, label, { size: 24, font: 'lab' })}<rect ${at(0.3 + i * 0.1)} x="212" y="${y - 19}" width="${num(Math.max(3, (Math.sqrt(value) / most) * 270))}" height="22" fill="${i ? 'url(#hatch)' : C.blue}" stroke="${C.ink}" stroke-width="1.500"/>${text(592, y + 3, value.toLocaleString('en-GB'), { size: 32, font: 'head', anchor: 'end' })}`;
  });
  return finish(630, 362, `GitHub numbers: ${stats.map(([label, value]) => `${value} ${label.toLowerCase()}`).join(', ')}`, body);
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

const prints = () => [C.blue, C.ink, C.pale, C.grey, 'ring', C.faint];
const print = (cells, size, kind, extra) => (kind === 'ring' ? `<path d="${cells.map(([x, y]) => `M${num(x - size / 2 + 1.5)} ${num(y)}a${size / 2 - 1.5} ${size / 2 - 1.5} 0 1 0 ${size - 3} 0a${size / 2 - 1.5} ${size / 2 - 1.5} 0 1 0 ${3 - size} 0`).join('')}" fill="none" stroke="${C.ink}" stroke-width="2.500" ${extra}/>` : dots(cells, size, kind, extra));

async function drawLanguages() {
  const shares = splitLanguages();
  let body = heading('Languages', 630, sample || 'One dot is 1% of my code') + rule(36, 594, 107, 1.5);
  let n = 0;
  shares.forEach((share, i) => {
    const cells = Array.from({ length: share.count }, () => { const spot = [49 + (n % 10) * 22.500, 134 + Math.floor(n / 10) * 22.500]; n += 1; return spot; });
    const y = 144 + i * 40;
    body += print(cells, 18.500, prints()[i], at(0.2 + i * 0.2));
    body += `${print([[316, y - 8]], 18.500, prints()[i], '')}${text(340, y, share.name, { size: 23, font: 'lab' })}${text(592, y + 2, share.count ? `${share.count}%` : 'under 1%', { size: 29, font: 'head', anchor: 'end' })}`;
  });
  return finish(630, 362, `Languages in my public code: ${shares.map((s) => `${s.name} ${s.count || 'under 1'}%`).join(', ')}`, body);
}

async function drawStreak() {
  const { longest, current } = findStreaks(data.days);
  const step = 18;
  const offset = new Date(`${data.days[0].date}T00:00:00Z`).getUTCDay();
  const spot = (i) => [46 + Math.floor((i + offset) / 7) * step, 152 + ((i + offset) % 7) * step];
  let body = heading('The year in dots', 1280, sample || 'The bigger the dot, the busier the day') + rule(36, 1244, 106, 1.5);
  const groups = new Map();
  data.days.forEach((day, i) => {
    const best = i >= longest.start && i < longest.start + longest.length;
    const key = `${Math.floor(i / 28)}|${day.level}|${best ? C.blue : day.level ? C.ink : C.soft}`;
    groups.set(key, [...(groups.get(key) ?? []), spot(i)]);
  });
  for (const [key, cells] of groups) { const [part, level, color] = key.split('|'); body += dots(cells, [3, 7.5, 10.5, 13.5, 17][level], color, at(0.2 + part * 0.07)); }
  let month = -1;
  let lastX = -99;
  data.days.forEach((day, i) => {
    const date = new Date(`${day.date}T00:00:00Z`);
    const [x] = spot(i);
    if (date.getUTCMonth() !== month && x - lastX > 50 && x < 960) {
      if (date.getUTCDate() <= 7) { body += text(x - 8, 132, date.toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' }), { size: 18, font: 'lab', fill: C.soft }); lastX = x; }
      month = date.getUTCMonth();
    }
  });
  const plural = (n) => `${n} day${n === 1 ? '' : 's'}`;
  if (longest.length) body += `${dots([[46, 296]], 17, C.blue)}${text(64, 303, `Longest streak, ${shortDate(data.days[longest.start].date)} to ${shortDate(data.days[longest.start + longest.length - 1].date)}`, { size: 20, font: 'lab', fill: C.soft })}`;
  body += `<path d="M1026 122V312" stroke="${C.ink}" stroke-width="1"/>`;
  [[data.contributions.toLocaleString('en-GB'), 'in the past year', C.ink], [plural(current.length), 'current streak', C.ink], [plural(longest.length), 'longest streak', C.blue]].forEach(([value, label, fill], i) => {
    body += `${text(1046, 150 + i * 66, value, { size: 40, font: 'head', fill })}${text(1046, 173 + i * 66, label, { size: 18, font: 'lab', fill: C.soft })}`;
  });
  return finish(1280, 334, `${data.contributions} contributions in the past year. Current streak ${plural(current.length)}. Longest streak ${plural(longest.length)}.`, body);
}

// ---------- projects ----------

async function drawHeading() {
  return finish(1280, 108, 'Projects', heading('Projects', 1280, 'Press a story to read the rest'));
}

// A hand-drawn flowchart and the clean one it becomes
function drawFlow(hand) {
  const ink = hand ? EDITIONS.light.blue : C.ink;
  const pen = `fill="none" stroke="${ink}" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"`;
  const shapes = `<rect x="70" y="12" width="80" height="32" rx="16" ${pen}/><rect x="54" y="66" width="112" height="40" ${pen}/><rect x="54" y="214" width="112" height="32" ${pen}/><path d="M110 124L160 160L110 196L60 160Z" ${pen}/><path d="M110 44V64M104 57L110 65L117 57M110 106V122M104 115L110 123L117 115M110 196V212M104 205L110 213L117 205M160 160H204V86H170M178 79L169 86L178 94" ${pen}/>`;
  const labels = [[110, 34, 'Start'], [110, 92, 'Take photo'], [110, 166, 'Clear?'], [110, 236, 'Save'], [186, 177, 'No']].map(([x, y, value]) => text(x, y, value, { size: hand ? 20 : 17, font: hand ? 'hand' : 'lab', fill: ink, anchor: 'middle' })).join('');
  return `<g ${hand ? 'filter="url(#wobble)"' : ''}>${shapes}</g>${labels}`;
}

async function drawPicture(id) {
  if (id === 'Photo to flowchart') {
    const lines = Array.from({ length: 11 }, (_, i) => `M0 ${18 + i * 22}H190`).join('');
    return `<filter id="wobble" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence baseFrequency=".03" numOctaves="2" seed="7"/><feDisplacementMap in="SourceGraphic" scale="6"/></filter><g transform="translate(46 6) rotate(-4 95 119)"><rect width="190" height="246" fill="${theme === 'light' ? '#fbfaf7' : '#e6e5e0'}" stroke="${C.faint}"/><path d="${lines}" stroke="#a9b4d6" stroke-width="1.2"/><g transform="translate(-14 2) scale(.93)">${drawFlow(true)}</g></g><path d="M262 125H318M303 109L320 125L303 141" fill="none" stroke="${C.blue}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/><g transform="translate(310 3) scale(.94)">${drawFlow(false)}</g>`;
  }
  if (id === config.portfolio.name) {
    const waves = Array.from({ length: 28 }, (_, i) => `M0 ${40 + i * 17}${Array.from({ length: 32 }, (_, n) => `q25 ${n % 2 ? 4 : -4} 50 0`).join('')}`).join('');
    const layer = (key, fill, stroke, width, extra = '') => `<path d="${skyline[key][0]}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>${extra}`;
    return `<g transform="translate(-116 -36) scale(.45)"><path d="${waves}" fill="none" stroke="${C.pale}" stroke-width="2"/><circle cx="1046" cy="236" r="96" fill="${C.light}"/><circle cx="1046" cy="236" r="60" fill="${theme === 'light' ? C.blue : C.ink}"/>${layer('s1', C.hills[0], C.pale, 2.5)}${layer('s2', C.hills[1], C.pale, 2.5)}${layer('s3', C.hills[2], C.blue, 2)}${layer('s4', C.hills[3], C.ink, 3, `<path d="${skyline.s4[1]}" fill="${C.ink}"/>`)}${layer('s5', C.hills[4], C.blue, 1.6)}</g>`;
  }
  const image = await read(`art/${id === 'Margin' ? 'margin' : 'digest'}-${theme}.webp`);
  return `<image href="data:image/webp;base64,${image.toString('base64')}" width="558" height="250"/>`;
}

async function drawProject(project) {
  const size = 26;
  const [first, rest] = [project.description[0], project.description.slice(1)];
  const inset = measure(first, 'black', 92) + 14;
  const lines = wrap(rest, 'copy', size, 558, inset, 2);
  let body = double(36, 594, 26) + text(36, 88, project.name, { size: Math.min(52, 558 / measure(project.name, 'head', 1)), font: 'head' });
  body += `<defs><clipPath id="frame"><rect width="558" height="250"/></clipPath></defs><g transform="translate(36 108)"><rect width="558" height="250" fill="${C.light}"/><g clip-path="url(#frame)">${await drawPicture(project.name)}</g><rect width="558" height="250" fill="none" stroke="${C.ink}" stroke-width="2"/></g>`;
  body += text(36, 446, first, { size: 92, font: 'black', fill: C.blue });
  lines.forEach((value, i) => { body += text(36 + (i < 2 ? inset : 0), 402 + i * 36, value, { size }); });
  body += rule(36, 594, 506, 1, C.faint) + text(36, 538, [project.language, ...project.tags].filter(Boolean).join(', '), { size: 22, font: 'lab', fill: C.soft });
  return finish(630, 562, `${project.name}. ${project.description}`, body);
}

async function drawLink(link) {
  const wide = 34 + 14 + measure(link.label, 'head', 34);
  const x = (290 - wide) / 2;
  return finish(290, 96, link.label, `${drawIcon(link.icon === 'github' ? 'GitHub' : link.icon, x, 31, 34, C.blue)}${text(x + 48, 59, link.label, { size: 34, font: 'head' })}`, { coupon: true });
}

async function drawFooter() {
  const body = `${double(36, 1244, 26)}${text(640, 86, 'Thank you for reading', { size: 50, font: 'black', anchor: 'middle' })}${text(640, 122, 'The numbers in this paper come straight from GitHub.', { size: 23, fill: C.soft, anchor: 'middle' })}`;
  return finish(1280, 146, 'Thank you for reading.', body);
}

// ---------- write the files ----------

const slug = (name) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
const cards = [
  { file: 'header', width: '100%', draw: drawHeader, alt: `${config.fullName}. ${config.role}, ${config.location}. ${config.status}.`, link: config.site },
  { file: 'projects', width: '100%', draw: drawHeading, alt: 'Projects' },
  ...config.projects.map((project) => ({ file: `project-${slug(project.name)}`, width: '49%', draw: () => drawProject(project), alt: `${project.name}: ${project.description}`, link: project.link })),
  { file: 'about', width: '100%', draw: drawAbout, alt: `Latest headlines: ${config.headlines.map((a) => `${a.text} (${a.date})`).join('; ')}` },
  { file: 'stack', width: '100%', draw: drawStack, alt: `Tools I use: ${config.stack.join(', ')}` },
  { file: 'stats', width: '49%', draw: drawStats, live: true, alt: `${data.commits} commits, ${data.pullRequests} pull requests, ${data.issues} issues, ${data.stars} stars, ${data.repos} repos` },
  { file: 'languages', width: '49%', draw: drawLanguages, live: true, alt: `Languages: ${splitLanguages().map((s) => `${s.name} ${s.count}%`).join(', ')}` },
  { file: 'streak', width: '100%', draw: drawStreak, live: true, alt: `${data.contributions} contributions in the past year` },
  ...config.links.map((link) => ({ file: `link-${slug(link.label)}`, width: '23%', draw: () => drawLink(link), alt: link.label, link: link.url })),
  { file: 'footer', width: '100%', draw: drawFooter, alt: 'Thank you for reading' },
];

const folder = new URL('cards/', here);
await rm(folder, { recursive: true, force: true });
await mkdir(folder, { recursive: true });
for (const card of cards) {
  for (theme of ['light', 'dark']) {
    C = EDITIONS[theme];
    await writeFile(new URL(`${card.file}-${theme}.svg`, folder), await card.draw());
  }
}

const tag = (card, root = 'profile/') => {
  const image = `<img src="${root}cards/${card.file}-light.svg" width="${card.width}" alt="${esc(card.alt)}">`;
  const both = `<picture><source media="(prefers-color-scheme: dark)" srcset="${root}cards/${card.file}-dark.svg">${image}</picture>`;
  return card.link ? `<a href="${esc(card.link)}">${both}</a>` : both;
};
// Cards that need real numbers stay out of the README until there are some
const shown = cards.filter((card) => saved || !card.live);
await writeFile(new URL('../README.md', here), `<!-- Made by profile/render.mjs. Edit profile/config.json, not this file. -->\n<p align="center">\n${shown.map((card) => tag(card)).join('\n')}\n</p>\n`);

await writeFile(new URL('preview.html', here), `<!DOCTYPE html><meta charset="utf-8"><title>Profile cards</title><body style="margin:0;background:#fff"><p align="center" style="width:846px;margin:0 auto;padding:20px;font:16px/1.5 sans-serif">${cards.map((card) => tag(card, '')).join('\n')}</p>`);
console.log(`Printed ${cards.length} clippings${saved ? '' : ', using sample data'}.`);
