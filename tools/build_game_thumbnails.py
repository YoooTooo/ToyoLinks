#!/usr/bin/env python3
"""Generate lightweight 640x360 WebP thumbnails for /games.html from Kami x Nihongo assets."""
from pathlib import Path
import math
from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageEnhance, ImageOps

ROOT = Path(__file__).resolve().parents[1]
ASSETS = Path("/Users/toyo/.gemini/antigravity/brain/fdffbf67-727d-4b42-ac75-0a120abac9dd/scratch/game_assets")
OUT = ROOT / "assets/games"
OUT.mkdir(parents=True, exist_ok=True)

W, H = 640, 360
FONT_BOLD = "/System/Library/Fonts/ヒラギノ角ゴシック W8.ttc"
FONT_MINCHO = "/System/Library/Fonts/ヒラギノ明朝 ProN.ttc"


def fit_cover(im: Image.Image, tw: int = W, th: int = H, pos=(0.5, 0.5)) -> Image.Image:
    im = im.convert("RGBA")
    sw, sh = im.size
    scale = max(tw / sw, th / sh)
    nw, nh = round(sw * scale), round(sh * scale)
    resized = im.resize((nw, nh), Image.Resampling.LANCZOS)
    x = round((nw - tw) * pos[0])
    y = round((nh - th) * pos[1])
    return resized.crop((x, y, x + tw, y + th))


def crop_frame(rel: str, cols: int, idx: int, flip_x: bool = False) -> Image.Image:
    im = Image.open(ASSETS / rel).convert("RGBA")
    fw = im.width / cols
    fr = im.crop((round(idx * fw), 0, round((idx + 1) * fw), im.height))
    bbox = fr.getchannel("A").getbbox()
    if bbox:
        fr = fr.crop(bbox)
    if flip_x:
        fr = ImageOps.mirror(fr)
    return fr


def scale_h(im: Image.Image, target_h: int, pixel: bool = False) -> Image.Image:
    ratio = target_h / im.height
    nw = max(1, round(im.width * ratio))
    resamp = Image.Resampling.NEAREST if pixel else Image.Resampling.LANCZOS
    return im.resize((nw, target_h), resamp)


def add_shadow(canvas: Image.Image, sprite: Image.Image, x: int, y: int, blur: int = 6, alpha: int = 130, offset=(0, 6)):
    shadow_a = sprite.getchannel("A").point(lambda p: round(p * alpha / 255))
    shadow = Image.new("RGBA", sprite.size, (10, 12, 18, 0))
    shadow.putalpha(shadow_a)
    pad = blur * 2
    layer = Image.new("RGBA", (sprite.width + pad * 2, sprite.height + pad * 2), (0, 0, 0, 0))
    layer.paste(shadow, (pad, pad))
    layer = layer.filter(ImageFilter.GaussianBlur(blur))
    canvas.alpha_composite(layer, (x - pad + offset[0], y - pad + offset[1]))


def add_ground_ellipse(canvas: Image.Image, cx: int, cy: int, rx: int, ry: int, alpha: int = 115):
    layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    d.ellipse((cx - rx, cy - ry, cx + rx, cy + ry), fill=(12, 16, 18, alpha))
    layer = layer.filter(ImageFilter.GaussianBlur(4))
    canvas.alpha_composite(layer)


def add_vignette(canvas: Image.Image, strength: int = 90) -> Image.Image:
    overlay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(overlay)
    # Subtle dark bottom & edge vignette for depth
    for i in range(60):
        a = round((i / 60) ** 1.6 * strength)
        d.line([(0, H - 60 + i), (W, H - 60 + i)], fill=(12, 16, 18, a))
    canvas.alpha_composite(overlay)
    return canvas


def draw_glow_orb(canvas: Image.Image, cx: int, cy: int, r: int, color, border=(255, 232, 145, 255), text: str = "", font_size: int = 34):
    glow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    gd.ellipse((cx - r - 10, cy - r - 10, cx + r + 10, cy + r + 10), fill=(*color[:3], 110))
    glow = glow.filter(ImageFilter.GaussianBlur(10))
    canvas.alpha_composite(glow)

    layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    d.ellipse((cx - r, cy - r, cx + r, cy + r), fill=(*color[:3], 235), outline=border, width=4)
    if text:
        font = ImageFont.truetype(FONT_BOLD, font_size)
        bbox = d.textbbox((0, 0), text, font=font)
        tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
        d.text((cx - tw / 2 - bbox[0], cy - th / 2 - bbox[1]), text, font=font, fill=(255, 253, 244, 255))
    canvas.alpha_composite(layer)


