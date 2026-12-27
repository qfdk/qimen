/**
 * 八门排布（转盘）
 *
 * 值使门自旬首所在宫起，按宫数阳遁顺行、阴遁逆行，一时一宫，行到用时为止；
 * 旬首在中五则以所寄之宫的门为值使，仍自中五起数；落中五时也归所寄之宫。其余七门随之转动。
 */

'use strict';

const { LUO_SHU_ORDER, BA_MEN } = require('./constants');

const BASIC_MEN = {};
for (const name of Object.keys(BA_MEN)) BASIC_MEN[BA_MEN[name].gong] = name;

/**
 * @param {String} xunShouGong 旬首六仪所在地盘宫（可为 '5'）
 * @param {Number} step 时柱旬内序数（旬首 = 0）
 * @param {String} type 'yang' | 'yin'
 * @param {String} jiGong 中五所寄之宫 '2' | '8'
 */
function distributeBaMen(xunShouGong, step, type, jiGong) {
    const outer = gong => (gong === '5' ? jiGong : gong);
    const dir = type === 'yang' ? 1 : -1;
    const zhiShiGongRaw = String((Number(xunShouGong) - 1 + dir * step + 9) % 9 + 1);
    const zhiShiGong = outer(zhiShiGongRaw);
    const from = outer(xunShouGong);
    const turn = (LUO_SHU_ORDER.indexOf(zhiShiGong) - LUO_SHU_ORDER.indexOf(from) + 8) % 8;

    const baMen = { '5': '' };
    LUO_SHU_ORDER.forEach((gong, i) => {
        baMen[LUO_SHU_ORDER[(i + turn) % 8]] = BASIC_MEN[gong];
    });
    return { zhiShiMen: BASIC_MEN[from], zhiShiGong, zhiShiGongRaw, baMen };
}

module.exports = { distributeBaMen };
