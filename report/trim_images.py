"""裁掉终端风格截图底部多余的纯色空白，让报告里的图片更紧凑。"""
import os
from PIL import Image

OUT = r"C:\gao333\report\img"
NAMES = ["db.png", "api.png", "ai-log.png", "prompt.png", "git.png", "tree.png"]

def trim_bottom(path):
    im = Image.open(path).convert("RGB")
    w, h = im.size
    px = im.load()
    # 以最底行的主色作为背景色
    bg = px[w // 2, h - 1]
    last = h - 1
    for y in range(h - 1, -1, -1):
        row_diff = 0
        for x in range(0, w, 7):
            c = px[x, y]
            if abs(c[0] - bg[0]) + abs(c[1] - bg[1]) + abs(c[2] - bg[2]) > 24:
                row_diff += 1
        if row_diff > 2:
            last = y
            break
    new_h = min(h, last + 26)
    if new_h < h:
        im.crop((0, 0, w, new_h)).save(path, "PNG")
        print(f"{os.path.basename(path)}: {h} -> {new_h}")
        return True
    return False

for n in NAMES:
    p = os.path.join(OUT, n)
    if os.path.exists(p):
        trim_bottom(p)
