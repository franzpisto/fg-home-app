#!/usr/bin/env python3
"""VECCHIO generatore (casa bianca su gradiente), non più usato: le icone attuali (fg-*) vengono da scripts/fg-icon-source.svg (marmotta alla finestra), esportato a 1024 px e ridimensionato. Uso storico: python3 scripts/make-icons.py"""
import os
from PIL import Image, ImageDraw

OUT = os.path.join(os.path.dirname(__file__), '..', 'public', 'icons')
S = 1024  # canvas di lavoro (supersampling)

def gradient(size):
    a, b = (10, 132, 255), (48, 208, 190)  # #0A84FF -> teal
    img = Image.new('RGB', (size, size))
    px = img.load()
    for y in range(size):
        for x in range(size):
            t = (x + y) / (2 * (size - 1))
            px[x, y] = tuple(round(a[i] + (b[i] - a[i]) * t) for i in range(3))
    return img

def house(scale):
    """Maschera della casa (stessa forma del glifo UI), scale = frazione del lato occupata."""
    m = Image.new('L', (S, S), 0)
    d = ImageDraw.Draw(m)
    w = S * scale
    cx, cy = S / 2, S / 2 + S * 0.02 * scale
    def P(x, y):  # coordinate glifo 24x24 -> canvas
        return (cx + (x - 12) / 16 * w, cy + (y - 12) / 16 * w)
    roof = [P(2.2, 11.8), P(12, 2.6), P(21.8, 11.8), P(21.8, 12.6), P(20, 12.6), P(20, 21), P(4, 21), P(4, 12.6), P(2.2, 12.6)]
    d.polygon(roof, fill=255)
    door = [P(9.6, 21.5), P(9.6, 15.2), P(14.4, 15.2), P(14.4, 21.5)]
    d.rounded_rectangle([door[1][0], door[1][1], door[2][0], door[3][1]], radius=w * 0.02, fill=0)
    return m

def render(size, scale, full_bleed=True, mono=False):
    if mono:
        base = Image.new('RGBA', (S, S), (0, 0, 0, 0))
        base.paste(Image.new('RGBA', (S, S), (255, 255, 255, 255)), (0, 0), house(scale))
    else:
        base = gradient(S).convert('RGBA')
        base.paste(Image.new('RGBA', (S, S), (255, 255, 255, 255)), (0, 0), house(scale))
    return base.resize((size, size), Image.LANCZOS)

os.makedirs(OUT, exist_ok=True)
render(180, 0.56).convert('RGB').save(f'{OUT}/apple-touch-icon.png')
render(192, 0.56).convert('RGB').save(f'{OUT}/icon-192.png')
render(512, 0.56).convert('RGB').save(f'{OUT}/icon-512.png')
render(512, 0.46).convert('RGB').save(f'{OUT}/icon-maskable-512.png')  # glifo nella safe zone (80%)
render(96, 0.78, mono=True).save(f'{OUT}/badge-96.png')
print('icone generate in', os.path.abspath(OUT))
