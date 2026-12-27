/**
 * 时家转盘奇门：排盘主流程
 */

'use strict';

const { Lunar, Solar } = require('lunar-javascript');
const { DI_ZHI, ZHI_GONG } = require('./constants');
const { getXun } = require('./ganzhi');
const { dingJu, JU_METHODS } = require('./dingju');
const { getDiPan, getAnGan } = require('./dipan');
const { distributeTianPan } = require('./jiuxing');
const { distributeBaMen } = require('./bamen');
const { distributeBaShen } = require('./bashen');
const { jieduan, PURPOSES } = require('./jieduan');

// 驿马：三合局首字之冲。申子辰→寅，巳酉丑→亥，寅午戌→申，亥卯未→巳
const MA_ZHI = ['寅', '亥', '申', '巳'];

// 中五寄宫：阴阳分寄为阳遁寄艮八、阴遁寄坤二；另一法一律寄坤二
const JI_METHODS = ['阴阳', '坤二'];

/**
 * 排盘并解盘
 * @param {Date} date 墙钟时间
 * @param {Object} [options]
 * @param {String} [options.purpose] 所问之事，见 PURPOSES
 * @param {String} [options.juMethod] 定局方法，见 JU_METHODS
 * @param {String} [options.jiMethod] 中五寄宫方法，见 JI_METHODS
 * @returns {Object} 完整的盘
 */
function calculate(date, { purpose = '综合', juMethod = JU_METHODS[0], jiMethod = JI_METHODS[0] } = {}) {
    if (!(date instanceof Date) || Number.isNaN(date.getTime())) throw new Error('无效的日期时间');
    if (!PURPOSES.includes(purpose)) throw new Error(`不支持的所问之事：${purpose}`);
    if (!JI_METHODS.includes(jiMethod)) throw new Error(`不支持的寄宫方法：${jiMethod}`);

    const lunar = Lunar.fromDate(date);
    // 年、月以交节时刻为界；日以 23 点为界，使日柱与时柱同步换日
    const siZhu = {
        year: lunar.getYearInGanZhiExact(),
        month: lunar.getMonthInGanZhiExact(),
        day: lunar.getDayInGanZhiExact(),
        time: lunar.getTimeInGanZhi()
    };
    const juShu = dingJu(date, juMethod);
    const xun = getXun(siZhu.time);
    const shiGan = siZhu.time.charAt(0);

    const jiGong = jiMethod === '阴阳' && juShu.type === 'yang' ? '8' : '2';
    const diPan = getDiPan(juShu.type, Number(juShu.number));
    const tian = distributeTianPan(diPan, xun.yi, shiGan, jiGong);
    const men = distributeBaMen(tian.zhiFuYuanGong, xun.step, juShu.type, jiGong);
    const maZhi = MA_ZHI[DI_ZHI.indexOf(siZhu.time.charAt(1)) % 4];

    const pan = {
        basicInfo: {
            date: Solar.fromDate(date).toYmdHms(),
            lunarDate: lunar.toString(),
            method: '时家',
            juMethod,
            jiMethod,
            purpose
        },
        siZhu,
        juShu,
        xunShou: xun.yi,
        xunShouName: xun.name,
        dayXunShou: getXun(siZhu.day).yi,
        jiGong,
        diPan,
        tianPan: tian.tianPan,
        tianPanJi: tian.tianPanJi,
        jiuXing: tian.jiuXing,
        baMen: men.baMen,
        baShen: distributeBaShen(tian.zhiFuGong, juShu.type),
        anGan: getAnGan(shiGan, xun.yi, men.zhiShiGongRaw, juShu.type),
        zhiFuGong: tian.zhiFuGong,
        zhiFuYuanGong: tian.zhiFuYuanGong,
        zhiFuXing: tian.zhiFuXing,
        zhiShiGong: men.zhiShiGong,
        zhiShiGongRaw: men.zhiShiGongRaw,
        zhiShiMen: men.zhiShiMen,
        kongWangZhi: xun.kongWang,
        kongWangGong: [...new Set(xun.kongWang.map(zhi => ZHI_GONG[zhi]))],
        maStar: { zhi: maZhi, gong: ZHI_GONG[maZhi] }
    };
    return Object.assign(pan, jieduan(pan));
}

module.exports = { calculate, PURPOSES, JU_METHODS, JI_METHODS };
