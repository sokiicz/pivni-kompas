// Spuštění: node --test
import test from 'node:test';
import assert from 'node:assert/strict';
import { stavOtevreni, stavSlovy, rozvrh } from '../src/hours.js';
import {
  vzdalenost,
  azimut,
  rozdilUhlu,
  formatVzdalenosti,
  svetovaStrana,
  smerSlovy,
  stredSite,
  REZERVA_SITE,
} from '../src/geo.js';
import { t, nastavJazyk, klice } from '../src/i18n.js';
import { jeTuJidlo, podnikZOsm } from '../src/osm.js';
import { nactiPodniky, OBLAST } from '../src/places.js';
import { readFileSync } from 'node:fs';
import { kurzZNatoceni } from '../src/compass.js';

// 14. 12. 2026 je pondělí.
const po = (h, m = 0) => new Date(2026, 11, 14, h, m);
const so = (h, m = 0) => new Date(2026, 11, 19, h, m);
const ne = (h, m = 0) => new Date(2026, 11, 20, h, m);

test('běžná otevírací doba', () => {
  const oh = 'Mo-Fr 11:00-23:00; Sa,Su 12:00-24:00';
  assert.deepEqual(stavOtevreni(oh, po(12)), { stav: 'otevreno', do: '23:00' });
  assert.deepEqual(stavOtevreni(oh, po(10)), { stav: 'zavreno', od: '11:00' });
  assert.deepEqual(stavOtevreni(oh, po(23, 30)), { stav: 'zavreno', od: '11:00', zitra: true });
  assert.deepEqual(stavOtevreni(oh, so(13)), { stav: 'otevreno', do: '0:00' });
  assert.equal(stavSlovy(stavOtevreni(oh, so(13))), 'otevřeno do půlnoci');
});

test('zavíračka po půlnoci platí i druhý den ráno', () => {
  const oh = 'Fr,Sa 18:00-02:00';
  assert.deepEqual(stavOtevreni(oh, ne(1)), { stav: 'otevreno', do: '2:00' });
  assert.equal(stavOtevreni(oh, ne(3)).stav, 'zavreno');
  assert.equal(stavOtevreni(oh, so(19)).stav, 'otevreno');
});

test('nonstop, zavírací den a polední pauza', () => {
  assert.deepEqual(stavOtevreni('24/7', po(4)), { stav: 'otevreno', nonstop: true });
  assert.equal(stavOtevreni('Mo-Su 10:00-22:00; Mo off', po(12)).stav, 'zavreno');
  const pauza = 'Mo-Fr 11:00-14:00,17:00-22:00';
  assert.deepEqual(stavOtevreni(pauza, po(15)), { stav: 'zavreno', od: '17:00' });
  assert.deepEqual(stavOtevreni(pauza, po(18)), { stav: 'otevreno', do: '22:00' });
});

test('pozdější pravidlo přepisuje, pravidlo za čárkou doplňuje', () => {
  assert.equal(stavOtevreni('Mo-Su 11:00-23:00; Mo 16:00-23:00', po(12)).stav, 'zavreno');
  assert.equal(stavOtevreni('Mo-Fr 11:00-14:00, Mo 17:00-22:00', po(18)).stav, 'otevreno');
  assert.equal(stavOtevreni('Mo-Fr 11:00-14:00, Mo 17:00-22:00', po(12)).stav, 'otevreno');
});

test('bez dnů platí pro celý týden, svátky se přeskakují', () => {
  assert.equal(stavOtevreni('10:00-22:00', ne(12)).stav, 'otevreno');
  assert.equal(stavOtevreni('Mo-Su 10:00-22:00; PH off', po(12)).stav, 'otevreno');
  assert.equal(stavOtevreni('Sa,Su,PH 12:00-20:00', ne(13)).stav, 'otevreno');
  assert.equal(stavOtevreni('Fr-Mo 15:00-23:00', po(16)).stav, 'otevreno');
});

test('co parser nezná, je „nevím"', () => {
  for (const oh of ['', 'Apr-Oct: Mo-Su 10:00-22:00', 'sunrise-sunset', 'Mo-Fr 11:00-23:00 "jen v létě"', 'PH off', 'Mo-Fr', '25:00-26:00', undefined]) {
    assert.equal(stavOtevreni(oh, po(12)).stav, 'nevim', String(oh));
  }
  assert.equal(rozvrh('nesmysl'), null);
});

