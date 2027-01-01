#!/usr/bin/env python3
"""Generate lightweight favicons, app icons, and 1200x630 OGP images for Kami x Nihongo."""

from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageOps, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "assets" / "seo"
OUT.mkdir(parents=True, exist_ok=True)

BRAND_GREEN = (23, 40, 29)
BRAND_GREEN_DARK = (14, 26, 18)
BRAND_GOLD = (215, 168, 61)
BRAND_GOLD_LIGHT = (242, 210, 126)
BRAND_PAPER = (255, 250, 240)
BRAND_RED = (169, 47, 40)
BRAND_MUTED = (214, 224, 212)


def load_font(size: int, bold: bool = False) -> ImageFont.FreeTypeFont:
    candidates = (
        [
            "/System/Library/Fonts/Supplemental/Arial Bold.ttf",
            "/System/Library/Fonts/Avenir Next.ttc",
            "/System/Library/Fonts/HelveticaNeue.ttc",
            "/System/Library/Fonts/Hiragino Sans GB.ttc",
        ]
        if bold
        else [
            "/System/Library/Fonts/Avenir Next.ttc",
            "/System/Library/Fonts/HelveticaNeue.ttc",
            "/System/Library/Fonts/Supplemental/Arial.ttf",
            "/System/Library/Fonts/Hiragino Sans GB.ttc",
        ]
    )
    for path in candidates:
        p = Path(path)
        if p.exists():
            try:
                return ImageFont.truetype(str(p), size=size)
            except Exception:
                continue
    return ImageFont.load_default()


def build_icons():
    icon_src = Image.open(ROOT / "assets" / "icon.png").convert("RGBA")
    # Crop transparent margins slightly and center on square canvas
    bbox = icon_src.getbbox()
    if bbox:
        icon_src = icon_src.crop(bbox)

    def make_square_icon(size: int, bg=None, pad_ratio: float = 0.08) -> Image.Image:
        canvas = Image.new("RGBA", (size, size), bg if bg else (0, 0, 0, 0))
        inner = int(size * (1 - pad_ratio * 2))
        fitted = ImageOps.contain(icon_src, (inner, inner), Image.Resampling.LANCZOS)
        x = (size - fitted.width) // 2
        y = (size - fitted.height) // 2
        canvas.alpha_composite(fitted, (x, y))
        return canvas

    make_square_icon(32, bg=None, pad_ratio=0.04).save(OUT / "favicon-32.png", optimize=True)
    make_square_icon(180, bg=(250, 245, 232, 255), pad_ratio=0.10).convert("RGB").save(
        OUT / "apple-touch-icon.png", optimize=True
    )
    make_square_icon(192, bg=(250, 245, 232, 255), pad_ratio=0.10).convert("RGB").save(
        OUT / "icon-192.png", optimize=True
    )
    make_square_icon(512, bg=(250, 245, 232, 255), pad_ratio=0.10).convert("RGB").save(
        OUT / "icon-512.png", optimize=True
    )


def create_og_base() -> Image.Image:
    w, h = 1200, 630
    img = Image.new("RGB", (w, h), BRAND_GREEN)
    draw = ImageDraw.Draw(img)

    # Subtle vertical gradient
    for y in range(h):
        t = y / h
        r = int(BRAND_GREEN[0] * (1 - t) + BRAND_GREEN_DARK[0] * t)
        g = int(BRAND_GREEN[1] * (1 - t) + BRAND_GREEN_DARK[1] * t)
        b = int(BRAND_GREEN[2] * (1 - t) + BRAND_GREEN_DARK[2] * t)
        draw.line([(0, y), (w, y)], fill=(r, g, b))

    # Soft golden ambient glow behind right visual area
    glow = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    gdraw = ImageDraw.Draw(glow)
    gdraw.ellipse((560, 40, 1180, 600), fill=(215, 168, 61, 46))
    gdraw.ellipse((640, 120, 1140, 560), fill=(255, 242, 198, 28))
    glow = glow.filter(ImageFilter.GaussianBlur(48))
    img = Image.alpha_composite(img.convert("RGBA"), glow).convert("RGB")

    # Outer double border (shrine card feel)
    draw = ImageDraw.Draw(img)
    draw.rectangle((22, 22, w - 23, h - 23), outline=BRAND_GOLD, width=3)
    draw.rectangle((32, 32, w - 33, h - 33), outline=(140, 114, 52), width=1)
    return img


