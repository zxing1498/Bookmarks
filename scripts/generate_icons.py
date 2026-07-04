#!/usr/bin/env python3
"""Generate extension icons if missing."""
import struct
import zlib
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ICON_DIR = ROOT / "icons"


def write_png(path: Path, size: int, r: int, g: int, b: int) -> None:
    def chunk(tag: bytes, data: bytes) -> bytes:
        return (
            struct.pack(">I", len(data))
            + tag
            + data
            + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)
        )

    rows = []
    for y in range(size):
        row = b"\x00"
        for x in range(size):
            cx, cy = size / 2, size / 2
            dist = ((x - cx) ** 2 + (y - cy) ** 2) ** 0.5
            if dist < size * 0.38:
                row += bytes([r, g, b, 255])
            elif dist < size * 0.45:
                row += bytes([0, 120, 212, 180])
            else:
                row += bytes([0, 0, 0, 0])
        rows.append(row)

    raw = b"".join(rows)
    ihdr = struct.pack(">IIBBBBB", size, size, 8, 6, 0, 0, 0)
    data = (
        b"\x89PNG\r\n\x1a\n"
        + chunk(b"IHDR", ihdr)
        + chunk(b"IDAT", zlib.compress(raw, 9))
        + chunk(b"IEND", b"")
    )
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(data)


def main() -> None:
    for size in (16, 48, 128):
        write_png(ICON_DIR / f"icon{size}.png", size, 0, 120, 212)
    print(f"Icons written to {ICON_DIR}")


if __name__ == "__main__":
    main()