test('vzdálenost a azimut', () => {
  const staromak = { lat: 50.0875, lon: 14.4213 };
  const hrad = { lat: 50.0909, lon: 14.4005 };
  const m = vzdalenost(staromak, hrad);
  assert.ok(m > 1450 && m < 1600, `vzdálenost ${m}`);
  const a = azimut(staromak, hrad);
  assert.ok(a > 280 && a < 290, `azimut ${a}`);
  assert.ok(Math.abs(azimut(staromak, { lat: 50.1, lon: 14.4213 })) < 0.01);
  assert.ok(Math.abs(azimut(staromak, { lat: 50.0875, lon: 14.5 }) - 90) < 0.1);
});

test('úhly a slova', () => {
  assert.equal(rozdilUhlu(10, 350), 20);
  assert.equal(rozdilUhlu(350, 10), -20);
  assert.equal(smerSlovy(0), 'Rovně');
  assert.equal(smerSlovy(40), 'Mírně vpravo');
  assert.equal(smerSlovy(-90), 'Vlevo');
  assert.equal(smerSlovy(-140), 'Ostře vlevo');
  assert.equal(smerSlovy(170), 'Za tebou');
  assert.equal(svetovaStrana(0), 'Na sever');
  assert.equal(svetovaStrana(350), 'Na sever');
  assert.equal(svetovaStrana(225), 'Na jihozápad');
  assert.equal(formatVzdalenosti(12), '10 m');
  assert.equal(formatVzdalenosti(344), '340 m');
  assert.equal(formatVzdalenosti(1240), '1,2 km');
  assert.equal(formatVzdalenosti(12400), '12 km');
});

test('zaokrouhlená poloha nikdy neuteče dál, než pokrývá rezerva dotazu', () => {
  for (const p of [{ lat: 50.0875, lon: 14.4213 }, { lat: 49.1951, lon: 16.6068 }, { lat: 48.5524, lon: 14.6276 }, { lat: 51.0499, lon: 14.3149 }]) {
    const stred = stredSite(p);
    assert.ok(vzdalenost(p, stred) < REZERVA_SITE, JSON.stringify(p));
    assert.notDeepEqual(stred, p);
  }
});

test('angličtina: stejné klíče jako čeština a přeložené věty', () => {
  assert.deepEqual(klice('en').sort(), klice('cs').sort());
  for (const k of klice('cs')) {
    nastavJazyk('cs');
    const cesky = t(k, 3, 25);
    nastavJazyk('en');
    assert.equal(typeof t(k, 3, 25), typeof cesky, k);
  }
  try {
    nastavJazyk('en');
    assert.equal(formatVzdalenosti(1240), '1.2 km');
    assert.equal(smerSlovy(40), 'Slightly right');
    assert.equal(svetovaStrana(225), 'South-west');
    assert.equal(stavSlovy(stavOtevreni('Mo-Fr 11:00-24:00', po(12))), 'open until midnight');
    assert.equal(stavSlovy(stavOtevreni('Mo-Fr 11:00-23:00', po(10))), 'closed, opens at 11:00');
    assert.equal(t('poradiZ', 2, 9), '2nd nearest of 9');
    assert.equal(t('poradiZ', 3, 9), '3rd nearest of 9');
    assert.equal(t('poradiZ', 11, 30), '11th nearest of 30');
    assert.equal(t('poradiZ', 21, 30), '21st nearest of 30');
  } finally {
    nastavJazyk('cs');
  }
  assert.equal(t('poradiZ', 3, 9), '3. nejbližší z 9');
});

