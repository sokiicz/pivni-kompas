// Stáhne podniky z OpenStreetMap pro Česko a pás za hranicí a uloží je
// jako dlaždice do data/. Spouští se ručně, třeba jednou za měsíc:
//
//   node tools/obnov-data.mjs
//
// Stažené kusy si nechává v data-raw/ (není v gitu), takže přerušený běh
// pokračuje tam, kde skončil. Čerstvé stažení: smazat data-raw/ a pustit znovu.
//
//   node tools/obnov-data.mjs --castecne
//
// Nic nestahuje a postaví dlaždice jen z kusů, které už v data-raw/ jsou.
// Jen na zkoušení: kde kus chybí, appka nenajde nic.
//
//   node tools/obnov-data.mjs --odzadu --jen-stahnout
//
// Druhý běh vedle prvního: stahuje kusy od konce a dlaždice nestaví.
// Overpass dovoluje dva dotazy z jedné adresy najednou, víc ne.

import { mkdir, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, resolve } from 'node:path';
import { DRUHY, podnikZOsm } from '../src/osm.js';
import { OBLAST } from '../src/places.js';

const koren = resolve(fileURLToPath(new URL('..', import.meta.url)));
const SUROVA = join(koren, 'data-raw');
const DATA = join(koren, 'data');

// Obdélník kolem Česka zarovnaný na síť dlaždic. Přesah přes hranici je
// záměrný: u hranic musí být v datech i cizí hospody, jinak by šipka
// ukazovala na vzdálenější českou.
// Čísla jsou v src/places.js (OBLAST), appka je potřebuje taky.
export const DLAZDICE = 0.2; // stupně, zhruba 22 × 14 km
const KUSU_NA_DELKU = 6;
const KUSU_NA_SIRKU = 3;

const SERVERY = [
  'https://overpass-api.de/api/interpreter',
  'https://lz4.overpass-api.de/api/interpreter',
  'https://z.overpass-api.de/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
];
const POKUSU = 12;
const LIMIT = 240000;

const CASTECNE = process.argv.includes('--castecne');
const ODZADU = process.argv.includes('--odzadu');
const JEN_STAHNOUT = process.argv.includes('--jen-stahnout');
const pockej = (ms) => new Promise((r) => setTimeout(r, ms));
const zaokrouhli = (x, mist) => Number(x.toFixed(mist));

async function stahniKus(nazev, b) {
  const soubor = join(SUROVA, `${nazev}.json`);
  if (existsSync(soubor)) return JSON.parse(await readFile(soubor, 'utf8'));

  const dotaz =
    `[out:json][timeout:180][maxsize:536870912];` +
    `nwr["amenity"~"^(pub|bar|biergarten|restaurant)$"](${b.jih},${b.zapad},${b.sever},${b.vychod});` +
    `out tags center qt;`;

  for (let pokus = 0; pokus < POKUSU; pokus++) {
    const server = SERVERY[pokus % SERVERY.length];
    const rizeni = new AbortController();
    const limit = setTimeout(() => rizeni.abort(), LIMIT);
    try {
      const odpoved = await fetch(server, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'User-Agent': 'pivni-kompas-build/0.1',
        },
        body: 'data=' + encodeURIComponent(dotaz),
        signal: rizeni.signal,
      });
      if (!odpoved.ok) throw new Error(`HTTP ${odpoved.status}`);
      const data = JSON.parse(await odpoved.text());
      if (!Array.isArray(data.elements) || data.remark) {
        throw new Error(`neúplná odpověď: ${String(data.remark || 'bez prvků').slice(0, 80)}`);
      }
      // Nejdřív vedle a pak přejmenovat: souběžný běh nikdy neuvidí půlku souboru.
      await writeFile(`${soubor}.${process.pid}.tmp`, JSON.stringify(data));
      await rename(`${soubor}.${process.pid}.tmp`, soubor);
      console.log(`  ${nazev}: ${data.elements.length} prvků (${new URL(server).host})`);
      return data;
    } catch (e) {
      console.log(`  ${nazev}: pokus ${pokus + 1} selhal (${new URL(server).host}: ${e.message})`);
      await pockej(Math.min(60000, 5000 * (pokus + 1)));
    } finally {
      clearTimeout(limit);
    }
  }
  throw new Error(`Kus ${nazev} se nepodařilo stáhnout.`);
}

