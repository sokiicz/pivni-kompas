// Výpočty na kouli: vzdálenost, směr a jejich popis slovy.

import { t } from './i18n.js';

const POLOMER_ZEME = 6371000;
const RAD = Math.PI / 180;

/** Vzdálenost dvou bodů v metrech (haversine). */
export function vzdalenost(a, b) {
  const dLat = (b.lat - a.lat) * RAD;
  const dLon = (b.lon - a.lon) * RAD;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(a.lat * RAD) * Math.cos(b.lat * RAD) * Math.sin(dLon / 2) ** 2;
  return 2 * POLOMER_ZEME * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Počáteční azimut z bodu a do bodu b, 0 až 360 stupňů, 0 je sever. */
export function azimut(a, b) {
  const lat1 = a.lat * RAD;
  const lat2 = b.lat * RAD;
  const dLon = (b.lon - a.lon) * RAD;
  const y = Math.sin(dLon) * Math.cos(lat2);
  const x =
    Math.cos(lat1) * Math.sin(lat2) -
    Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLon);
  return (Math.atan2(y, x) / RAD + 360) % 360;
}

/** Nejkratší rozdíl dvou úhlů, výsledek v rozsahu -180 až 180. */
export function rozdilUhlu(cil, odkud) {
  return ((((cil - odkud) % 360) + 540) % 360) - 180;
}

/** „340 m", „1,2 km" (anglicky „1.2 km"), „12 km". */
export function formatVzdalenosti(m) {
  if (m < 100) return `${Math.max(5, Math.round(m / 5) * 5)} m`;
  if (m < 1000) return `${Math.round(m / 10) * 10} m`;
  if (m < 10000) return `${(m / 1000).toFixed(1).replace('.', t('carka'))} km`;
  return `${Math.round(m / 1000)} km`;
}

/** Azimut slovy („Na severozápad"), pro telefon bez kompasu. */
export function svetovaStrana(stupne) {
  return t('strany')[Math.round((((stupne % 360) + 360) % 360) / 45) % 8];
}

/** Směr vůči tomu, kam míří telefon. Vstup je rozdíl v rozsahu -180 až 180. */
export function smerSlovy(rozdil) {
  const a = Math.abs(rozdil);
  if (a <= 15) return t('rovne');
  if (a >= 150) return t('zaTebou');
  const vpravo = rozdil > 0;
  if (a <= 60) return t(vpravo ? 'mirneVpravo' : 'mirneVlevo');
  if (a <= 120) return t(vpravo ? 'vpravo' : 'vlevo');
  return t(vpravo ? 'ostreVpravo' : 'ostreVlevo');
}

// Mapovému serveru neposíláme přesnou polohu, jen střed čtverce sítě.
// Krok 0,005 stupně je v Česku zhruba 550 m na výšku a 360 m na šířku.
export const KROK_SITE = 0.005;
// O kolik metrů zvětšit dotaz, aby pokryl celý okruh kolem skutečné polohy.
export const REZERVA_SITE = 400;

export function stredSite(poloha) {
  const zaokrouhli = (x) => Number((Math.round(x / KROK_SITE) * KROK_SITE).toFixed(3));
  return { lat: zaokrouhli(poloha.lat), lon: zaokrouhli(poloha.lon) };
}