def save_webp(im: Image.Image, name: str, quality: int = 80):
    out_path = OUT / f"{name}.webp"
    rgb = im.convert("RGB")
    q = quality
    while q >= 58:
        rgb.save(out_path, "WEBP", quality=q, method=6)
        kb = out_path.stat().st_size / 1024
        if kb <= 62:
            break
        q -= 4
    kb = out_path.stat().st_size / 1024
    print(f"Saved {out_path.name}: {rgb.size[0]}x{rgb.size[1]}, {kb:.1f} KB (q={q})")


# 1. Amaterasu Learning Runner — Shrine sprint + jumping Amaterasu & Zora + kana sound orbs
def build_runner():
    bg = fit_cover(Image.open(ASSETS / "runner/bg1.webp"), pos=(0.5, 0.58))
    bg = ImageEnhance.Color(bg).enhance(1.12)

    # Speed lines & sound wave rings on right side
    fx = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(fx)
    for y_off, x0, x1, a in [(135, 30, 180, 95), (165, 10, 140, 75), (210, 20, 165, 85), (245, 50, 200, 65)]:
        d.line([(x0, y_off), (x1, y_off)], fill=(255, 248, 215, a), width=3)
    # Sound ripples around kana orb
    for rad, a in [(46, 150), (62, 100), (78, 55)]:
        d.ellipse((492 - rad, 118 - rad, 492 + rad, 118 + rad), outline=(255, 232, 140, a), width=3)
    bg.alpha_composite(fx)

    # Floating Kana orbs (Hiragana & Katakana)
    draw_glow_orb(bg, 492, 118, 34, (192, 52, 46), text="あ", font_size=36)
    draw_glow_orb(bg, 568, 178, 26, (44, 126, 178), text="カ", font_size=28)

    # Zora running slightly behind (2P Co-op feel)
    zora = scale_h(crop_frame("oqok/p2.webp", 8, 2), 146)
    add_ground_ellipse(bg, 152, 312, 38, 11, 125)
    add_shadow(bg, zora, 102, 168, blur=5, alpha=110)
    bg.alpha_composite(zora, (102, 168))

    # Amaterasu mid-jump in foreground
    ama = scale_h(crop_frame("kanadrop/normal.png", 14, 5), 178)
    add_ground_ellipse(bg, 308, 318, 46, 11, 95)
    add_shadow(bg, ama, 232, 106, blur=6, alpha=125)
    bg.alpha_composite(ama, (232, 106))

    save_webp(add_vignette(bg, 65), "amaterasu-runner", quality=82)