test('jídlo podle značek z mapy', () => {
  assert.equal(jeTuJidlo({ amenity: 'restaurant' }), true);
  assert.equal(jeTuJidlo({ amenity: 'pub' }), false);
  assert.equal(jeTuJidlo({ amenity: 'pub', food: 'yes' }), true);
  assert.equal(jeTuJidlo({ amenity: 'pub', cuisine: 'regional' }), true);
  assert.equal(jeTuJidlo({ amenity: 'pub', cuisine: 'czech', food: 'no' }), false);
  assert.equal(jeTuJidlo({ amenity: 'bar', cuisine: 'coffee_shop;cake' }), false);
  assert.equal(jeTuJidlo({ amenity: 'bar', cuisine: 'coffee_shop;burger' }), true);
  assert.equal(jeTuJidlo({ amenity: 'pub', 'opening_hours:kitchen': '11:00-21:00' }), true);

  const p = podnikZOsm({ type: 'way', id: 7, center: { lat: 50, lon: 14 }, tags: { amenity: 'pub', brewery: 'Kozel;Pilsner Urquell' } });
  assert.deepEqual(p, { id: 'w7', nazev: '', druh: 'pub', lat: 50, lon: 14, hodiny: '', pivo: 'Kozel, Pilsner Urquell', jidlo: false });
  assert.equal(podnikZOsm({ type: 'node', id: 1, lat: 50, lon: 14, tags: { amenity: 'cafe' } }), null);
  assert.equal(podnikZOsm({ type: 'node', id: 1, lat: 50, lon: 14, tags: { amenity: 'pub', access: 'private' } }), null);
});

test('pokrytá oblast v kódu sedí s indexem dlaždic', () => {
  const index = JSON.parse(readFileSync(new URL('../data/index.json', import.meta.url), 'utf8'));
  assert.deepEqual(index.oblast, OBLAST);
});

test('bez indexu dlaždic nejde poloha z pokryté oblasti na cizí server', async () => {
  const volani = [];
  const puvodni = globalThis.fetch;
  // Dlaždice jsou nedostupné, veřejný mapový server by odpověděl.
  globalThis.fetch = async (adresa) => {
    volani.push(String(adresa));
    if (String(adresa).startsWith('data/')) return { ok: false, status: 404 };
    return { ok: true, json: async () => ({ elements: [] }) };
  };
  try {
    const praha = { lat: 50.0875, lon: 14.4213 };
    await assert.rejects(nactiPodniky({ poloha: praha, polomer: 3000, restaurace: false }));
    assert.deepEqual(volani, ['data/index.json']);

    // Totéž u kraje oblasti, kde by se hledaný kruh do dlaždic nevešel.
    volani.length = 0;
    const uKraje = { lat: 48.41, lon: 16.0 };
    await assert.rejects(nactiPodniky({ poloha: uKraje, polomer: 10000, restaurace: true }));
    assert.deepEqual(volani, ['data/index.json']);

    // Mimo oblast se appka veřejného serveru ptá dál, a jen zaokrouhleným bodem.
    volani.length = 0;
    const viden = { lat: 48.2082, lon: 16.3738 };
    assert.deepEqual(await nactiPodniky({ poloha: viden, polomer: 3000, restaurace: false }), []);
    assert.deepEqual(volani.slice(0, 2), ['data/index.json', 'https://overpass-api.de/api/interpreter']);
  } finally {
    globalThis.fetch = puvodni;
  }
});

test('kurz z čidel: ležící telefon ukazuje stejně při náklonu k sobě i od sebe', () => {
  const blizko = (a, b) => Math.abs(((a - b + 540) % 360) - 180) < 0.5;
  // Alfa roste proti směru hodinových ručiček: alfa 90 znamená horní hranou na západ.
  for (const beta of [-40, -5, 0, 5, 30, 55]) {
    assert.ok(blizko(kurzZNatoceni(90, beta, 0), 270), `beta ${beta}`);
    assert.ok(blizko(kurzZNatoceni(0, beta, 0), 0), `sever, beta ${beta}`);
    assert.ok(blizko(kurzZNatoceni(315, beta, 0), 45), `severovýchod, beta ${beta}`);
  }
  // Náklon do strany směr horní hrany nemění.
  assert.ok(blizko(kurzZNatoceni(200, 0, 35), 160));
  assert.ok(blizko(kurzZNatoceni(200, 0, -35), 160));
  // Telefon stojí svisle: platí, kam míří jeho záda.
  assert.ok(blizko(kurzZNatoceni(0, 90, 0), 0));
  assert.ok(blizko(kurzZNatoceni(90, 85, 0), 270));
  // Na přechodu mezi ležícím a stojícím telefonem kurz neskáče.
  assert.ok(blizko(kurzZNatoceni(120, 59, 0), kurzZNatoceni(120, 61, 0)));
  // Obraz otočený na šířku: nahoře je bok telefonu.
  assert.ok(blizko(kurzZNatoceni(0, 0, 0, 90), 90));
  assert.ok(blizko(kurzZNatoceni(0, 0, 0, 270), 270));
});
