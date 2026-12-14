/**
 * 首页「猜你喜欢」数据渲染
 * 姓名：gaoxinhe | 学号：24001010223 |
 * 时间：2026-12-14 | 大模型：DeepSeek-V4-Flash
 * 说明：调用 GET /api/goods?size=6&sort=sales 拿真实商品，渲染成两列卡片；
 *       图片按商品编号映射到本地 images/p-*.jpg，映射不到时按分类兜底；
 *       加载中显示骨架，失败显示错误提示（含原因）。
 */
(function () {
  'use strict';

  // 商品编号 -> 本地图片（与数据库 21 件商品对应）
  var IMG_BY_ID = {
    G1014: 'p-orange', G1016: 'p-apple', G1015: 'p-blueberry',
    G1017: 'p-tissue', G1006: 'p-fish', G1018: 'p-headphone',
    G1020: 'p-gpu', G1011: 'p-sneaker', G1019: 'p-facewash',
    G1005: 'p-dogbed', G1013: 'p-box', G1001: 'p-dogbed',
    G1009: 'p-underwear', G1007: 'p-oatmeal', G1012: 'p-slipper',
    G1004: 'p-seat', G1022: 'p-game', G1010: 'p-underwear',
    G1003: 'p-purifier', G1021: 'p-gpu', G1002: 'p-hook'
  };

  // 分类 -> 本地图片（编号映射不到时的兜底）
  var IMG_BY_CAT = {
    '水果': 'p-orange', '食品': 'p-oatmeal', '医药': 'p-tissue',
    '男装': 'p-underwear', '鞋包': 'p-sneaker', '数码': 'p-gpu',
    '百货': 'p-box', '家纺': 'p-carpet'
  };

  var box = document.getElementById('gxh_goods_list');

  function imgOf(goods) {
    var name = IMG_BY_ID[goods.id] || IMG_BY_CAT[goods.category] || 'p-box';
    return 'images/' + name + '.jpg';
  }

  function cardOf(goods) {
    var tags = goods.tags || [];
    var label = goods.origin && Number(goods.origin) > Number(goods.price) ? '券后' : '大促价';
    return '' +
      '<div class="gxh-goods-item">' +
        '<a href="detail.html?id=' + goods.id + '">' +
          '<img src="' + imgOf(goods) + '" alt="' + goods.name + '">' +
          '<div class="gxh-goods-info">' +
            '<p class="gxh-goods-name">' + goods.name + '</p>' +
            '<div class="gxh-goods-tag">' + (tags[0] || '已包邮') +
              ' <em>' + (tags[1] || '') + '</em></div>' +
            '<div class="gxh-price-row">' +
              '<span class="gxh-price-label">' + label + '</span>' +
              '<span class="gxh-price-now"><small>¥</small>' + goods.price + '</span>' +
            '</div>' +
            '<p class="gxh-price-sold">已拼' + goods.soldText + '件</p>' +
          '</div>' +
        '</a>' +
      '</div>';
  }

  function skeleton(n) {
    var one = '<div class="gxh-goods-item"><a><div style="height:190px;background:#f2f3f5;border-radius:8px"></div></a></div>';
    box.innerHTML = new Array(n + 1).join(one);
  }

  if (!box) return;
  skeleton(4);

  gxh_get('/goods?size=6&sort=sales')
    .then(function (data) {
      box.innerHTML = data.list.map(cardOf).join('');
      console.log('[首页] 猜你喜欢：渲染 ' + data.list.length + ' 件，库中共 ' + data.total + ' 件');
    })
    .catch(function (err) {
      box.innerHTML = '<p style="grid-column:1/-1;padding:24px;text-align:center;color:#999">' +
        '商品加载失败：' + err.message + '</p>';
      console.error('[首页] 猜你喜欢加载失败：', err);
    });
})();
