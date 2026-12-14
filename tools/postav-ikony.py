"""Vykreslí ikony a náhledový obrázek: python tools/postav-ikony.py

Kreslí stejný tácek se šipkou jako index.html, jen bez písmen (bez fontů).
"""
import math
from pathlib import Path

from PIL import Image, ImageDraw

KOREN = Path(__file__).resolve().parent.parent
LAHEV = (14, 58, 45)
LAHEV_TMAVA = (8, 40, 32)
TACEK = (242, 236, 216)
TACEK_OKRAJ = (214, 205, 176)
LEZAK = (240, 168, 28)
PENA = (255, 251, 239)
CEDULE = (201, 58, 37)
VYHLAZENI = 4


def tacek(draw, cx, cy, r, natoceni=0.0):
    """Tácek o poloměru r se šipkou otočenou o natoceni stupňů."""
    k = r / 146

    def bod(x, y, uhel=0.0):
        dx, dy = (x - 150) * k, (y - 150) * k
        a = math.radians(uhel)
        return (cx + dx * math.cos(a) - dy * math.sin(a), cy + dx * math.sin(a) + dy * math.cos(a))

    draw.ellipse((cx - r, cy - r + 10 * k, cx + r, cy + r + 10 * k), fill=LAHEV_TMAVA)
    draw.ellipse((cx - r, cy - r, cx + r, cy + r), fill=TACEK, outline=TACEK_OKRAJ, width=max(1, round(2 * k)))
    for i in range(24):
        velka = i % 3 == 0
        a = math.radians(i * 15)
        r1, r2 = (96 if velka else 100) * k, 108 * k
        draw.line(
            (cx + r1 * math.sin(a), cy - r1 * math.cos(a), cx + r2 * math.sin(a), cy - r2 * math.cos(a)),
            fill=LAHEV,
            width=max(1, round((3.6 if velka else 2.4) * k)),
        )
    draw.polygon([bod(150, 34), bod(159, 16), bod(141, 16)], fill=CEDULE)

    sipka = [bod(150, 56, natoceni), bod(174, 168, natoceni), bod(150, 152, natoceni), bod(126, 168, natoceni)]
    cepice = [bod(150, 56, natoceni), bod(159, 98, natoceni), bod(141, 98, natoceni)]
    draw.polygon(sipka, fill=LEZAK)
    draw.polygon(cepice, fill=PENA)
    draw.line(sipka + [sipka[0], sipka[1]], fill=LAHEV_TMAVA, width=max(2, round(4 * k)), joint="curve")


def obrazek(sirka, vyska, polomer, natoceni, soubor):
    v = VYHLAZENI
    img = Image.new("RGB", (sirka * v, vyska * v), LAHEV)
    tacek(ImageDraw.Draw(img), sirka * v / 2, vyska * v / 2, polomer * v, natoceni)
    img.resize((sirka, vyska), Image.LANCZOS).save(KOREN / soubor, optimize=True)
    print(soubor)


if __name__ == "__main__":
    # Poloměr 38 % strany nechává tácek v bezpečné zóně maskovaných ikon.
    for strana in (180, 192, 512):
        obrazek(strana, strana, strana * 0.38, 35, f"icon-{strana}.png")
    obrazek(1200, 630, 250, 35, "og.png")
