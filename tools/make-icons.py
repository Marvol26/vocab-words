#!/usr/bin/env python3
"""Generates icon-180.png and icon-512.png: a solid green background with a
geometric white "A" (copied from the math app's tool, which draws an "x"). Stdlib only (struct + zlib), no external
dependencies or image libraries (PA-3) -- placeholder art; real artwork is a
follow-up in NEXT-ACTIONS.
"""
import os
import struct
import sys
import zlib

BG = (0x3C, 0xC9, 0x7A)  # the math palette's --correct green, so the two apps differ on the home screen
FG = (0xFF, 0xFF, 0xFF)


def make_raw_scanlines(size):
    thickness = max(size // 9, 4)
    top = size // 5
    bottom = size - size // 5
    half_base = size * 0.30
    cx = size / 2.0
    bar_y = top + (bottom - top) * 0.62
    raw = bytearray()
    for y in range(size):
        raw.append(0)  # PNG filter type 0 (None) for this scanline
        for x in range(size):
            color = BG
            if top <= y < bottom:
                frac = (y - top) / float(bottom - top)
                off = half_base * frac  # the two legs of the "A" spread downwards
                d_left = abs(x - (cx - off))
                d_right = abs(x - (cx + off))
                if d_left < thickness / 2 or d_right < thickness / 2:
                    color = FG
                if abs(y - bar_y) < thickness / 2.5 and cx - off <= x <= cx + off:
                    color = FG
            raw += bytes(color)
    return bytes(raw)


def png_chunk(tag, data):
    return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)


def write_png(path, size):
    signature = b"\x89PNG\r\n\x1a\n"
    ihdr = struct.pack(">IIBBBBB", size, size, 8, 2, 0, 0, 0)  # 8-bit depth, RGB (color type 2)
    raw = make_raw_scanlines(size)
    idat = zlib.compress(raw, 9)
    with open(path, "wb") as f:
        f.write(signature)
        f.write(png_chunk(b"IHDR", ihdr))
        f.write(png_chunk(b"IDAT", idat))
        f.write(png_chunk(b"IEND", b""))


def main():
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    write_png(os.path.join(root, "icon-180.png"), 180)
    write_png(os.path.join(root, "icon-512.png"), 512)
    print("wrote icon-180.png, icon-512.png")


if __name__ == "__main__":
    sys.exit(main())
