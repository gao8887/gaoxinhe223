# -*- coding: utf-8 -*-
"""
生成《LLM应用设计 项目报告》
功能简介：按原 .doc 模板的章节结构重建 Word 报告，填入学号/姓名/班级、项目需求与实现、
         AI 工具与大模型版本、实现截图、提示词与 LLM 返回截图、项目总结。
作者：高薪和  学号：24001010223
用法：python build_report.py
"""
import os
from docx import Document
from docx.shared import Pt, Cm, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.enum.section import WD_SECTION
from docx.oxml.ns import qn
from docx.oxml import OxmlElement

ROOT = r'C:\ggggaaaammmeee\web\pdd-ai'
SHOTS = os.path.join(ROOT, 'shots')
# 允许用环境变量 REPORT_OUT 指定输出路径（报告正在 Word 里打开时先写到临时文件）
OUT = os.environ.get('REPORT_OUT') or os.path.join(ROOT, '24001010223-高薪和.docx')

STUDENT_ID = '24001010223'
NAME = '高薪和'
CLASS_NAME = '计算机24002'


def set_run_font(run, name='宋体', size=12, bold=False, color=None):
    """设置 run 的中英文字体、字号、加粗与颜色"""
    run.font.name = name
    run.font.size = Pt(size)
    run.font.bold = bold
    if color:
        run.font.color.rgb = RGBColor(*color)
    rpr = run._element.get_or_add_rPr()
    rfonts = rpr.find(qn('w:rFonts'))
    if rfonts is None:
        rfonts = OxmlElement('w:rFonts')
        rpr.append(rfonts)
    rfonts.set(qn('w:eastAsia'), name)
    rfonts.set(qn('w:ascii'), name)
    rfonts.set(qn('w:hAnsi'), name)


def add_para(doc, text='', size=12, bold=False, align=None, space_before=0,
             space_after=6, first_line_indent=None, color=None, name='宋体',
             line_spacing=1.5):
    """新增段落并统一格式"""
    p = doc.add_paragraph()
    if align is not None:
        p.alignment = align
    pf = p.paragraph_format
    pf.space_before = Pt(space_before)
    pf.space_after = Pt(space_after)
    pf.line_spacing = line_spacing
    if first_line_indent is not None:
        pf.first_line_indent = Cm(first_line_indent)
    if text:
        run = p.add_run(text)
        set_run_font(run, name=name, size=size, bold=bold, color=color)
    return p


def add_heading(doc, text, level=1):
    """新增章节标题"""
    if level == 1:
        return add_para(doc, text, size=15, bold=True, space_before=12, space_after=6,
                        name='黑体', line_spacing=1.3)
    return add_para(doc, text, size=13, bold=True, space_before=8, space_after=4,
                    name='黑体', line_spacing=1.3)


def add_body(doc, text):
    """新增正文段落（首行缩进 2 字符）"""
    return add_para(doc, text, size=12, first_line_indent=0.74, space_after=4)


def add_numbered(doc, idx, title, desc):
    """新增“（n）标题：说明”形式的段落"""
    p = doc.add_paragraph()
    p.paragraph_format.first_line_indent = Cm(0.74)
    p.paragraph_format.space_after = Pt(4)
    p.paragraph_format.line_spacing = 1.5
    r1 = p.add_run(f'（{idx}）{title}：')
    set_run_font(r1, size=12, bold=True)
    r2 = p.add_run(desc)
    set_run_font(r2, size=12)
    return p


def add_picture(doc, filename, width_cm=6.2, caption=None, note=None):
    """插入截图并配图注"""
    path = os.path.join(SHOTS, filename)
    if not os.path.exists(path):
        print('WARN 缺少截图:', path)
        return
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(4)
    p.paragraph_format.space_after = Pt(0)
    p.paragraph_format.keep_with_next = True
    p.add_run().add_picture(path, width=Cm(width_cm))
    if caption:
        cp = add_para(doc, caption, size=9, align=WD_ALIGN_PARAGRAPH.CENTER,
                      space_after=2, name='楷体', line_spacing=1.15)
    if note:
        add_para(doc, note, size=8, align=WD_ALIGN_PARAGRAPH.CENTER,
                 space_after=6, name='楷体', color=(0x99, 0x66, 0x00), line_spacing=1.15)


