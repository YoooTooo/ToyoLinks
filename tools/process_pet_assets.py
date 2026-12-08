#!/usr/bin/env python3
"""Build compact, transparent four-frame pet sheets from preserved sources."""
from pathlib import Path
from PIL import Image

ROOT=Path(__file__).resolve().parents[1]
RAW=ROOT/'assets/world-map/raw/pets'
OUT=ROOT/'assets/world-map/runtime/pets'
OUT.mkdir(parents=True,exist_ok=True)

for pet_id in ('fox','cat','tanuki','slime','onibi','komaneko'):
    transparent_source=RAW/f'{pet_id}-transparent.png'
    source_path=transparent_source if transparent_source.exists() else RAW/f'{pet_id}.png'
    source=Image.open(source_path).convert('RGBA')
    sheet=Image.new('RGBA',(288,72))
    for index in range(4):
        column=index%2; row=index//2
        box=(round(column*source.width/2),round(row*source.height/2),round((column+1)*source.width/2),round((row+1)*source.height/2))
        frame=source.crop(box)
        if source_path==RAW/f'{pet_id}.png':
            keyed=[]
            for red,green,blue,alpha in frame.getdata():
                cyan=green>55 and blue>65 and green-red>22 and blue-red>32
                keyed.append((red,green,blue,0 if cyan else alpha))
            frame.putdata(keyed)
        bounds=frame.getchannel('A').getbbox()
        if not bounds: continue
        frame=frame.crop(bounds)
        frame.thumbnail((66,64),Image.Resampling.NEAREST)
        sheet.alpha_composite(frame,(index*72+(72-frame.width)//2,72-frame.height-3))
    png=OUT/f'{pet_id}.png'; webp=OUT/f'{pet_id}.webp'
    sheet.save(png,optimize=True)
    sheet.save(webp,'WEBP',quality=72,alpha_quality=95,method=6)
    if png.stat().st_size<=webp.stat().st_size:
        webp.unlink()
    else:
        png.unlink()

for path in sorted(OUT.iterdir()):
    print(path.name,path.stat().st_size)
