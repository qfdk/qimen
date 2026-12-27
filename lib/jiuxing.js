/**
 * 天盘排布（转盘）：值符星携本宫地盘干加临时干之宫，八宫星、干同步转动
 *
 * 中五宫寄坤二则天禽随天芮同行，寄艮八则随天任同行，中五地盘干也随之转动。
 */

'use strict';

const { LUO_SHU_ORDER, JIU_XING } = require('./constants');

const BASIC_XING = {};
for (const name of Object.keys(JIU_XING)) {
    if (!name.startsWith('禽')) BASIC_XING[JIU_XING[name].gong] = name;
}

/**
 * @param {Object} diPan 地盘干
 * @param {String} xunShouYi 时柱旬首六仪
 * @param {String} shiGan 时干
 * @param {String} jiGong 中五所寄之宫 '2' | '8'
 */
function distributeTianPan(diPan, xunShouYi, shiGan, jiGong) {
    const outer = gong => (gong === '5' ? jiGong : gong);
    const gongOf = gan => Object.keys(diPan).find(g => diPan[g] === gan);

    const zhiFuYuanGong = gongOf(xunShouYi);
    // 甲遁于旬首六仪之下，甲时即伏吟
    const zhiFuGong = outer(gongOf(shiGan === '甲' ? xunShouYi : shiGan));
    const steps = (LUO_SHU_ORDER.indexOf(zhiFuGong) - LUO_SHU_ORDER.indexOf(outer(zhiFuYuanGong)) + 8) % 8;

    const jiuXing = { '5': '' };
    const tianPan = { '5': diPan['5'] };
    let tianPanJi = null;
    LUO_SHU_ORDER.forEach((from, i) => {
        const to = LUO_SHU_ORDER[(i + steps) % 8];
        jiuXing[to] = from === jiGong ? `禽${BASIC_XING[from].charAt(1)}` : BASIC_XING[from];
        tianPan[to] = diPan[from];
        if (from === jiGong) tianPanJi = { gong: to, gan: diPan['5'] };
    });

    return {
        zhiFuYuanGong,                          // 旬首六仪所在地盘宫（可为中五）
        zhiFuGong,                              // 值符落宫
        zhiFuXing: BASIC_XING[zhiFuYuanGong],
        jiuXing,
        tianPan,
        tianPanJi                               // 随天禽寄行的中五之干
    };
}

module.exports = { distributeTianPan };
