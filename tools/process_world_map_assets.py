#!/usr/bin/env python3
"""Extract the supplied world-map sheets without modifying their originals."""
from __future__ import annotations
import json
from pathlib import Path
import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
BASE = ROOT / "assets/world-map"
RAW = BASE / "raw"

SHEETS = {
    "terrain": RAW / "terrain-tiles-32px.png",
    "objects": RAW / "japanese-garden-objects.png",
    "buildings": RAW / "japanese-buildings.png",
    "nature": RAW / "seasonal-nature.png",
}

SPECS = {
    "terrain": {
        "grass_plain": (30, 55, 150, 190), "grass_daisy": (285, 55, 405, 190),
        "grass_flower": (665, 55, 790, 190), "grass_rock": (665-128, 55, 665, 190),
        "path_vertical": (30, 205, 150, 335), "path_horizontal": (155, 205, 280, 335),
        "path_corner": (410, 205, 535, 335), "path_cross": (1050, 205, 1180, 335),
        "stone_vertical": (285, 350, 410, 465), "stone_horizontal": (155, 350, 280, 465),
        "water_plain": (30, 485, 150, 610), "water_lily": (540, 485, 665, 610),
        "shore_left": (665, 485, 795, 610), "shore_curve": (790, 485, 925, 610),
    },
    "buildings": {
        "shrine": (30, 10, 720, 395), "school": (735, 25, 1495, 395),
        "arena": (25, 395, 500, 735), "library": (500, 395, 985, 735),
        "station": (980, 395, 1530, 735), "shop": (20, 735, 455, 1015),
        "house": (465, 735, 835, 1015), "farmhouse": (850, 735, 1210, 1015),
        "storehouse": (1210, 735, 1535, 1015),
    },
    "nature": {
        "sakura_large": (15, 5, 400, 350), "sakura_medium": (390, 30, 680, 345),
        "sakura_small": (680, 75, 875, 345), "tree_large": (990, 0, 1305, 350),
        "tree_medium": (1300, 55, 1525, 350), "tree_small": (210, 385, 390, 575),
        "pine": (390, 345, 580, 590), "hydrangea": (575, 590, 765, 760),
        "flower_pink": (785, 775, 950, 925), "flower_white": (640, 775, 790, 925),
        "rock_large": (1135, 900, 1295, 1024), "rock_small": (1395, 920, 1505, 1024),
    },
    "objects": {
        "stone_lantern": (25, 20, 175, 230), "red_lantern": (495, 20, 620, 225),
        "signboard": (220, 255, 405, 425), "direction_sign": (565, 250, 720, 425),
        "banner": (735, 235, 1025, 430), "bridge": (1280, 445, 1535, 570),
        "bamboo_fence": (15, 440, 390, 575), "red_fence": (1070, 450, 1260, 570),
        "bench": (20, 600, 170, 720), "flower_box": (650, 585, 815, 720),
        "rock_group": (190, 730, 345, 855), "water_basin": (1300, 720, 1535, 870),
        "bamboo": (15, 850, 155, 1024), "petals": (1180, 865, 1340, 1024),
    },
}

DISPLAY = {
    "shrine": (288, 170), "school": (320, 160), "arena": (240, 170),
    "library": (235, 165), "station": (300, 165), "shop": (210, 135),
    "house": (190, 135), "farmhouse": (190, 135), "storehouse": (165, 130),
}