# 2. One Question, One Kill — Dramatic showdown on crashing waves (Amaterasu vs Zora)
def build_oqok():
    bg = fit_cover(Image.open(ASSETS / "oqok/bg3.webp"), pos=(0.5, 0.45))
    bg = ImageEnhance.Contrast(bg).enhance(1.1)

    # Dramatic duel energy clash in center
    fx = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(fx)
    # Diagonal duel split glow
    d.polygon([(318, 0), (355, 0), (295, H), (260, H)], fill=(255, 224, 110, 48))
    d.line([(338, 0), (278, H)], fill=(255, 245, 195, 195), width=5)
    # Clash burst at center
    cx, cy = 315, 185
    for ang in range(0, 360, 20):
        rad = math.radians(ang)
        length = 92 if ang % 40 == 0 else 54
        d.line([(cx, cy), (cx + math.cos(rad) * length, cy + math.sin(rad) * length)], fill=(255, 242, 175, 180), width=4)
    # Energy beams from both sides
    d.line([(210, 195), (315, 185)], fill=(255, 108, 72, 220), width=12)
    d.line([(210, 195), (315, 185)], fill=(255, 245, 210, 240), width=5)
    d.line([(435, 180), (315, 185)], fill=(70, 195, 255, 220), width=12)
    d.line([(435, 180), (315, 185)], fill=(225, 250, 255, 240), width=5)
    fx_blur = fx.filter(ImageFilter.GaussianBlur(5))
    bg.alpha_composite(fx_blur)
    bg.alpha_composite(fx)
    # Core flash
    flash = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    fd = ImageDraw.Draw(flash)
    fd.ellipse((cx - 34, cy - 34, cx + 34, cy + 34), fill=(255, 252, 228, 220))
    bg.alpha_composite(flash.filter(ImageFilter.GaussianBlur(6)))

    # Left: Amaterasu casting beam
    ama = scale_h(crop_frame("oqok/beam.webp", 8, 4), 215)
    add_ground_ellipse(bg, 140, 326, 56, 13, 130)
    add_shadow(bg, ama, 60, 118, blur=6, alpha=135)
    bg.alpha_composite(ama, (60, 118))

    # Right: Zora aiming water sniper (flipped left)
    zora = scale_h(crop_frame("oqok/watergun.webp", 8, 5, flip_x=True), 205)
    add_ground_ellipse(bg, 498, 326, 56, 13, 130)
    add_shadow(bg, zora, 412, 126, blur=6, alpha=135)
    bg.alpha_composite(zora, (412, 126))

    save_webp(add_vignette(bg, 75), "one-question-one-kill", quality=82)


# 3. Cursed Home Run — Sunset sky launch from cannon with flying cursed character & sky allies
def build_chr():
    bg = fit_cover(Image.open(ASSETS / "chr/sunset.webp"), pos=(0.5, 0.52))
    bg = ImageEnhance.Color(bg).enhance(1.15)

    # Launch arc trajectory (clean parabolic curve from cannon mouth to flyer)
    fx = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(fx)
    pts = []
    for t in range(0, 26):
        u = t / 25
        px = 148 + u * 310
        py = 236 - math.sin(u * math.pi * 0.72) * 148
        pts.append((px, py))
    for i in range(len(pts) - 1):
        a = round(55 + (i / len(pts)) * 180)
        w = max(2, round(2 + (i / len(pts)) * 6))
        d.line([pts[i], pts[i + 1]], fill=(255, 226, 138, a), width=w)
    # Natural cannon blast smoke puffs
    for cx, cy, r, a in [(152, 222, 20, 155), (176, 204, 15, 135), (138, 204, 13, 120), (195, 192, 10, 105)]:
        d.ellipse((cx - r, cy - r, cx + r, cy + r), fill=(255, 240, 222, a))
    bg.alpha_composite(fx.filter(ImageFilter.GaussianBlur(4)))
    bg.alpha_composite(fx)

    # Sky allies (Kitsune on cloud + Tengu with proper 2-column crop and clean edges)
    kitsune = scale_h(crop_frame("chr/kitsune.webp", 2, 0), 96)
    bg.alpha_composite(kitsune, (238, 30))
    balloon = scale_h(crop_frame("chr/balloon.webp", 2, 0), 84)
    bg.alpha_composite(balloon, (535, 196))

    # Cannon crew at bottom-left (no left-edge clipping)
    cannon_full = crop_frame("chr/cannon.webp", 4, 2)
    cannon = scale_h(cannon_full, 146)
    add_shadow(bg, cannon, 12, 206, blur=5, alpha=140)
    bg.alpha_composite(cannon, (12, 206))

    # Cursed boy flying across the sunset sky!
    flyer = scale_h(crop_frame("chr/flight.webp", 3, 2), 192)
    flyer_rot = flyer.rotate(-12, expand=True, resample=Image.Resampling.BICUBIC)
    add_shadow(bg, flyer_rot, 368, 30, blur=8, alpha=125)
    bg.alpha_composite(flyer_rot, (368, 30))

    save_webp(add_vignette(bg, 70), "cursed-home-run", quality=82)


