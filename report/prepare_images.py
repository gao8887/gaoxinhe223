"""为报告裁剪/缩放页面截图，统一放到 report/img/。"""
import os
from PIL import Image

SHOTS = r"C:\gao333\shots"
OUT = r"C:\gao333\report\img"
os.makedirs(OUT, exist_ok=True)

# 手机页面：截取顶部固定高度，避免整页过长
PHONE = [
    ("r01-home.png", "page-home.png", 1500),
    ("r02-list.png", "page-list.png", 1500),
    ("r03-detail.png", "page-detail.png", 1500),
    ("r04-profile.png", "page-profile.png", 1500),
    ("r05-login.png", "page-login.png", 1500),
    ("r06-register.png", "page-register.png", 1500),
    ("r07-search.png", "page-search.png", 1500),
    ("r08-ai.png", "page-ai.png", 1500),
]
# 后台桌面页面
DESKTOP = [
    ("r09-admin-dashboard.png", "admin-dashboard.png", 1300),
    ("r10-admin-goods.png", "admin-goods.png", 1300),
    ("r11-admin-category.png", "admin-category.png", 1100),
    ("r12-admin-user.png", "admin-user.png", 1100),
]

def crop(src, dst, max_h):
    p = os.path.join(SHOTS, src)
    if not os.path.exists(p):
        print("缺失:", src)
        return
    im = Image.open(p).convert("RGB")
    w, h = im.size
    if h > max_h:
        im = im.crop((0, 0, w, max_h))
    im.save(os.path.join(OUT, dst), "PNG")
    print(f"{src} {w}x{h} -> {dst} {im.size[0]}x{im.size[1]}")

for s, d, h in PHONE + DESKTOP:
    crop(s, d, h)

# 目录树截得太长，单独裁短一点
tree = os.path.join(OUT, "tree.png")
im = Image.open(tree).convert("RGB")
w, h = im.size
im.crop((0, 0, w, min(h, 2400))).save(tree, "PNG")
print("tree ->", im.crop((0, 0, w, min(h, 1500))).size)