def wrap_text(draw: ImageDraw.ImageDraw, text: str, font: ImageFont.FreeTypeFont, max_width: int) -> list[str]:
    words = text.split(" ")
    lines, cur = [], ""
    for w in words:
        cand = f"{cur} {w}".strip()
        bbox = draw.textbbox((0, 0), cand, font=font)
        if bbox[2] - bbox[0] <= max_width or not cur:
            cur = cand
        else:
            lines.append(cur)
            cur = w
    if cur:
        lines.append(cur)
    return lines


def draw_brand_header(img: Image.Image, kicker: str, headline_lines: list[str], subtitle: str, badge: str):
    draw = ImageDraw.Draw(img)
    # Brand emblem
    icon = Image.open(OUT / "icon-192.png").convert("RGBA").resize((66, 66), Image.Resampling.LANCZOS)
    # Round mask for emblem
    mask = Image.new("L", (66, 66), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, 65, 65), radius=14, fill=255)
    img.paste(icon, (68, 66), mask)

    f_brand = load_font(30, bold=True)
    f_kicker = load_font(20, bold=True)
    f_title = load_font(54, bold=True)
    f_sub = load_font(25, bold=False)
    f_badge = load_font(20, bold=True)

    draw.text((150, 74), "Kami × Nihongo", font=f_brand, fill=BRAND_PAPER)
    draw.text((150, 109), kicker.upper(), font=f_kicker, fill=BRAND_GOLD_LIGHT)

    y = 186
    for line in headline_lines:
        draw.text((68, y), line, font=f_title, fill=BRAND_PAPER)
        y += 66

    y += 16
    for sub_line in wrap_text(draw, subtitle, f_sub, 535):
        draw.text((68, y), sub_line, font=f_sub, fill=BRAND_MUTED)
        y += 36

    # Bottom pill badge + domain
    bx, by = 68, 520
    bbox = draw.textbbox((0, 0), badge, font=f_badge)
    bw = (bbox[2] - bbox[0]) + 34
    draw.rounded_rectangle((bx, by, bx + bw, by + 44), radius=22, fill=BRAND_RED, outline=BRAND_GOLD, width=2)
    draw.text((bx + 17, by + 10), badge, font=f_badge, fill=BRAND_PAPER)

    f_domain = load_font(21, bold=False)
    draw.text((bx + bw + 20, by + 11), "kamixnihongo.com", font=f_domain, fill=BRAND_GOLD_LIGHT)


def rounded_card(src: Image.Image, size: tuple[int, int], radius: int = 18, border_color=BRAND_GOLD) -> Image.Image:
    fitted = ImageOps.fit(src.convert("RGB"), size, Image.Resampling.LANCZOS)
    out = Image.new("RGBA", size, (0, 0, 0, 0))
    mask = Image.new("L", size, 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, size[0] - 1, size[1] - 1), radius=radius, fill=255)
    out.paste(fitted, (0, 0), mask)
    ImageDraw.Draw(out).rounded_rectangle(
        (1, 1, size[0] - 2, size[1] - 2), radius=radius, outline=border_color, width=3
    )
    return out


