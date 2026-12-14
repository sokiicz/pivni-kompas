// Kompas z čidel telefonu. Vrací, kam míří horní hrana displeje
// (0 je sever, po směru hodinových ručiček).

const RAD = Math.PI / 180;

// Vzorec ze specifikace DeviceOrientation, počítá i s nakloněným telefonem.
function kurzZNatoceni(alfa, beta, gama) {
  const x = (beta || 0) * RAD;
  const y = (gama || 0) * RAD;
  const z = (alfa || 0) * RAD;
  const cY = Math.cos(y);
  const cZ = Math.cos(z);
  const sX = Math.sin(x);
  const sY = Math.sin(y);
  const sZ = Math.sin(z);
  const vx = -cZ * sY - sZ * sX * cY;
  const vy = -sZ * sY + cZ * sX * cY;
  let kurz = Math.atan(vx / vy);
  if (vy < 0) kurz += Math.PI;
  else if (vx < 0) kurz += 2 * Math.PI;
  return kurz / RAD;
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
      kurz = e.webkitCompassHeading; // iPhone
    } else if (e.absolute && e.alpha !== null && e.alpha !== undefined) {
      kurz = kurzZNatoceni(e.alpha, e.beta, e.gamma); // Android
    }
    if (kurz === null || Number.isNaN(kurz)) return;
    naKurz((kurz + otoceniDispleje() + 360) % 360);
  };

  const udalost = 'ondeviceorientationabsolute' in window
    ? 'deviceorientationabsolute'
    : 'deviceorientation';
  window.addEventListener(udalost, zpracuj);
  return 'ok';
}
