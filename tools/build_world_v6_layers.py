"""Extract foreground overlay and Y-sorted object cutouts from world-v6 raw map.

Generates:
  - assets/world-map/runtime/world-v6/world-foreground.webp
  - assets/world-map/runtime/world-v6/cutouts/<id>.webp
  - assets/world-map/runtime/world-v6/cutouts-manifest.json
"""

from __future__ import annotations

import json
import sys
from collections import deque
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "assets/world-map/raw/world-v6/world-map.png"
OUTPUT_DIR = ROOT / "assets/world-map/runtime/world-v6"
CUTOUTS_DIR = OUTPUT_DIR / "cutouts"


def luminance(rgb: np.ndarray) -> np.ndarray:
    return 0.299 * rgb[..., 0] + 0.587 * rgb[..., 1] + 0.114 * rgb[..., 2]


def dilate_bool(mask: np.ndarray, radius: int = 1) -> np.ndarray:
    h, w = mask.shape
    out = mask.copy()
    for dy in range(-radius, radius + 1):
        for dx in range(-radius, radius + 1):
            if dy == 0 and dx == 0:
                continue
            ys = slice(max(0, dy), min(h, h + dy))
            xs = slice(max(0, dx), min(w, w + dx))
            yt = slice(max(0, -dy), min(h, h - dy))
            xt = slice(max(0, -dx), min(w, w - dx))
            out[ys, xs] |= mask[yt, xt]
    return out


def erode_bool(mask: np.ndarray, radius: int = 1) -> np.ndarray:
    return ~dilate_bool(~mask, radius=radius)


def make_barrier(rgb: np.ndarray, kind: str, dark_thresh: float = 72.0) -> np.ndarray:
    """Build pixel-art silhouette barrier tailored to object type."""
    r = rgb[..., 0].astype(np.int16)
    g = rgb[..., 1].astype(np.int16)
    b = rgb[..., 2].astype(np.int16)
    lum = luminance(rgb)
    mx = np.maximum(np.maximum(r, g), b)

    dark = (lum < dark_thresh) | (mx < dark_thresh + 6)

    if kind == "sakura":
        # Dark outline + pink/white-pink cherry blossoms
        pink = (r >= 175) & (b >= 115) & ((r - g) >= 16)
        pale_blossom = (r >= 228) & (g >= 200) & (b >= 200)
        return dark | pink | pale_blossom

    if kind == "green_tree":
        # Dark/deep-green outline + sunlit bright yellow-green crown highlights
        deep_outline = (lum < 98.0) | ((r < 72) & (g < 148) & (b < 45))
        sunlit_leaf = (r >= 182) & (g >= 215) & (b <= 62)
        return deep_outline | sunlit_leaf

    if kind == "lamp":
        # Dark iron post + glowing yellow lamp glass (distinct from warm stone pavers where B > 125)
        iron = (lum < 86.0) | (mx < 94)
        glow = (r >= 210) & (g >= 165) & (b <= 115) & ((r - b) >= 105)
        return iron | glow

    if kind == "umbrella":
        # Dark outline + red stripes + crisp cool-white fabric (sand has B <= 180)
        red = (r >= 160) & ((r - g) >= 48)
        cool_white = (r >= 220) & (g >= 222) & (b >= 215)
        chair_blue = (b >= 155) & (b >= r - 12) & (lum >= 145)
        return (lum < 88.0) | red | cool_white | chair_blue

    if kind == "house":
        # Houses + adjacent yard trees: dark outline + bright foliage highlights + blue/red roofs
        deep_outline = (lum < 78.0) | (mx < 84)
        sunlit_leaf = (r >= 185) & (g >= 218) & (b <= 55)
        return deep_outline | sunlit_leaf

    if kind == "foreground_road":
        # Strict dark outline (< 66) + foliage + warm lamp glow + roof highlights (ignores gray road & curb)
        strict_dark = (lum < 64.0) | (mx < 70)
        foliage = (g >= r + 14) & (g >= b + 35) & (g >= 80)
        sunlit_leaf = (r >= 175) & (g >= 205) & (b <= 65)
        lamp_glow = (r >= 210) & (g >= 165) & (b <= 105) & ((r - b) >= 110)
        red_sign = (r >= 185) & ((r - g) >= 65)
        return strict_dark | foliage | sunlit_leaf | lamp_glow | red_sign

    # Default ("outline"): crisp dark outline
    return dark


