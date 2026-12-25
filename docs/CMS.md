# River & Oyster — Decap CMS

Menu je řízené **daty**: jediný zdroj pravdy je `content/menu-food.json`.
Skript `scripts/build-menu.mjs` z něj vygeneruje HTML do `food.html` a `cz/food.html`
(sekce Ústřice / Malá jídla / Velká jídla / Dezerty), dvojjazyčně. Ceny píšeš jen
číslem — na webu se zobrazí jako `225 CZK` (EN) a `225 Kč` (CZ).

Rozsah pilotu: **Food à la carte**. Bar menu, degustace a nápoje se přidají stejně
(další sekce do `menu-food.json` + `SECTIONS` v build skriptu, případně další JSON).

---

## Vyzkoušet lokálně (bez GitHubu, bez loginu)

```bash
# 1) server webu
python serve.py 5173
# 2) v druhém terminálu — Decap local backend proxy
npx decap-server
# 3) otevři http://localhost:5173/admin/  → „Přihlásit“ (jen vstup) → Menu → Jídlo
# 4) po úpravě přegeneruj stránky:
node scripts/build-menu.mjs
```

Editace v `/admin` zapisuje rovnou do `content/menu-food.json` (otevírací doba do
`content/hours.json`). Build pak promítne změnu do obou jazykových stránek.

---

## Otevírací doba a oznámení o svátcích

V administraci **Otevírací doba → Otevírací doba a svátky**, data v `content/hours.json`.

- **Otevírací časy** — jeden řádek = jeden čas pro vybrané dny, oběd a večeře jsou dva
  řádky. Dny se stejnými časy se na webu spojí, den bez řádku je zavřený. Půlnoc se píše
  `24:00`. Zavírání po půlnoci (`18:00` až `1:00`) patří ke dni, kdy se otevřelo.
- **Oznámení na webu** — pruh nahoře na všech stránkách, ve výchozím stavu prázdný a
  vypnutý. Build ho vloží do stránek skrytý a prohlížeč ho podle pražského data ukáže od
  prvního do posledního dne včetně. Na začátek ani na konec tedy není potřeba nové nasazení.
- **Věta o státních svátcích** — stálá věta na stránce Návštěva. Dokud běží oznámení,
  schovává ji třída `has-notice` na `<html>`.

Build plní značky `<!--m:KLÍČ-->…<!--/m:KLÍČ-->`. Text mezi nimi neupravuj ručně, přepíše se.

| Značka | Kde |
|---|---|
| `notice` | hned za `<main>`, na úvodní stránce před `#stage` |
| `hours` | patička všech stránek (úvodní ji nemá) |
| `hours_visit`, `open_days`, `holiday_note` | Návštěva |
| `hours_book`, `open_days`, `open_days_plain` | Rezervace |
| `hours_food`, `lunch_time` | Jídlo |

Dvě místa značku mít nemůžou a build je hledá podle okolního textu:
`openingHoursSpecification` v datech pro Google na úvodních stránkách (24:00 se tam píše
jako 23:59) a popisky (`description`) stránek Rezervace. Když změníš začátek popisku, uprav
i `metaDays` v build skriptu. Nová stránka potřebuje značky `notice` a `hours`. Když něco
z toho chybí, build vypíše varování.

Formát času a délku textu hlídá `admin/config.yml`. Překryv časů a zapnuté, ale nedoplněné
oznámení zastaví `preSave` v `admin/index.html`, protože Decap neumí pole povinná jen někdy.
Den, čas nebo datum, které nejdou přečíst, build zastaví a na webu zůstane poslední verze.

Hodiny v Google Mapách se tímhle nemění, nastavují se ve Firemním profilu na Googlu.

---

## Nasazení naostro (co je potřeba udělat na účtech)

Decap commituje změny do gitu → Netlify přebuildí a nasadí. Kroky, které nejsou
v kódu:

1. **Web do GitHub repa** — založit repo a nahrát tuto složku (`.gitignore` už
   vylučuje `node_modules` a `.netlify`).
2. **Netlify napojit na repo** — v Netlify: *Add new site → Import from Git → vybrat repo.*
   Build command a publish už jsou v `netlify.toml`
   (`command = "node scripts/build-menu.mjs"`, `publish = "."`). Nahradí to
   dosavadní CLI deploye.
3. **Autentizace editorů** — buď Netlify Identity + Git Gateway (zapnout v
   *Site settings → Identity*, přidat pozvané uživatele), nebo GitHub OAuth.
   `admin/config.yml` je nastavený na `git-gateway`.

Pak `local_backend: true` v `admin/config.yml` odstraň (nebo nech — ignoruje se mimo
localhost) a `/admin` na živém webu funguje s loginem.

---

## Soubory

| Soubor | Účel |
|---|---|
| `content/menu-food.json` | data menu (zdroj pravdy) |
| `content/hours.json` | otevírací doba, oznámení o svátcích a stálá věta o nich |
| `content/wine-list.json` | vinný lístek pro `wine-list.html` a `cz/wine-list.html` (sekce → země → oblast a apelace → vína); není v CMS, upravuje se přímo v souboru |
| `scripts/build-menu.mjs` | generuje z JSON menu, vinný lístek a otevírací dobu |
| `admin/config.yml` | konfigurace Decapu (kolekce, pole) |
| `admin/index.html` | načte Decap z CDN, před uložením zkontroluje otevírací dobu |
| `netlify.toml` | build command pro Netlify |
