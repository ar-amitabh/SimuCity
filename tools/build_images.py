"""Rebuild documentation WebP screenshots (pip install Pillow)."""

from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1] / "docs"
for name in ("dashboard", "explorer"):
    with Image.open(ROOT / f"{name}.png") as source:
        for width in (480, 960, 1360):
            image = source.copy().convert("RGB")
            image.thumbnail((width, source.height), Image.Resampling.LANCZOS)
            path = ROOT / f"{name}-{width}.webp"
            image.save(path, "WEBP", quality=85, method=6)
            print(path.name, image.size, path.stat().st_size)
