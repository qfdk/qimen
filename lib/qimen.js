/**
 * 时家转盘奇门：排盘主流程
 */

'use strict';

const { Lunar, Solar } = require('lunar-javascript');
const { DI_ZHI, TIAN_GAN, ZHI_GONG } = require('./constants');
const { getXun, yearGanZhi } = require('./ganzhi');
const { dingJu, JU_METHODS } = require('./dingju');
const { getDiPan, getAnGan, getAnGanByMen } = require('./dipan');
const { distributeTianPan } = require('./jiuxing');
const { distributeBaMen } = require('./bamen');
const { distributeBaShen } = require('./bashen');
const { jieduan, gongOfGan, PURPOSES } = require('./jieduan');

// 有些事类还要分清是哪一种，首项为默认
const KINDS = { '事业': ['升职', '找工作', '应聘', '复职'], '财运': ['投资', '买东西', '买房', '卖东西', '借钱', '借出', '讨债'], '失物': ['一般物品', '钱', '首饰', '车', '书和证件'], '学业': ['升学', '考证', '路考'], '官司': ['起诉对方', '被人起诉', '被抓被查'] };

// 所坐方位可选的宫，按正北起顺时针；没有出生年时用它代替年命
const SEATS = ['1', '8', '3', '4', '9', '2', '7', '6'];

/** 能不能选“替别人问”，选了则第一个人是当事人，不是来问的人；病人、走失的人、被抓的人本来就另有一栏，不用选 */
const canProxy = ({ purpose, kind }) => !['健康', '寻人'].includes(purpose) && kind !== '被抓被查';

/** 坐位能不能代替出生年：当事人不在跟前就代替不了 */
const takesSeat = basicInfo => !basicInfo.proxy && canProxy(basicInfo);

/** 第一个人的称呼 */
const selfName = ({ purpose, proxy }) => (purpose === '学业' ? '考生' : proxy ? '当事人' : '求测人');

/** 第二个人的称呼，随所问之事而变 */
const otherName = ({ purpose, kind }) => ({ '健康': '病人', '寻人': '走失的人', '事业': '竞争对手' }[purpose] || (kind === '被抓被查' ? '当事人' : '对方'));

/**
 * 解盘前还缺谁的出生年；不缺则为空
 * @param {Object} pan
 * @param {Boolean} skip 求测人不知道自己的出生年，改用起局的日子
 */
function needBirth({ basicInfo, nianMing: { self, other }, seat }, skip) {
    if (basicInfo.purpose === '寻人') return other ? '' : '走失的人';
    // 给自己问病，填自己的即可
    if (basicInfo.purpose === '健康') return self || other ? '' : '病人';
    // 被抓被查不断结果，只劝人请律师，用不着
    if (!canProxy(basicInfo) || self || (takesSeat(basicInfo) && (seat || skip))) return '';
    return selfName(basicInfo);
}

// 驿马：三合局首字之冲。申子辰→寅，巳酉丑→亥，寅午戌→申，亥卯未→巳
const MA_ZHI = ['寅', '亥', '申', '巳'];

// 中五寄宫：阴阳分寄为阳遁寄艮八、阴遁寄坤二；另一法一律寄坤二
const JI_METHODS = ['阴阳', '坤二'];
// 暗干：随门 = 门带本位宫的地盘干；飞布 = 时干从值使落宫起飞布九宫
const AN_METHODS = ['随门', '飞布'];

/** 年命：出生年柱；甲年取其旬首所遁六仪为落宫之干 */
function nianMing(year) {
    const ganZhi = yearGanZhi(year);
    const gan = ganZhi.charAt(0);
    return { year, ganZhi, gan: gan === '甲' ? getXun(ganZhi).yi : gan, zhi: ganZhi.charAt(1) };
}

/**
 * 旬空之宫：依日柱旬空。一宫含二支而只空其一时，该宫地盘干与空支阴阳相同才算空。
 */
function kongWangGongs(kongZhi, diPan) {
    const yang = (list, x) => list.indexOf(x) % 2 === 0;
    return [...new Set(kongZhi.map(zhi => ZHI_GONG[zhi]))].filter(gong => {
        const zhis = DI_ZHI.filter(zhi => ZHI_GONG[zhi] === gong);
        const empty = zhis.filter(zhi => kongZhi.includes(zhi));
        return empty.length === zhis.length || yang(DI_ZHI, empty[0]) === yang(TIAN_GAN, diPan[gong]);
    });
}

