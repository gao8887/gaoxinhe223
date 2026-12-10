"""生成页面占位图片（本地，纯色/渐变+几何图形，不含文字），供 7 个页面使用。"""
import os
import random
from PIL import Image, ImageDraw

OUT = r"C:\gao333\frontend\images"
os.makedirs(OUT, exist_ok=True)
random.seed(20261208)

PALETTE = [
    ((247, 240, 233), (226, 205, 180)),
    ((238, 244, 248), (196, 214, 228)),
    ((250, 240, 240), (232, 200, 200)),
    ((240, 247, 240), (198, 220, 200)),
    ((245, 242, 250), (208, 198, 228)),
    ((252, 247, 235), (232, 214, 176)),
]


def gradient(size, c1, c2):
    """生成对角渐变底图"""
    w, h = size
    im = Image.new("RGB", size)
    px = im.load()
    for y in range(h):
        for x in range(w):
            t = (x / w + y / h) / 2
            px[x, y] = tuple(int(c1[i] + (c2[i] - c1[i]) * t) for i in range(3))
    return im


def make(path, size, seed):
    """在渐变底上画几个柔和几何块，模拟商品图"""
    rnd = random.Random(seed)
    c1, c2 = PALETTE[seed % len(PALETTE)]
    im = gradient(size, c1, c2)
    d = ImageDraw.Draw(im, "RGBA")
    w, h = size
    for _ in range(4):
        bw = rnd.randint(int(w * 0.25), int(w * 0.6))
        bh = rnd.randint(int(h * 0.25), int(h * 0.6))
        x = rnd.randint(0, max(1, w - bw))
        y = rnd.randint(0, max(1, h - bh))
        shade = rnd.randint(200, 245)
        d.rounded_rectangle([x, y, x + bw, y + bh], radius=18,
                            fill=(shade, shade, shade, rnd.randint(40, 90)))
    im.save(path, "JPEG", quality=86)


# 商品主图 12 张（正方形，用于首页/分类/搜索/详情/聊天/个人中心）
for i in range(1, 13):
    make(os.path.join(OUT, f"goods{i}.jpg"), (600, 600), i)

# 分类图标 15 张（浅色小方块）
for i in range(1, 16):
    make(os.path.join(OUT, f"cat{i}.jpg"), (160, 160), i + 40)

# 头像 4 张
for i in range(1, 5):
    make(os.path.join(OUT, f"avatar{i}.jpg"), (120, 120), i + 70)

print("生成完成：", len(os.listdir(OUT)), "张")
