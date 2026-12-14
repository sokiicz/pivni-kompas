// Texty appky česky a anglicky. Hodnota je text, pole, nebo funkce s parametry.

const KLIC_JAZYKA = 'pivni-kompas:jazyk';
export const JAZYKY = ['cs', 'en'];

const poradiAnglicky = (i) => {
  const zbytek = i % 100;
  if (zbytek >= 11 && zbytek <= 13) return `${i}th`;
  return `${i}${['th', 'st', 'nd', 'rd'][i % 10] || 'th'}`;
};

const TEXTY = {
  cs: {
    znacka: 'Pivní kompas',
    titulek: 'Pivní kompas: šipka k nejbližší hospodě',
    popisStranky:
      'Kompas do mobilu, který místo severu ukazuje k nejbližší hospodě. Vzdálenost, otevírací doba a filtry. Zdarma a bez registrace.',
    jinyJazyk: 'English',
    oAppce: 'O appce',
    cifernikPopis: 'Kompas se šipkou k hospodě',
    strS: 'S',
    strV: 'V',
    strJ: 'J',
    strZ: 'Z',

    otazka: 'Kde je nejbližší pivo?',
    uvod: 'Šipka ukáže směr a vzdálenost k nejbližší hospodě. Potřebuje k tomu polohu a kompas telefonu.',
    start: 'Ukázat směr',
    startPozn: 'V Česku přesná poloha telefon neopouští. Podrobnosti jsou nahoře v O appce.',

    blizsi: 'Bližší',
    dalsi: 'Další',
    nastroje: 'Nástroje',
    seznam: 'Seznam',
    filtry: 'Filtry',
    trasa: 'Trasa',

    kamChciJit: 'Kam chci jít',
    druhyPub: 'Hospody a pivnice',
    druhyBiergarten: 'Pivní zahrádky',
    druhyBar: 'Bary',
    druhyRestaurant: 'Restaurace',
    nejiste: 'čepované pivo není jisté',
    jidloNadpis: 'Jídlo',
    jenSJidlem: 'Chci se i najíst',
    jenSJidlemPozn: 'restaurace a hospody, u kterých mapa jídlo uvádí',
    oteviraciDoba: 'Otevírací doba',
    skrytZavrene: 'Skrýt zavřené',
    skrytNezname: 'Skrýt podniky, u kterých mapa otevírací dobu nezná',
    jakDaleko: 'Jak daleko hledat',
    hotovo: 'Hotovo',
    seznamNadpis: 'Podniky od nejbližšího',
    zavrit: 'Zavřít',

    oUvod:
      'Pivní kompas ukazuje směr k nejbližší hospodě, pivnici nebo zahrádce. Podniky bere z OpenStreetMap, mapy, kterou píšou dobrovolníci.',
    oPolohaNadpis: 'Co se děje s polohou',
    oPoloha1:
      'V Česku a těsně za hranicí tvoje přesná poloha telefon neopouští. Appka si stáhne kus mapy s hospodami, jeden nebo několik čtverců zhruba 20 na 15 km, a nejbližší hledá sama. Stránku i mapu ti posílá GitHub Pages. Ten vidí tvoji IP adresu a to, které čtverce sis vyžádal.',
    oPoloha2:
      'Dál v cizině se ptá veřejných mapových serverů, které appka neprovozuje, a posílá jim bod zaokrouhlený zhruba na půl kilometru. Jako každý web přitom vidí tvoji IP adresu. Appka nemá účty, reklamy ani měření návštěvnosti. V telefonu si pamatuje jen nastavení filtrů, jazyk a naposledy načtená okolí z ciziny.',
    oNesediNadpis: 'Když něco nesedí',
    oNesedi:
      'Druh podniku, jídlo a otevírací dobu zná appka jen tak dobře, jak je někdo do mapy zapsal. Jestli se tam čepuje, mapa většinou neuvádí. O svátcích může být otevírací doba jinak. Chybí tu tvoje hospoda? Doplň ji na',
    oSipkaNadpis: 'Když šipka blbne',
    oSipka:
      'V budově a u kovu se kompas telefonu plete. Pomáhá opsat telefonem ve vzduchu osmičku. Tlačítko Trasa otevře Mapy Google (na iPhonu Apple Mapy) se souřadnicemi podniku. Tvoji polohu si mapy zjistí samy.',
    oDospeli: 'Pivo je pro dospělé. Kdo řídí, nepije.',
    oZdroj1: 'Mapová data © přispěvatelé ',
    oZdroj2: ', licence ODbL.',
    mapaJeZ: (datum) => ` Mapa je z ${datum}.`,

    druh: { pub: 'Hospoda', biergarten: 'Pivní zahrádka', bar: 'Bar', restaurant: 'Restaurace' },
    bezNazvu: {
      pub: 'Hospoda bez názvu v mapě',
      biergarten: 'Zahrádka bez názvu v mapě',
      bar: 'Bar bez názvu v mapě',
      restaurant: 'Restaurace bez názvu v mapě',
    },
    pivo: (znacky) => `Pivo: ${znacky}`,
    variTu: 'Vaří tu',

    jediny: 'Jediný podnik v okruhu',
    nejblizsiZ: (n) => `Nejbližší z ${n}`,
    poradiZ: (i, n) => `${i}. nejbližší z ${n}`,

    carka: ',',
    strany: ['Na sever', 'Na severovýchod', 'Na východ', 'Na jihovýchod', 'Na jih', 'Na jihozápad', 'Na západ', 'Na severozápad'],
    rovne: 'Rovně',
    zaTebou: 'Za tebou',
    mirneVpravo: 'Mírně vpravo',
    mirneVlevo: 'Mírně vlevo',
    vpravo: 'Vpravo',
    vlevo: 'Vlevo',
    ostreVpravo: 'Ostře vpravo',
    ostreVlevo: 'Ostře vlevo',
    naMiste: 'Jsi na místě. Na zdraví!',

    hodinyNevim: 'otevírací dobu mapa nezná',
    nonstop: 'otevřeno nonstop',
    pulnoc: 'půlnoci',
    otevrenoDo: (cas) => `otevřeno do ${cas}`,
    zavreno: 'zavřeno',
    otevira: (cas) => `zavřeno, otevírá v ${cas}`,
    oteviraZitra: (cas) => `zavřeno, otevírá zítra v ${cas}`,

    kompasZamitnut: 'Kompas není povolený. Na tácku je sever nahoře, při chůzi vezmu směr z pohybu.',
    kompasMlci: 'Telefon nehlásí kompas. Na tácku je sever nahoře, při chůzi vezmu směr z pohybu.',
    kompasZChuze: 'Telefon nehlásí kompas, směr beru z chůze. Drž telefon před sebou ve směru chůze. Po chvíli ve stoje přestane platit.',
    diagNadpis: 'Co hlásí telefon',
    diagNespusteno: 'Nejdřív ťukni na Ukázat směr.',
    diagNic: 'nic',
    diagAno: 'ano',
    diagNe: 'ne',
    diagStav: { ceka: 'čeká na povolení', ok: 'zapnutý', zamitnuto: 'nepovolený', chybi: 'prohlížeč ho nenabízí' },
    diagKompas: (stav, sKurzem, bez, kurz) =>
      `Kompas: ${stav}. Zpráv s kurzem ${sKurzem}, bez kurzu ${bez}, poslední kurz ${kurz}.`,
    diagCidlo: (udalost, absolutni, alfa, beta, gama) =>
      `Čidlo: ${udalost}, absolutní ${absolutni}, alfa ${alfa}, beta ${beta}, gama ${gama}.`,
    diagPoloha: (presnost, kurz) => `Poloha: přesnost ${presnost}, směr chůze ${kurz}.`,
    presnost: (m) => `Poloha je teď přesná jen na ${m}.`,

    hledamPolohu: 'Zjišťuju, kde stojíš. Povol poloze přístup, když se telefon zeptá.',
    nacitam: 'Hledám hospody v okolí.',
    nacitamPomalu: 'Tady se musím zeptat veřejného mapového serveru a ten je vytížený. Může to trvat až minutu.',
    polohaZamitnuta: 'Bez polohy šipka neví, odkud měřit. Povol polohu pro tuhle stránku v nastavení prohlížeče.',
    polohaChybi: 'Tenhle prohlížeč polohu zjistit neumí. Zkus to v telefonu.',
    polohaNenalezena: 'Telefon zatím polohu nenašel. Pomáhá vyjít ven nebo k oknu.',
    zkusitZnovu: 'Zkusit znovu',
    mapaSeNenacetla: 'Mapa hospod se nenačetla. Zkontroluj připojení, nebo to zkus za chvilku znovu.',
    nacistZnovu: 'Načíst znovu',
    zadnyDruh: 'Ve filtrech není vybraný žádný druh podniku.',
    upravitFiltry: 'Upravit filtry',
    nicVOkruhu: (km) => `Do ${km} km mapa nezná žádný podnik, který by prošel filtry.`,
    hledatDo: (km) => `Hledat do ${km} km`,
    ukazatZavrene: 'Ukázat i zavřené',
    iBezJidla: 'Hledat i bez jídla',
  },

  en: {
    znacka: 'Beer Compass',
    titulek: 'Beer Compass: an arrow to the nearest pub',
    popisStranky:
      'A phone compass that points to the nearest pub instead of north. Distance, opening hours and filters. Free, no sign-up.',
    jinyJazyk: 'Česky',
    oAppce: 'About',
    cifernikPopis: 'Compass with an arrow to the pub',
    strS: 'N',
    strV: 'E',
    strJ: 'S',
    strZ: 'W',

    otazka: "Where's the nearest beer?",
    uvod: "The arrow shows the direction and distance to the nearest pub. It needs your phone's location and compass.",
    start: 'Show the way',
    startPozn: 'In Czechia your exact location never leaves the phone. Details are under About, up top.',

    blizsi: 'Closer',
    dalsi: 'Next',
    nastroje: 'Tools',
    seznam: 'List',
    filtry: 'Filters',
    trasa: 'Route',

    kamChciJit: 'Where to',
    druhyPub: 'Pubs and beer halls',
    druhyBiergarten: 'Beer gardens',
    druhyBar: 'Bars',
    druhyRestaurant: 'Restaurants',
    nejiste: 'draft beer not guaranteed',
    jidloNadpis: 'Food',
    jenSJidlem: 'I want to eat too',
    jenSJidlemPozn: 'restaurants, plus pubs the map lists as serving food',
    oteviraciDoba: 'Opening hours',
    skrytZavrene: 'Hide closed',
    skrytNezname: 'Hide places with no opening hours on the map',
    jakDaleko: 'How far to search',
    hotovo: 'Done',
    seznamNadpis: 'Places, nearest first',
    zavrit: 'Close',

    oUvod:
      'Beer Compass points the way to the nearest pub, beer hall or beer garden. Places come from OpenStreetMap, a map written by volunteers.',
    oPolohaNadpis: 'What happens to your location',
    oPoloha1:
      'In Czechia and just across the border, your exact location never leaves your phone. The app downloads a piece of the pub map, one or a few squares of about 20 by 15 km, and finds the nearest place itself. The page and the map are served by GitHub Pages, which sees your IP address and which squares you asked for.',
    oPoloha2:
      'Further abroad it asks public map servers, which the app does not run, and sends them a point rounded to about half a kilometre. Like any website, they see your IP address. The app has no accounts, ads or analytics. Your phone only remembers your filters, your language and the areas last loaded abroad.',
    oNesediNadpis: "When something's off",
    oNesedi:
      "The app knows a place's type, food and opening hours only as well as someone wrote them into the map. Whether there is beer on tap, the map usually does not say. Hours may differ on public holidays. Is your pub missing? Add it at",
    oSipkaNadpis: 'When the arrow misbehaves',
    oSipka:
      "Indoors and near metal, a phone compass drifts. Tracing a figure of eight in the air with your phone helps. The Route button opens Google Maps (Apple Maps on an iPhone) with the place's coordinates. The maps work out your own location themselves.",
    oDospeli: "Beer is for adults. If you're driving, don't drink.",
    oZdroj1: 'Map data © ',
    oZdroj2: ' contributors, ODbL licence.',
    mapaJeZ: (datum) => ` Map data from ${datum}.`,

    druh: { pub: 'Pub', biergarten: 'Beer garden', bar: 'Bar', restaurant: 'Restaurant' },
    bezNazvu: {
      pub: 'Pub with no name on the map',
      biergarten: 'Beer garden with no name on the map',
      bar: 'Bar with no name on the map',
      restaurant: 'Restaurant with no name on the map',
    },
    pivo: (znacky) => `Beer: ${znacky}`,
    variTu: 'Serves food',

    jediny: 'The only place in range',
    nejblizsiZ: (n) => `Nearest of ${n}`,
    poradiZ: (i, n) => `${poradiAnglicky(i)} nearest of ${n}`,

    carka: '.',
    strany: ['North', 'North-east', 'East', 'South-east', 'South', 'South-west', 'West', 'North-west'],
    rovne: 'Straight ahead',
    zaTebou: 'Behind you',
    mirneVpravo: 'Slightly right',
    mirneVlevo: 'Slightly left',
    vpravo: 'Right',
    vlevo: 'Left',
    ostreVpravo: 'Sharp right',
    ostreVlevo: 'Sharp left',
    naMiste: "You're here. Cheers!",

    hodinyNevim: 'opening hours unknown',
    nonstop: 'open 24 hours',
    pulnoc: 'midnight',
    otevrenoDo: (cas) => `open until ${cas}`,
    zavreno: 'closed',
    otevira: (cas) => `closed, opens at ${cas}`,
    oteviraZitra: (cas) => `closed, opens tomorrow at ${cas}`,

    kompasZamitnut: "Compass access is off. North is at the top of the dial; while you walk I'll take the direction from your movement.",
    kompasMlci: "This device reports no compass. North is at the top of the dial; while you walk I'll take the direction from your movement.",
    kompasZChuze: 'This device reports no compass, so the direction comes from your walking. Hold the phone in front of you, pointing the way you walk. It stops applying a little while after you stand still.',
    diagNadpis: 'What the phone reports',
    diagNespusteno: 'Tap Show the way first.',
    diagNic: 'none',
    diagAno: 'yes',
    diagNe: 'no',
    diagStav: { ceka: 'waiting for permission', ok: 'on', zamitnuto: 'not allowed', chybi: 'not offered by the browser' },
    diagKompas: (stav, sKurzem, bez, kurz) =>
      `Compass: ${stav}. Messages with a heading ${sKurzem}, without ${bez}, last heading ${kurz}.`,
    diagCidlo: (udalost, absolutni, alfa, beta, gama) =>
      `Sensor: ${udalost}, absolute ${absolutni}, alpha ${alfa}, beta ${beta}, gamma ${gama}.`,
    diagPoloha: (presnost, kurz) => `Location: accuracy ${presnost}, walking direction ${kurz}.`,
    presnost: (m) => `Your location is only accurate to ${m} right now.`,

    hledamPolohu: 'Finding where you are. Allow location access when your phone asks.',
    nacitam: 'Looking for pubs nearby.',
    nacitamPomalu: 'This area needs the public map server, and it is busy. It can take up to a minute.',
    polohaZamitnuta: 'Without your location the arrow has nothing to measure from. Allow location for this page in your browser settings.',
    polohaChybi: "This browser can't get a location. Try it on a phone.",
    polohaNenalezena: "Your phone hasn't found a location yet. Going outside or near a window helps.",
    zkusitZnovu: 'Try again',
    mapaSeNenacetla: "The pub map didn't load. Check your connection, or try again in a moment.",
    nacistZnovu: 'Load again',
    zadnyDruh: 'No type of place is selected in the filters.',
    upravitFiltry: 'Edit filters',
    nicVOkruhu: (km) => `The map has no place within ${km} km that passes your filters.`,
    hledatDo: (km) => `Search within ${km} km`,
    ukazatZavrene: 'Show closed too',
    iBezJidla: 'Search without food',
  },
};

