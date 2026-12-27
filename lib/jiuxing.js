/**
 * 天盘排布（转盘）：值符星携本宫地盘干加临时干之宫，八宫星、干同步转动
 *
 * 中五宫寄坤二：天禽随天芮同行，中五地盘干也随之落到「禽芮」所在宫。
 */

'use strict';

const { LUO_SHU_ORDER, JIU_XING } = require('./constants');

const BASIC_XING = {};
for (const name of Object.keys(JIU_XING)) {
    if (name !== '禽芮') BASIC_XING[JIU_XING[name].gong] = name;
}

const jiGong = gong => (gong === '5' ? '2' : gong);

/**
 * @param {Object} diPan 地盘干
 * @param {String} xunShouYi 时柱旬首六仪
 * @param {String} shiGan 时干
 */
function distributeTianPan(diPan, xunShouYi, shiGan) {
    const gongOf = gan => Object.keys(diPan).find(g => diPan[g] === gan);

    const zhiFuYuanGong = gongOf(xunShouYi);
    // 甲遁于旬首六仪之下，甲时即伏吟
    const zhiFuGong = jiGong(gongOf(shiGan === '甲' ? xunShouYi : shiGan));
    const steps = (LUO_SHU_ORDER.indexOf(zhiFuGong) - LUO_SHU_ORDER.indexOf(jiGong(zhiFuYuanGong)) + 8) % 8;

    const jiuXing = { '5': '' };
    const tianPan = { '5': diPan['5'] };
    let tianPanJi = null;
    LUO_SHU_ORDER.forEach((from, i) => {
        const to = LUO_SHU_ORDER[(i + steps) % 8];
        jiuXing[to] = from === '2' ? '禽芮' : BASIC_XING[from];
        tianPan[to] = diPan[from];
        if (from === '2') tianPanJi = { gong: to, gan: diPan['5'] };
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