def add_picture_pair(doc, left, right):
    """把两张截图并排放在一个无边框表格中，节省纵向空间
    left / right: dict(filename, caption, note)
    """
    t = doc.add_table(rows=1, cols=2)
    t.alignment = WD_TABLE_ALIGNMENT.CENTER
    t.autofit = False
    for j, item in enumerate((left, right)):
        cell = t.cell(0, j)
        cell.width = Cm(8.2)
        p = cell.paragraphs[0]
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p.paragraph_format.space_before = Pt(2)
        p.paragraph_format.space_after = Pt(0)
        p.paragraph_format.keep_with_next = True
        path = os.path.join(SHOTS, item['filename'])
        if not os.path.exists(path):
            print('WARN 缺少截图:', path)
            continue
        p.add_run().add_picture(path, width=Cm(6.2))
        cp = cell.add_paragraph()
        cp.alignment = WD_ALIGN_PARAGRAPH.CENTER
        cp.paragraph_format.space_after = Pt(0)
        cp.paragraph_format.line_spacing = 1.1
        r = cp.add_run(item['caption'])
        set_run_font(r, name='楷体', size=8.5)
        if item.get('note'):
            np_ = cell.add_paragraph()
            np_.alignment = WD_ALIGN_PARAGRAPH.CENTER
            np_.paragraph_format.space_after = Pt(2)
            np_.paragraph_format.line_spacing = 1.1
            rn = np_.add_run(item['note'])
            set_run_font(rn, name='楷体', size=7.5, color=(0x99, 0x66, 0x00))


def make_table(doc, header, rows, widths, font_size=9, header_size=9.5):
    """创建带边框表格，表头加粗居中、首行跨页重复"""
    t = doc.add_table(rows=len(rows) + 1, cols=len(header))
    t.style = 'Table Grid'
    t.alignment = WD_TABLE_ALIGNMENT.CENTER
    # 表头跨页重复
    tr_pr = t.rows[0]._tr.get_or_add_trPr()
    tbl_header = OxmlElement('w:tblHeader')
    tbl_header.set(qn('w:val'), 'true')
    tr_pr.append(tbl_header)
    for j, h in enumerate(header):
        c = t.cell(0, j)
        c.paragraphs[0].alignment = WD_ALIGN_PARAGRAPH.CENTER
        r = c.paragraphs[0].add_run(h)
        set_run_font(r, size=header_size, bold=True, name='黑体')
    for i, row in enumerate(rows, start=1):
        for j, v in enumerate(row):
            r = t.cell(i, j).paragraphs[0].add_run(v)
            set_run_font(r, size=font_size)
    for j, w in enumerate(widths):
        for i in range(len(rows) + 1):
            t.cell(i, j).width = Cm(w)
    return t


