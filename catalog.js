/**
 * 姓名：gaoxinhe | 学号：24001010223 |
 * 时间：2026-12-07 | 大模型：DeepSeek-V4-Flash |
 * 商品目录（前后端共用）
 * 功能简介：定义拼多多商城演示商品，前端用于渲染商品卡片，后端用于拼装 LLM 提示词上下文。
 * 说明：后端通过 require 读取，前端通过 /api/products 接口获取，保证两边数据一致。
 * 字段：
 *   id       商品编号，同时作为数据库 goods 表主键
 *   name     商品名称
 *   price    售价（元）
 *   origin   原价（元），用于计算补贴力度
 *   category 所属分类，与前端 Tab 一一对应
 *   icon     图片占位符（emoji，保证离线可跑，无需外网图片）
 *   tags     卖点标签
 *   sold     已拼件数
 *   ship     发货时效
 *   desc     商品简介，供 LLM 理解商品卖点
 */
const GOODS_CATALOG = [
  {
    id: 'G1001',
    name: '猫狗四季雨雪保暖防水寒衣',
    price: 28,
    origin: 59,
    category: '百货',
    icon: '🧥',
    tags: ['1.7万人收藏', '先用后付', '包邮'],
    sold: '1.7万',
    ship: '48小时内发货',
    desc: '加厚防水面料，雨雪天可穿，背部魔术贴可调节，适合10斤以内小型犬猫，可机洗。'
  },
  {
    id: 'G1002',
    name: '【沃之沃】无痕吸盘挂钩 20 枚装',
    price: 11.9,
    origin: 29.9,
    category: '百货',
    icon: '🪝',
    tags: ['回头客573人', '已包邮', '正品险'],
    sold: '573',
    ship: '48小时内发货',
    desc: '免打孔吸盘挂钩，承重5kg，可反复拆装不伤墙面，卫生间厨房通用。'
  },
  {
    id: 'G1003',
    name: '小型净水器 小巧机身 安装不占地',
    price: 299,
    origin: 499,
    category: '百货',
    icon: '🚰',
    tags: ['官方补贴', '一年换新'],
    sold: '2356',
    ship: '现货速发',
    desc: '厨下式四级过滤净水器，机身宽度仅12cm，适合小户型厨房，含上门安装。'
  },
  {
    id: 'G1004',
    name: '椅子坐垫加厚 记忆棉办公室久坐',
    price: 39.9,
    origin: 89,
    category: '百货',
    icon: '🪑',
    tags: ['久坐不累', '可拆洗'],
    sold: '8642',
    ship: '48小时内发货',
    desc: '5cm加厚记忆棉坐垫，人体工学U型设计，缓解尾椎压力，外套可拆洗。'
  },
  {
    id: 'G1005',
    name: '狗狗过冬神器 农村土狗加厚狗窝',
    price: 45,
    origin: 99,
    category: '百货',
    icon: '🏠',
    tags: ['冬季爆款', '可拆洗'],
    sold: '2.3万',
    ship: '48小时内发货',
    desc: '加厚棉絮狗窝，底部防潮垫，适合室外庭院使用，-10℃可用，尺寸60×50cm。'
  },
  {
    id: 'G1006',
    name: '劲仔小鱼干 香辣味 20 包整箱',
    price: 19.9,
    origin: 39.9,
    category: '食品',
    icon: '🐟',
    tags: ['宿舍屯粮', '独立小包'],
    sold: '5.6万',
    ship: '现货速发',
    desc: '香辣小鱼干零食，每包15g，共20包，常温保存6个月，适合宿舍囤货。'
  },
  {
    id: 'G1007',
    name: '半成品早餐面包 手撕吐司 1kg',
    price: 24.8,
    origin: 45,
    category: '食品',
    icon: '🍞',
    tags: ['7天短保', '冷链发货'],
    sold: '1.2万',
    ship: '冷链48小时',
    desc: '现烤手撕吐司，1kg整条，含奶香味，需冷链运输，收到后7天内食用。'
  },
  {
    id: 'G1008',
    name: '纯牛奶整箱 250ml×24 盒',
    price: 49.9,
    origin: 79,
    category: '食品',
    icon: '🥛',
    tags: ['日期新鲜', '整箱包邮'],
    sold: '8.9万',
    ship: '现货速发',
    desc: '3.6g乳蛋白全脂纯牛奶，250ml×24盒整箱，生产日期近30天内。'
  },
  {
    id: 'G1009',
    name: '男士加绒卫衣 冬季加厚连帽',
    price: 89,
    origin: 199,
    category: '男装',
    icon: '👕',
    tags: ['加绒加厚', '七天无理由'],
    sold: '1.5万',
    ship: '48小时内发货',
    desc: '380g加绒面料连帽卫衣，宽松版型，M-4XL，黑白灰藏青四色可选。'
  },
  {
    id: 'G1010',
    name: '男士冬季冲锋衣 三合一可拆卸',
    price: 268,
    origin: 599,
    category: '男装',
    icon: '🧥',
    tags: ['防风防水', '可拆内胆'],
    sold: '6721',
    ship: '48小时内发货',
    desc: '三合一冲锋衣，外层防风防水指数10000mm，内胆抓绒可拆，适合-5℃至15℃。'
  },
  {
    id: 'G1011',
    name: '白鞋 小白鞋 百搭板鞋 情侣款',
    price: 79,
    origin: 169,
    category: '鞋包',
    icon: '👟',
    tags: ['百搭', '退换包邮'],
    sold: '3.4万',
    ship: '48小时内发货',
    desc: '头层牛皮小白鞋，橡胶大底防滑，35-44码，男女同款。'
  },
  {
    id: 'G1012',
    name: '男鞋 冬季加绒保暖棉鞋',
    price: 128,
    origin: 259,
    category: '鞋包',
    icon: '🥾',
    tags: ['加绒保暖', '防滑'],
    sold: '9128',
    ship: '48小时内发货',
    desc: '加绒内里保暖棉鞋，防滑橡胶底，适合北方冬季通勤，39-45码。'
  },
  {
    id: 'G1013',
    name: '双肩背包 大容量通勤电脑包',
    price: 99,
    origin: 219,
    category: '鞋包',
    icon: '🎒',
    tags: ['可放15.6寸', '防泼水'],
    sold: '2.1万',
    ship: '现货速发',
    desc: '防泼水尼龙面料，独立电脑仓可放15.6英寸笔记本，USB外接充电口。'
  },
  {
    id: 'G1014',
    name: '赣南脐橙 5 斤装 现摘现发',
    price: 29.9,
    origin: 59.9,
    category: '水果',
    icon: '🍊',
    tags: ['坏果包赔', '现摘现发'],
    sold: '12.6万',
    ship: '产地直发',
    desc: '江西赣南脐橙，果径65-75mm，5斤装约12-15个，酸甜适中，坏果包赔。'
  },
  {
    id: 'G1015',
    name: '云南高山蓝莓 125g×4 盒',
    price: 39.9,
    origin: 79,
    category: '水果',
    icon: '🫐',
    tags: ['冷链直达', '大果'],
    sold: '4.3万',
    ship: '冷链48小时',
    desc: '云南高山蓝莓，果径18mm以上，125g×4盒，冷链直达，需冷藏。'
  },
  {
    id: 'G1016',
    name: '冰糖心苹果 10 斤整箱',
    price: 35.8,
    origin: 69,
    category: '水果',
    icon: '🍎',
    tags: ['脆甜多汁', '整箱包邮'],
    sold: '6.8万',
    ship: '产地直发',
    desc: '新疆阿克苏冰糖心苹果，10斤整箱，果径80mm以上，脆甜多汁。'
  },
  {
    id: 'G1017',
    name: '医用外科口罩 独立包装 100 只',
    price: 15.9,
    origin: 39.9,
    category: '医药',
    icon: '😷',
    tags: ['械字号', '独立包装'],
    sold: '9.2万',
    ship: '现货速发',
    desc: '二类医疗器械外科口罩，三层熔喷布，独立包装100只装。'
  },
  {
    id: 'G1018',
    name: '耳塞 睡眠防噪音 30 对装',
    price: 12.9,
    origin: 29.9,
    category: '医药',
    icon: '🎧',
    tags: ['宿舍神器', '降噪32dB'],
    sold: '5.5万',
    ship: '现货速发',
    desc: '慢回弹海绵耳塞，降噪32dB，30对独立包装，适合宿舍与差旅。'
  },
  {
    id: 'G1019',
    name: '洗面奶 氨基酸温和洁面 120g',
    price: 32.9,
    origin: 69,
    category: '医药',
    icon: '🧴',
    tags: ['温和不刺激', '敏感肌可用'],
    sold: '2.8万',
    ship: '现货速发',
    desc: '氨基酸表活洁面乳，pH5.5弱酸性，敏感肌可用，120g。'
  },
  {
    id: 'G1020',
    name: 'iqoo12pro 手机壳 磨砂防摔',
    price: 9.9,
    origin: 29.9,
    category: '数码',
    icon: '📱',
    tags: ['热销', '防指纹'],
    sold: '4.1万',
    ship: '48小时内发货',
    desc: 'iqoo12pro专用磨砂手机壳，四角气囊防摔，镜头全包，含防指纹涂层。'
  },
  {
    id: 'G1021',
    name: 'RTX3050 独立显卡 6G 电竞显卡',
    price: 5598,
    origin: 6299,
    category: '数码',
    icon: '🎮',
    tags: ['整机可装', '三年质保'],
    sold: '1287',
    ship: '现货速发',
    desc: 'RTX3050 6G独立显卡，双风扇散热，支持光追，整机可代装，三年质保。'
  },
  {
    id: 'G1022',
    name: '王者荣耀代打上分套餐',
    price: 20,
    origin: 30,
    category: '百货',
    icon: '🏆',
    tags: ['秒接单', '不满意退'],
    sold: '7654',
    ship: '即时服务',
    desc: '王者荣耀代打上分服务，按段位计费，20元起，秒接单，不满意全额退。'
  }
];

/**
 * 分类列表
 * 功能简介：前端 Tab 与后端分类校验共用，顺序与 pdd.html 顶部导航一致。
 */
const CATEGORIES = ['推荐', '食品', '百货', '男装', '鞋包', '水果', '医药', '数码'];

module.exports = { GOODS_CATALOG, CATEGORIES };
