"""Draws all of 몽글몽글 원정대's original art into public/assets:
creature sprite sheets (idle bounce + blink), card art, card frames, element icons, item icons, backgrounds, UI bits.
Usage: python tools/gen_art.py   (needs Pillow; reads ids from src/core/content.ts)"""
import math, os, random, re
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = os.path.join(os.path.dirname(__file__), "..")
OUT = os.path.join(ROOT, "public", "assets")
FONT = "C:/Windows/Fonts/malgunbd.ttf"


def rgb(h, a=255):
    return (int(h[1:3], 16), int(h[3:5], 16), int(h[5:7], 16), a)


def mix(c1, c2, t, a=None):
    return tuple(int(c1[i] + (c2[i] - c1[i]) * t) for i in range(3)) + ((c1[3] if a is None else a),)


def light(c, t=0.4, a=None): return mix(c, (255, 255, 255, 255), t, a)
def dark(c, t=0.35, a=None): return mix(c, (40, 20, 50, 255), t, a)


INK = (58, 40, 66, 255)
WHITE = (255, 255, 255, 255)
BLUSH = (255, 140, 170, 255)
GOLD = rgb("#ffd34d")

# ---------------------------------------------------------------- creatures

SPECS = {
    "bulssi": dict(body=(13, 11, "#ff9a4d"), belly="#ffe6c8", ears="cat", tail="fox", top="flame", mouth="w"),
    "modak": dict(body=(15, 13, "#ff8f45"), belly="#ffe6c8", ears="cat", tail="flame", top="flame2", mouth="w"),
    "hwarong": dict(body=(16, 14, "#ff7a3d"), belly="#ffe0b8", ears="cat", tail="flame", back="flamemane", mouth="smile"),
    "pongdang": dict(body=(14, 10, "#7fd0ff"), belly="#e6f7ff", ears="frog", top="drop", mouth="smile"),
    "pongpong": dict(body=(16, 12, "#6cc4ff"), belly="#e6f7ff", ears="frog", extra=["collar"], mouth="smile"),
    "cheombeong": dict(body=(18, 14, "#56b0f5"), belly="#e6f7ff", ears="frog", top="crown", extra=["collar"], mouth="smile"),
    "saekong": dict(body=(13, 12, "#a5e27f"), belly="#e9ffd6", top="sprout", mouth="w"),
    "kongkong": dict(body=(15, 13, "#94d96e"), belly="#e9ffd6", ears="leaf", top="sprout", mouth="w"),
    "kongnamu": dict(body=(17, 14, "#80cc62"), belly="#e9ffd6", top="canopy", mouth="smile"),
    "banditt": dict(body=(11, 10, "#6b5f8f"), belly="#a99ccf", ears="antenna", tail="glow", back="wings", mouth="o"),
    "seongnyang": dict(body=(13, 11, "#ef6a5a"), belly="#ffd6cc", ears="catflame", tail="cat", mouth="fang"),
    "gungoma": dict(body=(15, 11, "#a1608f"), belly="#ffd36b", top="steam", mouth="w", shape="bean"),
    "haeparing": dict(body=(13, 11, "#ffb8de"), belly="#ffe6f3", shape="dome", extra=["tentacles"], mouth="o"),
    "mulbang": dict(body=(14, 10, "#3f9e98"), belly="#9fe0d8", ears="antenna", extra=["shellline"], mouth="smile"),
    "jogaerong": dict(body=(10, 8, "#fff0f5"), belly=None, back="clamback", top="clamtop", mouth="o"),
    "beoseogi": dict(body=(11, 10, "#f7e8cc"), belly=None, top="cap", mouth="w"),
    "ipsaebeol": dict(body=(12, 10, "#ffd84d"), belly=None, ears="antenna", back="leafwings", tail="stinger", extra=["stripes"], mouth="smile"),
    "ikkigom": dict(body=(16, 13, "#9a7552"), belly="#e8cfae", ears="bear", extra=["moss"], mouth="w", eyes="sleepy"),
    "mochi": dict(body=(14, 11, "#fffaf2"), belly=None, ears="bunny", mouth="w", blush=2),
    "somgureum": dict(body=(14, 11, "#ffffff"), belly=None, back="cloud", ears="curl", mouth="o", face="#efe6ff"),
    "byeolttong": dict(body=(11, 10, "#ffe066"), belly="#fff6c2", top="star", back="wings", mouth="beak"),
    "haesaja": dict(body=(15, 13, "#ffc94d"), belly="#fff1c2", ears="bear", back="rays", mouth="smile", extra=["sparkle"]),
    "haneulgorae": dict(body=(20, 12, "#6fb7ff"), belly="#e6f4ff", tail="fin", top="spout", mouth="smile", extra=["sparkle"], shape="bean"),
    "supjigi": dict(body=(15, 13, "#a6dc82"), belly="#f0ffe0", ears="leaf", top="antlers", mouth="smile", extra=["sparkle"]),
    "meokgu": dict(body=(13, 10, "#8d92a3"), belly=None, back="cloud", mouth="o", eyes="angry"),
    "songi": dict(body=(14, 12, "#f7e8cc"), belly=None, top="bigcap", extra=["mustache"], mouth="smile", eyes="angry", boss=True),
    "kkomul": dict(body=(14, 12, "#a785d6"), belly="#d9c7f2", back="legs", extra=["yarn"], mouth="fang", eyes="angry", boss=True),
    "dandansora": dict(body=(12, 10, "#ff7a6b"), belly="#ffd0c4", back="spiral", extra=["claws"], mouth="smile", eyes="angry", boss=True),
    "meokgureum": dict(body=(16, 13, "#625e78"), belly=None, back="cloud", top="hat", mouth="smile", eyes="witch", boss=True),
}


