"""按官方模板生成《高级网页设计I》三级项目报告 docx。"""
import os
import shutil
from docx import Document
from docx.shared import Cm, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml.ns import qn

ROOT = r"C:\gao333"
IMG = os.path.join(ROOT, "report", "img")
TPL = os.path.join(ROOT, "report", "template.docx")
OUT = os.path.join(ROOT, "24001010223-高薪和-三级项目报告.docx")

if not os.path.exists(TPL):
    shutil.copy(r"C:\Users\gaoxinhe\Documents\deepseek-harness\default-workspace\src\报告模板_recovered.docx", TPL)

doc = Document(TPL)


def set_cell(cell, text):
    """写入单元格文本，保留原有字体样式。"""
    p = cell.paragraphs[0]
    if p.runs:
        p.runs[0].text = text
        for r in p.runs[1:]:
            r.text = ""
    else:
        p.add_run(text)


def cap(text):
    """图注段落"""
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = p.add_run(text)
    r.font.size = Pt(9)
    r.font.color.rgb = RGBColor(0x66, 0x66, 0x66)
    r.font.name = "宋体"
    r._element.rPr.rFonts.set(qn("w:eastAsia"), "宋体")
    return p


def para(text, size=10.5, color=None, indent=True):
    """正文段落"""
    p = doc.add_paragraph()
    p.paragraph_format.space_after = Pt(4)
    p.paragraph_format.line_spacing = 1.35
    if indent:
        p.paragraph_format.first_line_indent = Cm(0.74)
    r = p.add_run(text)
    r.font.size = Pt(size)
    r.font.name = "宋体"
    r._element.rPr.rFonts.set(qn("w:eastAsia"), "宋体")
    if color:
        r.font.color.rgb = color
    return p


def pic(path, width_cm):
    """图片段落"""
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(4)
    p.paragraph_format.space_after = Pt(2)
    p.add_run().add_picture(os.path.join(IMG, path), width=Cm(width_cm))
    p.paragraph_format.keep_with_next = True
    return p


def insert_after(anchor, blocks):
    """把若干段落按顺序插到 anchor 之后"""
    cur = anchor
    for b in blocks:
        cur._p.addnext(b._p)
        cur = b


def find_para(text):
    for p in doc.paragraphs:
        if p.text.strip() == text:
            return p
    return None


# ---------------------------------------------------------------------------
# 封面信息：学号 / 姓名
# ---------------------------------------------------------------------------
cover = doc.tables[0]
set_cell(cover.rows[0].cells[1], "24001010223")
set_cell(cover.rows[0].cells[3], "高薪和")

# ---------------------------------------------------------------------------
# 一、项目需求和实现（表格）
# ---------------------------------------------------------------------------
info = doc.tables[1]
values = [
    "拼多多（移动端商城）· AI 导购的模仿与制作",
    "☑ 自拟题目（自拟原型稿见 2.1.1）　　□ 给定题目",
    "□ PC 端　　☑ 移动端",
    "☑ 全栈（Node.js + Express + MySQL）　　□ Baas　　□ mock",
    "Trae AI；DeepSeek 编码助手",
    "deepseek-ai/DeepSeek-V4-Flash（硅基流动 SiliconFlow 平台，OpenAI 兼容接口）",
    "https://gitee.com/gaoxinhe0628/gao223（公开仓库，main 分支按功能分粒度提交，已声明 MIT 许可证）",
    "8 个（首页、列表、详情、搜索、登录、注册、个人中心、AI 导购）",
    "6 个，包括：轮播图、tab 选项卡、滚动监听、本地存储、表单校验、搜索过滤",
    "3 处（canvas 粒子背景、transition 悬停反馈、@keyframes 呼吸与骨架屏）",
    "17 个",
    "3 个（商品、分类、用户）",
    "真实 MySQL 建表与测试数据；数据仓库抽象（MySQL / SQLite / Supabase 可切换）；"
    "scrypt 密码哈希 + 图形验证码 + token 鉴权；canvas 自绘图表；大模型真实调用与调用留证",
    "2026 年 11 月 18 日　至　2026 年 12 月 8 日",
]
for row, val in zip(info.rows, values):
    set_cell(row.cells[1], val)

