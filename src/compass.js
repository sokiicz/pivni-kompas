// Kompas z čidel telefonu. Vrací, kam míří horní hrana displeje
// (0 je sever, po směru hodinových ručiček).

const RAD = Math.PI / 180;
const SVISLE = 0.5; // průmět horní hrany kratší než tohle: telefon stojí (náklon přes 60°)

// Kurz z natočení telefonu (úhly alfa, beta, gama ze specifikace
// DeviceOrientation, otočení obrazu ve stupních).
//
// Běžně se bere směr horní hrany obrazu promítnutý do vodorovné roviny.
// Tak funguje telefon položený na dlani, ať je nakloněný k tobě nebo od tebe.
// Vzorec „compassHeading“ ze specifikace na to nestačí: počítá, kam míří
// záda telefonu, a u ležícího telefonu se při malém náklonu od sebe otočí
// o 180 stupňů. Záda telefonu se berou jen tehdy, když telefon stojí skoro
// svisle a horní hrana míří vzhůru.
export function kurzZNatoceni(alfa, beta, gama, otoceni = 0) {
  const a = (alfa || 0) * RAD;
  const b = (beta || 0) * RAD;
  const g = (gama || 0) * RAD;
  const o = (otoceni || 0) * RAD;
  const cA = Math.cos(a);
  const sA = Math.sin(a);
  const cB = Math.cos(b);
  const sB = Math.sin(b);
  const cG = Math.cos(g);
  const sG = Math.sin(g);

  // Osy telefonu v souřadnicích východ a sever (sloupce rotační matice).
  const pravaV = cA * cG - sA * sB * sG;
  const pravaS = sA * cG + cA * sB * sG;
  const horniV = -sA * cB;
  const horniS = cA * cB;

  // Horní hrana obrazu: při otočení na šířku je to bok telefonu.
  let vychod = Math.sin(o) * pravaV + Math.cos(o) * horniV;
  let sever = Math.sin(o) * pravaS + Math.cos(o) * horniS;

  if (Math.hypot(vychod, sever) < SVISLE) {
    vychod = -(sA * sB * cG + cA * sG);
    sever = -(sA * sG - cA * sB * cG);
  }
  if (Math.hypot(vychod, sever) < 1e-6) return null;
  return (Math.atan2(vychod, sever) / RAD + 360) % 360;
}

function otoceniDispleje() {
  const uhel = screen.orientation?.angle ?? window.orientation ?? 0;
  return Number(uhel) || 0;
}

/**
 * Zapne kompas. Na iPhonu se musí volat přímo z ťuknutí, jinak systém
 * povolení nenabídne.
 * @returns {Promise<'ok'|'zamitnuto'|'chybi'>}
 */
export async function zapniKompas(naKurz) {
  if (typeof DeviceOrientationEvent === 'undefined') return 'chybi';

  if (typeof DeviceOrientationEvent.requestPermission === 'function') {
    try {
      const odpoved = await DeviceOrientationEvent.requestPermission();
      if (odpoved !== 'granted') return 'zamitnuto';
    } catch {
      return 'zamitnuto';
    }
  }

  const zpracuj = (e) => {
    let kurz = null;
    if (typeof e.webkitCompassHeading === 'number' && !Number.isNaN(e.webkitCompassHeading)) {
      kurz = e.webkitCompassHeading + otoceniDispleje(); // iPhone, náklon řeší sám
    } else if (e.absolute && e.alpha !== null && e.alpha !== undefined) {
      kurz = kurzZNatoceni(e.alpha, e.beta, e.gamma, otoceniDispleje()); // Android
    }
    if (kurz === null || Number.isNaN(kurz)) return;
    naKurz(((kurz % 360) + 360) % 360);
  };

  const udalost = 'ondeviceorientationabsolute' in window
    ? 'deviceorientationabsolute'
    : 'deviceorientation';
  window.addEventListener(udalost, zpracuj);
  return 'ok';
}
