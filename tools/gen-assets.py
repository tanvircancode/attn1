#!/usr/bin/env python3
"""Generate every raster asset in this project.

No stock photography, no licensed footage, nothing traced from another site —
each image is synthesised here so the whole build is original and can be
regenerated or restyled from one file.

    python3 tools/gen-assets.py
"""

import math
import os
import random
from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageOps

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
A = lambda *p: os.path.join(ROOT, "assets", *p)

INK = (20, 20, 20)
PAPER = (242, 241, 237)
ACCENT = (232, 84, 47)

HELV = "/System/Library/Fonts/HelveticaNeue.ttc"
FUTURA = "/System/Library/Fonts/Supplemental/Futura.ttc"


def font(size, bold=False):
    try:
        return ImageFont.truetype(HELV, size, index=2 if bold else 0)
    except Exception:
        return ImageFont.load_default()


def display_font(size):
    try:
        return ImageFont.truetype(FUTURA, size, index=0)
    except Exception:
        return font(size, True)


# ---------------------------------------------------------------- noise field
def field(w, h, cell, blur, seed):
    """A smooth pseudo-random height field, built by upscaling coarse noise."""
    rnd = random.Random(seed)
    sw, sh = max(2, w // cell), max(2, h // cell)
    small = Image.new("L", (sw, sh))
    small.putdata([rnd.randrange(256) for _ in range(sw * sh)])
    big = small.resize((w, h), Image.BICUBIC)
    return big.filter(ImageFilter.GaussianBlur(blur))


def contours(w, h, cell, levels, seed, line=1):
    """Contour lines of a noise field — posterise, then take the edges."""
    f = field(w, h, cell, cell * 0.35, seed)
    f = ImageOps.autocontrast(f)
    banded = ImageOps.posterize(f, 8 - levels)
    edges = banded.filter(ImageFilter.FIND_EDGES)
    edges = edges.point(lambda v: 255 if v > 8 else 0)
    if line > 1:
        edges = edges.filter(ImageFilter.MaxFilter(line * 2 + 1))
    return edges


# ------------------------------------------------------------------ hero art
def hero_layers():
    """Three parallax layers of engraved 'sounding line' topography.

    Stands in for the reference's grayscale hero video: same job (ambient,
    desaturated, slowly moving), but drawn rather than filmed so it's ours.
    """
    W, H = 1600, 1000
    specs = [
        # cell, levels, seed, line, alpha, tint
        (150, 5, 11, 1, 235, 58),
        (90, 6, 27, 1, 195, 88),
        (52, 6, 43, 1, 150, 116),
    ]
    for i, (cell, levels, seed, line, alpha, tint) in enumerate(specs, 1):
        mask = contours(W, H, cell, levels, seed, line)

        # Fade the drawing out toward the left so headline copy stays readable.
        grad = Image.new("L", (W, 1))
        gd = ImageDraw.Draw(grad)
        for x in range(W):
            t = x / W
            v = 0 if t < 0.34 else min(1.0, (t - 0.34) / 0.44)
            gd.point((x, 0), fill=int(255 * (v ** 1.5)))
        grad = grad.resize((W, H))

        # A soft radial mass so the drawing reads as one *form* sitting in the
        # composition rather than wallpaper covering half the viewport.
        mass = Image.new("L", (W, H), 0)
        md = ImageDraw.Draw(mass)
        cx, cy = int(W * 0.80), int(H * 0.56)
        rx, ry = int(W * 0.42), int(H * 0.52)
        md.ellipse([cx - rx, cy - ry, cx + rx, cy + ry], fill=255)
        mass = mass.filter(ImageFilter.GaussianBlur(W * 0.11))

        a = ImageChopsMultiply(mask, grad)
        a = ImageChopsMultiply(a, mass)
        a = a.point(lambda v: int(v * alpha / 255))

        c = tint
        layer = Image.new("RGBA", (W, H), (c, c, c, 0))
        layer.putalpha(a)
        layer.save(A("hero", "ridge-%d.png" % i))


def ImageChopsMultiply(a, b):
    from PIL import ImageChops
    return ImageChops.multiply(a, b)


# --------------------------------------------------------------- grain tile
def grain():
    S = 220
    rnd = random.Random(5)
    img = Image.new("L", (S, S))
    img.putdata([rnd.randrange(120, 255) for _ in range(S * S)])
    out = Image.new("RGBA", (S, S))
    out.putalpha(img.point(lambda v: 255 - v))
    out.paste((10, 10, 10), (0, 0, S, S), mask=None)
    px = out.load()
    for y in range(S):
        for x in range(S):
            v = img.getpixel((x, y))
            px[x, y] = (18, 18, 18, max(0, v - 190))
    out.save(A("grain.png"))


# ------------------------------------------------------------ mock UI screens
def rr(d, box, r, fill=None, outline=None, width=1):
    d.rounded_rectangle(box, radius=r, fill=fill, outline=outline, width=width)


def shift(c, amt):
    return tuple(max(0, min(255, int(v + amt))) for v in c)


def swatch(w, h, c1, c2, seed=0, texture=True):
    """A soft two-colour panel with organic light and an engraved texture.

    Flat gradients read as wireframe; the contour overlay is what makes these
    stand-in screens look like they contain photography.
    """
    rnd = random.Random(seed)
    a = shift(c1, rnd.randrange(-18, 19))
    b = shift(c2, rnd.randrange(-18, 19))
    g = Image.new("RGB", (w, h), a)
    d = ImageDraw.Draw(g)
    for y in range(h):
        t = y / max(1, h - 1)
        d.line([(0, y), (w, y)], fill=tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3)))

    blob = Image.new("L", (w, h), 0)
    bd = ImageDraw.Draw(blob)
    for _ in range(3):
        cx, cy = rnd.randrange(w), rnd.randrange(h)
        rad = rnd.randrange(int(w * 0.25), int(w * 0.7))
        bd.ellipse([cx - rad, cy - rad, cx + rad, cy + rad], fill=110)
    blob = blob.filter(ImageFilter.GaussianBlur(max(4, w * 0.14)))
    g = Image.composite(Image.new("RGB", (w, h), b), g, blob)

    if texture and w > 60:
        cell = max(8, w // 9)
        lines = contours(w, h, cell, 6, seed * 31 + 5)
        light = sum(a) / 3 > 128
        over = Image.new("RGBA", (w, h), (0, 0, 0, 0) if light else (255, 255, 255, 0))
        over.putalpha(lines.point(lambda v: v // (5 if light else 4)))
        g = g.convert("RGBA")
        g.alpha_composite(over)
        g = g.convert("RGB")
    return g


PROJECTS = [
    dict(key="kelp", name="Kelp & Ember", kind="restaurant",
         c1=(28, 22, 18), c2=(196, 104, 44), accent=(255, 214, 120)),
    dict(key="northaven", name="Northaven", kind="shop",
         c1=(247, 245, 240), c2=(214, 218, 210), accent=(58, 92, 74)),
    dict(key="tideline", name="Tideline", kind="marketplace",
         c1=(238, 244, 248), c2=(206, 226, 238), accent=(20, 106, 148)),
    dict(key="ledgerly", name="Ledgerly", kind="dashboard",
         c1=(15, 16, 20), c2=(28, 30, 40), accent=(120, 220, 170)),
    dict(key="marrow", name="Studio Marrow", kind="portfolio",
         c1=(243, 241, 236), c2=(228, 224, 216), accent=(232, 84, 47)),
    dict(key="halo", name="Halo Health", kind="app",
         c1=(250, 248, 255), c2=(232, 228, 248), accent=(96, 78, 220)),
]


def bar(d, x, y, w, h, c, r=None):
    rr(d, [x, y, x + w, y + h], r if r is not None else h // 2, fill=c)


SECTION_LABEL = {
    "restaurant": "On the menu",
    "shop": "New arrivals",
    "marketplace": "Near you",
    "dashboard": "This quarter",
    "portfolio": "Selected work",
    "app": "Your week",
}


def mock_screen(p):
    """A long product screenshot, clipped by the card like the reference's."""
    W, H = 1200, 2000
    light = sum(p["c1"]) / 3 > 140
    ink = (24, 24, 26) if light else (250, 250, 250)
    dim = (24, 24, 26, 120) if light else (255, 255, 255, 140)
    img = Image.new("RGB", (W, H), p["c1"] if light else (12, 12, 14))
    d = ImageDraw.Draw(img)

    # nav
    d.rectangle([0, 0, W, 78], fill=p["c1"] if light else (16, 16, 20))
    bar(d, 48, 30, 120, 18, ink)
    for i in range(4):
        bar(d, 480 + i * 108, 34, 74, 10, tuple(list(ink[:3]) + []) if False else ink, r=5)
    rr(d, [W - 220, 22, W - 48, 60], 19, fill=p["accent"])

    # hero band
    hero_h = 520
    hero = swatch(W, hero_h, p["c1"], p["c2"], seed=hash(p["key"]) % 999)
    img.paste(hero, (0, 78))
    d = ImageDraw.Draw(img)
    hi = (255, 255, 255) if not light else (24, 24, 26)
    f1 = display_font(72)
    d.text((60, 200), p["name"], font=f1, fill=hi)
    f2 = font(26)
    d.text((62, 300), {"restaurant": "Fire-cooked, harbour-side.",
                       "shop": "Objects for the long run.",
                       "marketplace": "Every trade on the water.",
                       "dashboard": "Books that close themselves.",
                       "portfolio": "Identity, print, motion.",
                       "app": "Care between appointments."}[p["kind"]],
           font=f2, fill=hi)
    rr(d, [60, 360, 260, 416], 28, fill=p["accent"])

    y = 78 + hero_h + 60
    surface = (255, 255, 255) if light else (22, 22, 26)
    hair = (0, 0, 0, 26) if light else (255, 255, 255, 26)
    hairline = (226, 224, 218) if light else (44, 44, 50)

    # section label + heading
    bar(d, 60, y, 84, 8, p["accent"], r=4)
    d.text((60, y + 26), SECTION_LABEL[p["kind"]], font=font(32, True), fill=ink)
    y += 96

    # a row of product / project cards on their own surface
    cols, gap = 3, 22
    cw = (W - 120 - gap * (cols - 1)) // cols
    ch = int(cw * 1.22)
    for col in range(cols):
        x = 60 + col * (cw + gap)
        rr(d, [x, y, x + cw, y + ch], 16, fill=surface)
        tile = swatch(cw - 24, int(cw * 0.72), p["c2"], p["c1"],
                      seed=col * 7 + abs(hash(p["key"])) % 50)
        img.paste(tile.resize((cw - 24, int(cw * 0.72))), (x + 12, y + 12))
        d = ImageDraw.Draw(img)
        ty = y + 12 + int(cw * 0.72) + 22
        bar(d, x + 16, ty, int(cw * 0.62), 11, ink, r=6)
        bar(d, x + 16, ty + 24, int(cw * 0.38), 9, shift(ink, 90 if not light else 120), r=5)
        rr(d, [x + 16, ty + 48, x + 16 + 78, ty + 76], 14, fill=p["accent"])
    y += ch + 72

    # a split block: one large frame beside a list of rows
    fw = int(W * 0.52)
    fh = 360
    big = swatch(fw - 60, fh, p["c1"], p["c2"], seed=abs(hash(p["key"])) % 97 + 3)
    img.paste(big, (60, y))
    d = ImageDraw.Draw(img)
    lx = 60 + fw
    bar(d, lx, y + 6, 160, 10, p["accent"], r=5)
    for i in range(4):
        ry = y + 46 + i * 78
        bar(d, lx, ry, 300 - i * 26, 13, ink, r=6)
        bar(d, lx, ry + 26, 210 - i * 18, 9, shift(ink, 90 if not light else 120), r=5)
        d.line([(lx, ry + 58), (W - 60, ry + 58)], fill=hairline, width=1)
    y += fh + 76

    # footer band
    d.rectangle([0, y, W, H], fill=(16, 16, 20) if light else (8, 8, 10))
    d.text((60, y + 64), "Let's build.", font=display_font(54), fill=(250, 250, 250))
    for i in range(3):
        bar(d, 60, y + 168 + i * 34, 320 - i * 60, 11, (255, 255, 255), r=6)

    img = img.filter(ImageFilter.SMOOTH)
    img.save(A("work", "%s.jpg" % p["key"]), quality=82, optimize=True)


def service_thumbs():
    """Twelve 112px thumbs (2× of the 56px slot) for the fanned stacks."""
    # Muted, photographic tones. Saturated primaries at 56px read as toy icons
    # on the dark panel and pull attention off the type, which is the point of
    # the section.
    palettes = [
        [[(44, 46, 52), (108, 114, 124)], [(58, 52, 46), (126, 112, 96)], [(38, 48, 56), (96, 116, 128)]],
        [[(30, 34, 40), (92, 100, 112)], [(52, 46, 44), (118, 104, 96)], [(34, 42, 44), (100, 112, 110)]],
        [[(60, 48, 40), (140, 116, 94)], [(46, 44, 50), (112, 106, 118)], [(40, 40, 38), (118, 114, 106)]],
        [[(36, 44, 48), (98, 116, 122)], [(56, 50, 44), (132, 118, 100)], [(42, 42, 46), (108, 106, 116)]],
    ]
    idx = 0
    for s in range(1, 5):
        for j, v in enumerate("abc"):
            c1, c2 = palettes[s - 1][j]
            idx += 1
            img = swatch(112, 112, c1, c2, seed=idx * 13)
            # one faint highlight so no two thumbs read identically
            d = ImageDraw.Draw(img, "RGBA")
            rnd = random.Random(idx)
            x, y = rnd.randrange(6, 70), rnd.randrange(6, 70)
            w = rnd.randrange(26, 52)
            if idx % 3 == 0:
                d.ellipse([x, y, x + w, y + w], outline=(255, 255, 255, 46), width=2)
            elif idx % 3 == 1:
                d.line([x, y + w, x + w, y], fill=(255, 255, 255, 40), width=2)
            else:
                rr(d, [x, y, x + w, y + w], 8, outline=(255, 255, 255, 40), width=2)
            img.save(A("services", "s%d-%s.jpg" % (s, v)), quality=82, optimize=True)


def portrait():
    """An abstract founder card — deliberately NOT a fabricated photo of a
    person. Generated texture + initials."""
    W, H = 720, 900
    img = swatch(W, H, (26, 26, 28), (72, 70, 68), seed=99)
    lines = contours(W, H, 70, 6, 7).point(lambda v: v // 3)
    tint = Image.new("RGBA", (W, H), (255, 255, 255, 0))
    tint.putalpha(lines)
    img = img.convert("RGBA")
    img.alpha_composite(tint)
    d = ImageDraw.Draw(img)
    d.text((54, int(H * 0.34)), "R", font=display_font(240), fill=(255, 255, 255, 34))
    img.convert("RGB").save(A("people", "founder.jpg"), quality=84, optimize=True)


LOGOS = ["Cassini", "Bellwether", "Norrland", "Quartz Bay", "Uplift", "Meridian Co"]


def logos():
    for name in LOGOS:
        slug = name.lower().replace(" ", "-")
        w, h = 240, 40
        svg = (
            '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 %d %d" '
            'role="img" aria-label="%s">'
            '<text x="0" y="28" font-family="Outfit, Helvetica, Arial, sans-serif" '
            'font-size="26" font-weight="600" letter-spacing="-1" '
            'fill="currentColor">%s</text></svg>' % (w, h, name, name)
        )
        open(A("logos", "%s.svg" % slug), "w").write(svg)


if __name__ == "__main__":
    for sub in ("hero", "work", "services", "logos", "people"):
        os.makedirs(A(sub), exist_ok=True)
    print("hero…"); hero_layers()
    print("grain…"); grain()
    print("thumbs…"); service_thumbs()
    print("screens…")
    for p in PROJECTS:
        mock_screen(p)
    print("portrait…"); portrait()
    print("logos…"); logos()
    print("done")
