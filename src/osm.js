// Převod prvku z OpenStreetMap na podnik. Používá ho appka (živý dotaz v cizině)
// i tools/obnov-data.mjs (stavba dlaždic), aby obě cesty dávaly totéž.

export const DRUHY = ['pub', 'bar', 'biergarten', 'restaurant'];

// Hodnoty cuisine, které neznamenají, že se tu člověk nají.
const JEN_PITI_A_SLADKE = new Set([
  'coffee_shop', 'tea', 'bubble_tea', 'beer', 'wine', 'cocktail', 'cocktails',
  'juice', 'drinks', 'ice_cream', 'cake', 'dessert',
]);

/**
 * Dá se tu podle mapy najíst? U restaurací ano. U hospod a barů jen tehdy,
 * když to někdo do mapy zapsal, což je zhruba u jedné z pětadvaceti.
 */
export function jeTuJidlo(tagy) {
  if (tagy.food === 'no') return false;
  if (tagy.amenity === 'restaurant') return true;
  if (tagy.food) return true;
  if (tagy['opening_hours:kitchen'] || tagy.kitchen_hours) return true;
  if (typeof tagy.cuisine === 'string') {
    return tagy.cuisine
      .split(';')
      .map((v) => v.trim().toLowerCase())
      .some((v) => v && !JEN_PITI_A_SLADKE.has(v));
  }
  return false;
}

/** @returns {{id,nazev,druh,lat,lon,hodiny,pivo,jidlo}|null} */
export function podnikZOsm(prvek) {
  const tagy = prvek.tags || {};
  const lat = prvek.lat ?? prvek.center?.lat;
  const lon = prvek.lon ?? prvek.center?.lon;
  const druh = tagy.amenity;
  if (typeof lat !== 'number' || typeof lon !== 'number' || !DRUHY.includes(druh)) return null;
  if (tagy.access === 'private' || tagy.access === 'no') return null;
  const pivo =
    typeof tagy.brewery === 'string' && !/^(yes|no|various)$/i.test(tagy.brewery.trim())
      ? tagy.brewery.split(';').map((s) => s.trim()).filter(Boolean).join(', ')
      : '';
  return {
    id: `${String(prvek.type)[0]}${prvek.id}`,
    nazev: (tagy.name || '').trim(), // prázdný název doplní appka slovy v jazyce uživatele
    druh,
    lat,
    lon,
    hodiny: (tagy.opening_hours || '').trim(),
    pivo,
    jidlo: jeTuJidlo(tagy),
  };
}