def flood_exterior(
    rgb: np.ndarray,
    *,
    kind: str = "outline",
    dark_thresh: float = 72.0,
    edges: str = "all",
    close_gaps: bool = True,
    seed_points: list[tuple[int, int]] | None = None,
) -> np.ndarray:
    """Return foreground mask (True = object, False = transparent background)."""
    h, w, _ = rgb.shape
    barrier = make_barrier(rgb, kind, dark_thresh=dark_thresh)
    if close_gaps:
        barrier = erode_bool(dilate_bool(barrier, 1), 1)

    bg = np.zeros((h, w), dtype=bool)
    queue: deque[tuple[int, int]] = deque()

    def try_seed(y: int, x: int) -> None:
        if 0 <= y < h and 0 <= x < w and not bg[y, x] and not barrier[y, x]:
            bg[y, x] = True
            queue.append((y, x))

    edge_set = set(edges.split(",")) if edges != "all" else {"top", "bottom", "left", "right"}
    if "top" in edge_set:
        for x in range(w):
            try_seed(0, x)
    if "bottom" in edge_set:
        for x in range(w):
            try_seed(h - 1, x)
    if "left" in edge_set:
        for y in range(h):
            try_seed(y, 0)
    if "right" in edge_set:
        for y in range(h):
            try_seed(y, w - 1)
    for sx, sy in seed_points or []:
        try_seed(sy, sx)

    while queue:
        y, x = queue.popleft()
        if y > 0 and not bg[y - 1, x] and not barrier[y - 1, x]:
            bg[y - 1, x] = True
            queue.append((y - 1, x))
        if y + 1 < h and not bg[y + 1, x] and not barrier[y + 1, x]:
            bg[y + 1, x] = True
            queue.append((y + 1, x))
        if x > 0 and not bg[y, x - 1] and not barrier[y, x - 1]:
            bg[y, x - 1] = True
            queue.append((y, x - 1))
        if x + 1 < w and not bg[y, x + 1] and not barrier[y, x + 1]:
            bg[y, x + 1] = True
            queue.append((y, x + 1))

    fg = ~bg
    fg = keep_significant_components(fg, min_pixels=20)
    return fg


def keep_significant_components(mask: np.ndarray, min_pixels: int = 20) -> np.ndarray:
    h, w = mask.shape
    visited = np.zeros((h, w), dtype=bool)
    out = np.zeros((h, w), dtype=bool)
    for y in range(h):
        for x in range(w):
            if not mask[y, x] or visited[y, x]:
                continue
            comp: list[tuple[int, int]] = []
            q: deque[tuple[int, int]] = deque([(y, x)])
            visited[y, x] = True
            while q:
                cy, cx = q.popleft()
                comp.append((cy, cx))
                for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
                    if 0 <= ny < h and 0 <= nx < w and mask[ny, nx] and not visited[ny, nx]:
                        visited[ny, nx] = True
                        q.append((ny, nx))
            if len(comp) >= min_pixels:
                for cy, cx in comp:
                    out[cy, cx] = True
    return out


def keep_center_component(mask: np.ndarray, anchor: tuple[float, float] = (0.5, 0.5)) -> np.ndarray:
    """Keep the connected component closest to / containing the anchor point."""
    h, w = mask.shape
    ay, ax = int(h * anchor[1]), int(w * anchor[0])
    visited = np.zeros((h, w), dtype=bool)
    comps: list[list[tuple[int, int]]] = []
    for y in range(h):
        for x in range(w):
            if not mask[y, x] or visited[y, x]:
                continue
            comp: list[tuple[int, int]] = []
            q: deque[tuple[int, int]] = deque([(y, x)])
            visited[y, x] = True
            while q:
                cy, cx = q.popleft()
                comp.append((cy, cx))
                for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
                    if 0 <= ny < h and 0 <= nx < w and mask[ny, nx] and not visited[ny, nx]:
                        visited[ny, nx] = True
                        q.append((ny, nx))
            comps.append(comp)
    if not comps:
        return mask

    def score(comp: list[tuple[int, int]]) -> float:
        pts = np.asarray(comp)
        d2 = float(np.min((pts[:, 0] - ay) ** 2 + (pts[:, 1] - ax) ** 2))
        return d2 - len(comp) * 0.02

    best = min(comps, key=score)
    out = np.zeros((h, w), dtype=bool)
    for cy, cx in best:
        out[cy, cx] = True
    return out


