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

- **Česko a pás za hranicí:** předpřipravené dlaždice v `data/`. Appka si stáhne jen čtverec kolem tebe a nejbližší podnik hledá v telefonu, poloha nikam neodchází.
- **Zbytek světa:** živý dotaz na veřejné servery Overpass API se zaokrouhlenou polohou. Tyhle servery bývají přetížené, odpověď může trvat desítky vteřin.

Obnova dlaždic (ručně, třeba jednou za měsíc):

```bash
node tools/obnov-data.mjs             # stáhne a postaví
node tools/obnov-data.mjs --castecne  # jen přestaví z už stažených kusů
```

## Co appka neumí

- Čepované pivo OpenStreetMap spolehlivě neeviduje. Hospody a zahrádky jsou výchozí, bary a restaurace jsou za přepínačem.
- Jídlo mapa uvádí jen zhruba u jedné hospody z pětadvaceti. Filtr „Chci se i najíst" proto vždy přibírá restaurace.
- Otevírací dobu čte jen v běžných tvarech. Svátky a sezonní výjimky nezná, takový podnik označí „otevírací dobu mapa nezná" nebo ukáže běžný den.
- Kompas telefonu se v budově a u kovu plete o desítky stupňů.

## Nasazení

GitHub Pages z kořene větve, bez buildu: `https://sokiicz.github.io/pivni-kompas/`.
