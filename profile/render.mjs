// Draws every card on my GitHub profile in the style of my website, then writes README.md
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';
import * as icons from 'simple-icons';
import subsetFont from 'subset-font';

const here = new URL('./', import.meta.url);
const read = (path) => readFile(new URL(path, here)).catch(() => null);
const json = async (path) => JSON.parse(await read(path));
const [config, skyline, deck, names, widths] = await Promise.all(['config.json', 'art/skyline.json', 'art/cards.json', 'art/names.json', 'fonts/widths.json'].map(json));
const saved = await read('data/github.json');

// The project list in docs/projects.js comes first, then the ones in config.json
const sandbox = { window: {} };
runInNewContext(String(await read('../docs/projects.js')), sandbox, { filename: 'docs/projects.js', timeout: 1000 });
const projects = [...sandbox.window.PROJECTS, ...config.projects]
  .filter((project) => project?.name && project.id)
  .map((project) => ({ link: `${config.site}#${project.id}`, ...project }));
projects.sort((a, b) => (b.id === 'margin') - (a.id === 'margin'));
projects.push({ id: 'portfolio', ...config.portfolio });

const C = {
  back: '#060918', edge: '#2a3f7d', ink: '#f4f8ff', soft: '#b4c3e8', sky: '#86a8ff', field: '#143ca3', line: '#4a78e8',
  squares: ['#111c40', '#17388f', '#2b57d6', '#6f97ff', '#d5e3ff'],
  languages: ['#6f97ff', '#d5e3ff', '#2b57d6', '#5fd4ff', '#a9b9e6', '#3d528f'],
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

// ---------- small helpers ----------

const esc = (value) => String(value).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const num = (value) => Number(value.toFixed(2));
let letters = {};
const text = (x, y, value, { size = 20, font = 'sans', fill = C.ink, anchor, spacing = 0, extra = '' } = {}) => {
  letters[font] = (letters[font] ?? '') + value;
  return `<text x="${num(x)}" y="${num(y)}" font-family="${font}" font-size="${num(size)}" fill="${fill}"${anchor ? ` text-anchor="${anchor}"` : ''}${spacing ? ` letter-spacing="${spacing}"` : ''} ${extra}>${esc(value)}</text>`;
};
const measure = (value, font, size) => [...value].reduce((sum, letter) => sum + (widths[font][letter] ?? 0.6), 0) * size;
const box = (x, y, size, fill, extra = '') => `<rect x="${num(x)}" y="${num(y)}" width="${num(size)}" height="${num(size)}" rx="${num(size * 0.16)}" fill="${fill}" ${extra}/>`;

function wrap(value, font, size, room) {
  const lines = [''];
  for (const word of value.split(' ')) {
    const longer = `${lines.at(-1)} ${word}`.trim();
    if (lines.at(-1) && measure(longer, font, size) > room) lines.push(word);
    else lines[lines.length - 1] = longer;
  }
  return lines;
}
// Breaks between items, never inside one
function wrapList(items, font, size, room) {
  const lines = [''];
  items.forEach((item, i) => {
    const part = item + (i < items.length - 1 ? ',' : '');
    const longer = `${lines.at(-1)} ${part}`.trim();
    if (lines.at(-1) && measure(longer, font, size) > room) lines.push(part);
    else lines[lines.length - 1] = longer;
  });
  return lines;
}
const paragraph = (x, y, value, room, { size = 21, font = 'story', gap = 1.36, ...rest } = {}) => {
  const lines = wrap(value, font, size, room);
  return { count: lines.length, svg: lines.map((line, i) => text(x, y + i * size * gap, line, { size, font, ...rest })).join('') };
};

const cursor = (fill, tag = '') => {
  const label = tag ? `<rect x="15" y="17" width="${num(measure(tag, 'bold', 14) + 15)}" height="23" fill="${fill}"/>${text(22, 33, tag, { size: 14, font: 'bold', fill: '#05070f' })}` : '';
  return `<path d="M3 2.5l19 11.5-8.5 1.9L9 24z" fill="${fill}" stroke="#05070f" stroke-width="1.6" stroke-linejoin="round"/>${label}`;
};
const heading = (label, width, y = 62) => {
  const end = 40 + measure(label, 'bold', 34) - label.length * 1 + 22;
  return `${text(40, y, label, { size: 34, font: 'bold', spacing: -1 })}<path d="M${num(end)} ${y - 11}H${width - 40}" stroke="${C.edge}" stroke-width="2"/><path d="M${num(end)} ${y - 11}h46" stroke="${C.sky}" stroke-width="3"/>`;
};

const base = `.once{animation:show .6s both}@keyframes show{from{opacity:0}}
@media(prefers-reduced-motion:reduce){*{animation:none!important}}`;

async function finish(width, height, title, body, { defs = '', css = '', back = C.back } = {}) {
  let faces = '';
  for (const [font, used] of Object.entries(letters)) {
    const file = await read(`fonts/${font}.woff2`);
    const small = await subsetFont(file, [...new Set(used)].sort().join(''), { targetFormat: 'woff2' });
    faces += `@font-face{font-family:${font};src:url(data:font/woff2;base64,${small.toString('base64')})}`;
  }
  letters = {};
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="${esc(title)}"><title>${esc(title)}</title><style>${faces}${css}${base}</style><defs><clipPath id="frame"><rect width="${width}" height="${height}" rx="14"/></clipPath>${defs}</defs><g clip-path="url(#frame)"><rect width="${width}" height="${height}" fill="${back}"/>${body}</g><rect x="1" y="1" width="${width - 2}" height="${height - 2}" rx="13" fill="none" stroke="${C.edge}" stroke-width="2"/></svg>\n`;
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
const sampleLabel = (right, y) =>
  saved ? '' : text(right, y, 'Sample data', { size: 16, fill: C.sky, anchor: 'end' });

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

// ---------- Edinburgh ----------

const LAYERS = {
  s1: ['#0f2a75', '#2f57c9'], s2: ['#0b1f59', '#3a66dc'], s3: ['#08153c', '#4a78e8'], s4: ['#050b20', '#86a8ff'], s5: ['#05070f', '#2f57c9'],
};
const PENS = [['s4', 'Layers', '#8fd0ff'], ['s3', 'Grid', '#d5e3ff'], ['s5', 'Type', '#6f97ff'], ['s2', 'Colour', '#f4f8ff'], ['s1', 'Motion', '#9dbbff']];

// The skyline, traced by five cursors that then wait in the corner
function drawCity(width, height, { scale, x, y, moving = false, moon = true, fade = 'side' }) {
  const place = `translate(${x} ${y}) scale(${scale})`;
  let defs = `<linearGradient id="night" x2="0" y2="1"><stop stop-color="#05070f"/><stop offset=".42" stop-color="#081233"/><stop offset=".76" stop-color="#0d2566"/><stop offset="1" stop-color="#143ca3"/></linearGradient><radialGradient id="glow"><stop stop-color="#1a47bd" stop-opacity=".75"/><stop offset="1" stop-color="#1a47bd" stop-opacity="0"/></radialGradient><radialGradient id="halo"><stop offset=".25" stop-color="#86a8ff" stop-opacity=".5"/><stop offset="1" stop-color="#2f57c9" stop-opacity="0"/></radialGradient><linearGradient id="fade"><stop offset=".08" stop-color="#05070f"/><stop offset=".32" stop-color="#05070f" stop-opacity=".88"/><stop offset=".54" stop-color="#05070f" stop-opacity="0"/></linearGradient>`;
  let css = '';
  const random = seeded(12);
  let body = `<rect width="${width}" height="${height}" fill="url(#night)"/><ellipse cx="${num(x + 860 * scale)}" cy="${num(y + 470 * scale)}" rx="${num(560 * scale)}" ry="${num(330 * scale)}" fill="url(#glow)"/>`;
  for (let i = 0; i < 46; i += 1) body += `<circle cx="${num(random() * width)}" cy="${num(random() * height * 0.55)}" r="${num(0.7 + random())}" fill="#d5e3ff" opacity="${num(0.35 + random() * 0.6)}"/>`;
  if (moon) body += `<g transform="${place}"><g class="moon"><circle cx="1046" cy="236" r="130" fill="url(#halo)"/><circle cx="1046" cy="236" r="35" fill="#dbe6ff"/></g></g>`;
  const total = 7;
  for (const id of Object.keys(LAYERS)) {
    const [fill, stroke] = LAYERS[id];
    const n = PENS.findIndex(([layer]) => layer === id);
    const start = 0.3 + n * 0.35;
    const left = n % 2 === 0;
    const lit = skyline[id].windows.map(([a, b]) => `M${a} ${b}h5v8h-5z`).join('');
    const shape = `<g transform="${place}"><path class="${id}" d="${skyline[id].path}" fill="${fill}" stroke="${stroke}" stroke-width="${id === 's4' ? 1.7 : 1.3}"/>${lit ? `<path class="lit" d="${lit}" fill="#9dbcff"/>` : ''}</g>`;
    if (!moving) { body += shape; continue; }
    defs += `<clipPath id="c-${id}"><rect class="r-${id}" width="${width}" height="${height}"/></clipPath>`;
    css += `.r-${id}{transform-box:fill-box;transform-origin:${left ? 'left' : 'right'};animation:wide 2.8s ${num(start)}s linear both}.${id}{animation:ink 4.200s ${num(start)}s both}`;
    body += `<g clip-path="url(#c-${id})">${shape}</g>`;
  }
  if (fade === 'side') body += `<rect width="${width}" height="${height}" fill="url(#fade)"/>`;
  if (moving) {
    css += `.lit{animation:show .8s 4.600s both}.moon{animation:rise 2.200s 4.200s cubic-bezier(.2,.7,.2,1) both}@keyframes rise{from{transform:translateY(240px);opacity:0}}@keyframes wide{from{transform:scaleX(0)}}@keyframes ink{0%,64%{fill-opacity:0;stroke:#c3d6ff}}`;
    PENS.forEach(([id, tag, fill], n) => {
      const start = 0.3 + n * 0.35;
      const rest = `translate(${width - 48 - n * 9}px,${height - 44}px)`;
      const stops = [];
      for (let i = 0; i <= 20; i += 1) {
        const px = (n % 2 ? 1 - i / 20 : i / 20) * width;
        const at = Math.max(0, Math.min(63.99, (px - x) / scale / 25));
        const [a, b] = [skyline[id].roof[Math.floor(at)], skyline[id].roof[Math.floor(at) + 1]];
        stops.push(`${num(((start + (i / 20) * 2.8) / total) * 100)}%{transform:translate(${num(px)}px,${num(Math.min(height - 40, y + (a + (b - a) * (at % 1)) * scale))}px)}`);
      }
      css += `.p${n}{transform:${rest};animation:p${n} ${total}s linear both}@keyframes p${n}{0%{transform:${rest}}${stops.join('')}${num(((start + 3.7) / total) * 100)}%,100%{transform:${rest}}}`;
      css += `.p${n} rect,.p${n} text{opacity:0;animation:tag${n} ${total}s both}@keyframes tag${n}{0%,${num((start / total) * 100)}%{opacity:0}${num(((start + 0.1) / total) * 100)}%,${num(((start + 2.8) / total) * 100)}%{opacity:1}${num(((start + 3.1) / total) * 100)}%,100%{opacity:0}}`;
    });
  }
  const pens = moving ? PENS.map(([, tag, fill], n) => `<g class="p${n}">${cursor(fill, tag)}</g>`).reverse().join('') : '';
  return { body, defs, css, pens };
}

// My name, retyped in nine languages
function drawNames(x, y) {
  const all = [{ lang: 'en', label: 'English', text: config.fullName, size: 25, width: measure(config.fullName, 'bold', 25) }, ...names];
  const slot = 3.4;
  const cycle = slot * all.length;
  const pct = (seconds) => num((seconds / cycle) * 100);
  const css = `.nm{opacity:0;animation:nm ${cycle}s infinite}.nm.en{opacity:1}@keyframes nm{0%{opacity:0}${pct(0.05)}%,${pct(slot - 0.1)}%{opacity:1}${pct(slot)}%,100%{opacity:0}}
.wipe{transform-box:fill-box;transform-origin:left;animation:wipe ${cycle}s infinite linear}@keyframes wipe{0%,${pct(0.15)}%{transform:scaleX(0)}${pct(1.15)}%,100%{transform:none}}
.type{animation:type ${cycle}s infinite linear}@keyframes type{0%,${pct(0.15)}%{transform:translateX(var(--w))}${pct(1.15)}%,100%{transform:none}}
.rim{opacity:0;animation:rim ${cycle}s infinite}@keyframes rim{0%,${pct(2)}%{opacity:1}${pct(2.3)}%,100%{opacity:0}}`;
  let defs = '';
  const body = all.map(({ lang, label, text: value, size, width }, i) => {
    const late = `animation-delay:${num(i * slot)}s`;
    defs += `<clipPath id="n-${lang}"><rect class="wipe" style="${late}" x="${x - 2}" y="${y - 34}" width="${num(width + 6)}" height="52"/></clipPath>`;
    const fill = ['#8fd0ff', '#d5e3ff', '#9dbbff'][i % 3];
    return `<g class="nm ${lang}" style="${late}"><g clip-path="url(#n-${lang})">${text(x, y, value, { size, font: lang === 'en' ? 'bold' : `name-${lang}`, spacing: lang === 'en' ? -0.4 : 0 })}</g><g class="type" style="--w:${num(-width)}px;${late}"><g transform="translate(${num(x + width + 3)} ${y - 6})">${cursor(fill)}<g class="rim" style="${late}">${cursor(fill, label)}</g></g></g></g>`;
  }).join('');
  return { body, defs, css };
}

function drawPoster(x, y, width) {
  const [first, last] = config.fullName.toUpperCase().split(' ');
  let body = '';
  let bottom = y;
  for (const [word, fill, stretch] of [[first, C.ink, 1.06], [last, '#8fb0ff', 1]]) {
    const size = width / measure(word, 'poster', 1);
    const tall = size * widths.cap * stretch;
    bottom += tall;
    body += `<g transform="translate(${num(x - size * 0.03)} ${num(bottom)}) scale(1 ${stretch})">${text(0, 0, word, { size, font: 'poster', fill })}</g>`;
    bottom += 15;
  }
  return { body, bottom: bottom - 15 };
}

const title = `${config.fullName}. ${config.role}. ${config.status}.`;
async function drawHeader(phone) {
  const [width, height] = phone ? [640, 880] : [1280, 600];
  const city = drawCity(width, height, phone ? { scale: 0.66, x: -204, y: height - 640 * 0.66, moving: true, fade: 'none' } : { scale: 1.12, x: -6, y: height - 640 * 1.12, moving: true });
  const name = drawNames(phone ? 34 : 48, 58);
  const x = phone ? 34 : 48;
  const poster = drawPoster(x, phone ? 112 : 106, phone ? 420 : 448);
  let y = poster.bottom + (phone ? 50 : 48);
  let body = city.body;
  body += `<path d="M0 84H${width}" stroke="${C.edge}" stroke-width="2"/>${name.body}${poster.body}`;
  body += text(x, y, config.role, { size: phone ? 32 : 28, font: 'bold', spacing: -0.5 });
  const about = paragraph(x, y + (phone ? 44 : 38), config.status, 600, { size: phone ? 26 : 23, fill: '#d5e0fa' });
  body += about.svg;
  body += city.pens;
  const defs = `${city.defs}${name.defs}`;
  return finish(width, height, title, body, { defs, css: city.css + name.css });
}

// ---------- experience ----------

async function drawExperience(phone) {
  const { intro, next, jobs } = config.experience;
  const words = (job, x, y, room, now, big) => {
    const role = paragraph(x, y + (big ? 36 : 33), job.role, room, { size: now ? 30 : 26, font: 'bold', gap: 1.1, spacing: -0.5 });
    const about = paragraph(x, y + (big ? 40 : 37) + role.count * (now ? 33 : 29) + 1, job.text, room, { size: 21, fill: '#d5e0fa', gap: 1.32 });
    return text(x, y, job.when, { size: big ? 20 : 18.5, font: 'bold', fill: C.sky }) + role.svg + about.svg;
  };
  if (phone) {
    let y = 178;
    let list = '';
    const dots = [];
    jobs.forEach((job, i) => {
      const role = wrap(job.role, 'bold', i ? 32 : 36, 520).length;
      const about = paragraph(84, y + 40 + role * 40, job.text, 520, { size: 26, fill: '#d5e0fa' });
      list += `${text(84, y, job.when, { size: 23, font: 'bold', fill: C.sky })}${paragraph(84, y + 42, job.role, 520, { size: i ? 32 : 36, font: 'bold', gap: 1.1, spacing: -0.6 }).svg}${about.svg}`;
      dots.push(y - 8);
      y += 40 + role * 40 + about.count * 35 + 40;
    });
    const body = `${heading('Experience', 640)}${text(40, 108, 'Four roles at Forth Ports since 2024', { size: 25, font: 'story', fill: C.soft })}<path d="M50 ${dots[0]}V${y - 60}" stroke="${C.line}" stroke-width="4"/>${dots.map((d, i) => `<circle cx="50" cy="${d}" r="10" fill="${i ? C.back : C.sky}" stroke="${C.sky}" stroke-width="4"/>`).join('')}${list}`;
    return finish(640, y - 26, 'Experience', body);
  }
  const column = 300;
  const rise = 46;
  const point = (i) => [50 + i * column, 296 - i * rise];
  let road = `M0 ${296}`;
  for (let i = 0; i < 4; i += 1) { const [x, y] = point(i); const from = i ? point(i - 1) : [0, 296]; road += `C${from[0] + (x - from[0]) * 0.58} ${from[1]} ${from[0] + (x - from[0]) * 0.62} ${y} ${x} ${y}`; }
  road += `C${50 + 3.5 * column} ${296 - 3 * rise} ${50 + 3.6 * column} ${296 - 3.6 * rise} 1290 ${296 - 3.7 * rise}`;
  let body = `<defs><linearGradient id="hill" x2="0" y2="1"><stop stop-color="#2b57d6" stop-opacity=".55"/><stop offset="1" stop-color="#2b57d6" stop-opacity="0"/></linearGradient></defs>${heading('Experience', 1280)}${text(40, 102, intro, { size: 22, font: 'story', fill: C.soft })}${text(1240, 102, next, { size: 20, font: 'bold', fill: C.sky, anchor: 'end' })}<path d="${road}V560H0z" fill="url(#hill)" opacity=".5"/><path d="${road}" fill="none" stroke="${C.sky}" stroke-width="4"/>`;
  [...jobs].reverse().forEach((job, i) => {
    const [x, y] = point(i);
    const now = i === 3;
    if (now) body += `<circle cx="${x}" cy="${y}" r="19" fill="#86a8ff" opacity=".3"/>`;
    body += `<circle cx="${x}" cy="${y}" r="10" fill="${now ? C.sky : C.back}" stroke="${C.sky}" stroke-width="4"/>${words(job, x - 10, y + 48, column - 28, now, false)}`;
  });
  body += `<g class="walk">${cursor('#f4f8ff')}</g>`;
  const css = `.walk{offset-path:path("${road}");offset-rotate:0deg;offset-distance:97%;animation:walk 16s infinite cubic-bezier(.5,0,.4,1)}@keyframes walk{0%{offset-distance:4%}18%,24%{offset-distance:27%}42%,48%{offset-distance:51%}66%,72%{offset-distance:75%}90%,100%{offset-distance:97%}}`;
  return finish(1280, 536, `Experience. ${intro}. ${jobs.map((job) => `${job.when}: ${job.role}`).join('. ')}`, body, { css });
}

// ---------- the skill cards ----------

const NUMERALS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
const TILT = [-1.8, 1.4, -1.1, 1.7, 1.5, -1.3, 1.6, -1.5, -1.2, 1.7, -1.6, 1.2];

function drawCard(card, i, width) {
  const pad = 13;
  const wide = width - pad * 2;
  const scale = wide / 180;
  const panel = 214 * scale;
  const size = Math.min(25, (wide - 40) / measure(card.name, 'plate', 1));
  const small = 20.5;
  const lines = wrapList(card.skills, 'bold', small, wide + 4);
  const plate = pad + panel + 12;
  const height = plate + 46 + 74;
  const mid = width / 2;
  const svg = `<rect width="${width}" height="${num(height)}" rx="16" fill="#f4f8ff" stroke="#86a8ff" stroke-width="2"/><g transform="translate(${pad} ${pad}) scale(${num(scale)})"><g clip-path="url(#panel)"><rect width="180" height="214" fill="#7da2ff"/><g opacity=".5">${card.back}</g><g class="halo">${card.front}</g></g><rect width="180" height="214" rx="5" fill="none" stroke="#05070f" stroke-width="2.4"/></g>
<rect x="${mid - 27}" y="-10" width="54" height="42" rx="21" fill="#f4f8ff" stroke="#05070f" stroke-width="3.4"/>${text(mid, 18, NUMERALS[i], { size: 20, font: 'plate', fill: '#05070f', anchor: 'middle' })}
<rect x="${pad + 1}" y="${num(plate)}" width="${wide - 2}" height="44" rx="6" fill="none" stroke="#05070f" stroke-width="2.800"/><circle cx="${pad + 11}" cy="${num(plate + 22)}" r="3.600" fill="#2b57d6"/><circle cx="${width - pad - 11}" cy="${num(plate + 22)}" r="3.600" fill="#2b57d6"/>${text(mid, plate + 22 + size * 0.33, card.name, { size, font: 'plate', fill: '#05070f', anchor: 'middle' })}
${lines.map((line, n) => text(mid, plate + 46 + 40 + (n - (lines.length - 1) / 2) * 25 + 3, line, { size: small, font: 'bold', fill: '#05070f', anchor: 'middle', spacing: -0.3 })).join('')}`;
  return { svg, height };
}

async function drawDeck(phone) {
  const across = phone ? 2 : 4;
  const width = phone ? 640 : 1280;
  const side = 40;
  const gap = phone ? 16 : 18;
  const size = (width - side * 2 - gap * (across - 1)) / across;
  const top = phone ? 212 : 160;
  let body = heading('Skills', width);
  body += paragraph(40, phone ? 110 : 104, 'Seven cards for what I build with, and five for how I work with people.', width - 80, { size: phone ? 25 : 22, fill: C.soft }).svg;
  let height = 0;
  const turn = 3.6;
  const cycle = turn * 12;
  const stops = [];
  deck.cards.forEach((card, i) => {
    const made = drawCard(card, i, size);
    height = made.height;
    const x = side + (i % across) * (size + gap);
    const y = top + Math.floor(i / across) * (height + 34);
    const late = `animation-delay:${num(1.5 + i * turn)}s`;
    body += `<g transform="rotate(${TILT[i]} ${num(x + size / 2)} ${num(y + height / 2)}) translate(${num(x)} ${num(y)})"><rect width="${num(size)}" height="${num(height)}" rx="16" fill="#0a1433" stroke="#4a78e8" stroke-width="2" stroke-dasharray="7 7"/><g clip-path="url(#card${i})">${made.svg}</g></g>`;
    body += `<defs><clipPath id="card${i}"><rect class="deal" style="${late}" x="-6" y="-14" width="${num(size + 12)}" height="${num(height + 22)}"/></clipPath></defs>`;
    for (let s = 0; s <= 8; s += 1) stops.push(`${num(((i * turn + (s / 8) * 1.7) / cycle) * 100)}%{transform:translate(${num(x + size * (0.5 + 0.42 * Math.sin(s * 1.571)))}px,${num(y + (height * s) / 8)}px)}`);
    stops.push(`${num(((i * turn + 2.9) / cycle) * 100)}%{transform:translate(${num(x + size * 0.86)}px,${num(y + height - 20)}px)}`);
  });
  const rows = 12 / across;
  const end = top + rows * height + (rows - 1) * 34;
  body += `<g class="dealer">${cursor('#8fd0ff', 'Pictures')}</g>`;
  const also = config.alsoUsed;
  const more = paragraph(40, end + 62, `I’ve also used ${also.slice(0, -1).join(', ')} and ${also.at(-1)}.`, width - 80, { size: phone ? 25 : 22, fill: C.soft });
  body += more.svg;
  const css = `.halo{filter:drop-shadow(1.500px 0 0 #fff) drop-shadow(-1.500px 0 0 #fff) drop-shadow(0 1.500px 0 #fff) drop-shadow(0 -1.500px 0 #fff)}.deal{transform-box:fill-box;transform-origin:top;animation:deal ${cycle}s infinite linear}@keyframes deal{0%{transform:scaleY(0)}${num((1.7 / cycle) * 100)}%,100%{transform:none}}.dealer{transform:translate(${width - 130}px,${num(end + 34)}px);animation:dealer ${cycle}s 1.500s infinite linear}@keyframes dealer{${stops.join('')}}`;
  return finish(width, Math.round(end + 62 + more.count * 30 + 14), `Skills. ${deck.cards.map((card) => `${card.name}: ${card.skills.join(', ')}`).join('. ')}`, body, { css, defs: `${deck.defs}<clipPath id="panel"><rect width="180" height="214" rx="5"/></clipPath>` });
}

// ---------- GitHub numbers ----------

async function drawStats() {
  const stats = [['Commits', data.commits], ['PRs', data.pullRequests], ['Issues', data.issues], ['Stars', data.stars], ['Repos', data.repos]];
  let body = heading('GitHub', 630) + sampleLabel(590, 88);
  body += `<path d="M36 312H594" stroke="${C.line}" stroke-width="3"/>`;
  stats.forEach(([label, value], i) => {
    const x = 42 + i * 112;
    const blocks = value ? Math.min(9, Math.max(1, Math.round(Math.log2(value + 1)))) : 0;
    for (let b = 0; b < blocks; b += 1) body += `<rect x="${x}" y="${291 - b * 19}" width="94" height="16" rx="2" fill="${C.squares[Math.min(4, 1 + Math.floor((b / 9) * 4))]}"/>`;
    body += text(x + 47, 299 - blocks * 19, value.toLocaleString('en-GB'), { size: 27, font: 'bold', anchor: 'middle' });
    body += text(x + 47, 343, label, { size: 20, fill: C.soft, anchor: 'middle' });
  });
  return finish(630, 370, `GitHub: ${stats.map(([label, value]) => `${value} ${label.toLowerCase()}`).join(', ')}`, body);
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

async function drawLanguages() {
  const shares = splitLanguages();
  let body = heading('Languages', 630) + sampleLabel(590, 88);
  const cells = shares.flatMap((share, i) => Array(share.count).fill(C.languages[i]));
  for (let i = 0; i < 100; i += 1) body += box(40 + (i % 10) * 25.500, 96 + Math.floor(i / 10) * 25.500, 22, cells[i] ?? C.squares[0]);
  shares.forEach((share, i) => {
    const y = 116 + i * 42;
    const name = share.name === 'Jupyter Notebook' ? 'Jupyter' : share.name;
    body += `${box(336, y - 16, 19, C.languages[i])}${text(368, y, name, { size: 21 })}${text(590, y, share.count ? `${share.count}%` : 'under 1%', { size: 21, fill: C.soft, anchor: 'end' })}`;
  });
  return finish(630, 370, `Languages in my public code: ${shares.map((s) => `${s.name} ${s.count || 'under 1'}%`).join(', ')}`, body);
}

async function drawStreak() {
  const { longest, current } = findStreaks(data.days);
  const step = 17.500;
  const offset = new Date(`${data.days[0].date}T00:00:00Z`).getUTCDay();
  const spot = (i) => [40 + Math.floor((i + offset) / 7) * step, 122 + ((i + offset) % 7) * step];
  let body = heading('Contributions', 1280) + sampleLabel(1240, 92);
  data.days.forEach((day, i) => { const [x, y] = spot(i); const best = i >= longest.start && i < longest.start + longest.length; body += box(x, y, 14.500, best ? '#5fd4ff' : C.squares[day.level]); });
  let month = -1;
  let lastX = -99;
  data.days.forEach((day, i) => {
    const date = new Date(`${day.date}T00:00:00Z`);
    const [x] = spot(i);
    if (date.getUTCMonth() !== month && x - lastX > 50 && x < 940) {
      if (date.getUTCDate() <= 7) { body += text(x, 110, date.toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' }), { size: 17, fill: C.soft }); lastX = x; }
      month = date.getUTCMonth();
    }
  });
  const plural = (n) => `${n} day${n === 1 ? '' : 's'}`;
  if (longest.length) body += `${box(40, 263, 15, '#5fd4ff')}${text(64, 277, `Longest streak: ${shortDate(data.days[longest.start].date)} to ${shortDate(data.days[longest.start + longest.length - 1].date)}`, { size: 19, fill: C.soft })}`;
  [[data.contributions.toLocaleString('en-GB'), 'in the past year', C.ink], [plural(current.length), 'current streak', C.sky], [plural(longest.length), 'longest streak', '#5fd4ff']].forEach(([value, label, fill], i) => {
    body += `${text(1030, 134 + i * 62, value, { size: 31, font: 'bold', fill })}${text(1030, 156 + i * 62, label, { size: 18, fill: C.soft })}`;
  });
  return finish(1280, 302, `${data.contributions} contributions in the past year. Current streak ${plural(current.length)}. Longest streak ${plural(longest.length)}.`, body);
}

// ---------- projects ----------

const CHART = [['r', 54, 66, 112, 40], ['r', 54, 214, 112, 32], ['s', 70, 12, 80, 32]];
function drawFlow(hand) {
  const pen = `fill="none" stroke="${hand ? '#12266a' : '#86a8ff'}" stroke-width="${hand ? 2.6 : 2.4}" stroke-linejoin="round" stroke-linecap="round"`;
  const shapes = `${CHART.map(([kind, x, y, w, h]) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${kind === 's' ? 16 : 0}" ${pen}/>`).join('')}<path d="M110 124L160 160L110 196L60 160Z" ${pen}/><path d="M110 44V64M104 57L110 65L117 57M110 106V122M104 115L110 123L117 115M110 196V212M104 205L110 213L117 205M160 160H204V86H170M178 79L169 86L178 94" ${pen}/>`;
  const labels = [[110, 34, 'Start'], [110, 92, 'Take photo'], [110, 166, 'Clear?'], [110, 236, 'Save'], [186, 177, 'No']].map(([x, y, value]) => text(x, y, value, { size: hand ? 19 : 16, font: hand ? 'hand' : 'bold', fill: hand ? '#12266a' : C.ink, anchor: 'middle' })).join('');
  return `<g ${hand ? 'filter="url(#wobble)"' : ''}>${shapes}</g>${labels}`;
}

async function drawPicture(project) {
  if (project.id === 'flowchart') {
    const rules = Array.from({ length: 11 }, (_, i) => `M0 ${18 + i * 22}H190`).join('');
    return { defs: '<filter id="wobble" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence baseFrequency=".03" numOctaves="2" seed="7"/><feDisplacementMap in="SourceGraphic" scale="6"/></filter>', body: `<rect width="630" height="250" fill="#0d2566"/><g transform="translate(82 10) rotate(-4 95 118)"><rect width="190" height="244" fill="#eaf1ff"/><path d="${rules}" stroke="#a9c0f5" stroke-width="1.200"/><g transform="translate(-16 0) scale(.94)">${drawFlow(true)}</g></g><path d="M300 125H352M338 110L354 125L338 140" fill="none" stroke="#f4f8ff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><g transform="translate(346 3) scale(.95)">${drawFlow(false)}</g>` };
  }
  if (project.id === 'portfolio') {
    const city = drawCity(630, 250, { scale: 0.56, x: -110, y: 250 - 640 * 0.56 });
    return { defs: city.defs, body: `<g clip-path="url(#top)">${city.body}</g>${drawPoster(32, 40, 190).body}` };
  }
  const image = await read(`art/${project.id}.webp`);
  return { body: image ? `<image href="data:image/webp;base64,${image.toString('base64')}" width="630" height="338"/>` : `<rect width="630" height="250" fill="${C.field}"/>` };
}

async function drawProject(project) {
  const picture = await drawPicture(project);
  let body = `<g clip-path="url(#top)">${picture.body}</g><path d="M0 250H630" stroke="${C.edge}" stroke-width="2"/>`;
  body += text(32, 292, project.kind, { size: 19, fill: C.sky, font: 'bold' });
  body += text(32, 332, project.name, { size: 33, font: 'bold', spacing: -1 });
  body += paragraph(32, 368, project.summary, 566, { size: 22, fill: '#d5e0fa' }).svg;
  body += text(32, 476, project.tags.slice(0, 4).join(', '), { size: 19, fill: C.soft });
  return finish(630, 504, `${project.name}. ${project.summary}`, body, { defs: `<clipPath id="top"><rect width="630" height="250"/></clipPath>${picture.defs ?? ''}` });
}

async function drawHeading() {
  return finish(1280, 100, 'Projects', heading('Projects', 1280, 62));
}

// ---------- contact ----------

const line = (d, color) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`;
const drawn = {
  globe: (c) => line('M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zM2 12h20M12 2c6 6 6 14 0 20M12 2c-6 6-6 14 0 20', c),
  linkedin: (c) => line('M3 3h18v18H3zM7.500 10.500V17M7.500 7v.1M11.500 17v-6.500M11.500 13.500c0-4 5-4 5 0V17', c),
  github: (c) => `<path d="${icons.siGithub.path}" fill="${c}"/>`,
};

async function drawContact() {
  const scale = 0.84;
  const city = ['s3', 's4', 's5'].map((id, i) => `<path d="${skyline[id].path}" fill="${['#1a49bd', '#11349a', '#0c2675'][i]}" stroke="#5f8bf5" stroke-width="1.200"/>`).join('');
  let body = `<g transform="translate(-4 ${num(350 - 640 * scale)}) scale(${scale})">${city}</g><rect width="1280" height="350" fill="url(#shade)"/>${text(40, 78, 'Get in touch', { size: 46, font: 'bold', spacing: -1.500 })}`;
  const about = paragraph(40, 122, config.contact, 640, { size: 23, fill: '#e3ecff' });
  const y = 122 + about.count * 31 + 34;
  body += `${about.svg}${text(40, y, config.email, { size: 34, font: 'bold', spacing: -0.800 })}<path d="M40 ${y + 11}h${num(measure(config.email, 'bold', 34) - config.email.length * 0.8)}" stroke="#fff" stroke-width="3"/>`;
  return finish(1280, 350, `Get in touch. ${config.email}`, body, { back: C.field, defs: '<linearGradient id="shade"><stop offset=".3" stop-color="#143ca3" stop-opacity=".94"/><stop offset=".72" stop-color="#143ca3" stop-opacity=".1"/></linearGradient>' });
}

async function drawLink(link) {
  const wide = 34 + 16 + measure(link.label, 'bold', 27);
  const x = (420 - wide) / 2;
  return finish(420, 96, link.label, `<g transform="translate(${num(x)} 31) scale(${num(34 / 24)})">${drawn[link.icon](C.sky)}</g>${text(x + 50, 58, link.label, { size: 27, font: 'bold', spacing: -0.4 })}`);
}

// ---------- write the files ----------

const slug = (name) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
const sayDeck = deck.cards.map((card) => card.skills.join(', ')).join('; ');
const cards = [
  { file: 'header', width: '100%', phone: true, draw: drawHeader, alt: `${title} The Edinburgh skyline at night.`, link: config.site },
  { file: 'experience', width: '100%', phone: true, draw: drawExperience, alt: `Experience. ${config.experience.intro}. ${config.experience.jobs.map((job) => `${job.role} (${job.when}): ${job.text}`).join(' ')} ${config.experience.next}.` },
  { file: 'projects', width: '100%', draw: drawHeading, alt: 'Projects' },
  ...projects.map((project) => ({ file: `project-${slug(project.name)}`, width: '410', draw: () => drawProject(project), alt: `${project.name}: ${project.summary}`, link: project.link })),
  { file: 'skills', width: '100%', phone: true, draw: drawDeck, alt: `Skills, as twelve illustrated cards: ${sayDeck}. I’ve also used ${config.alsoUsed.join(', ')}.` },
  { file: 'stats', width: '410', draw: drawStats, live: true, alt: `${data.commits} commits, ${data.pullRequests} pull requests, ${data.issues} issues, ${data.stars} stars, ${data.repos} repos` },
  { file: 'languages', width: '410', draw: drawLanguages, live: true, alt: `Languages: ${splitLanguages().map((s) => `${s.name} ${s.count}%`).join(', ')}` },
  { file: 'streak', width: '100%', draw: drawStreak, live: true, alt: `${data.contributions} contributions in the past year` },
  { file: 'contact', width: '100%', draw: drawContact, alt: `Get in touch. ${config.contact} ${config.email}`, link: `mailto:${config.email}` },
  ...config.links.map((link) => ({ file: `link-${slug(link.label)}`, width: '32%', draw: () => drawLink(link), alt: link.label, link: link.url })),
];

const folder = new URL('cards/', here);
await rm(folder, { recursive: true, force: true });
await mkdir(folder, { recursive: true });
for (const card of cards) {
  await writeFile(new URL(`${card.file}.svg`, folder), await card.draw(false));
  if (card.phone) await writeFile(new URL(`${card.file}-phone.svg`, folder), await card.draw(true));
}

const tag = (card, root) => {
  const image = `<img src="${root}cards/${card.file}.svg" width="${card.width}" alt="${esc(card.alt)}">`;
  const whole = card.phone ? `<picture><source media="(max-width: 600px)" srcset="${root}cards/${card.file}-phone.svg">${image}</picture>` : image;
  return card.link ? `<a href="${esc(card.link)}">${whole}</a>` : whole;
};
// Cards that need real numbers stay out of the README until there are some
const shown = cards.filter((card) => saved || !card.live);
await writeFile(new URL('../README.md', here), `<!-- Made by profile/render.mjs. Edit profile/config.json, not this file. -->\n<p align="center">\n${shown.map((card) => tag(card, 'profile/')).join('\n')}\n</p>\n`);
await writeFile(new URL('preview.html', here), `<!DOCTYPE html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Profile cards</title><body style="margin:0;background:#fff"><p align="center" style="max-width:846px;margin:0 auto;padding:16px;font:16px/1.5 sans-serif">${cards.map((card) => tag(card, '')).join('\n')}</p>`);
console.log(`Drew ${cards.length} cards${saved ? '' : ', using sample data'}.`);
