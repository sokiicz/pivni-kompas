// Podniky z OpenStreetMap. Dva zdroje:
//
// 1. Dlaždice v data/ (Česko a pás za hranicí), které staví tools/obnov-data.mjs.
//    Jsou rychlé a přesná poloha kvůli nim neopouští telefon. Hostitel stránky
//    vidí jen to, které dlaždice si telefon vyžádal.
// 2. Veřejné servery Overpass pro zbytek světa. Bývají přetížené (odpověď
//    za 20 s nebo chyba 502), proto: víc serverů závodí, každý má časový
//    limit, dostávají jen zaokrouhlenou polohu a výsledek se pamatuje
//    v telefonu, aby se stejné okolí neptalo znovu.

import { stredSite, REZERVA_SITE } from './geo.js';
import { DRUHY, podnikZOsm } from './osm.js';

const SERVERY = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
];
const LIMIT_SERVERU = 30000; // tak dlouho čekáme na jeden server
const NAHRADNIK_PO = 5000; // po téhle době se k závodu přidá další server
const KOLA = 2;

const KLIC_ULOZISTE = 'pivni-kompas:okoli';
const PLATNOST = 7 * 24 * 3600 * 1000;
const ULOZENYCH = 4;

function dotaz({ lat, lon, polomer, restaurace }) {
  const druhy = restaurace ? 'pub|bar|biergarten|restaurant' : 'pub|bar|biergarten';
  return (
    `[out:json][timeout:25];` +
    `nwr["amenity"~"^(${druhy})$"](around:${polomer},${lat},${lon});` +
    `out tags center qt;`
  );
}

/* ---------- paměť v telefonu ---------- */

const pamet = new Map();

function ctiUloziste() {
  try {
    const data = JSON.parse(localStorage.getItem(KLIC_ULOZISTE) || '[]');
    return Array.isArray(data) ? data.filter((z) => z && Date.now() - z.kdy < PLATNOST) : [];
  } catch {
    return [];
  }
}

function zUloziste(klic) {
  const zaznam = ctiUloziste().find((z) => z.klic === klic);
  return zaznam && Array.isArray(zaznam.podniky) ? zaznam.podniky : null;
}

function doUloziste(klic, podniky) {
  const zaznamy = [{ klic, kdy: Date.now(), podniky }]
    .concat(ctiUloziste().filter((z) => z.klic !== klic))
    .slice(0, ULOZENYCH);
  // Když se nevejdou všechny, zkusíme méně. Bez úložiště appka funguje dál.
  while (zaznamy.length) {
    try {
      localStorage.setItem(KLIC_ULOZISTE, JSON.stringify(zaznamy));
      return;
    } catch {
      zaznamy.pop();
    }
  }
}

/* ---------- síť ---------- */

async function zkusServer(server, telo, signal) {
  const odpoved = await fetch(server, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: telo,
    signal,
  });
  if (!odpoved.ok) throw new Error(`Mapový server odpověděl ${odpoved.status}`);
  const data = await odpoved.json(); // chybová stránka místo dat tady spadne
  // Při přetížení umí Overpass vrátit 200 s poznámkou a neúplnými daty.
  if (!Array.isArray(data.elements) || data.remark) {
    throw new Error('Mapový server nestihl odpovědět');
  }
  return data.elements.map(podnikZOsm).filter(Boolean);
}

// Servery startují postupně. Vyhrává první, který vrátí data.
function zavod(telo) {
  return new Promise((resolve, reject) => {
    const rizeni = SERVERY.map(() => new AbortController());
    const casovace = [];
    let dalsi = 0;
    let bezi = 0;
    let hotovo = false;

    const uklid = () => {
      hotovo = true;
      casovace.forEach(clearTimeout);
      rizeni.forEach((r) => r.abort());
    };

    const spust = () => {
      if (hotovo || dalsi >= SERVERY.length) return;
      const i = dalsi++;
      bezi++;
      casovace.push(setTimeout(() => rizeni[i].abort(), LIMIT_SERVERU));
      casovace.push(setTimeout(spust, NAHRADNIK_PO));
      zkusServer(SERVERY[i], telo, rizeni[i].signal).then(
        (podniky) => {
          if (hotovo) return;
          uklid();
          resolve(podniky);
        },
        (chyba) => {
          bezi--;
          if (hotovo) return;
          if (dalsi < SERVERY.length) spust();
          else if (bezi === 0) {
            uklid();
            reject(chyba);
          }
        },
      );
    };
    spust();
  });
}

const pockej = (ms) => new Promise((r) => setTimeout(r, ms));

