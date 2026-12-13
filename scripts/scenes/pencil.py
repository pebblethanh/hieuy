#!/usr/bin/env python3
"""Makes public/scenes/pencil.webp: a tileable colored-pencil texture (diagonal strokes where the
paper shows through, plus a few darker ones) laid over the welcome-page scenes. It is mid-grey with
lighter and darker strokes, blended with `mix-blend-mode: soft-light` (grey changes nothing).
    python3 scripts/scenes/pencil.py"""
import math, random
from PIL import Image, ImageDraw

N, SEED = 360, 7
img = Image.new("L", (N, N), 128)
d = ImageDraw.Draw(img)
rnd = random.Random(SEED)

def stroke(x, y, length, angle, width, color):
    dx, dy = math.cos(angle) * length / 2, math.sin(angle) * length / 2
    for ox in (-N, 0, N):          # draw the copies that wrap around, so the tile is seamless
        for oy in (-N, 0, N):
            d.line([(x - dx + ox, y - dy + oy), (x + dx + ox, y + dy + oy)], fill=color, width=width)

for _ in range(1500):              # light strokes: paper showing through the colour
    a = math.radians(-32 + rnd.uniform(-7, 7))
    stroke(rnd.uniform(0, N), rnd.uniform(0, N), rnd.uniform(14, 58), a, rnd.choice((1, 1, 2)), rnd.randint(165, 235))
for _ in range(600):              # darker strokes: pressure in the pencil
    a = math.radians(-32 + rnd.uniform(-9, 9))
    stroke(rnd.uniform(0, N), rnd.uniform(0, N), rnd.uniform(10, 40), a, 1, rnd.randint(70, 105))

img.convert("RGB").save("public/scenes/pencil.webp", "WEBP", quality=38, method=6)
print("public/scenes/pencil.webp", N, "px")
