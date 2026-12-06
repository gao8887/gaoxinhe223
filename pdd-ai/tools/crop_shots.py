# -*- coding: utf-8 -*-
"""
截图裁剪脚本 v5
功能简介：聊天页固定高度 786px，页面下方会留出浅灰页脚。
         从截图底部向上找最后一行"非白且非浅灰背景"的内容，裁剪到该行下方留白即可。
         商城首页是长页面，不裁剪。
用法：python crop_shots.py
作者：高薪和
"""
import os
from PIL import Image

SHOTS = r'C:\ggggaaaammmeee\web\pdd-ai\shots'
TARGETS = ['02-ai-welcome.png', '03-ai-chat.png', '04-ai-chat-2.png',
           '05-ai-json.png', '06-search.png']

WHITE = (255, 255, 255)
BG = (247, 247, 250)
TOL = 4
PAD = 6          # 内容下方保留几个像素
MIN_H = 800


def is_plain(p):
    """纯白或浅灰背景"""
    if all(abs(p[i] - WHITE[i]) <= TOL for i in range(3)):
        return True
    if all(abs(p[i] - BG[i]) <= TOL for i in range(3)):
        return True
    return False


def last_content_y(img):
    """从底部向上找最后一行含实际内容（非白非灰）的像素"""
    w, h = img.size
    px = img.convert('RGB').load()
    for y in range(h - 1, -1, -1):
        for x in range(0, w, 2):
            if not is_plain(px[x, y]):
                return y
    return h - 1


def main():
    for name in TARGETS:
        path = os.path.join(SHOTS, name)
        if not os.path.exists(path):
            print('跳过（不存在）:', name)
            continue
        img = Image.open(path)
        w, h = img.size
        y = last_content_y(img)
        new_h = min(h, max(MIN_H, y + PAD))
        if new_h >= h - 4:
            print('无需裁剪:', name, img.size)
            continue
        img.crop((0, 0, w, new_h)).save(path)
        print('裁剪:', name, f'{w}x{h} -> {w}x{new_h}')


if __name__ == '__main__':
    main()
