# -*- coding: utf-8 -*-
"""
把"浏览器控制台取证图"与"后端终端取证图"纵向拼成一张长图
功能简介：报告里图 7 用一张长图同时展示前端与后端两侧的取证，避免分页空白。
用法：python tools/make_combo.py
作者：高薪和  学号：24001010223
"""
import os
from PIL import Image

SHOTS = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'shots')
SRC_A = os.path.join(SHOTS, '07-console-browser.png')
SRC_B = os.path.join(SHOTS, '08-prompt-response.png')
OUT = os.path.join(SHOTS, '09-console-and-terminal.png')
WIDTH = 1400
PAD = 30


def load_scaled(path):
    """读取图片并等比缩放到统一宽度"""
    im = Image.open(path).convert('RGB')
    h = int(im.size[1] * WIDTH / im.size[0])
    return im.resize((WIDTH, h), Image.LANCZOS)


def main():
    if not (os.path.exists(SRC_A) and os.path.exists(SRC_B)):
        print('缺少源图，请先运行 tools/evidence.js 与 tools/evidence-render.js')
        return
    a, b = load_scaled(SRC_A), load_scaled(SRC_B)
    canvas = Image.new('RGB', (WIDTH, a.size[1] + PAD + b.size[1]), (255, 255, 255))
    canvas.paste(a, (0, 0))
    canvas.paste(b, (0, a.size[1] + PAD))
    canvas.save(OUT)
    print('已合成：', OUT, canvas.size)


if __name__ == '__main__':
    main()
