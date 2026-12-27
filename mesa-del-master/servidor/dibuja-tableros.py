"""Pinta los tableros de «Jugar ahora» a partir de los planos de ejemplo.js. Desde mesa-del-master: python3 servidor/dibuja-tableros.py"""
import json, subprocess
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

C = 70
L = json.loads(subprocess.check_output(["node", "-e", 'require("./ejemplo.js");console.log(JSON.stringify(EJEMPLO.LUGARES))']))
rng = np.random.default_rng(27)


def ruido(w, h, escala):
    a = rng.random((h // escala + 2, w // escala + 2)) * 255
    return np.asarray(Image.fromarray(a.astype("uint8")).resize((w, h), Image.BICUBIC), float) / 255


def capa(w, h, color, fuerza, escalas=(140, 45, 12, 3)):
    n = sum(ruido(w, h, e) * p for e, p in zip(escalas, (.4, .3, .2, .1)))
    return np.clip(np.array(color)[None, None] * (1 + (n[..., None] - .5) * fuerza), 0, 255)


def losas(w, h, base, lado, trabado=True):
    im = Image.fromarray(capa(w, h, base, .7).astype("uint8")).convert("RGBA")
    v = Image.new("RGBA", (w, h))
    d = ImageDraw.Draw(v)
    for j, y in enumerate(range(0, h, lado)):
        x = -(lado // 2) * (j % 2) if trabado else 0
        while x < w:
            an = lado + int(rng.integers(-6, 7))
            t = int(rng.integers(-26, 27))
            d.rectangle((x + 1, y + 1, x + an - 2, y + lado - 2), fill=(255, 240, 215, t) if t > 0 else (0, 0, 0, -t))
            d.line((x, y, x + an, y), fill=(0, 0, 0, 95), width=2)
            d.line((x, y, x, y + lado), fill=(0, 0, 0, 95), width=2)
            x += an
    return np.asarray(Image.alpha_composite(im, v).convert("RGB"), float)


def tablas(w, h):
    im = Image.fromarray(capa(w, h, (128, 96, 64), .5, (200, 60, 14, 3)).astype("uint8")).convert("RGBA")
    v = Image.new("RGBA", (w, h))
    d = ImageDraw.Draw(v)
    for x in range(0, w, 23):
        t = int(rng.integers(-34, 30))
        d.rectangle((x, 0, x + 21, h), fill=(255, 225, 180, t) if t > 0 else (0, 0, 0, -t))
        d.line((x, 0, x, h), fill=(20, 12, 6, 190), width=3)
        for y in range(int(rng.integers(0, 260)), h, 260):
            d.line((x, y, x + 22, y), fill=(20, 12, 6, 170), width=2)
            for a in (6, 16):
                d.ellipse((x + a - 1, y + 5, x + a + 2, y + 8), fill=(20, 14, 10, 200))
    return np.asarray(Image.alpha_composite(im, v).convert("RGB"), float)


def agua(w, h, color):
    a = capa(w, h, color, .55, (180, 70, 22, 5))
    n = ruido(w, h, 34) + .5 * ruido(w, h, 13)
    brillo = np.clip(1 - np.abs(n - .75) * 24, 0, 1)[..., None]
    return np.clip(a + brillo * np.array([42, 56, 54]), 0, 255)


def mascara(F, letras, suave):
    m = Image.new("L", (len(F[0]) * C, len(F) * C))
    d = ImageDraw.Draw(m)
    for y, f in enumerate(F):
        for x, c in enumerate(f):
            if c in letras:
                d.rectangle((x * C, y * C, x * C + C - 1, y * C + C - 1), fill=255)
    if not suave:
        return np.asarray(m, float) / 255
    b = np.asarray(m.filter(ImageFilter.GaussianBlur(suave)), float) / 255
    b += (ruido(m.width, m.height, 16) - .5) * .35
    return np.clip((b - .42) / .16, 0, 1)


def objetos(im, F, tipo):
    s = Image.new("RGBA", im.size)
    o = Image.new("RGBA", im.size)
    ds, d = ImageDraw.Draw(s), ImageDraw.Draw(o)
    for y, f in enumerate(F):
        for x, c in enumerate(f):
            if c != "o":
                continue
            X, Y = x * C, y * C
            ds.rectangle((X + 10, Y + 12, X + C + 5, Y + C + 7), fill=(0, 0, 0, 150))
            if tipo == "cripta":
                d.rectangle((X + 4, Y + 4, X + C - 5, Y + C - 5), fill=(122, 124, 116), outline=(40, 42, 40), width=4)
                d.rectangle((X + 14, Y + 14, X + C - 15, Y + C - 15), outline=(78, 82, 76), width=3)
                d.line((X + 35, Y + 22, X + 35, Y + 48), fill=(66, 70, 64), width=4)
            elif (x + y) % 2:
                d.ellipse((X + 6, Y + 6, X + C - 7, Y + C - 7), fill=(108, 72, 42), outline=(38, 30, 26), width=5)
                d.ellipse((X + 17, Y + 17, X + C - 18, Y + C - 18), outline=(66, 44, 28), width=3)
                for a in (24, 34, 44):
                    d.line((X + a, Y + 16, X + a, Y + C - 17), fill=(66, 44, 28), width=2)
            else:
                d.rectangle((X + 5, Y + 5, X + C - 6, Y + C - 6), fill=(134, 98, 58), outline=(52, 34, 20), width=6)
                d.line((X + 10, Y + 10, X + C - 11, Y + C - 11), fill=(70, 46, 26), width=6)
                d.line((X + C - 11, Y + 10, X + 10, Y + C - 11), fill=(70, 46, 26), width=6)
    return Image.alpha_composite(Image.alpha_composite(im, s.filter(ImageFilter.GaussianBlur(5))), o)


def barca(im, x, y, w, h):
    k = Image.new("RGBA", (w, h))
    d = ImageDraw.Draw(k)
    p = [(0, h // 2), (w // 5, 4), (w - 12, 8), (w - 4, h // 2), (w - 12, h - 9), (w // 5, h - 5)]
    d.polygon(p, fill=(70, 46, 28))
    d.polygon([(int(a + (w / 2 - a) * .13), int(b + (h / 2 - b) * .26)) for a, b in p], fill=(120, 86, 54))
    for a in (.38, .62, .82):
        d.rectangle((int(w * a), 12, int(w * a) + 12, h - 13), fill=(84, 56, 34))
    s = Image.new("RGBA", im.size)
    s.paste((0, 0, 0, 150), (x + 5, y + 9), k)
    im = Image.alpha_composite(im, s.filter(ImageFilter.GaussianBlur(6)))
    im.alpha_composite(k, (x, y))
    return im


def bajo(f):
    """El suelo que hay debajo de cada obstáculo: el de la casilla de su izquierda."""
    r = ""
    for c in f:
        r += r[-1] if c == "o" else c
    return r


def pinta(l, tipo):
    F, S = l["plano"], [bajo(f) for f in l["plano"]]
    w, h = len(F[0]) * C, len(F) * C
    suelo = {"muelle": losas(w, h, (112, 108, 98), 35), "faro": tablas(w, h), "cripta": losas(w, h, (104, 110, 106), 70)}[tipo]
    a = suelo
    for letras, capa_, suave in ((",", capa(w, h, (84, 100, 58) if tipo == "faro" else (150, 134, 98), .9, (120, 40, 9, 2)), 10 if tipo == "muelle" else 0),
                                 ("~", agua(w, h, (28, 66, 76) if tipo == "muelle" else (30, 58, 56)), 0 if tipo == "muelle" else 16)):
        m = mascara(S, letras, suave)[..., None]
        if tipo == "cripta" and letras == "~":
            m = m * .84
        a = a * (1 - m) + capa_ * m
    if tipo == "muelle":
        m = mascara(S, "=", 0)
        t = tablas(w, h)
        a = a * (1 - m[..., None]) + t * m[..., None]
        b = np.asarray(Image.fromarray((m * 255).astype("uint8")).filter(ImageFilter.GaussianBlur(14)), float) / 255
        a = a * (1 - .55 * (b * (1 - m) * mascara(F, "~", 0))[..., None])
    M = mascara(F, "#", 0)
    sombra = np.asarray(Image.fromarray((M * 255).astype("uint8")).filter(ImageFilter.GaussianBlur(17)), float) / 255
    a = a * (1 - .62 * (sombra * (1 - M))[..., None])
    a = a * (1 - M[..., None]) + losas(w, h, (66, 64, 62), 35) * M[..., None]
    im = Image.fromarray(np.clip(a, 0, 255).astype("uint8")).convert("RGBA")
    d = ImageDraw.Draw(im)
    for y, f in enumerate(F):
        for x, c in enumerate(f):
            if c != "#":
                continue
            X, Y = x * C, y * C
            for dx, dy, r in ((-1, 0, (X, Y, X, Y + C)), (1, 0, (X + C, Y, X + C, Y + C)), (0, -1, (X, Y, X + C, Y)), (0, 1, (X, Y + C, X + C, Y + C))):
                nx, ny = x + dx, y + dy
                if 0 <= nx < len(f) and 0 <= ny < len(F) and F[ny][nx] != "#":
                    d.line(r, fill=(22, 20, 20), width=7)
    im = objetos(im, F, tipo)
    if tipo == "muelle":
        im = barca(im, 1190, 928, 230, 98)
        im = barca(im, 800, 84, 200, 88)
        d = ImageDraw.Draw(im)
        for x in range(8, 23, 2):
            for y in (3 * C, 13 * C):
                d.ellipse((x * C - 9, y - 9, x * C + 9, y + 9), fill=(58, 40, 26), outline=(20, 14, 10), width=3)
    if tipo == "faro":
        d = ImageDraw.Draw(im)
        cx, cy, r = 19 * C + 35, 8 * C, 118
        d.ellipse((cx - r, cy - r, cx + r, cy + r), fill=(96, 92, 86), outline=(26, 24, 22), width=6)
        for i in range(16):
            t = i / 16 * 2 * np.pi
            d.line((cx + 30 * np.cos(t), cy + 30 * np.sin(t), cx + r * np.cos(t), cy + r * np.sin(t)), fill=(38, 36, 34), width=4)
        d.ellipse((cx - 30, cy - 30, cx + 30, cy + 30), fill=(48, 45, 42), outline=(20, 18, 16), width=4)
        X, Y = 14 * C, 3 * C
        d.rectangle((X + 4, Y + 4, X + C - 5, Y + C - 5), fill=(14, 18, 20), outline=(74, 52, 32), width=8)
    if tipo == "cripta":
        d = ImageDraw.Draw(im)
        cx, cy = 22 * C, 8 * C
        for r, c in ((56, (54, 84, 70)), (45, (86, 122, 98)), (25, (58, 92, 76)), (10, (30, 50, 42))):
            d.ellipse((cx - r, cy - r, cx + r, cy + r), fill=c, outline=(22, 34, 30), width=3)
    yy, xx = np.mgrid[0:h, 0:w]
    v = 1 - .34 * np.clip(((xx / w - .5) ** 2 + (yy / h - .5) ** 2) * 2, 0, 1)
    return Image.fromarray(np.clip(np.asarray(im.convert("RGB"), float) * v[..., None], 0, 255).astype("uint8"))


for l in L:
    nombre = l["img"].rsplit("/", 1)[1].split(".")[0]
    pinta(l, nombre).save(l["img"], quality=80, optimize=True, progressive=True)
