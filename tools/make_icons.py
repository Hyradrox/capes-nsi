#!/usr/bin/env python3
"""Génère les icônes PNG de l'application (sans bibliothèque externe).

Motif : invite de commande « >_ » blanche sur fond bleu. Même dessin que icons/icon.svg.
Utilisation : python tools/make_icons.py
"""
import struct
import zlib
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BG = (0x2B, 0x4A, 0xCB)
FG = (0xFF, 0xFF, 0xFF)
# Segments en coordonnées relatives (0..1), épaisseur relative
SEGMENTS = [((0.30, 0.33), (0.50, 0.50)), ((0.50, 0.50), (0.30, 0.67)), ((0.55, 0.67), (0.72, 0.67))]
THICKNESS = 0.085


def dist_to_segment(px, py, ax, ay, bx, by):
    dx, dy = bx - ax, by - ay
    t = ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)
    t = max(0.0, min(1.0, t))
    cx, cy = ax + t * dx, ay + t * dy
    return ((px - cx) ** 2 + (py - cy) ** 2) ** 0.5


def inside_rounded(x, y, radius):
    # carré unité aux coins arrondis
    rx = min(max(x, radius), 1 - radius)
    ry = min(max(y, radius), 1 - radius)
    return (x - rx) ** 2 + (y - ry) ** 2 <= radius * radius


def render(size, maskable=False):
    scale = 0.78 if maskable else 1.0  # zone sûre des icônes masquables
    rows = []
    samples = ((0.25, 0.25), (0.75, 0.25), (0.25, 0.75), (0.75, 0.75))
    for j in range(size):
        row = bytearray([0])
        for i in range(size):
            bg_cov = 0
            fg_cov = 0
            for sx, sy in samples:
                x = (i + sx) / size
                y = (j + sy) / size
                if not maskable and not inside_rounded(x, y, 0.2):
                    continue
                bg_cov += 1
                gx = 0.5 + (x - 0.5) / scale
                gy = 0.5 + (y - 0.5) / scale
                if any(dist_to_segment(gx, gy, *a, *b) <= THICKNESS / 2 for a, b in SEGMENTS):
                    fg_cov += 1
            if bg_cov == 0:
                row += bytes((0, 0, 0, 0))
                continue
            f = fg_cov / bg_cov
            color = [round(BG[k] * (1 - f) + FG[k] * f) for k in range(3)]
            row += bytes((*color, round(255 * bg_cov / 4)))
        rows.append(bytes(row))
    return png(size, size, b"".join(rows))


def png(w, h, raw):
    def chunk(tag, data):
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)

    header = struct.pack(">IIBBBBB", w, h, 8, 6, 0, 0, 0)
    return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", header) + chunk(b"IDAT", zlib.compress(raw, 9)) + chunk(b"IEND", b"")


def main():
    out = ROOT / "icons"
    out.mkdir(exist_ok=True)
    (out / "icon-192.png").write_bytes(render(192))
    (out / "icon-512.png").write_bytes(render(512))
    (out / "icon-maskable-512.png").write_bytes(render(512, maskable=True))
    print("Icônes générées dans icons/.")


if __name__ == "__main__":
    main()