def extract_foreground_band(
    full_rgb: np.ndarray,
    x1: int,
    y1: int,
    x2: int,
    y2: int,
) -> np.ndarray:
    """Extract southern-edge overhanging canopies/roofs/lamps sticking up into the road."""
    crop = full_rgb[y1:y2, x1:x2]
    fg = flood_exterior(crop, kind="foreground_road", edges="top", close_gaps=True)
    return fg


# Y-sorted cutout specifications
CUTOUT_SPECS: list[dict] = [
    # --- Shrine precinct & approach ---
    {"id": "shrine-banner-left", "box": (626, 360, 668, 468), "sortY": 462, "kind": "outline", "edges": "all", "center": True},
    {"id": "shrine-sakura-sw", "box": (538, 362, 636, 448), "sortY": 440, "kind": "sakura", "edges": "all", "center": True},
    {"id": "shrine-lantern-left", "box": (586, 282, 626, 364), "sortY": 358, "kind": "outline", "edges": "all", "center": True},
    {"id": "shrine-tree-west-mid", "box": (508, 264, 584, 348), "sortY": 340, "kind": "green_tree", "edges": "all", "center": True},
    {"id": "shrine-tree-west-lower", "box": (512, 348, 570, 412), "sortY": 406, "kind": "green_tree", "edges": "all", "center": True},
    {"id": "shrine-sakura-nw", "box": (540, 194, 650, 290), "sortY": 282, "kind": "sakura", "edges": "top,left,bottom", "center": True},
    {"id": "shrine-lantern-right", "box": (830, 282, 872, 364), "sortY": 358, "kind": "outline", "edges": "all", "center": True},
    {"id": "shrine-sakura-se-small", "box": (772, 338, 822, 388), "sortY": 382, "kind": "sakura", "edges": "all", "center": True},
    {"id": "shrine-sakura-se", "box": (808, 354, 920, 448), "sortY": 440, "kind": "sakura", "edges": "all", "center": True},
    {"id": "shrine-tree-east-mid", "box": (866, 254, 944, 340), "sortY": 332, "kind": "green_tree", "edges": "all", "center": True},
    {"id": "shrine-sakura-ne", "box": (806, 192, 908, 286), "sortY": 280, "kind": "sakura", "edges": "top,right,bottom", "center": True},

    # --- School & Residential (NW) ---
    {"id": "school-sakura-left", "box": (98, 156, 178, 228), "sortY": 222, "kind": "sakura", "edges": "all", "center": True},
    {"id": "school-sakura-right", "box": (324, 156, 404, 228), "sortY": 222, "kind": "sakura", "edges": "all", "center": True},
    {"id": "school-pine-east", "box": (374, 88, 424, 156), "sortY": 148, "kind": "green_tree", "edges": "all", "center": True},
    {"id": "house-nw-roof", "box": (14, 268, 128, 338), "sortY": 352, "kind": "house", "edges": "top,left,right"},
    {"id": "house-nmid-roof", "box": (160, 280, 276, 354), "sortY": 380, "kind": "house", "edges": "top,left,right"},
    {"id": "house-ne-roof", "box": (286, 276, 466, 366), "sortY": 388, "kind": "house", "edges": "top,left,right"},
    {"id": "house-sw-roof", "box": (24, 364, 134, 434), "sortY": 456, "kind": "house", "edges": "top,left,right"},
    {"id": "house-smid-roof", "box": (166, 400, 264, 456), "sortY": 462, "kind": "house", "edges": "top,left,right"},
    {"id": "house-se-roof", "box": (286, 370, 482, 444), "sortY": 458, "kind": "house", "edges": "top,left,right"},

    # --- Beach & Forest Path (NE) ---
    {"id": "beach-path-tree-upper", "box": (974, 240, 1028, 300), "sortY": 292, "kind": "green_tree", "edges": "all", "center": True},
    {"id": "beach-path-tree-lower", "box": (936, 340, 1018, 412), "sortY": 404, "kind": "green_tree", "edges": "all", "center": True},
    {"id": "beach-palm", "box": (1042, 206, 1116, 278), "sortY": 270, "kind": "green_tree", "edges": "all", "center": True},
    {"id": "beach-umbrella", "box": (1062, 260, 1134, 326), "sortY": 316, "kind": "umbrella", "edges": "all", "center": True},
    {"id": "beach-house", "box": (1032, 324, 1134, 424), "sortY": 416, "kind": "house", "edges": "all", "center": True},

    # --- Riverside Promenade (Center) ---
    {"id": "bridge-planter-left", "box": (632, 602, 692, 636), "sortY": 632, "kind": "outline", "edges": "all", "center": True},
    {"id": "bridge-planter-right", "box": (758, 602, 816, 636), "sortY": 632, "kind": "outline", "edges": "all", "center": True},
    {"id": "willow-bridge", "box": (778, 518, 862, 616), "sortY": 608, "kind": "green_tree", "edges": "all", "center": True},
    {"id": "promenade-lamp-1", "box": (852, 582, 878, 638), "sortY": 634, "kind": "lamp", "edges": "all", "center": True},
    {"id": "promenade-tree-green", "box": (874, 532, 956, 626), "sortY": 618, "kind": "green_tree", "edges": "all", "center": True},
    {"id": "promenade-sakura-mid", "box": (970, 554, 1076, 654), "sortY": 646, "kind": "sakura", "edges": "all", "center": True},
    {"id": "promenade-sakura-east", "box": (1280, 538, 1378, 624), "sortY": 616, "kind": "sakura", "edges": "all", "center": True},
    {"id": "promenade-lamp-east", "box": (1348, 586, 1372, 642), "sortY": 638, "kind": "lamp", "edges": "all", "center": True},
    {"id": "promenade-tree-far-east", "box": (1368, 540, 1446, 624), "sortY": 616, "kind": "green_tree", "edges": "top,left,bottom", "center": True},
    {"id": "shopping-arch-top", "box": (1066, 582, 1236, 680), "sortY": 700, "kind": "house", "edges": "top,left,right"},

    # --- Station, Game Center, Park, Shopping & South Roads ---
    {"id": "station-tree-left", "box": (10, 718, 68, 804), "sortY": 794, "kind": "green_tree", "edges": "all", "center": True},
    {"id": "station-lamp-left", "box": (88, 766, 112, 826), "sortY": 822, "kind": "lamp", "edges": "all", "center": True},
    {"id": "station-tree-right", "box": (382, 742, 434, 814), "sortY": 806, "kind": "green_tree", "edges": "all", "center": True},
    {"id": "game-lamp-left", "box": (434, 744, 458, 804), "sortY": 798, "kind": "lamp", "edges": "all", "center": True},
    {"id": "game-tree-east", "box": (622, 666, 676, 736), "sortY": 728, "kind": "green_tree", "edges": "top,right,bottom", "center": True},
    {"id": "game-lamp-east1", "box": (602, 748, 624, 810), "sortY": 804, "kind": "lamp", "edges": "all", "center": True},
    {"id": "game-lamp-east2", "box": (638, 716, 660, 778), "sortY": 772, "kind": "lamp", "edges": "all", "center": True},
    {"id": "park-north-edge", "box": (716, 634, 956, 706), "sortY": 698, "kind": "house", "edges": "top,left,right"},
    {"id": "shopping-lamp-left", "box": (1080, 814, 1104, 874), "sortY": 870, "kind": "lamp", "edges": "all", "center": True},
    {"id": "shopping-lamp-right", "box": (1180, 814, 1204, 874), "sortY": 870, "kind": "lamp", "edges": "all", "center": True},
    {"id": "east-road-tree-upper", "box": (1394, 666, 1446, 770), "sortY": 762, "kind": "green_tree", "edges": "top,left,bottom", "center": True},
    {"id": "east-road-tree-lower", "box": (1370, 774, 1446, 874), "sortY": 866, "kind": "green_tree", "edges": "top,left,bottom", "center": True},
    {"id": "south-lamp-mid-left", "box": (546, 874, 574, 946), "sortY": 942, "kind": "lamp", "edges": "all", "center": True},
    {"id": "south-tree-mid-left", "box": (502, 940, 592, 1038), "sortY": 1030, "kind": "green_tree", "edges": "top,right,bottom", "center": True},
    {"id": "south-lamp-park-west", "box": (700, 880, 726, 950), "sortY": 946, "kind": "lamp", "edges": "all", "center": True},
    {"id": "south-lamp-park-east", "box": (1186, 880, 1214, 950), "sortY": 946, "kind": "lamp", "edges": "all", "center": True},
]

