import {
  vzdalenost,
  azimut,
  rozdilUhlu,
  formatVzdalenosti,
  svetovaStrana,
  smerSlovy,
} from './geo.js';
import { stavOtevreni, stavSlovy } from './hours.js';
import { nactiPodniky, datumDat } from './places.js';
import { t, aktualniJazyk, nastavJazyk, vychoziJazyk } from './i18n.js';
import { zapniKompas, hlaseni } from './compass.js';

const KLIC_FILTRU = 'pivni-kompas:filtry';
const VYCHOZI_FILTRY = {
  pub: true,
  biergarten: true,
  bar: false,
  restaurant: false,
  jidlo: false,
  hideClosed: true,
  hideUnknown: false,
  dosah: 3000,
};
const DRUHY_VE_FILTRU = ['pub', 'biergarten', 'bar', 'restaurant'];
const DOSAHY = [1000, 3000, 10000];
const KROKY = [3000]; // větší okruh se načítá, až když bližší nestačí
const POMALU_PO = 6000; // po téhle době appka přizná, že server nestíhá
const DOST = 5; // tolik podniků stačí, dál se nehledá
const PRESUN = 250; // po kolika metrech chůze se okolí načte znovu
const NA_MISTE = 30;
const V_SEZNAMU = 40;

const $ = (id) => document.getElementById(id);
const klidnyPohyb = window.matchMedia('(prefers-reduced-motion: reduce)');
const jeIos = /iPad|iPhone|iPod/.test(navigator.userAgent);

const s = {
  spusteno: false,
  poloha: null,
  presnost: null,
  chybaPolohy: null,
  spustenoKdy: 0,
  kurz: null,
  kompas: 'ceka',
  pohyb: null, // { kurz, kdy }: směr chůze z GPS, náhrada za kompas
  podniky: [],
  nacteno: null, // { odkud, polomer, restaurace }
  nacitam: false,
  nacitamOd: 0,
  chyba: null,
  videt: [],
  vybrany: null,
  // Dokud se po startu nebo po změně filtrů načítá okolí, cíl se drží nejbližšího.
  odNejblizsiho: true,
  filtry: nactiFiltry(),
};

/* ---------- filtry ---------- */

function nactiFiltry() {
  const f = { ...VYCHOZI_FILTRY };
  try {
    const ulozene = JSON.parse(localStorage.getItem(KLIC_FILTRU) || '{}');
    for (const k of Object.keys(f)) {
      if (k === 'dosah') {
        if (DOSAHY.includes(ulozene.dosah)) f.dosah = ulozene.dosah;
      } else if (typeof ulozene[k] === 'boolean') {
        f[k] = ulozene[k];
      }
    }
  } catch {
    // Poškozené nebo nedostupné úložiště: zůstanou výchozí filtry.
  }
  return f;
}

function ulozFiltry() {
  try {
    localStorage.setItem(KLIC_FILTRU, JSON.stringify(s.filtry));
  } catch {
    // Soukromé okno bez úložiště: filtry platí jen do zavření stránky.
  }
}

// S filtrem na jídlo se restaurace berou vždy: u hospod mapa jídlo skoro neuvádí.
const chceRestaurace = () => s.filtry.restaurant || s.filtry.jidlo;
const jeVybranyDruh = () => s.filtry.jidlo || DRUHY_VE_FILTRU.some((d) => s.filtry[d]);

function projdeFiltrem(p) {
  const f = s.filtry;
  if (f.jidlo) return p.jidlo && (p.druh === 'restaurant' || f[p.druh]);
  return f[p.druh];
}

function zmenFiltry(zmena) {
  Object.assign(s.filtry, zmena);
  ulozFiltry();
  srovnejFormular();
  s.chyba = null;
  s.vybrany = null; // po změně filtrů zase od nejbližšího
  prepocitej();
  vykresli();
  const nacist = potrebaNacist();
  s.odNejblizsiho = s.nacitam || nacist;
  if (nacist) nacti();
}

/* ---------- data ---------- */