# 4. Kana Drop — Sakura park + falling kana/kanji tiles + catching Amaterasu
def build_kanadrop():
    bg = fit_cover(Image.open(ASSETS / "kanadrop/bg2.webp"), pos=(0.5, 0.56))
    bg = ImageEnhance.Brightness(bg).enhance(1.03)

    # Falling motion trails + vibrant tiles (Hiragana, Katakana, Kanji)
    tiles = [
        (115, 72, 64, "あ", (232, 92, 78), (255, 224, 155)),
        (235, 118, 68, "カ", (56, 174, 214), (220, 246, 255)),
        (370, 56, 72, "猫", (228, 166, 42), (255, 246, 195)),
        (515, 134, 64, "ね", (86, 186, 102), (226, 252, 220)),
        (456, 212, 54, "み", (166, 98, 204), (242, 225, 255)),
    ]
    trails = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    td = ImageDraw.Draw(trails)
    for cx, cy, sz, _, col, _ in tiles:
        for step in range(5):
            yy = cy - sz // 2 - step * 11
            a = max(0, 115 - step * 24)
            td.rounded_rectangle((cx - sz // 2 + 8, yy - 12, cx + sz // 2 - 8, yy + 6), radius=8, fill=(*col, a))
    bg.alpha_composite(trails.filter(ImageFilter.GaussianBlur(4)))

    # Draw crisp rounded Japanese tiles
    tile_layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(tile_layer)
    for cx, cy, sz, ch, col, border in tiles:
        x0, y0, x1, y1 = cx - sz // 2, cy - sz // 2, cx + sz // 2, cy + sz // 2
        d.rounded_rectangle((x0 + 3, y0 + 5, x1 + 3, y1 + 5), radius=14, fill=(14, 22, 28, 120))
        d.rounded_rectangle((x0, y0, x1, y1), radius=14, fill=(*col, 242), outline=(*border, 255), width=4)
        font = ImageFont.truetype(FONT_BOLD, round(sz * 0.56))
        bbox = d.textbbox((0, 0), ch, font=font)
        tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
        d.text((cx - tw / 2 - bbox[0], cy - th / 2 - bbox[1] - 1), ch, font=font, fill=(255, 254, 248, 255))
    bg.alpha_composite(tile_layer)

    # Catching Amaterasu celebrating below center-left tile
    ama = scale_h(crop_frame("kanadrop/normal.png", 14, 10), 168)
    add_ground_ellipse(bg, 275, 330, 44, 10, 125)
    add_shadow(bg, ama, 212, 166, blur=5, alpha=125)
    bg.alpha_composite(ama, (212, 166))

    save_webp(add_vignette(bg, 60), "kana-drop", quality=82)


# 5. Kotodama Adventure — Dusk pagoda town + flying/jumping Super Amaterasu + puzzle block & treasures
def build_kotodama():
    bg = fit_cover(Image.open(ASSETS / "kotodama/bg6.webp"), pos=(0.5, 0.52))
    bg = ImageEnhance.Color(bg).enhance(1.1)

    # Floating stone platforms & glowing '?' kotodama block
    layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    # Platforms
    for px, py, pw in [(115, 265, 130), (365, 232, 150), (475, 150, 110)]:
        d.rounded_rectangle((px, py, px + pw, py + 22), radius=6, fill=(76, 62, 54, 235), outline=(232, 200, 132, 220), width=2)
        d.rectangle((px + 4, py + 3, px + pw - 4, py + 8), fill=(118, 156, 86, 235))
    # Glowing '?' Kotodama puzzle block
    bx, by, bsz = 398, 108, 62
    glow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(glow).rounded_rectangle((bx - 12, by - 12, bx + bsz + 12, by + bsz + 12), radius=16, fill=(255, 214, 92, 140))
    bg.alpha_composite(glow.filter(ImageFilter.GaussianBlur(10)))
    d.rounded_rectangle((bx + 3, by + 4, bx + bsz + 3, by + bsz + 4), radius=10, fill=(20, 14, 10, 140))
    d.rounded_rectangle((bx, by, bx + bsz, by + bsz), radius=10, fill=(224, 162, 44, 250), outline=(255, 244, 188, 255), width=4)
    qfont = ImageFont.truetype(FONT_BOLD, 38)
    qb = d.textbbox((0, 0), "?", font=qfont)
    d.text((bx + bsz / 2 - (qb[2] - qb[0]) / 2 - qb[0], by + bsz / 2 - (qb[3] - qb[1]) / 2 - qb[1]), "?", font=qfont, fill=(255, 252, 236, 255))
    bg.alpha_composite(layer)

    # Shrine treasures (single omamori cropped from strip + bell)
    omamori_sheet = Image.open(ROOT / "assets/world-map/runtime/home/omamori.webp").convert("RGBA")
    ow = omamori_sheet.width // 3
    omamori_single = omamori_sheet.crop((ow, 0, ow * 2, omamori_sheet.height))
    obbox = omamori_single.getchannel("A").getbbox()
    if obbox:
        omamori_single = omamori_single.crop(obbox)
    omamori = scale_h(omamori_single, 56)
    bell = scale_h(Image.open(ROOT / "assets/world-map/runtime/home/bell.webp").convert("RGBA"), 48)
    add_shadow(bg, omamori, 514, 92, blur=5, alpha=110)
    bg.alpha_composite(omamori, (514, 92))
    add_shadow(bg, bell, 434, 182, blur=5, alpha=110)
    bg.alpha_composite(bell, (434, 182))

    # Golden aura trail & flying Super Amaterasu
    ama = scale_h(crop_frame("runner/amaterasu_super.png", 14, 12), 184)
    aura = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(aura).ellipse((118, 92, 310, 272), fill=(255, 224, 118, 80))
    bg.alpha_composite(aura.filter(ImageFilter.GaussianBlur(16)))
    add_shadow(bg, ama, 146, 96, blur=6, alpha=130)
    bg.alpha_composite(ama, (146, 96))

    save_webp(add_vignette(bg, 75), "kotodama-adventure", quality=82)


# 6. Nihongo Maou — 4-hero party facing the massive Six-Armed Demon King in cursed golden shrine
def build_maou():
    bg = fit_cover(Image.open(ASSETS / "maou/bg7.webp"), pos=(0.5, 0.5))
    bg = ImageEnhance.Brightness(bg).enhance(0.86)
    bg = ImageEnhance.Contrast(bg).enhance(1.12)

    # Purple boss aura behind Demon King
    aura = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    ad = ImageDraw.Draw(aura)
    ad.ellipse((325, 22, 625, 332), fill=(172, 68, 255, 115))
    ad.ellipse((375, 72, 575, 282), fill=(255, 192, 92, 85))
    bg.alpha_composite(aura.filter(ImageFilter.GaussianBlur(22)))

    # Massive Demon King (Roppi Genma) on the right
    boss = Image.open(ASSETS / "maou/boss.png").convert("RGBA")
    bbox = boss.getchannel("A").getbbox()
    if bbox:
        boss = boss.crop(bbox)
    boss = scale_h(boss, 294)
    add_shadow(bg, boss, 344, 34, blur=9, alpha=165)
    bg.alpha_composite(boss, (344, 34))

    # 4-character party on the left (staggered RPG battle formation)
    party = [
        ("maou/ally3.webp", 8, 0, 126, 26, 122),   # Jelrinne (back-top)
        ("maou/ally4.webp", 8, 0, 128, 128, 108),  # Kaisei (front-top)
        ("maou/ally2.webp", 8, 0, 134, 48, 206),   # Zora (back-bottom)
        ("maou/ally1.webp", 8, 0, 146, 162, 198),  # Amaterasu (front-lead)
    ]
    for rel, cols, idx, h, px, py in party:
        sp = scale_h(crop_frame(rel, cols, idx), h)
        add_ground_ellipse(bg, px + sp.width // 2, py + sp.height - 4, round(sp.width * 0.34), 8, 130)
        add_shadow(bg, sp, px, py, blur=5, alpha=130)
        bg.alpha_composite(sp, (px, py))

    save_webp(add_vignette(bg, 85), "nihongo-maou", quality=82)


if __name__ == "__main__":
    build_runner()
    build_oqok()
    build_chr()
    build_kanadrop()
    build_kotodama()
    build_maou()
    total_kb = sum(p.stat().st_size for p in OUT.glob("*.webp")) / 1024
    print(f"Total 6 thumbnails: {total_kb:.1f} KB")