# Foreground (Layer 1, z=2000) regions: southern-edge overhanging canopies & roofs
FOREGROUND_BANDS: list[tuple[int, int, int, int]] = [
    (0, 868, 546, 946),       # Bottom-left trees, lamp, apartment roof top
    (726, 884, 1148, 946),    # Bottom-center park trees & pines
    (1214, 884, 1446, 946),   # Bottom-right park trees & pines
]


def trim_to_alpha(rgba: np.ndarray, x1: int, y1: int) -> tuple[np.ndarray, int, int, int, int]:
    ys, xs = np.where(rgba[..., 3] > 0)
    if len(xs) == 0:
        return rgba, x1, y1, rgba.shape[1], rgba.shape[0]
    tx1, tx2 = int(xs.min()), int(xs.max()) + 1
    ty1, ty2 = int(ys.min()), int(ys.max()) + 1
    cropped = rgba[ty1:ty2, tx1:tx2]
    return cropped, x1 + tx1, y1 + ty1, tx2 - tx1, ty2 - ty1


def main() -> None:
    preview_dir = Path(sys.argv[1]) if len(sys.argv) > 1 else None
    image = Image.open(SOURCE).convert("RGB")
    full_rgb = np.asarray(image)
    h, w, _ = full_rgb.shape

    CUTOUTS_DIR.mkdir(parents=True, exist_ok=True)
    for old in CUTOUTS_DIR.glob("*.webp"):
        old.unlink()

    # 1. Layer 1: world-foreground.webp (1446 x 1087 RGBA)
    fg_alpha = np.zeros((h, w), dtype=bool)
    for x1, y1, x2, y2 in FOREGROUND_BANDS:
        band_mask = extract_foreground_band(full_rgb, x1, y1, x2, y2)
        fg_alpha[y1:y2, x1:x2] |= band_mask

    fg_rgba = np.zeros((h, w, 4), dtype=np.uint8)
    fg_rgba[fg_alpha, :3] = full_rgb[fg_alpha]
    fg_rgba[fg_alpha, 3] = 255
    fg_path = OUTPUT_DIR / "world-foreground.webp"
    Image.fromarray(fg_rgba, "RGBA").save(fg_path, "WEBP", quality=85, method=6, exact=True)

    # 2. Layer 2: Y-sorted cutouts
    manifest: list[dict] = []
    cutout_masks: list[tuple[dict, np.ndarray]] = []
    total_cutout_bytes = 0

    for spec in CUTOUT_SPECS:
        x1, y1, x2, y2 = spec["box"]
        crop = full_rgb[y1:y2, x1:x2]
        mask = flood_exterior(
            crop,
            kind=spec.get("kind", "outline"),
            dark_thresh=spec.get("darkThresh", 72.0),
            edges=spec.get("edges", "all"),
            close_gaps=spec.get("closeGaps", True),
        )
        if spec.get("center"):
            mask = keep_center_component(mask, spec.get("anchor", (0.5, 0.5)))
        rgba = np.zeros((y2 - y1, x2 - x1, 4), dtype=np.uint8)
        rgba[mask, :3] = crop[mask]
        rgba[mask, 3] = 255
        trimmed, nx, ny, nw, nh = trim_to_alpha(rgba, x1, y1)
        out_path = CUTOUTS_DIR / f"{spec['id']}.webp"
        Image.fromarray(trimmed, "RGBA").save(out_path, "WEBP", quality=86, method=6, exact=True)
        total_cutout_bytes += out_path.stat().st_size
        entry = {
            "id": spec["id"],
            "asset": f"runtime/world-v6/cutouts/{spec['id']}.webp",
            "x": nx,
            "y": ny,
            "w": nw,
            "h": nh,
            "sortY": spec["sortY"],
        }
        manifest.append(entry)
        cutout_masks.append((entry, trimmed[..., 3] > 0))

    manifest_path = OUTPUT_DIR / "cutouts-manifest.json"
    manifest_path.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")

    print(
        f"Generated foreground ({fg_path.stat().st_size:,} bytes) + "
        f"{len(manifest)} cutouts ({total_cutout_bytes:,} bytes total)"
    )

    if preview_dir:
        preview_dir.mkdir(parents=True, exist_ok=True)
        dimmed = (full_rgb.astype(np.float32) * 0.35).astype(np.uint8)
        vis = dimmed.copy()
        vis[fg_alpha] = full_rgb[fg_alpha]
        fg_edge = dilate_bool(fg_alpha, 1) & ~fg_alpha
        vis[fg_edge] = [0, 235, 255]

        for entry, alpha in cutout_masks:
            x, y, cw, ch = entry["x"], entry["y"], entry["w"], entry["h"]
            sub = vis[y : y + ch, x : x + cw]
            src = full_rgb[y : y + ch, x : x + cw]
            sub[alpha] = src[alpha]
            edge = dilate_bool(alpha, 1) & ~alpha
            sub[edge] = [255, 45, 200]

        vis_img = Image.fromarray(vis, "RGB")
        draw = ImageDraw.Draw(vis_img)
        for entry, _ in cutout_masks:
            x, y, cw, ch, sy = entry["x"], entry["y"], entry["w"], entry["h"], entry["sortY"]
            draw.line([(x, sy), (x + cw, sy)], fill=(255, 235, 50), width=2)
        vis_img.save(preview_dir / "layers-preview.png")

        cols = 7
        cell_w, cell_h = 190, 150
        rows = (len(manifest) + cols - 1) // cols
        sheet = Image.new("RGB", (cols * cell_w, rows * cell_h), (40, 44, 52))
        sdraw = ImageDraw.Draw(sheet)
        for idx, entry in enumerate(manifest):
            r, c = divmod(idx, cols)
            ox, oy = c * cell_w, r * cell_h
            for by in range(0, cell_h - 20, 10):
                for bx in range(0, cell_w, 10):
                    col = (70, 74, 84) if ((bx // 10 + by // 10) % 2 == 0) else (52, 56, 64)
                    sdraw.rectangle([ox + bx, oy + by, ox + bx + 9, oy + by + 9], fill=col)
            tile = Image.open(CUTOUTS_DIR / f"{entry['id']}.webp").convert("RGBA")
            scale = min((cell_w - 16) / max(1, tile.width), (cell_h - 32) / max(1, tile.height), 1.5)
            tw, th = max(1, round(tile.width * scale)), max(1, round(tile.height * scale))
            resized = tile.resize((tw, th), Image.Resampling.NEAREST)
            px = ox + (cell_w - tw) // 2
            py = oy + (cell_h - 22 - th) // 2
            sheet.paste(resized, (px, py), resized)
            sdraw.rectangle([ox, oy + cell_h - 20, ox + cell_w, oy + cell_h], fill=(20, 24, 30))
            sdraw.text((ox + 4, oy + cell_h - 16), f"{entry['id']} ({entry['w']}x{entry['h']})", fill=(240, 240, 240))
        sheet.save(preview_dir / "cutouts-sheet.png")
        print("Saved previews to", preview_dir)


if __name__ == "__main__":
    main()