# ---------------------------------------------------------------------------
# 二、项目实现与发布：逐节插图
# ---------------------------------------------------------------------------
sections = [
    ("首页原图", [("prototype.png", 15.0)],
     "图 1　首页原型稿（低保真线框，按拼多多 App 信息架构自拟）",
     "本项目选题为“自拟题目”，参考拼多多移动端商城的信息架构绘制原型稿："
     "一级首页（搜索、轮播、分类、商品流）、二级列表、三级详情，"
     "并独立出搜索、登录、注册、个人中心与 AI 导购页。实现时严格按原型落地，目录与页面命名保持一致。"),
    ("首页实现图", [("page-home.png", 7.2)],
     "图 2　首页实现效果（商品与分类均由 /api 接口驱动）",
     "首页结构：搜索入口 → 自动轮播 Banner（canvas 粒子背景）→ 快捷入口 → 分类 Tab → 百亿补贴四列区 → "
     "猜你喜欢两列商品流 → 页面导航 → 底部导航。点击分类 Tab 会在原地按 /api/goods?category= 重新取数并渲染，"
     "不跳转页面；点击商品卡片进入 detail.html?id=xxx。"),
    ("栏目 / 列表页实现图", [("page-list.png", 7.2)],
     "图 3　列表页：分类筛选 + 排序 + 分页",
     "列表页由 /api/categories 渲染分类 Tab，由 /api/goods?category=&sort=&page=&size= 取数。"
     "支持综合 / 销量 / 价格升降四种排序，底部为分页器（百货 6 件、推荐 22 件共 4 页），"
     "切换条件时用 history.replaceState 同步地址栏，刷新后仍保持同一查询结果。"),
    ("内容 / 详情页实现图", [("page-detail.png", 7.2)],
     "图 4　详情页：通过 URL 传参 id 加载",
     "详情页用 URLSearchParams 解析 location.search 中的 id，调用 /api/goods/:id 取数。"
     "页面包含价格区（补贴价、原价、补贴比例）、标题与卖点标签、已拼/库存/发货信息、"
     "6 行规格参数表、5 段详情正文与同类推荐，内容明显多于列表页；底部固定收藏与拼单栏。"),
    ("个人中心（我的）实现图", [("page-profile.png", 7.2)],
     "图 5　个人中心：登录态保持、收藏与统计",
     "个人中心在页面加载时校验 token，未登录直接跳转登录页并带上 redirect 参数；"
     "登录后调用 /api/auth/me 渲染用户信息，调用 /api/favorites 渲染收藏列表（数据来自 gxh_favorite 表），"
     "并统计收藏数、AI 会话数与注册天数，支持修改昵称与退出登录。"),
    ("登录 / 注册页实现图", [("page-login.png", 6.0), ("page-register.png", 6.0)],
     "图 6　登录页与注册页（注册需图形验证码）",
     "登录页与注册页均为原生表单：用户名、昵称、密码、确认密码、图形验证码五项前端正则校验，"
     "注册时密码强度条实时反馈；提交后由后端二次校验，密码用 scrypt 加盐哈希入库（数据库中无明文），"
     "注册成功即签发 token 自动登录；登录连续失败 3 次后会自动出现图形验证码。"),
    ("其他页面实现图（如LLM调用）", [("page-ai.png", 7.2)],
     "图 7　AI 导购页（真实调用 DeepSeek-V4-Flash）",
     "图中提问""冬天农村土狗怕冷，有什么保暖的？""由后端注入 system prompt 后转发给 DeepSeek-V4-Flash，"
     "回复以流式方式逐字渲染（本次 1205 tokens），命中的商品以卡片形式展示；另有“结构化输出”模式调用 /api/ai/recommend，"
     "把自然语言解析成带字段校验的 JSON。API Key 只保存在后端 .env，前端无法接触。"),
    ("项目目录结构截图", [("tree.png", 13.0)],
     "图 8　项目目录结构（前后端分离、按职责分层）",
     "根目录为工程配置与记录文件（AGENTS.md、README.md、gaoxinhe_prompt.md）；"
     "backend/ 下按 db（建表与数据）、lib（仓库层、鉴权、提示词、大模型）、routes（四组接口）分层；"
     "frontend/ 下按页面、css、js、fonts（iconfont 字体）、images、admin 分类存放，全部英文命名，无汉字目录。"),
    ("提示词记录文件截图", [("prompt.png", 15.0)],
     "图 9　提示词记录 gaoxinhe_prompt.md（共 19 条）",
     "按项目规则，每次向 AI 发出开发指令后都追加一条“时间 | 提示词全文 | 大模型名称”，只追加不覆盖。"
     "前 11 条为早期协作记录，第 12~19 条记录本项目从 8 页扩展到 MySQL 迁移、后台管理、规则落地与版本管理的过程。"),
    ("数据库表与测试数据截图", [("db.png", 15.0)],
     "图 10　MySQL gxh_pdd 库表结构与测试数据",
     "数据库为 MySQL 8.0，共 8 张 gxh_ 前缀表：分类、商品、用户、token、收藏、AI 会话、AI 消息、调用留证。"
     "商品 22 条、分类 8 条、用户 8 条、收藏 10 条、AI 会话 8 条、消息 16 条、调用留证 8 条，"
     "建表与插入语句完整记录在 backend/gxh_database.md，可据此在新机器重建。"),
    ("接口测试截图", [("api.png", 15.0)],
     "图 11　接口测试：真实请求与响应",
     "用 curl 对 5 个接口做了实测：健康检查、按分类取商品列表、管理员登录（返回 token）、"
     "带 token 访问仪表盘统计、未登录访问后台接口（返回 401 被拦截）。"
     "所有接口统一返回 { code, msg, data } 结构，错误码在 backend/gxh_interface.md 中约定。"),
    ("后台管理 / 仪表盘截图", [("admin-dashboard.png", 15.0), ("admin-goods.png", 15.0)],
     "图 12　后台仪表盘与商品管理",
     "后台共 4 个页面：数据看板（4 张统计卡片 + 各分类商品数柱状图 + 近 7 天新增折线图 + 热销 Top5 + AI 调用记录）、"
     "商品管理、分类管理、用户管理。三个实体都具备列表、搜索、分页与新增/编辑/删除，"
     "图表数据全部来自 /api/admin/stats/overview 的真实统计，不是写死的值。"),
    ("Git 提交记录截图", [("git.png", 15.0)],
     "图 13　Git 提交记录（按功能分粒度提交）",
     "仓库从项目初始化开始按功能分粒度提交：chore（工程配置）→ feat(db) → feat(api) → feat(frontend) → "
     "feat(admin) → docs → test → style → feat → docs → test → chore，"
     "提交信息统一使用 Conventional Commits 前缀，能够还原开发过程。"),
    ("发布网址在线访问截图", [("repo.png", 15.0)],
     "图 14　Gitee 公开仓库在线访问（gaoxinhe/gao223）",
     "项目已推送到 Gitee 公开仓库：https://gitee.com/gaoxinhe0628/gao223 ，"
     "main 分支按功能分粒度提交并已声明 MIT 许可证，仓库内可见 backend/、frontend/、tools/ 等完整源码与 README 渲染效果，"
     "未登录状态可直接访问与 clone，满足“公开可 clone”的要求。"),
    ("AI 工具使用截图", [("ai-log.png", 15.0)],
     "图 15　大模型调用留证（gxh_ai_call_log 表）",
     "每次调用大模型都会把完整 system prompt、模型返回原文、token 用量与耗时写入 gxh_ai_call_log，"
     "并同时打印到后端终端、落盘到 backend/logs/llm-evidence.log，后台“AI 调用日志”可直接查看，"
     "作为“AI 使用过程”的可核对证据。"),
]