def build():
    doc = Document()

    # 页面设置：A4，页边距 2.5cm
    section = doc.sections[0]
    section.page_width = Cm(21.0)
    section.page_height = Cm(29.7)
    section.top_margin = Cm(2.4)
    section.bottom_margin = Cm(2.4)
    section.left_margin = Cm(2.5)
    section.right_margin = Cm(2.5)

    # 页脚页码
    footer = section.footer
    fp = footer.paragraphs[0]
    fp.alignment = WD_ALIGN_PARAGRAPH.CENTER
    fld_begin = OxmlElement('w:fldChar')
    fld_begin.set(qn('w:fldCharType'), 'begin')
    instr = OxmlElement('w:instrText')
    instr.set(qn('xml:space'), 'preserve')
    instr.text = 'PAGE'
    fld_end = OxmlElement('w:fldChar')
    fld_end.set(qn('w:fldCharType'), 'end')
    run = fp.add_run()
    run._r.append(fld_begin)
    run._r.append(instr)
    run._r.append(fld_end)
    set_run_font(run, size=9)

    # ------------------------------------------------------------------
    # 封面
    # ------------------------------------------------------------------
    add_para(doc, '《高级网页设计I》', size=16, bold=True,
             align=WD_ALIGN_PARAGRAPH.CENTER, space_before=70, space_after=10, name='黑体')
    add_para(doc, 'LLM应用设计 项目报告', size=24, bold=True,
             align=WD_ALIGN_PARAGRAPH.CENTER, space_after=36, name='黑体')

    info = doc.add_table(rows=3, cols=2)
    info.alignment = WD_TABLE_ALIGNMENT.CENTER
    rows = [('学　　号', STUDENT_ID), ('姓　　名', NAME), ('班　　级', CLASS_NAME)]
    for i, (k, v) in enumerate(rows):
        cell_k = info.cell(i, 0)
        cell_v = info.cell(i, 1)
        cell_k.width = Cm(3.8)
        cell_v.width = Cm(7.2)
        pk = cell_k.paragraphs[0]
        pk.alignment = WD_ALIGN_PARAGRAPH.RIGHT
        rk = pk.add_run(k + '：')
        set_run_font(rk, size=14, bold=True, name='黑体')
        rv = cell_v.paragraphs[0].add_run(v)
        set_run_font(rv, size=14)

    add_para(doc, '得　　分：______', size=14, align=WD_ALIGN_PARAGRAPH.CENTER,
             space_before=28, name='黑体')
    add_para(doc, '2026 年 12 月', size=12, align=WD_ALIGN_PARAGRAPH.CENTER,
             space_before=130, name='宋体')

    doc.add_page_break()

    # ------------------------------------------------------------------
    # 一、实施过程
    # ------------------------------------------------------------------
    add_heading(doc, '一、实施过程', 1)

    # 1. 项目需求与实现
    add_heading(doc, '（一）项目需求与实现', 2)
    add_body(doc,
             '本项目在《高级网页设计I》课上完成的“仿拼多多移动端商城”页面（pdd.html / pdd.css）基础上，'
             '采用前后端分离架构，调用大语言模型（LLM）API，把它扩展成一个具备真实业务场景的 AI 应用——'
             '“拼多多 · AI 导购客服”。系统使用 Node.js + Express 搭建中间层，API Key 只保存在服务端 .env 中，'
             '由后端统一组装请求并转发给大模型；前端通过 fetch 调用后端接口完成人机交互，同时由后端解决浏览器跨域问题。')

    add_body(doc,
             '选题对应实验指导书推荐的进阶方向：用户用自然语言描述购物需求（如“冬天农村土狗怕冷，有什么保暖的？”'
             '“50 元以内的宿舍屯粮”），AI 结合商城商品库给出推荐，前端把结果渲染成可点击的商品卡片；'
             '另设“结构化输出”模式，把自然语言问句解析成固定字段的 JSON，由后端完成字段校验、失败重试与兜底，'
             '保证下游程序可以稳定消费。')

    add_para(doc, '系统整体数据流：', size=12, bold=True, first_line_indent=0.74, space_before=2)
    add_para(doc,
             '浏览器页面 → 前端 fetch 请求 /api/ai/chat → Express 中间层（校验消息、注入 system prompt、'
             '拼装相关商品上下文、转发请求）→ 大模型 API（硅基流动 SiliconFlow）→ 返回文本或 JSON →'
             '后端解析商品标记并落库 → 前端流式渲染气泡与商品卡片。',
             size=10.5, first_line_indent=0.74, space_after=6, name='楷体')

    add_para(doc, '表 1  系统分层与职责', size=10, bold=True,
             align=WD_ALIGN_PARAGRAPH.CENTER, space_before=4, space_after=3, name='黑体')
    make_table(doc,
               ['层次', '主要职责', '技术实现'],
               [
                   ['表现层（前端）', '页面渲染、人机交互、消息气泡与商品卡片展示、输入校验',
                    '原生 HTML / CSS / JavaScript，fetch 调用后端接口，SSE 接收流式输出'],
                   ['中间层（后端）', 'API Key 保管、消息校验、提示词注入、请求转发、跨域、统一响应、日志留证',
                    'Node.js 24 + Express 4，dotenv 管理配置'],
                   ['模型服务层', '文本生成、结构化 JSON 输出',
                    '硅基流动 SiliconFlow，deepseek-ai/DeepSeek-V4-Flash'],
                   ['数据层', '会话、消息、推荐商品关联、调用日志持久化',
                    'MySQL 8.0（无库环境自动降级为 JSON 文件）'],
               ],
               widths=[2.4, 6.4, 6.6], font_size=8.5, header_size=9)

    add_body(doc,
             '后台接口按实验要求统一以 /api/ 为前缀，响应格式统一为 { "code": 0, "msg": "提示信息", "data": { } }，'
             'code 为 0 表示成功，非 0 表示失败（4001 参数不合法、5001 模型调用失败、5003 调用超时等）。'
             '所有请求与响应都会打印到后端终端，便于取证与调试。')

    add_body(doc,
             '应用方向说明：本项目覆盖了两个进阶要点。一是“检索增强”的轻量实现——后端按问句关键词与领域同义词'
             '从商品库召回最相关的商品片段拼进提示词，让回答基于真实商品而不是模型凭空编造；二是 Harness Engineering——'
             '结构化输出模式先约定 JSON 结构（intent / category / budget / goods_ids / reply / confidence / need_review），'
             '再由后端做字段与类型校验，不通过时自动追加纠正指令重试一次，仍失败则返回兜底结构。')

    # 2. 前置工作
    add_heading(doc, '（二）前置工作', 2)
    pre = [
        ('创建前后端项目基础框架',
         'frontend/ 放原生页面与样式，backend/ 放 Express 服务，端口固定为 8325（学号后三位）；'
         '前端页面由 express.static 托管，页面与接口同源，避免额外跨域配置。'),
        ('申请大模型 API Key',
         '在硅基流动 SiliconFlow 注册并实名认证获得 API Key；按实验要求把 LLM_API_KEY、LLM_BASE_URL、'
         'LLM_MODEL 写入 backend/.env，并把 .env 加入 .gitignore。'),
        ('完成 AI 功能选题和规划',
         '确定做“AI 导购客服 + 结构化输出”两个功能，写出功能清单、页面清单与用户操作流程。'),
        ('完成前后端功能设计',
         '编制接口清单（路径、方法、请求参数、响应 JSON 示例）写入 backend/yuan_interface.md；'
         '设计会话表、消息表、商品表、关联表与调用日志表，写入 yuan_database.md 与 schema.sql。'),
        ('项目测试与取证',
         '用 curl / Apifox 直接调用后端接口，再用 Chrome 打开页面，把发给 LLM 的提示词与 LLM 返回的信息'
         '分别在后端终端与浏览器控制台留存，作为报告与考核依据。'),
    ]
    for i, (t, d) in enumerate(pre, start=1):
        add_numbered(doc, i, t, d)

    # 3. 项目实现
    add_heading(doc, '（三）项目实现', 2)
    add_body(doc,
             '项目按“商城外壳 + AI 客服内核”两部分实现。商城部分保留课上 pdd.html / pdd.css 的移动端布局'
             '（搜索栏、分类 Tab、百亿补贴、猜你喜欢、底部固定导航），商品数据改为由后端 /api/goods 提供，'
             '共 22 件演示商品，分类为推荐 / 食品 / 百货 / 男装 / 鞋包 / 水果 / 医药；AI 部分新增 ai.html 客服页。')

    feats = [
        ('多轮对话', '前端维护最近 10 条消息作为上下文随请求提交，后端按 session 落库；'
                  '刷新页面或从“消息”页点击会话可恢复历史对话。'),
        ('流式输出', '后端以 text/event-stream 逐块推送增量文本，前端用 ReadableStream 边收边渲染，'
                  '实现“打字机”效果。'),
        ('商品卡片推荐', 'system prompt 要求模型用 [[商品编号]] 标注推荐的商品，后端解析编号后查出完整商品对象'
                      '随响应返回，前端渲染成可横向滑动的商品卡片，避免模型编造商品。'),
        ('结构化 JSON 输出', '“结构化输出”模式调用 /api/ai/recommend，模型只输出 JSON，'
                         '后端做字段校验、失败重试与兜底，前端把 JSON 原样展示并附上商品卡片。'),
        ('运行模式自检', '页面顶部显示“真实调用 / 离线模拟”角标，由 /api/health 返回；'
                     '离线模拟（LLM_MOCK=1）用本地规则生成回复，用于没有 Key 时联调与截图，界面上明确标注。'),
        ('安全与留证', 'API Key 只存在于后端 .env，前端只传 messages，且后端拒绝 system 角色，防止提示词被覆盖；'
                    '每次调用把完整提示词与返回内容写入 logs/llm-evidence.log 并打印到终端。'),
    ]
    for i, (t, d) in enumerate(feats, start=1):
        add_numbered(doc, i, t, d)

    add_body(doc,
             '接口方面，后端提供 8 个接口：GET /api/health（运行状态）、GET /api/goods（商品列表）、'
             'GET /api/goods/:id（商品详情）、POST /api/ai/chat（对话，支持 stream）、'
             'POST /api/ai/recommend（结构化输出）、GET /api/sessions（会话列表）、'
             'GET /api/sessions/:id/messages（历史消息）、DELETE /api/sessions/:id（删除会话）。')

    add_body(doc,
             '数据库共 6 张表：user、goods、chat_session、chat_message、chat_message_goods、ai_call_log。'
             '建表脚本、22 条商品数据与 8 条会话消息演示数据见 backend/sql/schema.sql；'
             '没有 MySQL 环境时，数据访问层自动降级为 JSON 文件存储，接口行为完全一致。')

    # 4. 项目功能概述
    add_heading(doc, '（四）项目功能概述', 2)
    add_body(doc,
             '“拼多多 · AI 导购客服”是一个移动端购物场景的 LLM 应用。首页是商品流与分类入口，'
             '顶部的“问问 AI 导购 · 帮你挑”卡片进入客服页；客服页里用户用口语描述需求，'
             'AI 结合商品库给出 1~3 件商品的推荐与理由，并在回复下方渲染商品卡片；'
             '切到“结构化输出”后，同一句话会被解析成带 intent、category、budget、goods_ids 等字段的 JSON。')

    add_para(doc, 'AI 工具：', size=12, bold=True, first_line_indent=0.74, space_before=2)
    add_body(doc,
             '开发阶段使用 Trae AI 辅助完成需求拆解、代码生成、调试与文档整理；运行期使用硅基流动 SiliconFlow '
             '平台提供的大模型推理服务。按课程约定，每次向 AI 发出开发指令都记录到项目根目录的 yuanlei_prompt.md，'
             '含时间、模型与提示词全文。')

    add_para(doc, '使用的大模型及版本：', size=12, bold=True, first_line_indent=0.74, space_before=2)
    add_body(doc,
             'deepseek-ai/DeepSeek-V4-Flash（硅基流动 SiliconFlow 平台），通过 OpenAI 兼容的 '
             '/v1/chat/completions 接口调用，参数 temperature=0.3、stream 按需开启、单次超时 60s。'
             '模型名、服务地址与密钥都通过后端 .env 配置，可在不改代码的情况下切换为其他兼容模型。')

    # 5. 实现截图
    add_heading(doc, '（五）实现截图', 2)
    add_body(doc,
             '以下截图均来自本地实际运行的项目（http://localhost:8325）：页面由 Express 托管，'
             '商品数据由后端 /api/goods 实时渲染。截图时页面右上角显示“真实调用”角标，'
             '表示后端已配置真实 API Key，回复由硅基流动平台的 deepseek-ai/DeepSeek-V4-Flash 实时生成，'
             '未做任何人工修改或后期处理。')

    add_picture_pair(doc,
                     dict(filename='01-home.png',
                          caption='图 1  商城首页：商品流、分类 Tab、AI 导购入口与底部导航',
                          note='数据来源 GET /api/goods，共 22 件商品'),
                     dict(filename='02-ai-welcome.png',
                          caption='图 2  AI 导购客服页：欢迎语、快捷提问、模式切换与运行状态角标'))

    add_body(doc,
             '图 1 是改造后的商城首页，原有的移动端布局与配色保持不变，只在搜索栏下方插入了一张 AI 导购入口卡片；'
             '图 2 是新增的客服页，顶部显示当前模型与“真实调用”角标，'
             '中间是消息区，底部是快捷提问与输入框，Enter 发送、Shift+Enter 换行。')

    add_picture_pair(doc,
                     dict(filename='03-ai-chat.png',
                          caption='图 3  多轮对话：AI 推荐保暖商品并渲染商品卡片',
                          note='提问：“冬天农村土狗怕冷，有什么保暖的？”'),
                     dict(filename='04-ai-chat-2.png',
                          caption='图 4  预算约束下的推荐：自动过滤出 ¥50 以内的食品',
                          note='提问：“50元以内的宿舍屯粮推荐”'))

    add_body(doc,
             '图 3 里 AI 没有泛泛而谈，而是给出了狗窝与保暖寒衣两件真实商品并附带价格；'
             '图 4 中“50 元以内”被正确解析为预算约束，三件推荐商品的价格分别为 ¥19.9、¥24.8、¥49.9，'
             '全部落在预算内。这两张图对应的也是 system prompt 中“只能推荐商品库中真实商品”这条约束的实际效果。')

    add_picture_pair(doc,
                     dict(filename='05-ai-json.png',
                          caption='图 5  结构化输出模式：自然语言被解析成带字段校验的 JSON',
                          note='提问：“送男生朋友什么礼物好，预算300”'),
                     dict(filename='06-search.png',
                          caption='图 6  搜索页：关键词在本地商品库中过滤，结果由前端渲染'))

    add_body(doc,
             '图 5 是“结构化输出”模式：同一句口语提问被解析成 intent、category、budget、goods_ids、reply、'
             'confidence、need_review 七个字段的 JSON，页面把 JSON 原样展示，方便核对字段是否符合约定。'
             '图 6 是搜索页，关键词在商品名称、分类、简介中做本地过滤，不经过大模型，作为 AI 推荐的对照。')

    # 6. 项目测试
    add_heading(doc, '（六）项目测试', 2)
    add_body(doc,
             '测试分为接口测试与页面功能测试。接口测试用 tools/test-api.js 与 curl 直接请求后端，核对状态码、'
             '响应结构与错误提示是否符合统一格式；页面测试在 Chrome / Edge 中打开，覆盖正常输入、空输入、'
             '超长输入、特殊字符、连续快速发送、超时与网络中断等场景。')

    add_para(doc, '1. 发给 LLM 的提示词截图（控制台）', size=12, bold=True,
             first_line_indent=0.74, space_before=4)
    add_body(doc,
             '前端在发送请求前把 messages（不含 system，system 由后端注入）打印到控制台，'
             '后端在终端打印含 system prompt 的完整提示词；两张截图分别对应“前端侧”与“后端侧”的取证，'
             '同时完整日志会落盘到 backend/logs/llm-evidence.log。')

    add_picture(doc, '09-console-and-terminal.png', width_cm=13.6,
                caption='图 7  取证长图（上：Chrome 控制台；下：后端终端）',
                note='上半部分是浏览器控制台打印的 messages、模型回复与 Token 用量；下半部分是后端终端打印的完整 system prompt（含商品库上下文）与模型返回原文。'
                     '两侧日志同时落盘到 backend/logs/llm-evidence.log，可与截图逐字核对。')

    add_para(doc, '2. 测试用例与结果', size=12, bold=True,
             first_line_indent=0.74, space_before=4)
    add_para(doc, '表 2  功能测试用例', size=10, bold=True,
             align=WD_ALIGN_PARAGRAPH.CENTER, space_before=4, space_after=3, name='黑体')
    cases = [
        ['健康检查', 'GET /api/health', '返回 code=0，mock/model/port 字段正确', '通过'],
        ['商品列表', 'GET /api/goods?category=食品', '只返回食品类，total 与 list 长度一致', '通过'],
        ['正常对话', '发送“50元以内的宿舍屯粮推荐”', '回复含 3 件商品，价格均 ≤50 元', '通过'],
        ['多轮上下文', '追问“那个狗窝多少钱？”', '能结合上一轮推荐回答', '通过'],
        ['空输入', '不输入直接点发送', '不发起请求，页面无变化', '通过'],
        ['超长输入', '输入 600 字提问', '返回 4002“question 不能超过 500 字”', '通过'],
        ['特殊字符', '输入 <script>alert(1)</script>', '气泡按纯文本渲染，不执行脚本', '通过'],
        ['结构化输出', '在 JSON 模式提问', '字段齐全，confidence 在 0~1 之间', '通过'],
        ['非法 role', 'messages 中传 role=system', '接口拒绝，返回 4001', '通过'],
        ['Key 安全', '全局搜索前端源码与提交记录', '无 sk- 开头的完整 Key', '通过'],
    ]
    make_table(doc, ['测试项', '操作', '预期结果', '结论'], cases,
               widths=[2.3, 5.4, 6.2, 1.5], font_size=8.5, header_size=9)

    # 7. 项目总结
    add_heading(doc, '（七）项目总结', 2)
    summary = [
        '这次实验最直接的收获，是把“会写页面”推进到“会做系统”。课上做的 pdd 页面只用关心 HTML/CSS 的还原度，'
        '接入大模型之后，必须同时考虑密钥放在哪、跨域怎么解决、模型返回不合法怎么办、上下文太长怎么裁剪、'
        '出错了怎么给用户一个体面的提示。这些问题在代码里各占一小块，但拼起来才是能用的应用。',

        '第二个体会是“提示词是接口的一部分”。一开始我只写了一句“你是一个导购”，模型返回的商品名全是编的，'
        '价格也对不上。后来把商品库按“编号｜名称｜价格｜分类｜卖点｜简介”的格式拼进 system prompt，'
        '并要求模型用 [[商品编号]] 标注推荐结果，前端再按编号回查真实商品，才既保证不编造、又能稳定渲染卡片。'
        '这让我理解了为什么实验要求“先设计返回的数据结构，再写提示词”。',

        '第三个体会是关于“信任边界”。模型的输出本质上不可信：可能带 Markdown 围栏、可能字段缺失、'
        '可能突然不返回 JSON。所以在结构化输出这条链路上，我加了 JSON 提取、字段与类型校验、'
        '失败后追加纠正指令重试一次、最后再兜底一套默认结构，保证前端拿到的永远是合法数据。'
        '这种“不信任模型”的思路，比单纯调通一次接口更有价值。',

        '过程中也踩了不少坑。最初用 file:// 直接打开页面，fetch 全部失败，后来才想清楚必须由 Express 托管页面、'
        '让接口同源；流式输出一开始整段打印，查文档后才知道服务端每个 chunk 后要 flush、前端要按行解析 SSE；'
        '还有移动端底部导航是 fixed 定位，商品价格被压在导航下面，调大 body 的 padding-bottom 才解决。'
        '这些 Bug 都不难，但只有真的跑起来、真的截图，才会暴露出来。',

        '不足也很明显：商品库目前是写死的 22 件演示数据，召回用的是关键词与同义词映射，'
        '换成真实商品量级后命中率会下降，后续应换成向量检索；会话上下文的压缩还没做，'
        '超出 Token 预算时只是简单截断最近 10 条，长对话会丢信息；另外还没有 Token 用量统计页面和多模型切换。'
        '如果继续做下去，我会优先补上“向量召回 + 历史摘要压缩”这两块。',
    ]
    for s in summary:
        add_body(doc, s)

    # ------------------------------------------------------------------
    # 二、提交清单
    # ------------------------------------------------------------------
    add_heading(doc, '二、提交清单', 1)
    items = [
        '项目报告：24001010223-高薪和.docx（本文件）',
        '项目源码：24001010223-高薪和.zip（已删除 node_modules、backend/.env 等临时文件）',
        '数据库脚本：backend/sql/schema.sql（含建表语句与演示数据）',
        '工程文档：README.md、AGENTS.md、yuan_interface.md、yuan_database.md、yuanlei_prompt.md',
        '截图与取证：shots/ 目录下的页面截图、控制台截图、后端提示词与返回内容截图',
    ]
    for i, it in enumerate(items, start=1):
        add_para(doc, f'{i}. {it}', size=12, first_line_indent=0.74, space_after=4)

    doc.save(OUT)
    print('已生成：', OUT)


if __name__ == '__main__':
    build()