def creature(spec, blink=False):
    k = 1.5 if spec.get("boss") else 1.0
    S = int(48 * k)
    img = Image.new("RGBA", (S, S))
    d = ImageDraw.Draw(img)
    rx, ry, col = spec["body"]
    rx, ry = int(rx * k), int(ry * k)
    base = rgb(col)
    shade, hi = dark(base, 0.22), light(base, 0.55)
    cx, cy = S // 2, S - 4 - ry  # feet on the ground line
    top = cy - ry
    shape = spec.get("shape", "round")
    u = k  # unit

    def E(x, y, ax, ay, c):  # filled ellipse by center/radii
        d.ellipse([x - ax, y - ay, x + ax, y + ay], fill=c)

    def flame(x, y, s, c1="#ff6a3d", c2="#ffb84d", c3="#fff3a0"):
        pts = lambda f, oy: [(x + s * f * 0.6 * math.sin(t) * math.sin(t / 2), y + oy - s * f * math.cos(t)) for t in (i * 2 * math.pi / 24 for i in range(24))]
        d.polygon(pts(1, 0), fill=rgb(c1)); d.polygon(pts(0.68, s * 0.3), fill=rgb(c2)); d.polygon(pts(0.38, s * 0.55), fill=rgb(c3))

    def drop(x, y, s, c="#8fd8ff"):
        pts = [(x + s * 0.62 * math.sin(t) * math.sin(t / 2), y - s * math.cos(t)) for t in (i * 2 * math.pi / 24 for i in range(24))]
        d.polygon(pts, fill=rgb(c)); E(x - s * 0.18, y + s * 0.15, max(1, s * 0.14), max(1, s * 0.2), WHITE)

    def leaf(x, y, w, h, ang, c="#7fd068"):
        ca, sa = math.cos(ang), math.sin(ang)
        pts = [(x + (0.45 * w * math.sin(t)) * ca - (-h * math.cos(t)) * sa, y + (0.45 * w * math.sin(t)) * sa + (-h * math.cos(t)) * ca) for t in (i * 2 * math.pi / 20 for i in range(20))]
        d.polygon(pts, fill=rgb(c))

    def star(x, y, r, c=GOLD):
        d.polygon([(x + (r if i % 2 == 0 else r * 0.45) * math.cos(-math.pi / 2 + i * math.pi / 5), y + (r if i % 2 == 0 else r * 0.45) * math.sin(-math.pi / 2 + i * math.pi / 5)) for i in range(10)], fill=c)

    back, ears, tail, topf = spec.get("back"), spec.get("ears"), spec.get("tail"), spec.get("top")
    extra = spec.get("extra", [])

    # ---- behind the body
    if back == "flamemane":
        for i in range(7):
            a = math.pi + i * math.pi / 6
            flame(cx + math.cos(a) * rx * 0.9, top + ry * 0.5 + math.sin(a) * ry * 0.9, 7 * u)
    if back == "rays":
        for i in range(12):
            a = i * math.pi / 6
            d.polygon([(cx + math.cos(a - 0.22) * rx * 0.8, cy - ry * 0.25 + math.sin(a - 0.22) * ry * 0.8), (cx + math.cos(a) * (rx + 8 * u), cy - ry * 0.25 + math.sin(a) * (ry + 8 * u)), (cx + math.cos(a + 0.22) * rx * 0.8, cy - ry * 0.25 + math.sin(a + 0.22) * ry * 0.8)], fill=rgb("#ff9a3d"))
    if back in ("wings",):
        E(cx - rx * 0.6, top + ry * 0.4, 6 * u, 4 * u, (235, 245, 255, 255)); E(cx + rx * 0.1, top + ry * 0.2, 6 * u, 4 * u, (235, 245, 255, 255))
    if back == "leafwings":
        leaf(cx - rx * 0.5, top + ry * 0.3, 9 * u, 8 * u, -0.9, "#9fe07a"); leaf(cx + rx * 0.2, top + ry * 0.2, 9 * u, 8 * u, -0.4, "#b8ec92")
    if back == "cloud":
        for i in range(9):
            a = math.pi * 0.95 + i * math.pi * 1.1 / 8
            E(cx + math.cos(a) * rx * 0.95, cy + math.sin(a) * ry * 0.9, 5 * u, 5 * u, light(base, 0.15))
    if back == "clamback":
        E(cx, cy + ry * 0.3, rx + 5 * u, ry * 0.75, rgb("#ffc2a6")); d.arc([cx - rx - 5 * u, cy - ry * 0.4, cx + rx + 5 * u, cy + ry * 1.05], 20, 160, fill=rgb("#e89a7e"), width=int(u))
    if back == "legs":
        for side in (-1, 1):
            for i in range(3):
                y = cy - ry * 0.2 + i * 5 * u
                d.line([(cx + side * rx * 0.7, y), (cx + side * (rx + 7 * u), y - 5 * u), (cx + side * (rx + 10 * u), y + 4 * u)], fill=dark(base, 0.4), width=int(2 * u))
    if back == "spiral":
        sc = rgb("#ff9e7a")
        E(cx - rx * 0.55, cy - ry * 0.55, rx * 1.15, ry * 1.25, sc)
        for r in range(4):
            d.arc([cx - rx * 0.55 - (r + 1) * 3.5 * u, cy - ry * 0.55 - (r + 1) * 3.5 * u, cx - rx * 0.55 + (r + 1) * 3.5 * u, cy - ry * 0.55 + (r + 1) * 3.5 * u], 200 + r * 40, 520 + r * 40, fill=dark(sc, 0.25), width=int(2 * u))
    if tail == "fox":
        E(cx - rx - 2 * u, cy - 1 * u, 7 * u, 5 * u, base); E(cx - rx - 6 * u, cy - 3 * u, 3 * u, 3 * u, rgb("#fff1d6"))
    if tail == "cat":
        d.line([(cx - rx + 2 * u, cy + ry * 0.3), (cx - rx - 6 * u, cy - ry * 0.4), (cx - rx - 4 * u, cy - ry * 0.9)], fill=base, width=int(3 * u))
    if tail == "flame":
        flame(cx - rx - 2 * u, cy, 9 * u)
    if tail == "glow":
        E(cx - rx - 1 * u, cy + 1 * u, 5 * u, 5 * u, rgb("#fff36b")); E(cx - rx - 1 * u, cy + 1 * u, 3 * u, 3 * u, WHITE)
    if tail == "fin":
        d.polygon([(cx - rx + 4 * u, cy), (cx - rx - 8 * u, cy - 9 * u), (cx - rx - 5 * u, cy), (cx - rx - 8 * u, cy + 7 * u)], fill=base)
    if tail == "stinger":
        leaf(cx - rx - 2 * u, cy + 2 * u, 5 * u, 6 * u, -1.6, "#7fd068")
    # ears sit behind the head
    if ears in ("cat", "catflame"):
        for sx in (-1, 1):
            ex = cx + sx * rx * 0.55
            d.polygon([(ex - 5 * u, top + 4 * u), (ex + 5 * u, top + 4 * u), (ex + sx * 1 * u, top - 7 * u)], fill=base)
            d.polygon([(ex - 2.5 * u, top + 3 * u), (ex + 2.5 * u, top + 3 * u), (ex + sx * 0.5 * u, top - 3 * u)], fill=light(base, 0.45))
            if ears == "catflame": flame(ex + sx * 1 * u, top - 7 * u, 4 * u)
    if ears == "bunny":
        for sx in (-1, 1):
            E(cx + sx * 5 * u, top - 7 * u, 3.5 * u, 10 * u, base); E(cx + sx * 5 * u, top - 6 * u, 1.5 * u, 7 * u, rgb("#ffc9d6"))
    if ears == "bear":
        for sx in (-1, 1):
            E(cx + sx * rx * 0.65, top + 2 * u, 4.5 * u, 4.5 * u, base); E(cx + sx * rx * 0.65, top + 2 * u, 2.5 * u, 2.5 * u, light(base, 0.4))
    if ears == "frog":
        for sx in (-1, 1):
            E(cx + sx * rx * 0.45 + 2 * u, top + 1 * u, 5.5 * u, 5.5 * u, base)
    if ears == "leaf":
        leaf(cx - rx * 0.7, top + 3 * u, 6 * u, 9 * u, -0.7, "#7fd068"); leaf(cx + rx * 0.7, top + 3 * u, 6 * u, 9 * u, 0.7, "#7fd068")
    if ears == "curl":
        for sx in (-1, 1):
            d.arc([cx + sx * rx * 0.7 - 4 * u, top - 1 * u, cx + sx * rx * 0.7 + 4 * u, top + 7 * u], 180, 450, fill=rgb("#c9b8a8"), width=int(2 * u))
    if ears == "antenna":
        for sx in (-1, 1):
            d.line([(cx + sx * 3 * u + 2 * u, top + 2 * u), (cx + sx * 7 * u + 3 * u, top - 7 * u)], fill=dark(base, 0.3), width=max(1, int(u)))
            E(cx + sx * 7 * u + 3 * u, top - 7 * u, 2 * u, 2 * u, rgb("#ffe36b") if spec["body"][2] == "#6b5f8f" else dark(base, 0.2))

    # ---- body
    if shape == "dome":
        d.chord([cx - rx, top, cx + rx, cy + ry], 180, 360, fill=shade)
        d.chord([cx - rx + 1, top + 1, cx + rx - 2, cy + ry - 2], 180, 360, fill=base)
        d.rectangle([cx - rx + 2, cy - 1, cx + rx - 2, cy + 2 * u], fill=base)
    else:
        E(cx, cy, rx, ry, shade)
        E(cx - 1, cy - 1, rx - 1, ry - 1, base)
    E(cx - rx * 0.45, cy - ry * 0.5, max(1, rx * 0.22), max(1, ry * 0.16), hi)
    if spec.get("belly"):
        E(cx + 1 * u, cy + ry * 0.35, rx * 0.6, ry * 0.5, rgb(spec["belly"]))
    if spec.get("face"):
        E(cx + 2 * u, cy - ry * 0.05, rx * 0.65, ry * 0.6, rgb(spec["face"]))
    if "stripes" in extra:
        for i in (-1, 1):
            d.line([(cx + i * 4 * u, cy - ry + 2), (cx + i * 4 * u - 2 * u, cy + ry - 2)], fill=rgb("#5a4a3a"), width=int(2 * u))
    if "shellline" in extra:
        d.line([(cx - 6 * u, top + 2 * u), (cx - 6 * u, cy + ry - 2)], fill=dark(base, 0.35), width=max(1, int(u)))
    if "moss" in extra:
        for x, y, r in ((-6, -9, 4), (2, -11, 3.5), (8, -7, 3)):
            E(cx + x * u, cy + y * u, r * u, r * 0.7 * u, rgb("#7fd068"))
    if "tentacles" in extra:
        for i in range(5):
            x = cx - rx + 4 * u + i * (2 * rx - 8 * u) / 4
            for j in range(3):
                E(x + (1 if j % 2 else -1) * u, cy + 3 * u + j * 3 * u, 1.5 * u, 1.8 * u, light(base, 0.1))
    if "collar" in extra:
        for i in range(6):
            E(cx - rx * 0.7 + i * rx * 0.28, cy + ry * 0.15, 2.5 * u, 2.5 * u, (230, 248, 255, 255))
    if "claws" in extra:
        for sx, sz in ((1, 1.0), (-1, 0.7)):
            px = cx + sx * (rx + 3 * u)
            E(px, cy + 1 * u, 6 * sz * u, 5 * sz * u, rgb("#ff5e4d"))
            d.polygon([(px + sx * 1 * u, cy - 1 * u), (px + sx * 7 * sz * u, cy - 4 * u), (px + sx * 5 * sz * u, cy + 1 * u)], fill=(0, 0, 0, 0))
    if "yarn" in extra:
        E(cx + rx + 3 * u, cy + ry * 0.4, 6 * u, 6 * u, rgb("#ff9ec4"))
        for i in range(3):
            d.arc([cx + rx - 3 * u + i, cy + ry * 0.4 - 6 * u + i, cx + rx + 9 * u - i, cy + ry * 0.4 + 6 * u - i], 200 + i * 30, 340 + i * 30, fill=rgb("#e06aa0"), width=max(1, int(u)))
    # feet
    if shape != "dome" and back != "clamback":
        for sx in (-1, 1):
            E(cx + sx * rx * 0.45, cy + ry - 1, 3.5 * u, 2 * u, shade)

    # ---- on top of the head
    if topf == "flame": flame(cx + 1 * u, top + 1 * u, 6 * u)
    if topf == "flame2": flame(cx + 1 * u, top + 1 * u, 8 * u)
    if topf == "drop": drop(cx + 2 * u, top - 1 * u, 7 * u)
    if topf == "spout":
        for i in range(3): drop(cx + 3 * u + (i - 1) * 4 * u, top - 3 * u - (i % 2) * 3 * u, 3.5 * u)
    if topf == "sprout":
        d.line([(cx + 1 * u, top + 1), (cx + 1 * u, top - 4 * u)], fill=rgb("#5aa84a"), width=max(1, int(u)))
        leaf(cx - 2 * u, top - 4 * u, 6 * u, 5 * u, -1.0); leaf(cx + 4 * u, top - 4 * u, 6 * u, 5 * u, 1.0, "#9be27a")
    if topf == "canopy":
        for x, y, r in ((-8, -2, 6), (0, -6, 7), (8, -2, 6), (-4, 2, 6), (5, 2, 6)):
            E(cx + x * u, top + y * u, r * u, r * 0.8 * u, rgb("#5fb84a" if y < 0 else "#7fd068"))
        for x, y in ((-6, -4), (4, -8), (8, 0)):
            E(cx + x * u, top + y * u, 1.5 * u, 1.5 * u, rgb("#ff9ec4"))
    if topf == "crown":
        w = 7 * u
        d.polygon([(cx - w, top + 2 * u), (cx - w, top - 5 * u), (cx - w / 2, top - 1 * u), (cx, top - 7 * u), (cx + w / 2, top - 1 * u), (cx + w, top - 5 * u), (cx + w, top + 2 * u)], fill=GOLD)
        E(cx, top - 1 * u, 2 * u, 2 * u, rgb("#5cb8ff"))
    if topf == "star": star(cx + 2 * u, top - 2 * u, 5.5 * u)
    if topf == "steam":
        for i, (x, y) in enumerate(((-4, -4), (2, -8), (6, -3))):
            E(cx + x * u, top + y * u, 2.5 * u, 2.5 * u, (255, 255, 255, 230))
    if topf == "cap":
        d.chord([cx - rx - 6 * u, top - 9 * u, cx + rx + 6 * u, top + 11 * u], 180, 360, fill=rgb("#c97b4a"))
        for x, y in ((-7, -4), (3, -6), (9, -1)): E(cx + x * u, top + y * u, 2 * u, 1.6 * u, rgb("#ffe9c9"))
    if topf == "bigcap":
        d.chord([cx - rx - 10 * u, top - 12 * u, cx + rx + 10 * u, top + 14 * u], 180, 360, fill=rgb("#e05a4f"))
        for x, y, r in ((-12, -3, 3), (-3, -8, 3.5), (8, -5, 3), (14, 0, 2)): E(cx + x * u, top + y * u, r * u, r * 0.8 * u, WHITE)
        crown_y = top - 12 * u
        d.polygon([(cx - 5 * u, crown_y + 2 * u), (cx - 5 * u, crown_y - 3 * u), (cx - 2 * u, crown_y), (cx, crown_y - 5 * u), (cx + 2 * u, crown_y), (cx + 5 * u, crown_y - 3 * u), (cx + 5 * u, crown_y + 2 * u)], fill=GOLD)
    if topf == "clamtop":
        d.chord([cx - rx - 6 * u, top - 7 * u, cx + rx + 6 * u, top + 9 * u], 180, 360, fill=rgb("#ffcfb3"))
        for i in range(-2, 3): d.line([(cx, top + 1 * u), (cx + i * 5 * u, top - 6 * u)], fill=rgb("#eba98c"), width=max(1, int(u)))
        E(cx + rx + 2 * u, cy + 2 * u, 2.5 * u, 2.5 * u, (250, 245, 255, 255))  # pearl
    if topf == "antlers":
        for sx in (-1, 1):
            bx = cx + sx * 5 * u
            d.line([(bx, top + 1), (bx + sx * 3 * u, top - 8 * u), (bx + sx * 7 * u, top - 12 * u)], fill=rgb("#b88a5a"), width=int(2 * u))
            d.line([(bx + sx * 3 * u, top - 8 * u), (bx + sx * 1 * u, top - 13 * u)], fill=rgb("#b88a5a"), width=int(2 * u))
            E(bx + sx * 7 * u, top - 12 * u, 2.5 * u, 2.5 * u, rgb("#ff9ec4")); E(bx + sx * 1 * u, top - 13 * u, 2 * u, 2 * u, rgb("#ffe36b"))
    if topf == "hat":
        d.polygon([(cx - 6 * u, top + 2 * u), (cx + 8 * u, top + 2 * u), (cx + 6 * u, top - 16 * u)], fill=rgb("#3a3352"))
        d.rectangle([cx - 12 * u, top + 1 * u, cx + 14 * u, top + 4 * u], fill=rgb("#3a3352"))
        d.rectangle([cx - 5 * u, top - 2 * u, cx + 7 * u, top + 1 * u], fill=rgb("#b38ae0"))
        star(cx + 6 * u, top - 16 * u, 3 * u)

    # ---- face (looking slightly right)
    fx, fy = cx + 3 * u, cy - ry * 0.12
    if shape == "dome": fy = cy - ry * 0.35
    if topf == "clamtop": fy = cy - 1 * u
    gap = max(4 * u, rx * 0.38)
    ey = fy
    style = spec.get("eyes", "big")
    if ears == "frog":
        ey = top + 1 * u
        for sx in (-1, 1): E(cx + sx * rx * 0.45 + 2 * u, ey, 3.5 * u, 3.5 * u, WHITE)
    for sx in (-1, 1):
        ex = (cx + sx * rx * 0.45 + 2 * u) if ears == "frog" else fx + sx * gap
        if blink or style == "sleepy":
            d.line([(ex - 2 * u, ey), (ex + 2 * u, ey)], fill=INK, width=max(1, int(u)))
        else:
            E(ex, ey, 2 * u, 2.6 * u, rgb("#7a3fb8") if style == "witch" else INK)
            d.rectangle([ex - 1 * u, ey - 2 * u, ex - 1 * u + max(0, u - 1), ey - 2 * u + max(0, u - 1)], fill=WHITE)
        if style in ("angry", "witch") and not blink:
            d.line([(ex - 3 * u, ey - 4 * u - sx * 1.5 * u), (ex + 3 * u, ey - 4 * u + sx * 1.5 * u)], fill=INK, width=max(1, int(u)))
    if spec.get("blush", 1):
        for sx in (-1, 1):
            E(fx + sx * (gap + 2.5 * u), fy + 3 * u, 2 * u * spec.get("blush", 1) ** 0.5, 1.2 * u, BLUSH)
    my = fy + 3.5 * u
    m = spec.get("mouth", "w")
    if m == "w":
        d.line([(fx - 2 * u, my), (fx - 1 * u, my + 1 * u), (fx, my), (fx + 1 * u, my + 1 * u), (fx + 2 * u, my)], fill=INK, width=max(1, int(u)))
    elif m == "o":
        E(fx, my + 0.5 * u, 1.3 * u, 1.3 * u, INK)
    elif m == "smile":
        d.arc([fx - 3 * u, my - 3 * u, fx + 3 * u, my + 1.5 * u], 20, 160, fill=INK, width=max(1, int(u)))
    elif m == "fang":
        d.line([(fx - 2 * u, my), (fx + 2 * u, my)], fill=INK, width=max(1, int(u)))
        d.polygon([(fx + 0.5 * u, my), (fx + 2 * u, my), (fx + 1.2 * u, my + 2 * u)], fill=WHITE)
    elif m == "beak":
        d.polygon([(fx - 1.5 * u, my - 1 * u), (fx + 1.5 * u, my - 1 * u), (fx, my + 1.5 * u)], fill=rgb("#ff9a3d"))
    if "mustache" in extra:
        for sx in (-1, 1):
            d.arc([fx + sx * 5 * u - 5 * u, my - 4 * u, fx + sx * 5 * u + 5 * u, my + 3 * u], 0 if sx > 0 else 180, 180 if sx > 0 else 360, fill=rgb("#8a5a3a"), width=int(2 * u))
    if "sparkle" in extra:
        for x, y, r in ((-rx - 2, -ry, 3), (rx + 1, -ry - 3, 2.5), (rx + 3, 2, 2)):
            d.polygon([(cx + x * 1 + r * u * math.cos(i * math.pi / 4) * (1 if i % 2 == 0 else 0.35), cy + y + r * u * math.sin(i * math.pi / 4) * (1 if i % 2 == 0 else 0.35)) for i in range(8)], fill=(255, 250, 200, 255))

    # outline everything (1px, darker than the body)
    a = img.getchannel("A").point(lambda v: 255 if v > 0 else 0)
    ring = a.filter(ImageFilter.MaxFilter(3))
    outline = Image.new("RGBA", (S, S), dark(base, 0.62))
    outline.putalpha(ring)
    outline.alpha_composite(img)
    return outline


