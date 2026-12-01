"""scripts/demo-gif.ts 가 찍은 화면들을 GIF 하나로 합친다(가로 300px, 같은 화면이 이어지면 한 장으로 합쳐 용량을 줄임).
사용: python scripts/demo-gif.py <frames.json> <out.gif>  (팔레트 색 수: GIF_COLORS, 기본 128 — 2026-12-01 재녹화는 112로 기존 용량 이하)
"""
import json
import os
import sys

from PIL import Image, ImageChops

frames = json.load(open(sys.argv[1], encoding="utf-8"))
W = 300
imgs, durs = [], []
prev = None
for f in frames:
    im = Image.open(f["file"]).convert("RGB")
    im = im.resize((W, round(im.height * W / im.width)), Image.LANCZOS)
    if prev is not None and ImageChops.difference(im, prev).getbbox() is None:
        durs[-1] += f["ms"]
        continue
    imgs.append(im)
    durs.append(f["ms"])
    prev = im
# 공통 팔레트 하나로(프레임마다 색이 튀지 않게)
pal = imgs[len(imgs) // 2].quantize(colors=int(os.environ.get("GIF_COLORS", "128")), method=Image.Quantize.MEDIANCUT)
q = [im.quantize(palette=pal, dither=Image.Dither.NONE) for im in imgs]
q[0].save(sys.argv[2], save_all=True, append_images=q[1:], duration=durs, loop=0, optimize=True, disposal=1)
total = sum(durs) / 1000
import os

print(f"{sys.argv[2]}: {len(q)} frames, {total:.0f}s, {os.path.getsize(sys.argv[2]) / 1e6:.1f} MB")