for label, imgs, caption, note in sections:
    anchor = find_para(label)
    if anchor is None:
        print("未找到锚点:", label)
        continue
    blocks = []
    for f, w in imgs:
        if os.path.exists(os.path.join(IMG, f)):
            blocks.append(pic(f, w))
    anchor.paragraph_format.keep_with_next = True
    blocks.append(cap(caption))
    if note:
        blocks.append(para(note))
    insert_after(anchor, blocks)

# ---------------------------------------------------------------------------
# 三、AI 使用说明与项目总结
# ---------------------------------------------------------------------------
tail = [
    ("heading", "（一）AI 工具与模型"),
    ("para", "开发阶段使用 Trae AI 与 DeepSeek 编码助手：前者负责页面骨架、样式与文档整理，"
             "后者负责接口设计、SQL 与调试定位。运行期使用硅基流动 SiliconFlow 平台提供的 "
             "deepseek-ai/DeepSeek-V4-Flash 模型，通过 OpenAI 兼容的 /v1/chat/completions 接口调用，"
             "temperature=0.3，支持流式输出。模型名、服务地址与密钥全部由后端 .env 配置，可在不改代码的情况下切换模型。"),
    ("heading", "（二）提示词的使用与记录"),
    ("para", "按项目规则，每次向 AI 发出开发指令后都在 gaoxinhe_prompt.md 追加一条记录（时间 | 提示词全文 | 大模型名称），"
             "当前共 19 条。提示词遵循三个原则：一是给约束（技术栈、禁止项、端口、命名前缀）；"
             "二是给验收标准（页面数、接口数、动画数、每表测试数据条数）；三是分步推进，先结构后功能再文档，"
             "避免一次性提出过大需求导致质量下降。"),
    ("heading", "（三）对 AI 输出的验证方式"),
    ("para", "AI 生成的代码不直接采信，而是按三层验证：① 接口层用 curl / Node 脚本实测状态码与响应结构；"
             "② 页面层用无头 Chrome 驱动真实点击，tools/smoke.js 覆盖 13 个交互用例（分类切换、价格排序、翻页、"
             "URL 传参、未登录拦截、登录态保持、收藏落库、验证码生成等）；"
             "③ 数据层直接查库核对行数与字段，例如商品 22 条、用户 8 条、收藏与 AI 会话是否随操作变化。"
             "发现不符合预期时，把报错原文与相关代码片段一起回传给模型，要求给出原因与修复方案，再自行复核。"),
    ("heading", "（四）项目总结"),
    ("para", "这次项目最大的收获是把“会写页面”推进到“会做系统”。课上做的页面只要关心 HTML/CSS 的还原度，"
             "而要做一个完整网站，必须同时考虑数据从哪来、接口怎么设计、登录态怎么保持、"
             "后台如何管理数据、出错时给用户什么提示。这些问题在代码里各占一小块，拼起来才是能用的项目。"),
    ("para", "第二个体会是“结构比功能更难”。一开始把所有 SQL 写进路由，改一处要动三个文件；"
             "后来抽出数据仓库层（repo），把 MySQL / SQLite / Supabase 三种实现统一成同一套方法签名，"
             "路由只调用业务方法，切换数据源只改一个环境变量。这种分层让后续加功能变得很轻。"),
    ("para", "第三个体会是关于“信任边界”。模型输出本质上不可信，可能带 Markdown 围栏、字段缺失或干脆返回空，"
             "所以在结构化输出链路上做了 JSON 提取、字段与类型校验、失败后追加纠正指令重试一次、最后兜底一套默认结构，"
             "保证前端拿到的永远是合法数据。"),
    ("para", "不足也很明显：商品库用 emoji 代替真实图片，视觉上离真正上线的电商还有距离；"
             "后台只做了单管理员，没有细粒度权限；AI 的商品召回是关键词匹配，商品量级变大后命中率会下降，"
             "后续应换成向量检索；另外还没做订单与支付闭环。如果继续做，我会优先补“真实商品图 + 向量召回”这两块。"),
    ("para", "最后，通过这次项目也熟悉了工程化的基本动作：Git 分粒度提交、接口文档与数据库文档与代码同步、"
             "用脚本而不是手工截图取证、用自动化用例代替肉眼点页面。这些习惯比某个具体功能更有长期价值。"),
]

anchor = find_para("三、AI 使用说明与项目总结")
blocks = []
for kind, text in tail:
    if kind == "heading":
        p = doc.add_paragraph()
        r = p.add_run(text)
        r.bold = True
        r.font.size = Pt(12)
        r.font.name = "黑体"
        r._element.rPr.rFonts.set(qn("w:eastAsia"), "黑体")
        p.paragraph_format.space_before = Pt(8)
        p.paragraph_format.space_after = Pt(4)
        blocks.append(p)
    else:
        blocks.append(para(text))
if anchor is not None:
    insert_after(anchor, blocks)

doc.save(OUT)
print("已生成", OUT, os.path.getsize(OUT), "bytes")
print("段落数:", len(doc.paragraphs), "表格数:", len(doc.tables))
