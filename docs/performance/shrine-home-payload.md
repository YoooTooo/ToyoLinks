# Shrine home payload report

Measured locally with a cold Chrome profile at 1440×1050 and 390×844. The local Python server does not apply HTTP compression, so these transfer figures are conservative for text assets.

## Result

| Viewport | Requests | First-party transfer | Target |
| --- | ---: | ---: | ---: |
| Desktop, pet not received | 29 first-party | 395,490 bytes (386.2 KiB) | 500 KB |
| Mobile, pet not received | 29 first-party | 395,490 bytes (386.2 KiB) | 500 KB |

No pet image is requested before prayer. After receipt, only the selected pet is loaded (4.1–8.1 KB), keeping the worst measured estimate around 416.9 KiB.

The request count includes the HTML document. Google Analytics is present as one external request, but its transfer size was unavailable in the restricted local measurement and is excluded from the first-party total.

## Largest image transfers

| Image | Transfer |
| --- | ---: |
| `amaterasu-front-back.webp` | 54,640 bytes |
| `shrine.webp` | 51,164 bytes |
| `ground-grass.webp` | 26,188 bytes |
| `kyudo-range.webp` | 23,156 bytes |
| `omikuji-booth.webp` | 20,728 bytes |
| `ground-stone.webp` | 18,438 bytes |
| `sakura-medium.webp` | 16,480 bytes |
| `ground-gravel.webp` | 11,782 bytes |
| `omikuji.webp` | 9,818 bytes |
| `sakura-small.webp` | 9,616 bytes |
| `kyudo-target.webp` | 7,802 bytes |

All home runtime images are stored in `assets/world-map/runtime/home/`. Original source images remain untouched.

## Optimization notes

- Replaced the 869 KB legacy favicon on the shrine home with the 4 KB runtime logo.
- Replaced the 746 KB 14-frame character strip with a 38 KB five-frame home strip.
- Added a 4×2 directional sheet for front/back walking. The initial down-facing frame loads this 54 KB sheet; the existing side-facing strip is loaded only if the character turns left or right.
- Converted the home-only shrine, torii, terrain, trees, objects, and omikuji assets to WebP.
- Cropped the new omikuji booth, kyudo range, and target into independent WebP files; the two original source images remain in `raw/`.
- The home renderer now loads only its three ground textures instead of also requesting exploration-only terrain assets.
- Removed the Google Fonts request and used the existing system-font fallbacks.
- Removed the 3.2 MB background SVG from the shrine panel and replaced it with a small CSS pattern.

Before optimization, the five largest referenced legacy assets alone totalled approximately 6.48 MB. The raw browser timing data is saved in `shrine-home-browser-report.json`.