function prepocitej() {
  if (!s.poloha || !s.nacteno) {
    s.videt = [];
    s.vybrany = null;
    return;
  }
  const f = s.filtry;
  const ted = new Date();
  // Načtený okruh je kolem místa, kde se hledalo. Po pár krocích je jisté jen menší kolo.
  const pokryto = s.nacteno.polomer - vzdalenost(s.poloha, s.nacteno.odkud);
  const limit = Math.min(pokryto, f.dosah);

  s.videt = s.podniky
    .filter(projdeFiltrem)
    .map((p) => ({ ...p, m: vzdalenost(s.poloha, p), otevreni: stavOtevreni(p.hodiny, ted) }))
    .filter((p) => p.m <= limit)
    .filter((p) => !(f.hideClosed && p.otevreni.stav === 'zavreno'))
    .filter((p) => !(f.hideUnknown && p.otevreni.stav === 'nevim'))
    .sort((a, b) => a.m - b.m);

  // Cíl se sám nemění, dokud ho filtry nevyřadí. Jinak by šipka cestou přeskakovala.
  if (!s.videt.some((p) => p.id === s.vybrany)) s.vybrany = s.videt[0]?.id ?? null;
}

function potrebaNacist() {
  if (!s.poloha || s.nacitam || s.chyba || !jeVybranyDruh()) return false;
  if (!s.nacteno) return true;
  if (chceRestaurace() && !s.nacteno.restaurace) return true;
  if (vzdalenost(s.poloha, s.nacteno.odkud) > PRESUN) return true;
  return s.videt.length < DOST && s.nacteno.polomer < s.filtry.dosah;
}

async function nacti() {
  if (s.nacitam || !s.poloha) return;
  s.nacitam = true;
  s.nacitamOd = Date.now();
  s.chyba = null;
  vykresli();
  const pomalu = setTimeout(vykresli, POMALU_PO + 50);
  try {
    const dosah = s.filtry.dosah;
    const kroky = KROKY.filter((k) => k < dosah).concat(dosah);
    for (const polomer of kroky) {
      const odkud = { ...s.poloha };
      const restaurace = chceRestaurace();
      const podniky = await nactiPodniky({ poloha: odkud, polomer, restaurace });
      s.podniky = podniky;
      s.nacteno = { odkud, polomer, restaurace };
      if (s.odNejblizsiho) s.vybrany = null;
      prepocitej();
      vykresli();
      if (s.videt.length >= DOST || s.filtry.dosah !== dosah) break;
    }
  } catch (e) {
    s.chyba = e;
  }
  clearTimeout(pomalu);
  s.nacitam = false;
  vykresli();
  if (potrebaNacist()) nacti();
  else s.odNejblizsiho = false;
}

/* ---------- poloha a kompas ---------- */

let sledovani = null;
const RYCHLOST_CHUZE = 0.7; // m/s, pomalejší pohyb GPS od stání nerozezná
const POHYB_PLATI = 20000; // ms, po téhle době se směr chůze zahodí

// Směr chůze, když kompas nic nehlásí.
function cerstvyPohyb() {
  return s.pohyb && Date.now() - s.pohyb.kdy < POHYB_PLATI ? s.pohyb.kurz : null;
}

function kurzZPohybu() {
  return s.kurz === null ? cerstvyPohyb() : null;
}

function sledujPolohu() {
  if (!('geolocation' in navigator)) {
    s.chybaPolohy = 'chybi';
    vykresli();
    return;
  }
  if (sledovani !== null) navigator.geolocation.clearWatch(sledovani);
  s.chybaPolohy = null;
  sledovani = navigator.geolocation.watchPosition(
    (p) => {
      const c = p.coords;
      // Směr chůze dává GPS jen za pohybu. Stojícímu telefonu se nevěří.
      if (typeof c.heading === 'number' && !Number.isNaN(c.heading) && c.speed >= RYCHLOST_CHUZE) {
        s.pohyb = { kurz: c.heading, kdy: Date.now() };
      }
      novaPoloha({ lat: c.latitude, lon: c.longitude }, c.accuracy);
    },
    (e) => {
      // Výpadek signálu po cestě nevadí, šipka počítá s poslední známou polohou.
      if (e.code === e.PERMISSION_DENIED) s.chybaPolohy = 'zamitnuto';
      else if (!s.poloha) s.chybaPolohy = 'nenalezeno';
      vykresli();
    },
    { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 },
  );
}

