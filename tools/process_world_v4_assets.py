"""Build the lightweight, transparent runtime assets used by world map v4.

Raw source sheets are intentionally kept under assets/world-map/raw/world-v4.
Only the crops listed below are published by world.html.
"""

from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont


ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / "assets/world-map/raw/world-v4"
OUT = ROOT / "assets/world-map/runtime/world-v4"


def strip_alpha(image: Image.Image, padding: int = 2) -> Image.Image:
    bbox = image.getchannel("A").getbbox()
    if not bbox:
        return image
    left, top, right, bottom = bbox
    return image.crop(
        (
            max(0, left - padding),
            max(0, top - padding),
            min(image.width, right + padding),
            min(image.height, bottom + padding),
        )
    )


def remove_flat_background(image: Image.Image, mode: str) -> Image.Image:
    """Remove only background connected to the crop edge.

    This keeps white windows and signs inside buildings intact. A small feather on
    the connected edge removes the pale/cyan halo without erasing object pixels.
    """
    rgba = np.asarray(image.convert("RGBA")).copy()
    rgb = rgba[:, :, :3].astype(np.int16)
    samples = np.concatenate(
        [rgb[:4].reshape(-1, 3), rgb[-4:].reshape(-1, 3), rgb[:, :4].reshape(-1, 3), rgb[:, -4:].reshape(-1, 3)]
    )
    background = np.median(samples, axis=0)
    distance = np.sqrt(np.sum((rgb - background) ** 2, axis=2))
    hard_limit = 56 if mode == "cyan" else 38
    candidate = (distance <= hard_limit).astype(np.uint8)
    count, labels = cv2.connectedComponents(candidate, connectivity=4)
    edge_labels = np.unique(np.concatenate([labels[0], labels[-1], labels[:, 0], labels[:, -1]]))
    connected = np.isin(labels, edge_labels[edge_labels != 0])
    alpha = rgba[:, :, 3]
    alpha[connected] = 0

    # Feather only immediately beside the removed background.
    halo = cv2.dilate(connected.astype(np.uint8), np.ones((3, 3), np.uint8), iterations=2).astype(bool) & ~connected
    feather_limit = 92 if mode == "cyan" else 70
    feather = halo & (distance < feather_limit)
    scaled = np.clip((distance - hard_limit) / max(1, feather_limit - hard_limit), 0, 1)
    alpha[feather] = np.minimum(alpha[feather], (scaled[feather] * 255).astype(np.uint8))
    rgba[:, :, 3] = alpha
    return strip_alpha(Image.fromarray(rgba, "RGBA"))


def crop_asset(
    sheet: Image.Image,
    box: tuple[int, int, int, int],
    background: str,
    max_width: int,
    rotate: int = 0,
) -> Image.Image:
    image = sheet.crop(box)
    image = remove_flat_background(image, background)
    if rotate:
        image = strip_alpha(image.rotate(rotate, expand=True, resample=Image.Resampling.NEAREST))
    if image.width > max_width:
        height = round(image.height * max_width / image.width)
        image = image.resize((max_width, height), Image.Resampling.LANCZOS)
    return image


def save_webp(image: Image.Image, name: str, quality: int = 72) -> None:
    image.save(OUT / name, "WEBP", quality=quality, method=6, exact=True)


def optimize_existing(source: str, name: str, max_width: int, quality: int = 72, nearest: bool = False) -> None:
    image = strip_alpha(Image.open(ROOT / source).convert("RGBA"))
    if image.width > max_width:
        method = Image.Resampling.NEAREST if nearest else Image.Resampling.LANCZOS
        image = image.resize((max_width, round(image.height * max_width / image.width)), method)
    save_webp(image, name, quality)


def optimize_texture(source: Path, name: str, size: int = 384, quality: int = 68) -> None:
    """Publish a broad texture sample so repeated ground does not look grid-like."""
    image = Image.open(source).convert("RGB")
    edge = min(image.size)
    left = (image.width - edge) // 2
    top = (image.height - edge) // 2
    image = image.crop((left, top, left + edge, top + edge))
    image = image.resize((size, size), Image.Resampling.LANCZOS)
    image.save(OUT / name, "WEBP", quality=quality, method=6)