let jazyk = 'cs';

export const aktualniJazyk = () => jazyk;

/** Text v aktuálním jazyce. Funkce ve slovníku dostanou parametry. */
export function t(klic, ...parametry) {
  const hodnota = TEXTY[jazyk][klic] ?? TEXTY.cs[klic];
  if (typeof hodnota === 'function') return hodnota(...parametry);
  return hodnota ?? klic;
}

export function nastavJazyk(novy, zapamatovat = false) {
  if (!JAZYKY.includes(novy)) return;
  jazyk = novy;
  if (!zapamatovat) return;
  try {
    localStorage.setItem(KLIC_JAZYKA, novy);
  } catch {
    // Bez úložiště platí volba jen do zavření stránky.
  }
}

/** Uložená volba, jinak podle prohlížeče: čeština a slovenština česky, ostatní anglicky. */
export function vychoziJazyk() {
  try {
    const ulozeny = localStorage.getItem(KLIC_JAZYKA);
    if (JAZYKY.includes(ulozeny)) return ulozeny;
  } catch {
    // Úložiště není dostupné, rozhodne prohlížeč.
  }
  const prvni = (navigator.languages?.[0] || navigator.language || 'cs').toLowerCase();
  return /^(cs|sk)\b/.test(prvni) ? 'cs' : 'en';
}

/** Všechny klíče slovníků, pro test úplnosti překladu. */
export const klice = (j) => Object.keys(TEXTY[j]);