function novaPoloha(poloha, presnost) {
  s.chybaPolohy = null;
  s.poloha = poloha;
  s.presnost = presnost;
  prepocitej();
  vykresli();
  if (potrebaNacist()) nacti();
}

async function zamekDispleje() {
  try {
    await navigator.wakeLock?.request('screen');
  } catch {
    // Úsporný režim nebo starší prohlížeč: displej prostě zhasne jako obvykle.
  }
}

// Zkušební režim bez čidel: index.html#demo=50.0875,14.4213,30 (šířka, délka, kurz).
function demo() {
  const m = /^#demo=(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)(?:,(-?\d+(?:\.\d+)?))?$/.exec(location.hash);
  if (!m) return null;
  return { lat: Number(m[1]), lon: Number(m[2]), kurz: m[3] === undefined ? null : Number(m[3]) };
}

function spust() {
  if (s.spusteno) return;
  s.spusteno = true;
  s.spustenoKdy = Date.now();
  vykresli();
  requestAnimationFrame(krok);

  const zkouska = demo();
  if (zkouska) {
    s.kompas = zkouska.kurz === null ? 'chybi' : 'ok';
    s.kurz = zkouska.kurz;
    novaPoloha({ lat: zkouska.lat, lon: zkouska.lon }, 10);
    return;
  }

  // Kompas první: iPhone se na povolení zeptá jen přímo z ťuknutí.
  zapniKompas((kurz) => {
    const prvni = s.kurz === null;
    s.kurz = kurz;
    if (prvni) vykresli();
  }).then((vysledek) => {
    s.kompas = vysledek;
    vykresli();
  });
  sledujPolohu();
  zamekDispleje();
}

/* ---------- jazyk ---------- */

function prelozStranku() {
  const jazyk = aktualniJazyk();
  document.documentElement.lang = jazyk;
  document.title = t('titulek');
  document.querySelector('meta[name="description"]')?.setAttribute('content', t('popisStranky'));
  for (const el of document.querySelectorAll('[data-t]')) el.textContent = t(el.dataset.t);
  for (const el of document.querySelectorAll('[data-t-aria]')) {
    el.setAttribute('aria-label', t(el.dataset.tAria));
  }
  // Tlačítko nabízí ten druhý jazyk a je popsané v něm.
  const druhy = jazyk === 'cs' ? 'en' : 'cs';
  $('btn-jazyk').lang = druhy;
  $('jazyk-text').textContent = t('jinyJazyk');
  for (const vlajka of document.querySelectorAll('.vlajka')) {
    vlajka.toggleAttribute('hidden', vlajka.dataset.vlajka !== druhy);
  }
}

function prepniJazyk() {
  nastavJazyk(aktualniJazyk() === 'cs' ? 'en' : 'cs', true);
  prelozStranku();
  posledniSmer = null; // směr slovy se přepíše v dalším snímku
  vykresli();
}

/* ---------- vykreslení ---------- */

const cil = () => s.videt.find((p) => p.id === s.vybrany) || null;
const nazevPodniku = (p) => p.nazev || t('bezNazvu')[p.druh];
const popisPodniku = (p) => `${t('druh')[p.druh]}, ${stavSlovy(p.otevreni)}`;

function faze() {
  if (!s.spusteno) return 'start';
  if (s.chybaPolohy) return 'bez-polohy';
  if (!s.poloha) return 'hledam-polohu';
  if (s.videt.length) return 'cil';
  if (s.nacitam) return 'nacitam';
  if (s.chyba) return 'chyba';
  return 'prazdno';
}