def sprite_sheet(key, spec, out_dir):
    still, blinked = creature(spec), creature(spec, blink=True)
    S = still.width
    pad = 4
    W, H = S + pad * 2, S + pad
    frames = []
    n = 16
    for i in range(n):
        s = 1 + 0.06 * math.sin(2 * math.pi * i / n)
        src = blinked if i in (13, 14) else still
        w, h = round(S / s ** 0.5), round(S * s)
        f = src.resize((w, h), Image.NEAREST)
        canvas = Image.new("RGBA", (W, H))
        canvas.alpha_composite(f, ((W - w) // 2, H - h))
        frames.append(canvas)
    sheet = Image.new("RGBA", (W * n, H))
    for i, f in enumerate(frames):
        sheet.alpha_composite(f, (i * W, 0))
    sheet.save(os.path.join(out_dir, f"{key}.png"))
    with open(os.path.join(out_dir, f"{key}_frames.txt"), "w") as w_:
        w_.write(f"{W} {H}\n" + "\n".join(f"{i * W} 0 {W} {H} 0 0" for i in range(n)))
    return still


# ---------------------------------------------------------------- cards

EL_COL = dict(fire="#ff8a5c", water="#5cb8ff", leaf="#7fd068", star="#ffc94d")


def ring(n, r1, r2, phase=0.0):
    return [((r1 if i % 2 == 0 else r2) * math.cos(phase + i * math.pi / n), (r1 if i % 2 == 0 else r2) * math.sin(phase + i * math.pi / n)) for i in range(2 * n)]


def tf(pts, cx, cy, s, ang=0.0):
    ca, sa = math.cos(ang), math.sin(ang)
    return [(cx + (x * ca - y * sa) * s, cy + (x * sa + y * ca) * s) for x, y in pts]


TEAR = [(0.62 * math.sin(t) * math.sin(t / 2), -math.cos(t)) for t in (i * 2 * math.pi / 40 for i in range(40))]
LEAFP = [(0.42 * math.sin(t), -math.cos(t)) for t in (i * 2 * math.pi / 32 for i in range(32))]
HEART = [(16 * math.sin(t) ** 3 / 16, -(13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t)) / 16) for t in (i * 2 * math.pi / 40 for i in range(40))]


def motif(d, el, cx, cy, s, ang=0.0, alpha=255):
    c = rgb(EL_COL[el], alpha)
    if el == "fire":
        d.polygon(tf(TEAR, cx, cy, s, ang), fill=mix(c, rgb("#ff5a3d"), 0.4, alpha))
        d.polygon(tf(TEAR, cx, cy + s * 0.25, s * 0.62, ang), fill=rgb("#ffc04d", alpha))
        d.polygon(tf(TEAR, cx, cy + s * 0.45, s * 0.32, ang), fill=rgb("#fff3a0", alpha))
    elif el == "water":
        d.polygon(tf(TEAR, cx, cy, s, ang), fill=c)
        d.ellipse([cx - s * 0.3, cy + s * 0.05, cx - s * 0.1, cy + s * 0.4], fill=(255, 255, 255, int(alpha * 0.8)))
    elif el == "leaf":
        d.polygon(tf(LEAFP, cx, cy, s, ang), fill=c)
        a, b = tf([(0, -0.85), (0, 0.85)], cx, cy, s, ang)
        d.line([a, b], fill=mix(c, (40, 90, 40, 255), 0.4, alpha), width=max(2, int(s * 0.08)))
    else:
        d.polygon(tf(ring(5, 1, 0.45, -math.pi / 2 + ang), cx, cy, s), fill=c)


def vgrad(w, h, top, bottom):
    g = Image.new("RGBA", (1, h))
    for y in range(h):
        g.putpixel((0, y), mix(top, bottom, y / max(1, h - 1)))
    return g.resize((w, h))


def glow(img, layer, radius):
    img.alpha_composite(layer.filter(ImageFilter.GaussianBlur(radius)))
    img.alpha_composite(layer)


def card_art(card, out):
    W, H = 640, 400
    rnd = random.Random(card["id"])
    el, kind, cid = card["el"], card["kind"], card["id"]
    c = rgb(EL_COL[el])
    img = vgrad(W, H, light(c, 0.55), light(c, 0.15))
    dots = Image.new("RGBA", (W, H))  # soft polka dots (own layer so the alpha blends)
    dd = ImageDraw.Draw(dots)
    for _ in range(26):
        x, y, r = rnd.uniform(0, W), rnd.uniform(0, H), rnd.uniform(6, 22)
        dd.ellipse([x - r, y - r, x + r, y + r], fill=(255, 255, 255, 70))
    img.alpha_composite(dots)
    fx, fy = W / 2 + rnd.uniform(-40, 40), H / 2 + rnd.uniform(-20, 20)
    fxl = Image.new("RGBA", (W, H))
    e = ImageDraw.Draw(fxl)
    white = (255, 255, 255, 235)
    if kind == "atk":
        for k in range(18):
            a = k * 2 * math.pi / 18
            e.line([(fx + math.cos(a) * 110, fy + math.sin(a) * 110), (fx + math.cos(a) * 300, fy + math.sin(a) * 300)], fill=(255, 255, 255, 140), width=6)
        e.polygon(tf(ring(8, 1, 0.55, rnd.uniform(0, 1)), fx, fy, 120), fill=white)
    elif kind == "skill":
        for k in range(4):
            r = 80 + k * 50
            e.ellipse([fx - r, fy - r * 0.7, fx + r, fy + r * 0.7], outline=(255, 255, 255, 200 - k * 40), width=8)
        if card.get("block"):
            shield = [(0, -1), (0.8, -0.7), (0.74, 0.15), (0, 1), (-0.74, 0.15), (-0.8, -0.7)]
            e.polygon(tf(shield, fx, fy, 120), fill=white)
        elif card.get("heal"):
            e.polygon(tf(HEART, fx, fy, 115), fill=(255, 170, 200, 240))
        else:
            e.ellipse([fx - 90, fy - 90, fx + 90, fy + 90], fill=white)
    else:  # power
        for k in range(3):
            e.polygon(tf([(0, -1), (0.7, -0.2), (0.28, -0.2), (0.28, 1), (-0.28, 1), (-0.28, -0.2), (-0.7, -0.2)], fx - 130 + k * 130, fy + (0 if k == 1 else 30), 95 if k == 1 else 70), fill=(255, 245, 160, 240))
    glow(img, fxl, 14)
    hero = Image.new("RGBA", (W, H))
    h = ImageDraw.Draw(hero)
    n = card.get("hits", 1) if card.get("hits") else (3 if card.get("all") else 1)
    for k in range(n):
        ox = (k - (n - 1) / 2) * 120
        motif(h, el, fx + ox, fy + abs(ox) * 0.15, 90 if n == 1 else 62, rnd.uniform(-0.3, 0.3))
    glow(img, hero, 10)
    sp = Image.new("RGBA", (W, H))
    for _ in range(14):
        x, y, s = rnd.uniform(0, W), rnd.uniform(0, H), rnd.uniform(4, 10)
        ImageDraw.Draw(sp).polygon(tf(ring(4, 1, 0.3), x, y, s), fill=(255, 255, 255, 220))
    img.alpha_composite(sp)
    img.resize((W // 2, H // 2), Image.LANCZOS).save(out)


def rounded(w, h, r, fill, outline=None, width=0):
    im = Image.new("RGBA", (w, h))
    ImageDraw.Draw(im).rounded_rectangle([0, 0, w - 1, h - 1], radius=r, fill=fill, outline=outline, width=width)
    return im


def card_frame(el, out):
    S = 2
    W, H = 360 * S, 510 * S
    c = rgb(EL_COL[el])
    img = rounded(W, H, 34 * S, dark(c, 0.45))
    inner = vgrad(W - 12 * S, H - 12 * S, light(c, 0.35), c)
    mask = rounded(W - 12 * S, H - 12 * S, 28 * S, WHITE).getchannel("A")
    pat = Image.new("RGBA", inner.size)
    d = ImageDraw.Draw(pat)
    rnd = random.Random(el)
    for _ in range(30):
        motif(d, el, rnd.uniform(0, inner.width), rnd.uniform(0, inner.height), rnd.uniform(14, 30) * S, rnd.uniform(-1, 1), 60)
    inner.alpha_composite(pat)
    inner.putalpha(mask)
    img.alpha_composite(inner, (6 * S, 6 * S))
    d = ImageDraw.Draw(img)
    d.rounded_rectangle([60 * S, 16 * S, 344 * S, 74 * S], radius=29 * S, fill=(255, 255, 255, 215))
    d.rounded_rectangle([16 * S, 84 * S, 344 * S, 296 * S], radius=18 * S, fill=WHITE, outline=light(c, 0.7), width=4 * S)
    d.rounded_rectangle([16 * S, 338 * S, 344 * S, 494 * S], radius=18 * S, fill=(255, 251, 244, 255), outline=dark(c, 0.15), width=3 * S)
    img.resize((W // S, H // S), Image.LANCZOS).save(out)


def el_icon(el, out):
    S = 4
    c = rgb(EL_COL[el])
    img = Image.new("RGBA", (64 * S, 64 * S))
    d = ImageDraw.Draw(img)
    d.ellipse([2 * S, 2 * S, 62 * S, 62 * S], fill=WHITE, outline=dark(c, 0.2), width=4 * S)
    motif(d, el, 32 * S, 33 * S, 19 * S)
    img.resize((64, 64), Image.LANCZOS).save(out)


# ---------------------------------------------------------------- items (24px pixel icons)

ITEM_LOOK = {
    "strawmilk": ("carton", "#ff9ec4"), "bananamilk": ("carton", "#ffe066"), "cocoa": ("cup", "#9a6a4a"),
    "starcandy": ("starcandy", "#ffd34d"), "gummy": ("gummy", "#ff7a6b"), "blanket": ("blanket", "#b8d8ff"),
    "chilicandy": ("candy", "#ff5a4d"), "bandage": ("bandage", "#ffd9b8"), "feather": ("feather", "#c9e8ff"),
    "rainbowbread": ("bread", "#ffcf8a"), "honeyjar": ("jar", "#ffc04d"),
    "mallangberry": ("berry", "#ff6a9a"), "peach": ("peach", "#ffb8a0"), "tangerine": ("orange", "#ffa64d"),
    "grape": ("grape", "#a06ae0"), "walnut": ("nut", "#b88a5a"), "pepperfruit": ("pepper", "#ff4d3d"),
    "sourbean": ("bean", "#9be27a"), "goldapple": ("apple", "#ffd34d"),
    "earmuffs": ("earmuffs", "#ffb8d0"), "clover": ("clover", "#5fc04a"), "crown": ("crown", "#ffd34d"),
    "scarf": ("scarf", "#ff7a6b"), "brooch": ("brooch", "#ffd34d"), "cactusglove": ("glove", "#7fd068"),
    "bell": ("bell", "#ffd34d"), "ribbon_fire": ("ribbon", "#ff8a5c"), "ribbon_water": ("ribbon", "#5cb8ff"),
    "ribbon_leaf": ("ribbon", "#7fd068"), "ribbon_star": ("ribbon", "#ffc94d"),
    "cookie": ("cookie", "#e0a860"), "macaron": ("macaron", "#ffa8d0"), "rainbowcandy": ("lollipop", "#ff7ad0"),
}


def item_icon(key, out):
    look, col = ITEM_LOOK[key]
    c = rgb(col)
    S = 24
    img = Image.new("RGBA", (S, S))
    d = ImageDraw.Draw(img)
    E = lambda x0, y0, x1, y1, f: d.ellipse([x0, y0, x1, y1], fill=f)
    R = lambda x0, y0, x1, y1, f: d.rectangle([x0, y0, x1, y1], fill=f)
    if look == "carton":
        R(7, 7, 16, 21, WHITE); R(7, 12, 16, 18, c); d.polygon([(7, 7), (11, 3), (16, 7)], fill=light(c, 0.5)); R(10, 2, 12, 4, c)
    elif look == "cup":
        R(6, 8, 15, 19, WHITE); R(7, 9, 14, 12, c); d.arc([13, 10, 19, 16], 270, 90, fill=WHITE, width=2); E(8, 4, 11, 7, (255, 255, 255, 180))
    elif look in ("starcandy",):
        d.polygon([(12 + 9 * math.cos(-math.pi / 2 + i * math.pi / 5) * (1 if i % 2 == 0 else 0.5), 12 + 9 * math.sin(-math.pi / 2 + i * math.pi / 5) * (1 if i % 2 == 0 else 0.5)) for i in range(10)], fill=c)
    elif look == "gummy":
        E(7, 5, 11, 9, c); E(13, 5, 17, 9, c); E(6, 7, 18, 20, c); E(9, 10, 11, 12, INK); E(13, 10, 15, 12, INK)
    elif look == "blanket":
        d.rounded_rectangle([3, 6, 21, 19], radius=4, fill=c); d.line([(5, 12), (19, 12)], fill=WHITE)
    elif look == "candy":
        E(7, 7, 17, 17, c); d.polygon([(7, 12), (2, 8), (2, 16)], fill=c); d.polygon([(17, 12), (22, 8), (22, 16)], fill=c)
    elif look == "bandage":
        d.rounded_rectangle([3, 8, 21, 16], radius=4, fill=c); R(9, 9, 15, 15, light(c, 0.5))
    elif look == "feather":
        E(8, 3, 16, 21, c); d.line([(12, 4), (12, 22)], fill=dark(c, 0.3))
    elif look == "bread":
        E(3, 6, 21, 20, c); E(5, 8, 19, 14, light(c, 0.3))
        for i, h in enumerate(("#ff6b6b", "#ffd34d", "#7fd068", "#5cb8ff")): R(6 + i * 3, 15, 8 + i * 3, 17, rgb(h))
    elif look == "jar":
        d.rounded_rectangle([5, 7, 19, 21], radius=4, fill=c); R(7, 4, 17, 8, rgb("#b88a5a")); E(8, 11, 11, 14, (255, 255, 255, 160))
    elif look in ("berry", "peach", "orange", "apple"):
        E(4, 6, 20, 21, c); E(7, 9, 10, 12, (255, 255, 255, 170)); d.polygon([(12, 7), (16, 2), (18, 5)], fill=rgb("#5fc04a"))
        if look == "peach": d.arc([6, 8, 18, 22], 250, 290, fill=dark(c, 0.2))
    elif look == "grape":
        for x, y in ((8, 7), (14, 7), (5, 12), (11, 12), (17, 12), (8, 17), (14, 17)): E(x - 3, y - 3, x + 3, y + 3, c)
        R(11, 1, 12, 5, rgb("#7a5a3a"))
    elif look == "nut":
        E(4, 4, 20, 20, c); d.line([(12, 4), (12, 20)], fill=dark(c, 0.3)); d.arc([4, 4, 20, 20], 200, 260, fill=light(c, 0.4))
    elif look == "pepper":
        d.polygon([(8, 6), (17, 6), (13, 22)], fill=c); R(10, 3, 15, 6, rgb("#5fc04a"))
    elif look == "bean":
        E(5, 8, 19, 18, c); E(7, 10, 10, 12, (255, 255, 255, 160))
    elif look == "earmuffs":
        d.arc([4, 3, 20, 19], 180, 360, fill=rgb("#9a9aaa"), width=2); E(2, 10, 9, 19, c); E(15, 10, 22, 19, c)
    elif look == "clover":
        for x, y in ((8, 8), (16, 8), (8, 15), (16, 15)): E(x - 4, y - 4, x + 4, y + 4, c)
        d.line([(12, 12), (15, 22)], fill=dark(c, 0.3), width=2)
    elif look == "crown":
        d.polygon([(3, 18), (3, 7), (8, 12), (12, 5), (16, 12), (21, 7), (21, 18)], fill=c); E(10, 12, 14, 16, rgb("#ff6b9a"))
    elif look == "scarf":
        d.rounded_rectangle([3, 6, 21, 12], radius=3, fill=c); R(14, 10, 18, 21, c)
        for x in (15, 17): d.line([(x, 18), (x, 21)], fill=WHITE)
    elif look == "brooch":
        E(5, 5, 19, 19, rgb("#ffffff")); d.polygon([(12 + 6 * math.cos(-math.pi / 2 + i * math.pi / 5) * (1 if i % 2 == 0 else 0.45), 12 + 6 * math.sin(-math.pi / 2 + i * math.pi / 5) * (1 if i % 2 == 0 else 0.45)) for i in range(10)], fill=c)
    elif look == "glove":
        d.rounded_rectangle([6, 6, 18, 21], radius=5, fill=c)
        for x, y in ((8, 9), (15, 11), (10, 16), (16, 18)): d.point((x, y), fill=WHITE)
    elif look == "bell":
        d.polygon([(6, 17), (8, 7), (16, 7), (18, 17)], fill=c); E(10, 3, 14, 8, c); E(10, 16, 14, 20, dark(c, 0.3))
    elif look == "ribbon":
        d.polygon([(12, 12), (3, 6), (3, 18)], fill=c); d.polygon([(12, 12), (21, 6), (21, 18)], fill=c); E(9, 9, 15, 15, light(c, 0.3))
    elif look == "cookie":
        E(3, 3, 21, 21, c)
        for x, y in ((8, 8), (14, 7), (11, 13), (16, 15), (7, 16)): E(x - 1, y - 1, x + 1, y + 1, rgb("#6b4a2a"))
    elif look == "macaron":
        d.rounded_rectangle([4, 5, 20, 11], radius=4, fill=c); R(5, 11, 19, 13, WHITE); d.rounded_rectangle([4, 13, 20, 19], radius=4, fill=c)
    elif look == "lollipop":
        R(11, 13, 13, 23, WHITE)
        for i, h in enumerate(("#ff6b6b", "#ffd34d", "#7fd068", "#5cb8ff")):
            r = 9 - i * 2
            E(12 - r, 8 - r, 12 + r, 8 + r, rgb(h))
    a = img.getchannel("A").point(lambda v: 255 if v > 0 else 0)
    outline = Image.new("RGBA", (S, S), INK)
    outline.putalpha(a.filter(ImageFilter.MaxFilter(3)))
    outline.alpha_composite(img)
    outline.save(out)


# ---------------------------------------------------------------- backgrounds & UI

BGS = {  # sky top, sky bottom, hills, ground, extras
    "title": ("#ffd6e8", "#d6f0ff", "#bfe8b0", "#9fd98a", "clouds"),
    "forest": ("#ffe0ef", "#fff6d6", "#c8ecb0", "#a6dc8a", "trees"),
    "cave": ("#3b2f5c", "#6a5a8f", "#58497a", "#4a3d6b", "fireflies"),
    "beach": ("#a8e0ff", "#fff3d6", "#7fd0f0", "#ffe6b3", "waves"),
    "castle": ("#4a4566", "#8a84a8", "#5e5878", "#4a4562", "rain"),
}


def background(name, out):
    W, H = 1280, 720
    top, bot, hill, ground, extra = BGS[name]
    rnd = random.Random(name)
    img = vgrad(W, H, rgb(top), rgb(bot))
    d = ImageDraw.Draw(img)
    if extra in ("clouds", "trees", "waves"):
        cl = Image.new("RGBA", (W, H))
        cd = ImageDraw.Draw(cl)
        for _ in range(10):
            x, y = rnd.uniform(0, W), rnd.uniform(20, 260)
            for k in range(5):
                r = rnd.uniform(30, 60)
                cd.ellipse([x + k * 40 - r, y - r * 0.6, x + k * 40 + r, y + r * 0.6], fill=(255, 255, 255, 150))
        img.alpha_composite(cl.filter(ImageFilter.GaussianBlur(3)))
    if extra in ("fireflies", "rain"):
        for _ in range(140):
            x, y, r = rnd.uniform(0, W), rnd.uniform(0, H * 0.7), rnd.uniform(1, 3)
            d.ellipse([x - r, y - r, x + r, y + r], fill=(255, 240, 150, rnd.randint(120, 255)) if extra == "fireflies" else (220, 220, 255, 120))
    for layer, (base, amp) in enumerate(((360, 70), (420, 45))):
        pts = [(0, H)] + [(x, base - amp * (0.5 + 0.5 * math.sin(x / (120 + layer * 70) + layer * 2.3))) for x in range(0, W + 20, 20)] + [(W, H)]
        d.polygon(pts, fill=light(rgb(hill), 0.25) if layer == 0 else rgb(hill))
    img.alpha_composite(vgrad(W, H - 450, light(rgb(ground), 0.1), dark(rgb(ground), 0.12)), (0, 450))
    if extra == "trees":
        for _ in range(9):
            x = rnd.uniform(0, W); y = rnd.uniform(330, 400); s = rnd.uniform(30, 55)
            d.rectangle([x - 5, y, x + 5, y + s], fill=rgb("#b88a6a"))
            d.ellipse([x - s, y - s * 1.2, x + s, y + s * 0.4], fill=rgb(rnd.choice(["#ffb8d6", "#c8ecb0", "#ffd6e8"])))
    if extra == "waves":
        for y in range(470, 720, 36):
            for x in range(-40, W, 80):
                d.arc([x, y, x + 80, y + 30], 200, 340, fill=(255, 255, 255, 120), width=3)
    if extra == "rain":
        for _ in range(220):
            x, y = rnd.uniform(0, W), rnd.uniform(0, H)
            d.line([(x, y), (x - 6, y + 18)], fill=(200, 200, 240, 90), width=2)
    img.convert("RGB").save(out, quality=90)


def ui(out_dir):
    rounded(64, 64, 18, WHITE).save(os.path.join(out_dir, "panel.png"))
    p = Image.new("RGBA", (400, 110))
    ImageDraw.Draw(p).ellipse([10, 10, 390, 100], fill=WHITE)
    p = p.filter(ImageFilter.GaussianBlur(4))
    ImageDraw.Draw(p).ellipse([40, 22, 360, 82], fill=(235, 235, 235, 255))
    p.save(os.path.join(out_dir, "platform.png"))
    S = 4
    # energy: a big star candy
    e = Image.new("RGBA", (128 * S, 128 * S))
    d = ImageDraw.Draw(e)
    d.polygon(tf(ring(5, 60, 30, -math.pi / 2), 64 * S, 66 * S, S), fill=rgb("#ffcf4d"), outline=rgb("#e09a2a"), width=5 * S)
    d.polygon(tf(ring(5, 38, 19, -math.pi / 2), 64 * S, 66 * S, S), fill=rgb("#ffe68a"))
    d.ellipse([38 * S, 30 * S, 54 * S, 44 * S], fill=(255, 255, 255, 170))
    e.resize((128, 128), Image.LANCZOS).save(os.path.join(out_dir, "energy.png"))
    g = Image.new("RGBA", (64 * S, 64 * S))
    d = ImageDraw.Draw(g)
    d.ellipse([2 * S, 2 * S, 62 * S, 62 * S], fill=rgb("#fff4d6"), outline=rgb("#e0a83a"), width=4 * S)
    g.resize((64, 64), Image.LANCZOS).save(os.path.join(out_dir, "cost.png"))
    cb = rounded(90 * S, 126 * S, 14 * S, rgb("#b8a0e8"), WHITE, 4 * S)
    d = ImageDraw.Draw(cb)
    d.polygon(tf(ring(5, 22, 10, -math.pi / 2), 45 * S, 63 * S, S), fill=rgb("#ffe68a"))
    cb.resize((90, 126), Image.LANCZOS).save(os.path.join(out_dir, "cardback.png"))


def main():
    src = open(os.path.join(ROOT, "src", "core", "content.ts"), encoding="utf-8").read()
    cards = []
    for m in re.finditer(r"\{ id: '([a-z_]+)', name: '[^']*', el: '(\w+)', kind: '(\w+)', cost: \d+([^}]*)\}", src):
        rest = m.group(4)
        c = dict(id=m.group(1), el=m.group(2), kind=m.group(3))
        for key in ("hits", "block", "heal"):
            mm = re.search(key + r": (\d+)", rest)
            if mm: c[key] = int(mm.group(1))
        c["all"] = "all: true" in rest
        cards.append(c)
    friends = re.findall(r"\{ id: '([a-z]+)', name: '[^']*', el: '\w+', desc:", src)
    items = re.findall(r"\{ id: '([a-z_]+)', name: '[^']*', kind: '\w+'", src)
    missing = [f for f in friends if f not in SPECS] + [i for i in items if i not in ITEM_LOOK]
    assert not missing, f"no art spec for {missing}"
    dirs = {k: os.path.join(OUT, k) for k in ("sprites", "cards", "ui", "items")}
    for p in dirs.values():
        os.makedirs(p, exist_ok=True)
    for f in friends:
        sprite_sheet(f, SPECS[f], dirs["sprites"])
    for c in cards:
        card_art(c, os.path.join(dirs["cards"], c["id"] + ".png"))
    for el in EL_COL:
        card_frame(el, os.path.join(dirs["ui"], f"card_{el}.png"))
        el_icon(el, os.path.join(dirs["ui"], f"el_{el}.png"))
    for i in items:
        item_icon(i, os.path.join(dirs["items"], i + ".png"))
    for b in BGS:
        background(b, os.path.join(dirs["ui"], f"bg_{b}.jpg"))
    ui(dirs["ui"])
    print(f"{len(friends)} friends, {len(cards)} cards, {len(items)} items -> {os.path.abspath(OUT)}")


if __name__ == "__main__":
    main()
