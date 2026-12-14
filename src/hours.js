// Otevírací doba z OpenStreetMap (značka opening_hours), jen běžné tvary:
//   „Mo-Fr 11:00-23:00; Sa,Su 12:00-24:00", „24/7", „Mo off", „16:00-02:00".
// Co parser nepozná (měsíce, týdny, východ slunce, komentáře), vrátí jako „nevím".
// Pravidla pro svátky (PH, SH) přeskakuje, o svátcích tedy může údaj nesedět.

import { t } from './i18n.js';

const DNY = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa']; // pořadí jako Date.getDay()
const TOKEN = /\s*(24\/7|Mo|Tu|We|Th|Fr|Sa|Su|PH|SH|off|closed|\d{1,2}:\d{2}|[-,+;])/y;

function tokeny(text) {
  const out = [];
  TOKEN.lastIndex = 0;
  let pozice = 0;
  while (pozice < text.length) {
    TOKEN.lastIndex = pozice;
    const m = TOKEN.exec(text);
    if (!m) {
      if (text.slice(pozice).trim() === '') break;
      return null;
    }
    out.push(m[1]);
    pozice = TOKEN.lastIndex;
  }
  return out;
}

const jeDen = (t) => DNY.includes(t);
const jeSvatek = (t) => t === 'PH' || t === 'SH';
const jeCas = (t) => typeof t === 'string' && /^\d{1,2}:\d{2}$/.test(t);

function minuty(t) {
  const [h, m] = t.split(':').map(Number);
  if (h > 24 || m > 59) return null;
  return h * 60 + m;
}

/**
 * Vrátí pole sedmi dnů (index jako Date.getDay()), v každém seznam úseků
 * [od, do] v minutách. Konec přes půlnoc je větší než 1440. Když text
 * nejde přečíst, vrátí null.
 */
const prectene = new Map();

export function rozvrh(text) {
  if (typeof text !== 'string') return null;
  if (!prectene.has(text)) prectene.set(text, prectiRozvrh(text));
  return prectene.get(text);
}

function prectiRozvrh(text) {
  const t = tokeny(text.trim());
  if (!t || t.length === 0) return null;

  const tyden = Array(7).fill(null);
  let i = 0;
  let pridat = false; // pravidlo za čárkou doplňuje, za středníkem přepisuje

  while (i < t.length) {
    const dny = new Set();
    let bylDen = false;

    while (jeDen(t[i]) || jeSvatek(t[i])) {
      bylDen = true;
      if (jeSvatek(t[i])) {
        i++;
      } else {
        const od = DNY.indexOf(t[i]);
        i++;
        if (t[i] === '-' && jeDen(t[i + 1])) {
          const po = DNY.indexOf(t[i + 1]);
          i += 2;
          for (let d = od; ; d = (d + 1) % 7) {
            dny.add(d);
            if (d === po) break;
          }
        } else {
          dny.add(od);
        }
      }
      if (t[i] === ',' && (jeDen(t[i + 1]) || jeSvatek(t[i + 1]))) i++;
      else break;
    }
    if (!bylDen) for (let d = 0; d < 7; d++) dny.add(d);

    let useky = [];
    if (t[i] === 'off' || t[i] === 'closed') {
      i++;
    } else if (t[i] === '24/7') {
      useky = [[0, 1440]];
      i++;
    } else {
      for (;;) {
        if (!jeCas(t[i])) return null;
        const od = minuty(t[i]);
        if (od === null) return null;
        i++;
        let po;
        if (t[i] === '-' && jeCas(t[i + 1])) {
          po = minuty(t[i + 1]);
          if (po === null) return null;
          if (po <= od) po += 1440;
          i += 2;
        } else if (t[i] === '+') {
          po = 1440; // „od 17:00 dokud jsou hosté": počítáme do půlnoci
          i++;
        } else {
          return null;
        }
        useky.push([od, po]);
        if (t[i] === ',' && jeCas(t[i + 1])) i++;
        else break;
      }
    }

    for (const d of dny) {
      if (pridat && tyden[d]) tyden[d] = tyden[d].concat(useky);
      else tyden[d] = useky.slice();
    }

    if (i >= t.length) break;
    if (t[i] === ';') pridat = false;
    else if (t[i] === ',') pridat = true;
    else return null;
    i++;
  }

  return tyden.some((d) => d !== null) ? tyden : null;
}

const hhmm = (m) => {
  const v = ((m % 1440) + 1440) % 1440;
  return `${Math.floor(v / 60)}:${String(v % 60).padStart(2, '0')}`;
};

/**
 * Stav podniku v daný okamžik.
 * @returns {{stav:'otevreno'|'zavreno'|'nevim', do?:string, od?:string, zitra?:boolean, nonstop?:boolean}}
 */
export function stavOtevreni(text, kdy = new Date()) {
  const tyden = rozvrh(text);
  if (!tyden) return { stav: 'nevim' };

  const den = kdy.getDay();
  const ted = kdy.getHours() * 60 + kdy.getMinutes();
  const dnes = tyden[den] || [];
  const vcera = tyden[(den + 6) % 7] || [];
  const zitra = tyden[(den + 1) % 7] || [];

  if (tyden.every((d) => d && d.some(([od, po]) => od === 0 && po >= 1440))) {
    return { stav: 'otevreno', nonstop: true };
  }
  for (const [, po] of vcera) {
    if (po > 1440 && ted < po - 1440) return { stav: 'otevreno', do: hhmm(po) };
  }
  for (const [od, po] of dnes) {
    if (ted >= od && ted < po) return { stav: 'otevreno', do: hhmm(po) };
  }
  const pozdeji = dnes.map(([od]) => od).filter((od) => od > ted).sort((a, b) => a - b);
  if (pozdeji.length) return { stav: 'zavreno', od: hhmm(pozdeji[0]) };
  const rano = zitra.map(([od]) => od).sort((a, b) => a - b);
  if (rano.length) return { stav: 'zavreno', od: hhmm(rano[0]), zitra: true };
  return { stav: 'zavreno' };
}

/** Stav jednou větou pro displej, v jazyce appky. */
export function stavSlovy(s) {
  const cas = (c) => (c === '0:00' ? t('pulnoc') : c);
  if (s.stav === 'nevim') return t('hodinyNevim');
  if (s.stav === 'otevreno') return s.nonstop ? t('nonstop') : t('otevrenoDo', cas(s.do));
  if (!s.od) return t('zavreno');
  return s.zitra ? t('oteviraZitra', cas(s.od)) : t('otevira', cas(s.od));
}