function tlacitko(text, akce, hlavni = false) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = hlavni ? 'tlacitko hlavni' : 'tlacitko';
  b.textContent = text;
  b.addEventListener('click', akce);
  return b;
}

function stavovyPanel(f) {
  const akce = [];
  let text = '';

  if (f === 'hledam-polohu') {
    text = t('hledamPolohu');
  } else if (f === 'nacitam') {
    text = Date.now() - s.nacitamOd < POMALU_PO ? t('nacitam') : t('nacitamPomalu');
  } else if (f === 'bez-polohy') {
    if (s.chybaPolohy === 'zamitnuto') text = t('polohaZamitnuta');
    else if (s.chybaPolohy === 'chybi') text = t('polohaChybi');
    else text = t('polohaNenalezena');
    if (s.chybaPolohy !== 'chybi') akce.push(tlacitko(t('zkusitZnovu'), sledujPolohu, true));
  } else if (f === 'chyba') {
    text = t('mapaSeNenacetla');
    akce.push(tlacitko(t('nacistZnovu'), () => {
      s.chyba = null;
      nacti();
    }, true));
  } else if (f === 'prazdno') {
    if (!jeVybranyDruh()) {
      text = t('zadnyDruh');
      akce.push(tlacitko(t('upravitFiltry'), otevriFiltry, true));
    } else {
      text = t('nicVOkruhu', s.filtry.dosah / 1000);
      const dalsi = DOSAHY.find((d) => d > s.filtry.dosah);
      if (dalsi) akce.push(tlacitko(t('hledatDo', dalsi / 1000), () => zmenFiltry({ dosah: dalsi }), true));
      if (s.filtry.hideClosed) akce.push(tlacitko(t('ukazatZavrene'), () => zmenFiltry({ hideClosed: false })));
      if (s.filtry.jidlo) akce.push(tlacitko(t('iBezJidla'), () => zmenFiltry({ jidlo: false })));
      akce.push(tlacitko(t('upravitFiltry'), otevriFiltry));
    }
  }

  const klic = `${f}|${text}|${akce.map((a) => a.textContent).join('|')}`;
  if ($('panel-stav').dataset.klic === klic) return;
  $('panel-stav').dataset.klic = klic;
  $('stav-text').textContent = text;
  $('stav-akce').replaceChildren(...akce);
}

function odkazNaTrasu(p) {
  const kam = `${p.lat.toFixed(6)},${p.lon.toFixed(6)}`;
  return jeIos
    ? `https://maps.apple.com/?daddr=${kam}&dirflg=w`
    : `https://www.google.com/maps/dir/?api=1&destination=${kam}&travelmode=walking`;
}

function vykresli() {
  const f = faze();
  $('panel-start').hidden = f !== 'start';
  $('panel-cil').hidden = f !== 'cil';
  $('panel-stav').hidden = f === 'start' || f === 'cil';
  $('lista').hidden = f === 'start';
  if (f !== 'start' && f !== 'cil') stavovyPanel(f);

  const p = cil();
  $('btn-seznam').disabled = !p;
  const trasa = $('btn-trasa');
  if (p) {
    trasa.href = odkazNaTrasu(p);
    trasa.removeAttribute('aria-disabled');
  } else {
    trasa.removeAttribute('href');
    trasa.setAttribute('aria-disabled', 'true');
  }
  if (!p) return;

  const i = s.videt.indexOf(p);
  const n = s.videt.length;
  $('nazev').textContent = nazevPodniku(p);
  $('vzdalenost').textContent = formatVzdalenosti(p.m);
  $('popis').textContent = popisPodniku(p);

  const podrobnosti = [];
  if (p.jidlo && p.druh !== 'restaurant') podrobnosti.push(t('variTu'));
  if (p.pivo) podrobnosti.push(t('pivo', p.pivo));
  $('podrobnosti').hidden = podrobnosti.length === 0;
  $('podrobnosti').textContent = podrobnosti.join('. ');

  let poradi;
  if (n === 1) poradi = t('jediny');
  else if (i === 0) poradi = t('nejblizsiZ', n);
  else poradi = t('poradiZ', i + 1, n);
  $('poradi').textContent = poradi;
  $('btn-predchozi').disabled = i === 0;
  $('btn-dalsi').disabled = i === n - 1;

  vykresliPoznamku();
}

