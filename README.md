# Pivní kompas

Kompas do mobilu, který místo severu ukazuje k nejbližší hospodě. Šipka, vzdálenost, otevírací doba, filtry (druh podniku, jídlo, otevřeno, dosah) a přepínání na další podnik. Česky a anglicky.

Webová appka bez buildu a bez závislostí: čisté HTML, CSS a JavaScript. Žádné účty, klíče ani měření návštěvnosti.

## Spuštění

```bash
node tools/dev-server.mjs   # http://localhost:5188
node --test                 # testy výpočtů a otevírací doby
```

Kompas a poloha fungují jen na HTTPS nebo na `localhost`. Na počítači bez čidel jde appka vyzkoušet se zadanou polohou a kurzem:

```
http://localhost:5188/#demo=50.0875,14.4213,30
```

## Odkud jsou hospody

Z [OpenStreetMap](https://www.openstreetmap.org/copyright) (© přispěvatelé OpenStreetMap, licence ODbL). Platí to i pro soubory v `data/`.

- **Česko a pás za hranicí:** předpřipravené dlaždice v `data/`. Appka si stáhne jen čtverce mapy kolem tebe (každý zhruba 22 × 14 km) a nejbližší podnik hledá v telefonu, takže přesná poloha telefon neopouští. Hostitel stránky (GitHub Pages) vidí IP adresu a to, které čtverce si telefon vyžádal. Když se dlaždice nenačtou, appka ohlásí chybu a na cizí server se neptá.
- **Zbytek světa:** živý dotaz na veřejné servery Overpass API s polohou zaokrouhlenou zhruba na půl kilometru. Ty servery appka neprovozuje a vidí i IP adresu. Tyhle servery bývají přetížené, odpověď může trvat desítky vteřin.

Obnova dlaždic (ručně, třeba jednou za měsíc):

```bash
node tools/obnov-data.mjs             # stáhne a postaví
node tools/obnov-data.mjs --castecne  # jen přestaví z už stažených kusů
```

## Co appka neumí

- Čepované pivo OpenStreetMap spolehlivě neeviduje. Hospody a zahrádky jsou výchozí, bary a restaurace jsou za přepínačem.
- Jídlo mapa uvádí jen zhruba u 4 % hospod, barů a zahrádek. Filtr „Chci se i najíst" proto vždy přibírá restaurace.
- Otevírací dobu čte jen v běžných tvarech. Svátky a sezonní výjimky nezná, takový podnik označí „otevírací dobu mapa nezná" nebo ukáže běžný den.
- Kompas telefonu se v budově a u kovu plete o desítky stupňů.

## Licence

- **Kód:** [MIT](LICENSE).
- **Data ve složce `data/`:** odvozená databáze z OpenStreetMap, © přispěvatelé OpenStreetMap, [Open Database License (ODbL) 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Podrobnosti jsou v [data/LICENSE.md](data/LICENSE.md). Licence MIT se na ně nevztahuje.

## Chyby a nápady

Chyba v appce patří do Issues tohoto repozitáře. Chybějící nebo špatně zapsanou hospodu oprav přímo na [openstreetmap.org](https://www.openstreetmap.org/), do appky se dostane s další obnovou dat.

## Nasazení

GitHub Pages z kořene větve, bez buildu: `https://sokiicz.github.io/pivni-kompas/`.