def save_texture_crop(sheet: Image.Image, box: tuple[int, int, int, int], name: str, size: int = 192) -> None:
    source = sheet.crop(box).convert("RGB").resize((size // 2, size // 2), Image.Resampling.LANCZOS)
    image = Image.new("RGB", (size, size))
    image.paste(source, (0, 0))
    image.paste(source.transpose(Image.Transpose.FLIP_LEFT_RIGHT), (size // 2, 0))
    image.paste(source.transpose(Image.Transpose.FLIP_TOP_BOTTOM), (0, size // 2))
    image.paste(source.transpose(Image.Transpose.FLIP_LEFT_RIGHT).transpose(Image.Transpose.FLIP_TOP_BOTTOM), (size // 2, size // 2))
    image.save(OUT / name, "WEBP", quality=70, method=6)


def build_preview(items: list[tuple[str, Image.Image]]) -> None:
    thumb_w, thumb_h = 240, 190
    columns = 4
    rows = (len(items) + columns - 1) // columns
    preview = Image.new("RGB", (columns * thumb_w, rows * thumb_h), "#f2eee3")
    draw = ImageDraw.Draw(preview)
    font = ImageFont.load_default()
    for index, (name, image) in enumerate(items):
        x = index % columns * thumb_w
        y = index // columns * thumb_h
        checker = Image.new("RGB", (thumb_w - 12, thumb_h - 34), "#d7d7d7")
        check_draw = ImageDraw.Draw(checker)
        for cy in range(0, checker.height, 16):
            for cx in range(0, checker.width, 16):
                if (cx // 16 + cy // 16) % 2:
                    check_draw.rectangle((cx, cy, cx + 15, cy + 15), fill="#ffffff")
        fitted = image.copy()
        fitted.thumbnail((checker.width - 10, checker.height - 10), Image.Resampling.LANCZOS)
        checker.paste(fitted, ((checker.width - fitted.width) // 2, checker.height - fitted.height - 5), fitted)
        preview.paste(checker, (x + 6, y + 24))
        draw.text((x + 8, y + 6), name, fill="#242424", font=font)
    preview.save(OUT / "asset-preview.jpg", quality=86, optimize=True)


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    shops = Image.open(RAW / "shops-latest.png")
    city = Image.open(RAW / "station-city.png")
    mountains = Image.open(RAW / "mountains-nature.png")
    coast = Image.open(RAW / "coast.png")
    roads = Image.open(RAW / "roads-bridges.png")

    optimize_texture(RAW / "grass-texture.png", "terrain-grass.webp")
    optimize_texture(RAW / "gravel-texture.png", "terrain-gravel.webp")
    optimize_texture(RAW / "stone-texture.png", "terrain-stone.webp")
    save_texture_crop(coast, (26, 27, 155, 154), "terrain-sand.webp")
    save_texture_crop(coast, (1108, 28, 1222, 155), "terrain-water.webp")
    save_texture_crop(coast, (1395, 28, 1515, 155), "terrain-ocean.webp")
    save_texture_crop(roads, (30, 18, 73, 72), "terrain-asphalt.webp")
    save_texture_crop(roads, (1138, 16, 1212, 112), "terrain-sidewalk.webp")

    specs = [
        ("game-center.webp", shops, (38, 270, 550, 680), "cyan", 300, 0),
        ("shopping-street.webp", shops, (555, 250, 1110, 685), "cyan", 320, 0),
        ("convenience-24.webp", shops, (1110, 325, 1655, 685), "cyan", 300, 0),
        ("station.webp", city, (5, 355, 835, 635), "white", 390, 0),
        ("city-screen.webp", city, (5, 5, 335, 365), "white", 235, 0),
        ("city-tower.webp", city, (335, 5, 630, 365), "white", 210, 0),
        ("city-glass.webp", city, (625, 5, 930, 365), "white", 215, 0),
        ("city-media.webp", city, (925, 10, 1275, 365), "white", 235, 0),
        ("city-office.webp", city, (1275, 5, 1535, 365), "white", 190, 0),
        ("bus-stop.webp", roads, (1170, 265, 1525, 410), "white", 210, 0),
        ("traffic-light.webp", roads, (335, 380, 615, 565), "white", 130, 0),
        ("vending-machine.webp", roads, (1360, 405, 1535, 565), "white", 74, 0),
        ("bridge.webp", roads, (330, 775, 620, 915), "white", 145, 90),
        ("mountain.webp", mountains, (5, 0, 590, 290), "white", 390, 0),
        ("waterfall.webp", mountains, (1090, 0, 1535, 325), "white", 240, 0),
        ("forest-cliff.webp", mountains, (0, 275, 535, 505), "white", 330, 0),
        ("coastal-cliff.webp", coast, (0, 535, 205, 715), "white", 185, 0),
        ("sea-arch.webp", coast, (1260, 535, 1535, 710), "white", 175, 0),
        ("coast-rocks.webp", coast, (880, 550, 1265, 705), "white", 210, 0),
    ]
    preview_items: list[tuple[str, Image.Image]] = []
    for name, sheet, box, background, width, rotate in specs:
        image = crop_asset(sheet, box, background, width, rotate)
        save_webp(image, name)
        preview_items.append((name, image))

    existing = [
        ("buildings/school.png", "school.webp", 310),
        ("buildings/house.png", "house.webp", 175),
        ("buildings/farmhouse.png", "farmhouse.webp", 165),
        ("buildings/shop.png", "local-shop.webp", 180),
        ("nature/sakura-large.png", "sakura-large.webp", 135),
        ("nature/tree-large.png", "tree-large.webp", 120),
        ("nature/pine.png", "pine.webp", 100),
        ("objects/stone-lantern.png", "stone-lantern.webp", 42),
        ("objects/bench.png", "bench.webp", 72),
        ("buildings/storehouse.png", "storehouse.webp", 145),
        ("objects/bamboo-fence.png", "bamboo-fence.webp", 180),
        ("objects/red-fence.png", "red-fence.webp", 105),
        ("objects/flower-box.png", "flower-box.webp", 72),
        ("objects/water-basin.png", "water-basin.webp", 86),
        ("objects/rock-group.png", "rock-group.webp", 76),
        ("objects/red-lantern.png", "red-lantern.webp", 42),
        ("nature/hydrangea.png", "hydrangea.webp", 86),
        ("nature/flower-pink.png", "flower-pink.webp", 45),
        ("nature/flower-white.png", "flower-white.webp", 45),
        ("nature/tree-medium.png", "tree-medium.webp", 94),
        ("nature/tree-small.png", "tree-small.webp", 72),
        ("nature/sakura-medium.png", "sakura-medium.webp", 104),
        ("nature/sakura-small.png", "sakura-small.webp", 78),
    ]
    for source, name, width in existing:
        optimize_existing("assets/world-map/" + source, name, width)
        preview_items.append((name, Image.open(OUT / name).convert("RGBA")))
    lightweight_shared = [
        ("assets/world-map/runtime/home/amaterasu-home.webp", "amaterasu.webp", 320, True),
        ("assets/world-map/runtime/home/amaterasu-front-back.webp", "amaterasu-front-back.webp", 256, True),
        ("assets/world-map/runtime/home/shrine.webp", "shrine.webp", 320, False),
        ("assets/world-map/runtime/home/ground-grass.webp", "ground-grass.webp", 192, True),
        ("assets/world-map/runtime/home/ground-gravel.webp", "ground-gravel.webp", 192, True),
        ("assets/world-map/runtime/home/ground-stone.webp", "ground-stone.webp", 192, True),
    ]
    for source, name, width, nearest in lightweight_shared:
        optimize_existing(source, name, width, 74, nearest)
    build_preview(preview_items)


if __name__ == "__main__":
    main()
