"""把抓取到的照片裁成正方形并改成语义文件名，同时把页面里的 <img> 换成对应图片。"""
import os
import re
import glob
from PIL import Image

ROOT = r"C:\gao333\frontend"
RAW = os.path.join(ROOT, "images", "raw")
IMG = os.path.join(ROOT, "images")

# alt 文本 -> 目标图片（语义化命名）
ALT_MAP = {
    "显示器": "p-monitor", "收纳箱": "p-box", "水杯": "p-cup", "金条": "p-gold",
    "腰靠": "p-cushion", "棉拖鞋": "p-slipper", "燕麦片": "p-oatmeal", "狗窝": "p-dogbed",
    "小鱼干": "p-fish", "坐垫": "p-seat", "纸面巾": "p-tissue", "椅脚套": "p-caster",
    "椅子滑轮脚套": "p-caster", "吸盘挂钩": "p-hook", "挂钩": "p-hook",
    "英语字帖": "p-copybook", "绘本": "p-picturebook", "蛋白粉": "p-protein",
    "地毯": "p-carpet", "男士内裤": "p-underwear", "耳机": "p-headphone",
    "显卡": "p-gpu", "净水器": "p-purifier", "代打": "p-game", "头像": "a4",
    "拼友": "a1",
    # 分类宫格图标
    "日用百货": "c-household", "纸品湿巾": "c-tissue", "图书乐器": "c-books",
    "节庆礼品": "c-gift", "收纳整理": "c-storage", "文具教具": "c-stationery",
    "水杯餐具": "c-tableware", "个人护理": "c-care", "清洁工具": "c-cleaning",
    "宠物用品": "c-pet", "厨房烹饪": "c-cookware", "锅具水壶": "c-kettle",
    "家庭清洁": "c-laundry", "花卉园艺": "c-flower", "畜牧农资": "c-farm",
}

# 源图 -> 目标名（分类图标复用商品图）
SRC_TO_DST = [
    ("img-monitor", "p-monitor"), ("img-box", "p-box"), ("img-cup", "p-cup"),
    ("img-gold", "p-gold"), ("img-cushion", "p-cushion"), ("img-slipper", "p-slipper"),
    ("img-oatmeal", "p-oatmeal"), ("img-dogbed", "p-dogbed"), ("img-fish", "p-fish"),
    ("img-seat", "p-seat"), ("img-tissue", "p-tissue"), ("img-caster", "p-caster"),
    ("img-hook", "p-hook"), ("img-copybook", "p-copybook"), ("img-picturebook", "p-picturebook"),
    ("img-protein", "p-protein"), ("img-carpet", "p-carpet"), ("img-underwear", "p-underwear"),
    ("img-headphone", "p-headphone"), ("img-gpu", "p-gpu"), ("img-purifier", "p-purifier"),
    ("img-game", "p-game"), ("img-sneaker", "p-sneaker"), ("img-shampoo", "p-shampoo"),
    ("img-chips", "p-chips"), ("img-neck", "p-neck"), ("img-facewash", "p-facewash"),
    # 分类图标
    ("img-cleaning", "c-household"), ("img-tissue", "c-tissue"), ("img-books", "c-books"),
    ("img-gift", "c-gift"), ("img-box", "c-storage"), ("img-stationery", "c-stationery"),
    ("img-tableware", "c-tableware"), ("img-facewash", "c-care"), ("img-detergent", "c-cleaning"),
    ("img-pet", "c-pet"), ("img-cookware", "c-cookware"), ("img-kettle", "c-kettle"),
    ("img-detergent", "c-laundry"), ("img-flowers", "c-flower"), ("img-agriculture", "c-farm"),
    # 头像
    ("img-avatar1", "a1"), ("img-avatar2", "a2"), ("img-avatar3", "a3"), ("img-avatar4", "a4"),
]


def square(src, dst, size=600):
    """居中裁正方形并缩放"""
    im = Image.open(src).convert("RGB")
    w, h = im.size
    side = min(w, h)
    left = (w - side) // 2
    top = (h - side) // 2
    im = im.crop((left, top, left + side, top + side)).resize((size, size), Image.LANCZOS)
    im.save(dst, "JPEG", quality=86)
    return True


def main():
    done = 0
    for src_name, dst_name in SRC_TO_DST:
        src = os.path.join(RAW, src_name + ".jpg")
        if not os.path.exists(src):
            print("缺失源图:", src_name)
            continue
        square(src, os.path.join(IMG, dst_name + ".jpg"))
        done += 1
    print("已生成图片:", done)

    # 重写 HTML 里的 img src
    for path in glob.glob(os.path.join(ROOT, "*.html")):
        with open(path, encoding="utf-8") as f:
            html = f.read()

        def fix(m):
            tag = m.group(0)
            alt = re.search(r'alt="([^"]+)"', tag)
            if not alt:
                return tag
            name = ALT_MAP.get(alt.group(1).strip())
            if not name:
                return tag
            return re.sub(r'src="[^"]*"', 'src="images/%s.jpg"' % name, tag)

        new = re.sub(r"<img[^>]*>", fix, html)
        if new != html:
            with open(path, "w", encoding="utf-8", newline="") as f:
                f.write(new)
            print("更新图片引用:", os.path.basename(path))


main()
