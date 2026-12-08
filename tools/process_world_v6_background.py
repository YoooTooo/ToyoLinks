"""Build and compare distribution assets for the revised completed world map."""

from pathlib import Path
from math import log10

import numpy as np
from PIL import Image
from process_world_v4_assets import remove_flat_background, strip_alpha


ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "assets/world-map/raw/world-v6/world-map.png"
OUTPUT = ROOT / "assets/world-map/runtime/world-v6"


def psnr(original: np.ndarray, candidate: np.ndarray) -> float:
    error = np.mean((original.astype(np.float32) - candidate.astype(np.float32)) ** 2)
    return float("inf") if error == 0 else 20 * log10(255.0 / error**0.5)


def main() -> None:
    OUTPUT.mkdir(parents=True, exist_ok=True)
    image = Image.open(SOURCE).convert("RGB")
    original = np.asarray(image)
    variants = [("lossless", None), ("q95", 95), ("q90", 90), ("q85", 85), ("q80", 80), ("q76", 76)]
    rows = []
    for label, quality in variants:
        target = OUTPUT / f"world-map-{label}.webp"
        options = {"format": "WEBP", "method": 6}
        if quality is None:
            options["lossless"] = True
        else:
            options["quality"] = quality
        image.save(target, **options)
        decoded = np.asarray(Image.open(target).convert("RGB"))
        rows.append((label, target.stat().st_size, psnr(original, decoded)))

    report = ["variant,bytes,psnr_db"]
    report.extend(f"{label},{size},{score:.3f}" for label, size, score in rows)
    (OUTPUT / "compression-report.csv").write_text("\n".join(report) + "\n", encoding="utf-8")
    selected = OUTPUT / "world-map-q80.webp"
    selected.replace(OUTPUT / "world-map.webp")
    for label, _quality in variants:
        candidate = OUTPUT / f"world-map-{label}.webp"
        if candidate.exists():
            candidate.unlink()

    marker = remove_flat_background(Image.open(SOURCE.parent / "item-marker.png").convert("RGBA"), "white")
    marker = strip_alpha(marker)
    marker = marker.resize((128, round(marker.height * 128 / marker.width)), Image.Resampling.LANCZOS)
    marker.save(OUTPUT / "item-marker.webp", "WEBP", quality=82, method=6, exact=True)


if __name__ == "__main__":
    main()