async function zeServeru({ lat, lon, polomer, restaurace }) {
  const klic = `${lat},${lon},${polomer},${restaurace ? 1 : 0}`;
  if (pamet.has(klic)) return pamet.get(klic);
  const ulozene = zUloziste(klic);
  if (ulozene) {
    pamet.set(klic, ulozene);
    return ulozene;
  }

  const telo = 'data=' + encodeURIComponent(dotaz({ lat, lon, polomer, restaurace }));
  let chyba;
  for (let kolo = 0; kolo < KOLA; kolo++) {
    if (kolo) await pockej(3000);
    try {
      const podniky = await zavod(telo);
      pamet.set(klic, podniky);
      doUloziste(klic, podniky);
      return podniky;
    } catch (e) {
      chyba = e;
    }
  }
  throw chyba;
}

/* ---------- dlaždice ---------- */

const METRU_NA_STUPEN = 111320;

// Oblast, kterou dlaždice pokrývají. Stejná čísla jsou v data/index.json
// (hlídá to test). Tady jsou napevno, aby appka poznala pokrytou oblast
// i tehdy, když se index nenačte.
export const OBLAST = { jih: 48.4, sever: 51.4, zapad: 11.8, vychod: 19.2 };

const jeVOblasti = ({ lat, lon }) =>
  lat >= OBLAST.jih && lat < OBLAST.sever && lon >= OBLAST.zapad && lon < OBLAST.vychod;
let index = null;
const dlazdice = new Map();

function nactiIndex() {
  index ??= fetch('data/index.json')
    .then((r) => (r.ok ? r.json() : null))
    .then((data) => (data && data.verze === 1 ? { ...data, soubory: new Set(data.soubory) } : null))
    .catch(() => null)
    .then((data) => {
      if (!data) index = null; // příště zkusit znovu
      return data;
    });
  return index;
}

function nactiDlazdici(klic) {
  if (!dlazdice.has(klic)) {
    const slib = fetch(`data/${klic}.json`)
      .then((r) => {
        if (!r.ok) throw new Error(`Dlaždice ${klic} se nenačetla`);
        return r.json();
      })
      .then((radky) => radky.map(zDlazdice).filter(Boolean));
    slib.catch(() => dlazdice.delete(klic));
    dlazdice.set(klic, slib);
  }
  return dlazdice.get(klic);
}

// Pořadí polí zapisuje tools/obnov-data.mjs.
function zDlazdice([id, lat, lon, cislo, nazev, hodiny, pivo, jidlo]) {
  const druh = DRUHY[cislo];
  if (!druh || typeof lat !== 'number' || typeof lon !== 'number') return null;
  return {
    id: String(id),
    nazev: String(nazev || ''),
    druh,
    lat,
    lon,
    hodiny: String(hodiny || ''),
    pivo: String(pivo || ''),
    jidlo: jidlo === 1 || druh === 'restaurant',
  };
}

async function zDlazdic(data, { lat, lon }, polomer, restaurace) {
  const o = data.oblast;
  const dLat = polomer / METRU_NA_STUPEN;
  const dLon = polomer / (METRU_NA_STUPEN * Math.cos((lat * Math.PI) / 180));
  // Celý hledaný kruh musí ležet v pokryté oblasti, jinak by část okolí chyběla.
  if (lat - dLat < o.jih || lat + dLat >= o.sever || lon - dLon < o.zapad || lon + dLon >= o.vychod) {
    return null;
  }
  const radek = (x) => Math.floor((x - o.jih) / data.dlazdice + 1e-9);
  const sloupec = (x) => Math.floor((x - o.zapad) / data.dlazdice + 1e-9);
  const klice = [];
  for (let r = radek(lat - dLat); r <= radek(lat + dLat); r++) {
    for (let c = sloupec(lon - dLon); c <= sloupec(lon + dLon); c++) {
      for (const sada of restaurace ? ['h', 'r'] : ['h']) {
        const klic = `${sada}_${r}_${c}`;
        if (data.soubory.has(klic)) klice.push(klic);
      }
    }
  }
  return (await Promise.all(klice.map(nactiDlazdici))).flat();
}

/** Kdy byla mapa podniků v dlaždicích naposledy obnovena (RRRR-MM-DD), nebo null. */
export async function datumDat() {
  return (await nactiIndex())?.stazeno ?? null;
}

/**
 * Vrátí všechny podniky v okruhu kolem polohy (a obvykle i něco navíc).
 */
export async function nactiPodniky({ poloha, polomer, restaurace }) {
  const data = await nactiIndex();
  if (data) {
    const mistni = await zDlazdic(data, poloha, polomer, restaurace);
    if (mistni) return mistni;
  } else if (jeVOblasti(poloha)) {
    // Slib z textů appky: z pokryté oblasti poloha na cizí server nejde,
    // ani když dlaždice zrovna nejdou načíst. Radši chyba a „Načíst znovu“.
    throw new Error('Mapa hospod se nenačetla');
  }
  return zeServeru({ ...stredSite(poloha), polomer: polomer + REZERVA_SITE, restaurace });
}
