#!/usr/bin/env node
/**
 * build-menu.mjs — renders menu sections from JSON data into the static HTML.
 * Source of truth: content/menu-food.json, content/menu-drink.json, content/hours.json
 * (opening hours and the holiday notice, on every page; all three edited via Decap CMS)
 * and content/wine-list.json (the full wine list; edited in the file, not in the CMS).
 * Keeps the menu in the static HTML (SEO) while data stays editable. Run: `node scripts/build-menu.mjs`
 *
 * Targeting per section:
 *   { id: 'oysters' }               -> first <ul class="menu-list"> inside <article id="oysters">
 *   { marker: 'bar_dishes' }        -> content between <!--m:bar_dishes--> ... <!--/m:bar_dishes-->
 *   { marker: 'cocktails', kind: 'cocktail' } -> card layout instead of <li> list
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = p => readFileSync(join(root, p), 'utf8');
const foodData = JSON.parse(read('content/menu-food.json'));
const drinkData = JSON.parse(read('content/menu-drink.json'));

const FOOD_SECTIONS = {
  oysters: { id: 'oysters' }, small: { id: 'small' }, main: { id: 'main' }, desserts: { id: 'desserts' },
  tasting: { id: 'tasting' }, bar_oysters: { marker: 'bar_oysters' }, bar_dishes: { marker: 'bar_dishes' },
  lunch_oysters: { marker: 'lunch_oysters' }, lunch_small: { marker: 'lunch_small' },
  lunch_main: { marker: 'lunch_main' }, lunch_desserts: { marker: 'lunch_desserts' },
  lunch_sets: { marker: 'lunch_sets' },
};
const DRINK_SECTIONS = {
  wine_white: { marker: 'wine_white' }, wine_red: { marker: 'wine_red' }, champagne: { id: 'champagne' },
  classics: { marker: 'classics', kind: 'cocktail' },
  cocktails: { marker: 'cocktails', kind: 'cocktail' },
  spirits_vodka: { marker: 'spirits_vodka' }, spirits_gin: { marker: 'spirits_gin' },
  spirits_rum: { marker: 'spirits_rum' }, spirits_tequila: { marker: 'spirits_tequila' },
  spirits_whisky: { marker: 'spirits_whisky' }, spirits_cognac: { marker: 'spirits_cognac' },
  spirits_montilla: { marker: 'spirits_montilla' }, spirits_ratafia: { marker: 'spirits_ratafia' },
  spirits_fruit: { marker: 'spirits_fruit' },
  soft_drinks: { marker: 'soft_drinks' }, beer: { marker: 'beer' },
  coffee: { marker: 'coffee' }, tea: { marker: 'tea' },
};

const JOBS = [
  { data: foodData,  file: 'food.html',    lang: 'en', unit: 'CZK', sections: FOOD_SECTIONS },
  { data: foodData,  file: 'cz/food.html', lang: 'cs', unit: 'Kč',  sections: FOOD_SECTIONS },
  { data: drinkData, file: 'drink.html',   lang: 'en', unit: 'CZK', sections: DRINK_SECTIONS },
  { data: drinkData, file: 'cz/drink.html', lang: 'cs', unit: 'Kč',  sections: DRINK_SECTIONS },
];

// escape raw text for HTML (editors type "&" and quotes; we store raw, output entities)
const esc = s => String(s ?? '')
  .replace(/&(?!(?:amp|lt|gt|quot|#\d+);)/g, '&amp;')
  .replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;');

// --- renderers ---
function li(item, job) {
  const name = esc(item[job.lang === 'en' ? 'en_name' : 'cs_name']);
  const desc = esc(item[job.lang === 'en' ? 'en_desc' : 'cs_desc']);
  const small = desc ? ` <small>${desc}</small>` : '';
  const price = (item.price !== undefined && item.price !== '')
    ? `<span class="price">${esc(item.price)} ${job.unit}</span>` : '';
  return `<li><span class="item">${name}${small}</span>${price}</li>`;
}
function renderItems(items, job, liPad) {
  const closePad = ' '.repeat(liPad.length - 2);
  return '\n' + items.map(it => liPad + li(it, job)).join('\n') + '\n' + closePad;
}

function card(item, job) {
  const style = esc(item[job.lang === 'en' ? 'style_en' : 'style_cs']);
  const name = esc(item.name);
  const ing = esc(item[job.lang === 'en' ? 'ing_en' : 'ing_cs']);
  const price = (item.price !== undefined && item.price !== '')
    ? `\n            <p class="card__price">${esc(item.price)} ${job.unit}</p>` : '';
  // classics carry no style descriptor — skip the label rather than emit an empty span
  const label = style ? `\n            <span class="card__no">${style}</span>` : '';
  return `          <div class="card">${label}
            <h3 class="card__title">${name}</h3>
            <p class="card__body">${ing}</p>${price}
          </div>`;
}
function renderCards(items, job) {
  return '\n' + items.map(c => card(c, job)).join('\n');
}

let changed = 0, warnings = 0;
for (const job of JOBS) {
  let html = read(job.file);
  const before = html;

  for (const [key, target] of Object.entries(job.sections)) {
    const items = job.data[key];
    if (!items) { console.warn(`  ! ${job.file}: no data for "${key}"`); warnings++; continue; }
    const render = target.kind === 'cocktail'
      ? () => renderCards(items, job)
      : (pad) => renderItems(items, job, pad);

    if (target.id) {
      const re = new RegExp('(<article[^>]*id="' + target.id + '"[^>]*>[\\s\\S]*?<ul class="menu-list"[^>]*>)([\\s\\S]*?)(</ul>)');
      if (!re.test(html)) { console.warn(`  ! ${job.file}: article#${target.id} not found`); warnings++; continue; }
      html = html.replace(re, (_m, open, _i, close) => open + render('          ') + close);
    } else {
      const re = new RegExp('(<!--m:' + target.marker + '-->)([\\s\\S]*?)(<!--/m:' + target.marker + '-->)');
      if (!re.test(html)) { console.warn(`  ! ${job.file}: marker ${target.marker} not found`); warnings++; continue; }
      html = html.replace(re, (_m, open, _i, close) => open + render('              ') + close);
    }
  }

  if (html !== before) { writeFileSync(join(root, job.file), html); changed++; console.log(`  updated ${job.file}`); }
  else console.log(`  unchanged ${job.file}`);
}

// --- wine list: content/wine-list.json -> wine-list.html, cz/wine-list.html ---
// sections > parts (a country, or a sub-heading) > groups (region + appellation label) > wines.
// Wine names are never translated; headings and labels carry an English and a Czech form.
// Fills <!--m:wine_nav--> (sub-navigation links) and <!--m:wine_list--> (the sections).
const wineData = JSON.parse(read('content/wine-list.json'));
const WINE_JOBS = [
  { file: 'wine-list.html',    lang: 'en', unit: 'CZK', thousands: ',' },
  { file: 'cz/wine-list.html', lang: 'cs', unit: 'Kč',  thousands: ' ' },
];
const tr = (obj, key, job) => obj[`${job.lang}_${key}`] ?? '';
const money = (n, job) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, job.thousands);

function wineRow(w, job) {
  let name = (job.lang === 'cs' && w.cs_name) ? w.cs_name : w.name;
  // a bottle size closing the name ("1.5 l", "3 l") becomes its own tag; Czech writes a decimal comma
  let size = '';
  const m = String(name ?? '').match(/^(.*\S)\s+(\d+(?:\.\d+)?)\sl$/);
  if (m) {
    name = m[1];
    size = ` <span class="wl-size">${job.lang === 'cs' ? m[2].replace('.', ',') : m[2]}&nbsp;l</span>`;
  }
  return `<li><span class="wl-v">${esc(w.vintage)}</span><span class="wl-n">${esc(name)}${size}</span>`
    + `<span class="wl-p">${esc(money(w.price, job))}<span class="sr-only"> ${job.unit}</span></span></li>`;
}

function wineSection(sec, index, job) {
  const out = [
    `      <article class="block wl-section" id="${esc(sec.id)}" data-section>`,
    `        <div class="block__head"><span class="block__no">${String(index + 1).padStart(2, '0')}</span><h2>${esc(tr(sec, 'title', job))}</h2></div>`,
  ];
  for (const part of sec.parts) {
    out.push('        <div class="wl-part">', `          <h3 class="wl-part__name">${esc(tr(part, 'name', job))}</h3>`);
    const text = tr(part, 'text', job);
    if (text) out.push(`          <p class="block__body">${esc(text)}</p>`);
    let prevRegion = null;
    for (const g of part.groups) {
      const region = tr(g, 'region', job), app = tr(g, 'appellation', job);
      // the region is printed once and holds until the next one, as on the printed list
      const cont = region === prevRegion && app !== '';
      prevRegion = region;
      const label = (cont ? '' : `<span class="wl-label__region">${esc(region)}</span>`)
        + (app ? `<span class="wl-label__app">${esc(app)}</span>` : '');
      out.push(
        `          <div class="wl-group${cont ? ' wl-group--cont' : ''}">`,
        `            <h4 class="wl-label">${label}</h4>`,
        '            <ul class="wl-list">',
        ...g.wines.map(w => '              ' + wineRow(w, job)),
        '            </ul>',
        '          </div>',
      );
    }
    out.push('        </div>');
  }
  out.push('      </article>');
  return out.join('\n');
}

function fillMarker(html, marker, content, file) {
  const re = new RegExp('(<!--m:' + marker + '-->)([\\s\\S]*?)(<!--/m:' + marker + '-->)');
  if (!re.test(html)) { console.warn(`  ! ${file}: marker ${marker} not found`); warnings++; return html; }
  return html.replace(re, (_m, open, _i, close) => open + content + close);
}

const wineCount = wineData.sections.reduce((n, s) => n + s.parts.reduce((m, p) => m + p.groups.reduce((k, g) => k + g.wines.length, 0), 0), 0);
for (const s of wineData.sections) for (const p of s.parts) for (const g of p.groups) for (const w of g.wines) {
  if (!w.name || !/^\d+$/.test(String(w.price))) { console.warn(`  ! wine-list: check "${w.name}" (${w.price})`); warnings++; }
}
for (const job of WINE_JOBS) {
  let html = read(job.file);
  const before = html;
  const nav = '\n' + wineData.sections.map(s =>
    `      <a class="subnav__link" href="#${esc(s.id)}">${esc(tr(s, 'nav', job))}</a>`).join('\n') + '\n      ';
  const list = '\n' + wineData.sections.map((s, i) => wineSection(s, i, job)).join('\n\n') + '\n      ';
  html = fillMarker(html, 'wine_nav', nav, job.file);
  html = fillMarker(html, 'wine_list', list, job.file);
  if (html !== before) { writeFileSync(join(root, job.file), html); changed++; console.log(`  updated ${job.file} (${wineCount} wines)`); }
  else console.log(`  unchanged ${job.file} (${wineCount} wines)`);
}

// --- opening hours and the holiday notice: content/hours.json -> every page ---
// The rows (days, from, to) become a list of times per day. Days with the same times print
// together, a day without a row prints as closed. The result fills the markers listed in
// HOURS_MARKERS, plus two spots a marker cannot reach: the JSON-LD on the homepages and the
// description meta tags on the booking pages. A day or a time that cannot be read stops the
// build, so the live site keeps its last good version instead of showing wrong hours.
const hoursData = JSON.parse(read('content/hours.json'));
const WEEK = ['Po', 'Út', 'St', 'Čt', 'Pá', 'So', 'Ne'];
const SCHEMA_DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const HOURS_MARKERS = {
  'index.html': ['notice'],
  'book.html': ['notice', 'hours', 'hours_book', 'open_days', 'open_days_plain'],
  'food.html': ['notice', 'hours', 'hours_food', 'lunch_time'],
  'visit.html': ['notice', 'hours', 'hours_visit', 'open_days', 'holiday_note'],
};

const badHours = what => { throw new Error(`content/hours.json: ${what}`); };
const readDate = d => !d || /^\d{4}-\d\d-\d\d$/.test(d) ? d ?? '' : badHours(`"${d}" is not a date`);
const readTime = t => /^\s*(([01]?\d|2[0-3]):[0-5]\d|24:00)\s*$/.test(t) ? t.trim().padStart(5, '0') : badHours(`"${t}" is not a time`);

const timesByDay = WEEK.map(() => []);
for (const row of hoursData.regular) {
  const from = readTime(row.from), to = readTime(row.to).replace('00:00', '24:00');
  for (const day of row.days) (timesByDay[WEEK.indexOf(day)] ?? badHours(`unknown day "${day}"`)).push({ from, to });
}
for (const times of timesByDay) times.sort((a, b) => a.from.localeCompare(b.from));

// starts at four or later = dinner, over by five = lunch, covers both = non-stop
const mealOf = ({ from, to }) => from >= '16:00' ? 'dinner'
  : from >= '10:00' && to > from && to <= '17:00' ? 'lunch'
  : from <= '14:00' && (to >= '19:00' || to < from) ? 'nonstop' : '';

// open days with the same times, in the order of the week: [{ times, days }]
function groupDays(week) {
  const groups = new Map();
  week.forEach((times, day) => {
    const key = JSON.stringify(times);
    if (times.length) groups.set(key, { times, days: [...(groups.get(key)?.days ?? []), day] });
  });
  return [...groups.values()];
}
const openGroups = groupDays(timesByDay);
// lunch on its own: Friday can close later and still have the same lunch as Thursday
const lunchGroups = groupDays(timesByDay.map(times => times.filter(t => mealOf(t) === 'lunch')));
const allDays = WEEK.map((_, day) => day);
const openDays = allDays.filter(day => timesByDay[day].length);
const closedDays = allDays.filter(day => !timesByDay[day].length);
if (!openDays.length) badHours('no opening hours');

// [1,2,3,4] -> [[1,4]], [0,6] -> [[0],[6]]: three or more days in a row make a range
function dayRuns(days) {
  const runs = [];
  for (const day of days) {
    if (runs.at(-1)?.at(-1) === day - 1) runs.at(-1).push(day); else runs.push([day]);
  }
  return runs.flatMap(r => r.length > 2 ? [[r[0], r.at(-1)]] : r.map(day => [day]));
}
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const listOf = (parts, last = ', ') => parts.length > 1 ? parts.slice(0, -1).join(', ') + last + parts.at(-1) : parts.join('');
const dayNames = (days, words, { dash = ' - ', last = ', ', each = s => s } = {}) =>
  cap(listOf(dayRuns(days).map(r => each(r.map(day => words[day]).join(dash))), last));

const CS_FROM_TO = ['pondělí', 'úterý', 'středy', 'čtvrtka', 'pátku', 'soboty', 'neděle'];
const CS_ON = ['v pondělí', 'v úterý', 've středu', 've čtvrtek', 'v pátek', 'v sobotu', 'v neděli'];
const HOURS_JOBS = [
  {
    lang: 'en', dir: '', full: SCHEMA_DAYS, short: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
    lunch: 'lunch', dinner: 'dinner', nonstop: 'non-stop', closed: 'closed', closedLine: days => `Closed ${days}`,
    range: (a, b) => `from ${SCHEMA_DAYS[a]} to ${SCHEMA_DAYS[b]}`, single: day => `on ${SCHEMA_DAYS[day]}`, and: ' and ', daily: 'every day',
    lunchTime: (days, time) => `${days}, ${time},`,
    metaDays: /(content="Reserve lunch or dinner, ).*?(, in Prague)/g,
  },
  {
    lang: 'cs', dir: 'cz/', full: ['pondělí', 'úterý', 'středa', 'čtvrtek', 'pátek', 'sobota', 'neděle'], short: ['po', 'út', 'st', 'čt', 'pá', 'so', 'ne'],
    lunch: 'oběd', dinner: 'večeře', nonstop: 'nonstop', closed: 'zavřeno', closedLine: days => `${days} zavřeno`,
    range: (a, b) => `od ${CS_FROM_TO[a]} do ${CS_FROM_TO[b]}`, single: day => CS_ON[day], and: ' a ', daily: 'každý den',
    lunchTime: (days, time) => `${days} ${time}`,
    metaDays: /(content="Rezervujte si oběd nebo večeři ).*?( ve Starém Městě)/g,
  },
];

// The strip is in the page from the build, the visitor's browser only compares the dates. It runs
// while the page is still loading, so nothing jumps, and always by Prague time.
const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Prague' });
const NOTICE_SCRIPT = "(function(n,d){if(d>=n.dataset.from&&(!n.dataset.to||d<=n.dataset.to)){n.hidden=false;document.documentElement.classList.add('has-notice')}})"
  + "(document.currentScript.parentNode,new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Prague'}))";
function noticeStrip(lang) {
  const { enabled, cs, en, ...dates } = hoursData.notice ?? {};
  const [own, other] = lang === 'en' ? [en, cs] : [cs, en];
  const text = own?.trim() || other?.trim();
  if (!enabled || !text) return '';
  const from = readDate(dates.from), to = readDate(dates.to);
  if (to && to < today) return '';
  return `\n  <div class="notice" role="note" data-from="${from}" data-to="${to}" hidden>${esc(text)}<script>${NOTICE_SCRIPT}</script></div>\n  `;
}

const schemaHours = JSON.stringify(openGroups.flatMap(g => g.times.map(t => ({
  '@type': 'OpeningHoursSpecification',
  dayOfWeek: g.days.map(day => SCHEMA_DAYS[day]),
  opens: t.from,
  closes: t.to === '24:00' ? '23:59' : t.to,
}))), null, 2).replace(/\n/g, '\n  ');

for (const job of HOURS_JOBS) {
  const strong = s => `<strong style="color:var(--c-white);">${s}</strong>`;
  const span = (t, dash = ' - ') => t.from + dash + t.to;
  const meal = t => ({ lunch: job.lunch + ' ', dinner: job.dinner + ' ' })[mealOf(t)] ?? '';
  const nonstop = g => g.times.length === 1 && mealOf(g.times[0]) === 'nonstop' ? ` ${job.nonstop}` : '';
  const full = days => dayNames(days, job.full);
  const fullAnd = days => dayNames(days, job.full, { last: ' &amp; ' });
  const label = days => dayNames(days, days.length > 1 ? job.short : job.full); // "Tue - Fri", but "Saturday"
  const brief = days => dayNames(days, job.short, { dash: ' – ', each: cap });
  const inText = days => days.length === 7 ? job.daily : listOf(dayRuns(days).map(r => r.length > 1 ? job.range(...r) : job.single(r[0])), job.and);
  const plain = days => inText(days).replace(/\b(from|on) /g, '');
  const lines = items => '\n' + items.map(s => ' '.repeat(12) + s).join('\n') + '\n' + ' '.repeat(12);

  const [first, ...others] = openGroups;
  const visitRows = [
    ...others.map(g => `${fullAnd(g.days)} ${strong(g.times.map(t => span(t)).join(', '))}${nonstop(g)}`),
    ...(closedDays.length ? [`${fullAnd(closedDays)} ${strong(job.closed)}`] : []),
  ];
  const holiday = hoursData.holiday?.[job.lang]?.trim();
  const parts = {
    notice: noticeStrip(job.lang),
    hours: openGroups.map(g => g.times.length > 1
      ? `<li>${full(g.days)}</li>${g.times.map(t => `<li>${span(t)}</li>`).join('')}`
      : `<li>${full(g.days)} ${span(g.times[0])}</li>`).join('')
      + (closedDays.length ? `<li>${full(closedDays)} · ${job.closed}</li>` : ''),
    hours_visit: lines([
      `<p class="callout__title">${label(first.days)}</p>`,
      `<p style="margin-top:0.6rem;">${first.times.map(t => cap(meal(t)) + strong(span(t))).join('<br>')}${nonstop(first)}</p>`,
      ...(visitRows.length ? ['<hr class="divider" style="margin:1rem 0;">'] : []),
      ...visitRows.map((row, i) => `<p${i ? ' style="margin-top:0.4rem;"' : ''}>${row}</p>`),
    ]),
    hours_book: lines([
      `<p class="callout__title">${full(openDays)}</p>`,
      `<p>${[
        ...openGroups.map(g => `${label(g.days)}: ${g.times.map(t => meal(t) + span(t)).join(', ')}${nonstop(g)}`),
        ...(closedDays.length ? [job.closedLine(fullAnd(closedDays))] : []),
      ].join('<br>')}</p>`,
    ]),
    hours_food: [
      ...openGroups.map(g => `${brief(g.days)} · ${g.times.map(t => span(t, '–')).join(' / ')}`),
      ...(closedDays.length ? [`${brief(closedDays)} · ${job.closed}`] : []),
    ].join('<br>'),
    lunch_time: lunchGroups.map(g => job.lunchTime(plain(g.days), g.times.map(t => span(t, '–')).join(', '))).join(job.and),
    open_days: inText(openDays),
    open_days_plain: plain(openDays),
    holiday_note: holiday ? `<p class="mt-2 holiday-note">${esc(holiday)}</p>` : '',
  };

  for (const name of readdirSync(join(root, job.dir)).filter(f => f.endsWith('.html'))) {
    const file = job.dir + name;
    let html = read(file);
    const before = html;
    for (const key of HOURS_MARKERS[name] ?? ['notice', 'hours']) html = fillMarker(html, key, parts[key], file);
    const direct = {
      'index.html': [/("openingHoursSpecification":\s*)\[[\s\S]*?\n  \]()/g, schemaHours],
      'book.html': [job.metaDays, plain(openDays)],
    }[name];
    if (direct) {
      if (html.search(direct[0]) < 0) { console.warn(`  ! ${file}: opening hours outside the markers not found`); warnings++; }
      html = html.replace(direct[0], (_m, open, close) => open + direct[1] + close);
    }
    if (html !== before) { writeFileSync(join(root, file), html); changed++; console.log(`  updated ${file} (hours)`); }
  }
}

console.log(`Done. ${changed} file(s) changed, ${warnings} warning(s).`);