def tight_crop(image: Image.Image, box: tuple[int, int, int, int]) -> Image.Image:
    part = image.crop(box).convert("RGBA")
    data = np.array(part)
    bgr = cv2.cvtColor(data[:, :, :3], cv2.COLOR_RGB2BGR)
    alpha = data[:, :, 3]
    mask = np.full(alpha.shape, cv2.GC_PR_BGD, np.uint8)
    mask[alpha < 20] = cv2.GC_BGD
    mask[:4, :] = mask[-4:, :] = mask[:, :4] = mask[:, -4:] = cv2.GC_BGD
    lab = cv2.cvtColor(bgr, cv2.COLOR_BGR2LAB)
    detail = np.max(cv2.absdiff(lab, cv2.GaussianBlur(lab, (0, 0), 5)), axis=2)
    mask[(alpha > 180) & (detail > 6)] = cv2.GC_FGD
    height, width = alpha.shape
    center = mask[int(.08*height):int(.92*height), int(.08*width):int(.92*width)]
    center_alpha = alpha[int(.08*height):int(.92*height), int(.08*width):int(.92*width)]
    center[(center_alpha > 245) & (center != cv2.GC_BGD)] = cv2.GC_PR_FGD
    background_model = np.zeros((1, 65), np.float64)
    foreground_model = np.zeros((1, 65), np.float64)
    cv2.grabCut(bgr, mask, None, background_model, foreground_model, 8, cv2.GC_INIT_WITH_MASK)
    extracted = np.where((mask == cv2.GC_FGD) | (mask == cv2.GC_PR_FGD), 255, 0).astype(np.uint8)
    extracted = cv2.morphologyEx(extracted, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8), iterations=1)
    extracted = cv2.GaussianBlur(extracted, (3, 3), 0)
    data[:, :, 3] = extracted
    part = Image.fromarray(data)
    bounds = part.getchannel("A").getbbox()
    if bounds:
        part = part.crop(bounds)
    return part

def process() -> list[dict]:
    manifest = []
    for category, items in SPECS.items():
        output_category = "terrain" if category == "terrain" else category
        destination = BASE / output_category
        destination.mkdir(parents=True, exist_ok=True)
        source = Image.open(SHEETS[category]).convert("RGBA")
        for asset_id, box in items.items():
            asset = tight_crop(source, box)
            path = destination / f"{asset_id.replace('_', '-')}.png"
            asset.save(path, optimize=True)
            display = DISPLAY.get(asset_id)
            if display is None:
                scale = 48 / max(40, asset.height)
                display = (max(24, round(asset.width * scale)), max(24, round(asset.height * scale)))
            manifest.append({
                "id": asset_id, "path": str(path.relative_to(BASE)), "category": output_category,
                "sourceSize": {"width": box[2]-box[0], "height": box[3]-box[1]},
                "pixelSize": {"width": asset.width, "height": asset.height},
                "displaySize": {"width": display[0], "height": display[1]},
                "anchor": {"x": round(display[0]/2), "y": display[1]},
                "collision": None if output_category == "terrain" else {"type": "ellipse", "width": round(display[0]*.7), "height": max(12, round(display[1]*.18))},
                "layer": 1 if output_category == "terrain" else 4,
                "randomizable": output_category in {"nature", "objects"} and asset_id not in {"bridge", "direction_sign"},
            })
    character = BASE / "characters/amaterasu-strip.png"
    if character.exists():
        with Image.open(character) as image:
            manifest.append({"id":"amaterasu_normal","path":"characters/amaterasu-strip.png","category":"characters","sourceSize":{"width":image.width,"height":image.height},"pixelSize":{"width":256,"height":256},"displaySize":{"width":64,"height":64},"anchor":{"x":32,"y":60},"collision":{"type":"ellipse","width":30,"height":14},"layer":4,"randomizable":False,"frames":14})
    return manifest

def preview(manifest: list[dict]) -> None:
    cards=[]
    for entry in manifest:
        image=Image.open(BASE/entry["path"]).convert("RGBA")
        image.thumbnail((150,100),Image.Resampling.NEAREST)
        cards.append((entry,image.copy()))
    width, cell_w, cell_h = 900, 180, 145
    sheet=Image.new("RGB",(width,((len(cards)+4)//5)*cell_h),(32,46,37))
    draw=ImageDraw.Draw(sheet)
    for index,(entry,image) in enumerate(cards):
        x=(index%5)*cell_w; y=(index//5)*cell_h
        checker=Image.new("RGBA",(cell_w-12,105),(240,236,220,255))
        checker.alpha_composite(image,((cell_w-12-image.width)//2,max(2,100-image.height)))
        sheet.paste(checker.convert("RGB"),(x+6,y+4))
        draw.text((x+8,y+112),entry["id"],fill=(244,239,221))
        draw.text((x+8,y+128),entry["category"],fill=(156,181,150))
    (BASE/"ui").mkdir(exist_ok=True)
    sheet.save(BASE/"ui"/"asset-preview.jpg",quality=88)

if __name__ == "__main__":
    items=process()
    (BASE/"asset-manifest.json").write_text(json.dumps({"version":2,"cellSize":48,"assets":items},ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    preview(items)
    print(f"Processed {len(items)} assets")