const KOMPAS_CEKA = 3000; // ms po startu, než se řekne, že kompas mlčí

// Poznámka pod šipkou říká, odkud je směr. Obnovuje se i sama každou vteřinu,
// protože směr z chůze vyprší i bez nové polohy.
function vykresliPoznamku() {
  const poznamky = [];
  if (s.kurz === null) {
    if (kurzZPohybu() !== null) poznamky.push(t('kompasZChuze'));
    else if (s.kompas === 'zamitnuto') poznamky.push(t('kompasZamitnut'));
    else if (Date.now() - s.spustenoKdy > KOMPAS_CEKA) poznamky.push(t('kompasMlci'));
  }
  if (s.presnost > 100) poznamky.push(t('presnost', formatVzdalenosti(s.presnost)));
  const text = poznamky.join(' ');
  if ($('poznamka').textContent !== text) $('poznamka').textContent = text;
  $('poznamka').hidden = poznamky.length === 0;
}

/* ---------- šipka ---------- */

const sipka = $('sipka');
const ruzice = $('ruzice');
const cifernik = $('cifernik');
let uhelSipky = 0;
let uhelRuzice = 0;
let posledniSmer = '';

function krok() {
  const p = cil();
  const zPohybu = kurzZPohybu();
  const kurz = s.kurz ?? zPohybu ?? 0;
  const kam = p && s.poloha ? azimut(s.poloha, p) : kurz;
  const tlumeni = klidnyPohyb.matches ? 1 : 0.18;

  uhelSipky += rozdilUhlu(kam - kurz, uhelSipky) * tlumeni;
  uhelRuzice += rozdilUhlu(-kurz, uhelRuzice) * tlumeni;
  sipka.setAttribute('transform', `rotate(${uhelSipky.toFixed(2)} 150 150)`);
  ruzice.setAttribute('transform', `rotate(${uhelRuzice.toFixed(2)} 150 150)`);

  let smer = '';
  let rovne = false;
  if (p) {
    const rozdil = rozdilUhlu(kam, kurz);
    if (p.m < NA_MISTE) {
      smer = t('naMiste');
    } else if (s.kurz === null && zPohybu === null) {
      smer = svetovaStrana(kam);
    } else {
      smer = smerSlovy(rozdil);
      rovne = Math.abs(rozdil) <= 15;
    }
  }
  if (smer !== posledniSmer) {
    posledniSmer = smer;
    $('smer').textContent = smer;
    cifernik.classList.toggle('rovne', rovne);
  }
  requestAnimationFrame(krok);
}

/* ---------- přepínání a lístky ---------- */

function posun(o) {
  const i = s.videt.findIndex((p) => p.id === s.vybrany);
  const novy = s.videt[i + o];
  if (i === -1 || !novy) return;
  s.odNejblizsiho = false;
  s.vybrany = novy.id;
  vykresli();
}

// Formulář ukazuje to, co opravdu platí: s filtrem na jídlo jsou restaurace zapnuté napevno.
function srovnejFormular() {
  const form = $('form-filtry');
  for (const pole of form.elements) {
    if (pole.type === 'checkbox') pole.checked = Boolean(s.filtry[pole.name]);
    if (pole.type === 'radio') pole.checked = Number(pole.value) === s.filtry.dosah;
  }
  form.elements.restaurant.checked = chceRestaurace();
  form.elements.restaurant.disabled = s.filtry.jidlo;
}

function otevriFiltry() {
  srovnejFormular();
  $('dlg-filtry').showModal();
}

