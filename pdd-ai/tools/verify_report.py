# -*- coding: utf-8 -*-
"""校验生成的项目报告：结构、字段、图片数量与文字统计"""
import io
from docx import Document

P = r'C:\ggggaaaammmeee\web\pdd-ai\24001010223-高薪和.docx'
doc = Document(P)

paras = [p.text.strip() for p in doc.paragraphs]
full = '\n'.join(paras)

print('段落数:', len(paras))
print('表格数:', len(doc.tables))
print('内嵌图片数:', len(doc.inline_shapes))

checks = {
    '学号': '24001010223',
    '姓名': '高薪和',
    '班级': '计算机24002',
    '标题': 'LLM应用设计 项目报告',
    '实施过程': '一、实施过程',
    '项目需求': '（一）项目需求与实现',
    '前置工作': '（二）前置工作',
    '项目实现': '（三）项目实现',
    '功能概述': '（四）项目功能概述',
    '实现截图': '（五）实现截图',
    '项目测试': '（六）项目测试',
    '项目总结': '（七）项目总结',
    '提交清单': '二、提交清单',
    '模型': 'deepseek-ai/DeepSeek-V4-Flash',
    'AI工具': 'Trae AI',
    '截图1': '图 1',
    '截图7': '图 7',
    '表1': '表 1',
    '表2': '表 2',
}
for k, v in checks.items():
    ok = v in full or any(v in c.text for t in doc.tables for r in t.rows for c in r.cells)
    print(('OK  ' if ok else 'MISS'), k, '->', v)

print('\n正文字数（不含表格）:', len(full))
print('总字数（含表格）:', len(full) + sum(
    len(c.text) for t in doc.tables for r in t.rows for c in r.cells))

print('\n--- 章节大纲 ---')
for p in doc.paragraphs:
    t = p.text.strip()
    if not t:
        continue
    for r in p.runs:
        if r.font.bold and (t.startswith('一') or t.startswith('二') or t.startswith('（')):
            print(t[:60])
            break
