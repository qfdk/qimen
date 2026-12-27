/**
 * 三奇六仪排布：从指定宫起，按宫数阳遁顺行、阴遁逆行排满九宫
 */

'use strict';

const { SAN_QI_LIU_YI } = require('./constants');

/**
 * @param {String} startGan 起始干
 * @param {Number} startGong 起始宫
 * @param {String} type 'yang' | 'yin'
 */
function feiBu(startGan, startGong, type) {
    const offset = SAN_QI_LIU_YI.indexOf(startGan);
    const dir = type === 'yang' ? 1 : -1;
    const result = {};
    for (let i = 0; i < 9; i++) {
        result[(startGong - 1 + dir * i + 9) % 9 + 1] = SAN_QI_LIU_YI[(offset + i) % 9];
    }
    return result;
}

/** 地盘：戊从局数宫起 */
function getDiPan(type, num) {
    return feiBu('戊', num, type);
}

/** 暗干：时干从值使真实落宫起；甲时以旬首六仪入中五起 */
function getAnGan(shiGan, xunShouYi, zhiShiGongRaw, type) {
    return shiGan === '甲'
        ? feiBu(xunShouYi, 5, type)
        : feiBu(shiGan, Number(zhiShiGongRaw), type);
}

module.exports = { getDiPan, getAnGan };