def build_og_home():
    img = create_og_base().convert("RGBA")
    # Right showcase: shrine artwork + omikuji + game badge panel
    panel = Image.new("RGBA", (470, 470), (255, 250, 240, 245))
    pdraw = ImageDraw.Draw(panel)
    pdraw.rounded_rectangle((0, 0, 469, 469), radius=24, fill=(248, 240, 221, 255), outline=BRAND_GOLD, width=4)

    shrine = Image.open(ROOT / "assets" / "world-map" / "runtime" / "home" / "shrine.webp").convert("RGBA")
    shrine = ImageOps.contain(shrine, (410, 250), Image.Resampling.LANCZOS)
    panel.alpha_composite(shrine, ((470 - shrine.width) // 2, 34))

    omikuji = Image.open(ROOT / "assets" / "world-map" / "runtime" / "home" / "omikuji.webp").convert("RGBA")
    omikuji = ImageOps.contain(omikuji, (130, 130), Image.Resampling.LANCZOS)
    panel.alpha_composite(omikuji, (48, 304))

    gamepad = Image.open(ROOT / "assets" / "world-map" / "runtime" / "home" / "gamepad.webp").convert("RGBA")
    gamepad = ImageOps.contain(gamepad, (120, 120), Image.Resampling.LANCZOS)
    panel.alpha_composite(gamepad, (295, 312))

    # Center divider text on card
    f_card = load_font(22, bold=True)
    pdraw.text((196, 355), "PLAY &", font=f_card, fill=BRAND_RED)
    pdraw.text((194, 383), "LEARN", font=f_card, fill=BRAND_GREEN)

    # Rounded clip for panel
    mask = Image.new("L", (470, 470), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, 469, 469), radius=24, fill=255)
    img.paste(panel, (662, 80), mask)

    rgb = img.convert("RGB")
    draw_brand_header(
        rgb,
        kicker="SHRINE HOME · 14 LANGUAGES",
        headline_lines=["Learn Japanese", "Through Play"],
        subtitle="Free Japanese games, daily omikuji & shrine world",
        badge="FREE IN BROWSER",
    )
    rgb.save(OUT / "og-home.png", optimize=True)


def build_og_games():
    img = create_og_base().convert("RGBA")
    thumbs = [
        "amaterasu-runner.webp",
        "one-question-one-kill.webp",
        "kana-drop.webp",
        "kotodama-adventure.webp",
        "cursed-home-run.webp",
        "nihongo-maou.webp",
    ]
    # 2x3 mosaic on right side
    tw, th = 228, 134
    start_x, start_y = 656, 84
    gap_x, gap_y = 18, 18
    for idx, fname in enumerate(thumbs):
        col = idx % 2
        row = idx // 2
        src = Image.open(ROOT / "assets" / "games" / fname)
        card = rounded_card(src, (tw, th), radius=14, border_color=BRAND_GOLD)
        img.alpha_composite(card, (start_x + col * (tw + gap_x), start_y + row * (th + gap_y)))

    rgb = img.convert("RGB")
    draw_brand_header(
        rgb,
        kicker="JAPANESE LEARNING GAMES",
        headline_lines=["6 Free Japanese", "Browser Games"],
        subtitle="Hiragana, Katakana, Kanji, Grammar & JLPT N5-N3",
        badge="SOLO & 2-PLAYER",
    )
    rgb.save(OUT / "og-games.png", optimize=True)


def build_og_world():
    img = create_og_base().convert("RGBA")
    world_src = Image.open(ROOT / "docs" / "screenshots" / "world-v6-pc.png")
    # Crop right map portion (skip left sidebar ~250px)
    w_src, h_src = world_src.size
    cropped = world_src.crop((270, 62, w_src - 22, h_src - 125))
    card = rounded_card(cropped, (490, 440), radius=20, border_color=BRAND_GOLD)
    img.alpha_composite(card, (646, 95))

    rgb = img.convert("RGB")
    draw_brand_header(
        rgb,
        kicker="INTERACTIVE TOWN MAP",
        headline_lines=["Explore", "Sakuramiya"],
        subtitle="Walk Japan, collect Japanese words & draw omikuji",
        badge="WALK & DISCOVER",
    )
    rgb.save(OUT / "og-world.png", optimize=True)


def build_game_previews():
    for source in sorted((ROOT / "assets" / "games").glob("*.webp")):
        with Image.open(source) as thumb:
            canvas = create_og_base().convert("RGBA")
            card = rounded_card(thumb.convert("RGBA"), (984, 554), radius=22)
            canvas.alpha_composite(card, (108, 38))
            canvas.convert("RGB").save(OUT / f"og-game-{source.stem}.png", optimize=True)


if __name__ == "__main__":
    build_game_previews()
    build_icons()
    build_og_home()
    build_og_games()
    build_og_world()
    for p in sorted(OUT.iterdir()):
        print(f"{p.relative_to(ROOT)}: {p.stat().st_size:,} bytes")
