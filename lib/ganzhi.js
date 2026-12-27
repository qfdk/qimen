/**
 * 六十甲子工具
 */

'use strict';

const { TIAN_GAN, DI_ZHI, XUN_SHOU_YI } = require('./constants');

/**
 * 干支 → 六十甲子序号（甲子 = 0）
 */
function ganZhiIndex(ganZhi) {
    const gan = TIAN_GAN.indexOf(ganZhi.charAt(0));
    const zhi = DI_ZHI.indexOf(ganZhi.charAt(1));
    for (let n = gan; gan >= 0 && n < 60; n += 10) {
        if (n % 12 === zhi) return n;
    }
    throw new Error(`无效干支：${ganZhi}`);
}

/**
 * 干支所在旬
 * @returns {{name: String, yi: String, step: Number, kongWang: String[]}}
 *          旬首、所遁六仪、旬内序数（旬首 = 0）、旬空二支
 */
function getXun(ganZhi) {
    const index = ganZhiIndex(ganZhi);
    const step = index % 10;
    const zhi = (index - step) % 12;
    const name = '甲' + DI_ZHI[zhi];
    return {
        name,
        yi: XUN_SHOU_YI[name],
        step,
        kongWang: [DI_ZHI[(zhi + 10) % 12], DI_ZHI[(zhi + 11) % 12]]
    };
}

/** 公历年 → 年柱（以立春换年，立春前出生者应传上一年） */
function yearGanZhi(year) {
    const n = (((year - 4) % 60) + 60) % 60;
    return TIAN_GAN[n % 10] + DI_ZHI[n % 12];
}

module.exports = { ganZhiIndex, getXun, yearGanZhi };