function podnik(prvek) {
  const p = podnikZOsm(prvek);
  if (!p) return null;
  return {
    ...p,
    lat: zaokrouhli(p.lat, 5),
    lon: zaokrouhli(p.lon, 5),
    druh: DRUHY.indexOf(p.druh),
    nazev: p.nazev.slice(0, 80),
    hodiny: p.hodiny.slice(0, 160),
    pivo: p.pivo.slice(0, 80),
  };
}

export const klicDlazdice = (lat, lon) =>
  `${Math.floor((lat - OBLAST.jih) / DLAZDICE + 1e-9)}_${Math.floor((lon - OBLAST.zapad) / DLAZDICE + 1e-9)}`;

async function hlavni() {
  await mkdir(SUROVA, { recursive: true });

  const krokDelky = (OBLAST.vychod - OBLAST.zapad) / KUSU_NA_DELKU;
  const krokSirky = (OBLAST.sever - OBLAST.jih) / KUSU_NA_SIRKU;
  const podniky = new Map();

  const kusy = [];
  for (let y = 0; y < KUSU_NA_SIRKU; y++) {
    for (let x = 0; x < KUSU_NA_DELKU; x++) {
      kusy.push({
        nazev: `kus-${y}-${x}`,
        jih: zaokrouhli(OBLAST.jih + y * krokSirky, 4),
        sever: zaokrouhli(OBLAST.jih + (y + 1) * krokSirky, 4),
        zapad: zaokrouhli(OBLAST.zapad + x * krokDelky, 4),
        vychod: zaokrouhli(OBLAST.zapad + (x + 1) * krokDelky, 4),
      });
    }
  }
  if (ODZADU) kusy.reverse();

  let chybi = 0;
  console.log('Stahuju kusy mapy:');
  for (const kus of kusy) {
    if (CASTECNE && !existsSync(join(SUROVA, `${kus.nazev}.json`))) {
      chybi++;
      continue;
    }
    const data = await stahniKus(kus.nazev, kus);
    for (const prvek of data.elements) {
      const p = podnik(prvek);
      if (!p) continue;
      if (p.lat < OBLAST.jih || p.lat >= OBLAST.sever || p.lon < OBLAST.zapad || p.lon >= OBLAST.vychod) continue;
      podniky.set(p.id, p);
    }
  }
  if (JEN_STAHNOUT) {
    console.log('Staženo, dlaždice nestavím.');
    return;
  }

  // Dlaždice zvlášť pro hospody, bary a zahrádky (h) a zvlášť pro restaurace (r):
  // restaurace jsou větší polovina dat a většina lidí je nezapne.
  const dlazdice = new Map();
  for (const p of podniky.values()) {
    const klic = `${p.druh === 3 ? 'r' : 'h'}_${klicDlazdice(p.lat, p.lon)}`;
    if (!dlazdice.has(klic)) dlazdice.set(klic, []);
    // Pořadí polí čte src/places.js (funkce zDlazdice).
    dlazdice.get(klic).push([p.id, p.lat, p.lon, p.druh, p.nazev, p.hodiny, p.pivo, p.jidlo ? 1 : 0]);
  }

  if (existsSync(DATA)) {
    for (const soubor of await readdir(DATA)) {
      if (/^[hr]_\d+_\d+\.json$/.test(soubor) || soubor === 'index.json') await rm(join(DATA, soubor));
    }
  }
  await mkdir(DATA, { recursive: true });

  let bajtu = 0;
  for (const [klic, radky] of dlazdice) {
    radky.sort((a, b) => (a[0] < b[0] ? -1 : 1));
    const text = JSON.stringify(radky);
    bajtu += Buffer.byteLength(text);
    await writeFile(join(DATA, `${klic}.json`), text);
  }

  const index = {
    verze: 1,
    stazeno: new Date().toISOString().slice(0, 10),
    oblast: OBLAST,
    dlazdice: DLAZDICE,
    soubory: [...dlazdice.keys()].sort(),
    podniku: podniky.size,
    ...(chybi ? { castecne: true } : {}),
  };
  await writeFile(join(DATA, 'index.json'), JSON.stringify(index));

  const vsechny = [...podniky.values()];
  const poDruzich = DRUHY.map((d, i) => `${d} ${vsechny.filter((p) => p.druh === i).length}`);
  const sJidlem = vsechny.filter((p) => p.druh !== 3 && p.jidlo).length;
  console.log(`Hotovo: ${podniky.size} podniků (${poDruzich.join(', ')}),`);
  console.log(`mimo restaurace s jídlem: ${sJidlem},`);
  console.log(`${dlazdice.size} dlaždic, ${(bajtu / 1e6).toFixed(1)} MB.`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  hlavni().catch((e) => {
    console.error(e.message);
    process.exit(1);
  });
}