/**
 * 排盘
 * @param {Date} date 墙钟时间
 * @param {Object} [options]
 * @param {String} [options.purpose] 所问之事，见 PURPOSES
 * @param {String} [options.kind] 事类下的细分，见 KINDS
 * @param {String} [options.juMethod] 定局方法，见 JU_METHODS
 * @param {String} [options.jiMethod] 中五寄宫方法，见 JI_METHODS
 * @param {String} [options.anMethod] 暗干排法，见 AN_METHODS
 * @param {Boolean} [options.proxy] 是不是替别人问，见 canProxy；是则 birthYear 为当事人的
 * @param {Number} [options.birthYear] 求测人出生年
 * @param {Number} [options.otherYear] 对方或当事人出生年
 * @param {String} [options.seat] 求测人所坐方位的宫，见 SEATS；有出生年时不用它
 * @returns {Object} 完整的盘
 */
function calculate(date, { purpose = '综合', kind = (KINDS[purpose] || [''])[0], juMethod = JU_METHODS[0], jiMethod = JI_METHODS[0], anMethod = AN_METHODS[0], proxy = false, birthYear, otherYear, seat = '' } = {}) {
    if (!(date instanceof Date) || Number.isNaN(date.getTime())) throw new Error('无效的日期时间');
    if (!PURPOSES.includes(purpose)) throw new Error(`不支持的所问之事：${purpose}`);
    if (!(KINDS[purpose] || ['']).includes(kind)) throw new Error(`${purpose}没有这种细分：${kind}`);
    if (proxy && !canProxy({ purpose, kind })) throw new Error(`${kind || purpose}不分替谁问`);
    if (!JI_METHODS.includes(jiMethod)) throw new Error(`不支持的寄宫方法：${jiMethod}`);
    if (!AN_METHODS.includes(anMethod)) throw new Error(`不支持的暗干排法：${anMethod}`);
    for (const year of [birthYear, otherYear]) {
        if (year !== undefined && !Number.isInteger(year)) throw new Error('无效的出生年');
    }

    if (seat && !SEATS.includes(seat)) throw new Error(`不支持的方位：${seat}`);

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
    const dayXun = getXun(siZhu.day);
    const shiGan = siZhu.time.charAt(0);

    const jiGong = jiMethod === '阴阳' && juShu.type === 'yang' ? '8' : '2';
    const diPan = getDiPan(juShu.type, Number(juShu.number));
    const tian = distributeTianPan(diPan, xun.yi, shiGan, jiGong);
    const men = distributeBaMen(tian.zhiFuYuanGong, xun.step, juShu.type, jiGong);
    const maZhi = MA_ZHI[DI_ZHI.indexOf(siZhu.day.charAt(1)) % 4];

    const pan = {
        basicInfo: {
            date: Solar.fromDate(date).toYmdHms(),
            lunarDate: lunar.toString(),
            method: '时家',
            juMethod,
            jiMethod,
            anMethod,
            purpose,
            kind,
            ...(proxy && { proxy })
        },
        siZhu,
        juShu,
        xunShou: xun.yi,
        xunShouName: xun.name,
        dayXunShou: dayXun.yi,
        jiGong,
        diPan,
        tianPan: tian.tianPan,
        tianPanJi: tian.tianPanJi,
        jiuXing: tian.jiuXing,
        baMen: men.baMen,
        baShen: distributeBaShen(tian.zhiFuGong, juShu.type),
        anGan: anMethod === '随门' ? getAnGanByMen(diPan, men.baMen) : getAnGan(shiGan, xun.yi, men.zhiShiGongRaw, juShu.type),
        zhiFuGong: tian.zhiFuGong,
        zhiFuYuanGong: tian.zhiFuYuanGong,
        zhiFuXing: tian.zhiFuXing,
        zhiShiGong: men.zhiShiGong,
        zhiShiGongRaw: men.zhiShiGongRaw,
        zhiShiMen: men.zhiShiMen,
        nianMing: {
            self: birthYear === undefined ? null : nianMing(birthYear),
            other: otherYear === undefined ? null : nianMing(otherYear)
        },
        seat,
        kongWangZhi: dayXun.kongWang,
        kongWangGong: kongWangGongs(dayXun.kongWang, diPan),
        maStar: { zhi: maZhi, gong: ZHI_GONG[maZhi] }
    };
    // 年命落宫：年干在天盘的宫
    for (const who of Object.values(pan.nianMing)) if (who) who.gong = gongOfGan(pan, who.gan);
    return Object.assign(pan, jieduan(pan));
}

module.exports = { calculate, canProxy, takesSeat, selfName, otherName, needBirth, PURPOSES, KINDS, SEATS, JU_METHODS, JI_METHODS, AN_METHODS };