function otevriSeznam() {
  const polozky = s.videt.slice(0, V_SEZNAMU).map((p) => {
    const li = document.createElement('li');
    const b = document.createElement('button');
    b.type = 'button';
    if (p.id === s.vybrany) b.setAttribute('aria-current', 'true');
    const radky = [
      ['s-nazev', nazevPodniku(p)],
      ['s-m', formatVzdalenosti(p.m)],
      ['s-popis', popisPodniku(p)],
    ];
    for (const [trida, text] of radky) {
      const span = document.createElement('span');
      span.className = trida;
      span.textContent = text;
      b.append(span);
    }
    b.addEventListener('click', () => {
      s.odNejblizsiho = false;
      s.vybrany = p.id;
      vykresli();
      $('dlg-seznam').close();
    });
    li.append(b);
    return li;
  });
  $('seznam').replaceChildren(...polozky);
  $('dlg-seznam').showModal();
}

/* ---------- co hlásí telefon ---------- */

const stupne = (x) => (typeof x === 'number' && !Number.isNaN(x) ? `${Math.round(x)}°` : t('diagNic'));

function vypisDiagnostiku() {
  if (!s.spusteno) {
    $('diag').textContent = t('diagNespusteno');
    return;
  }
  const absolutni = hlaseni.absolutni === null ? t('diagNic') : t(hlaseni.absolutni ? 'diagAno' : 'diagNe');
  $('diag').textContent = [
    t('diagKompas', t('diagStav')[s.kompas] ?? s.kompas, hlaseni.sKurzem, hlaseni.bezKurzu, stupne(hlaseni.kurz)),
    t('diagCidlo', hlaseni.udalost || t('diagNic'), absolutni, stupne(hlaseni.alfa), stupne(hlaseni.beta), stupne(hlaseni.gama)),
    t('diagPoloha', s.presnost === null ? t('diagNic') : formatVzdalenosti(s.presnost), stupne(cerstvyPohyb())),
  ].join(' ');
}

setInterval(() => {
  if (!s.spusteno) return;
  vykresliPoznamku();
  if ($('dlg-o-appce').open) vypisDiagnostiku();
}, 1000);

async function otevriOAppce() {
  $('dlg-o-appce').showModal();
  vypisDiagnostiku();
  const datum = await datumDat();
  if (!datum) return;
  const [rok, mesic, den] = datum.split('-').map(Number);
  const slovy = new Intl.DateTimeFormat(aktualniJazyk() === 'cs' ? 'cs-CZ' : 'en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date(rok, mesic - 1, den));
  $('datum-dat').textContent = t('mapaJeZ', slovy);
}

$('btn-start').addEventListener('click', spust);
$('btn-dalsi').addEventListener('click', () => posun(1));
$('btn-predchozi').addEventListener('click', () => posun(-1));
$('btn-filtry').addEventListener('click', otevriFiltry);
$('btn-seznam').addEventListener('click', otevriSeznam);
$('btn-o-appce').addEventListener('click', otevriOAppce);
$('btn-jazyk').addEventListener('click', prepniJazyk);

$('form-filtry').addEventListener('change', (e) => {
  const pole = e.target;
  if (pole.type === 'checkbox') zmenFiltry({ [pole.name]: pole.checked });
  if (pole.type === 'radio' && pole.checked) zmenFiltry({ dosah: Number(pole.value) });
});

for (const dlg of document.querySelectorAll('dialog')) {
  // Ťuknutí do ztmaveného pozadí lístek zavře.
  dlg.addEventListener('click', (e) => {
    if (e.target === dlg) dlg.close();
  });
}

document.addEventListener('keydown', (e) => {
  if (document.querySelector('dialog[open]') || !cil()) return;
  if (e.key === 'ArrowRight') posun(1);
  if (e.key === 'ArrowLeft') posun(-1);
});

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && s.spusteno) zamekDispleje();
});

// Otevírací doba se mění i bez pohybu.
setInterval(() => {
  if (!s.spusteno || !s.poloha) return;
  prepocitej();
  vykresli();
}, 30000);

nastavJazyk(vychoziJazyk());
prelozStranku();
vykresli();
