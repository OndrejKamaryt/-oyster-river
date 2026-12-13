#!/usr/bin/env node
/**
 * build-menu.mjs — renders menu sections from JSON data into the static HTML.
 * Source of truth: content/menu-food.json, content/menu-drink.json (edited via Decap CMS)
 * and content/wine-list.json (the full wine list; edited in the file, not in the CMS).
 * Keeps the menu in the static HTML (SEO) while data stays editable. Run: `node scripts/build-menu.mjs`
 *
 * Targeting per section:
 *   { id: 'oysters' }               -> first <ul class="menu-list"> inside <article id="oysters">
 *   { marker: 'bar_dishes' }        -> content between <!--m:bar_dishes--> ... <!--/m:bar_dishes-->
 *   { marker: 'cocktails', kind: 'cocktail' } -> card layout instead of <li> list
 */
import { readFileSync, writeFileSync } from 'node:fs';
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

console.log(`Done. ${changed} file(s) changed, ${warnings} warning(s).`);
