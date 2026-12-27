/**
 * 时家奇门定局：由日期求节气、三元、阴阳遁与局数
 *
 * 茅山法：交节即入上元，每满六十时辰换一元，不看符头。下元用满而新节未到则续用下元，
 *         未满而新节已到则立即入新节上元。
 * 另两法的三元皆以符头（甲、己日）定，五日一元，所用节气取法不同：
 *   置闰法：以上元符头（甲子、己卯、甲午、己酉日）领十五日为一节。符头先于节气为超神，
 *           后于节气为接气；芒种、大雪超神满九日，则重用该节三元，为置闰。
 *   拆补法：以交节时刻为界，当前是什么节气就用什么节气的局。
 */

'use strict';

const { Lunar, Solar } = require('lunar-javascript');
const { ganZhiIndex } = require('./ganzhi');

const JU_METHODS = ['茅山', '拆补', '置闰'];
const YUAN = ['上元', '中元', '下元'];

// 自冬至起的二十四节气，及各自上中下三元局数；前十二为阳遁，后十二为阴遁
const JIE_QI_JU = [
    ['冬至', '174'], ['小寒', '285'], ['大寒', '396'], ['立春', '852'], ['雨水', '963'], ['惊蛰', '174'],
    ['春分', '396'], ['清明', '417'], ['谷雨', '528'], ['立夏', '417'], ['小满', '528'], ['芒种', '639'],
    ['夏至', '936'], ['小暑', '825'], ['大暑', '714'], ['立秋', '258'], ['处暑', '147'], ['白露', '936'],
    ['秋分', '714'], ['寒露', '693'], ['霜降', '582'], ['立冬', '693'], ['小雪', '582'], ['大雪', '471']
];

const RUN_THRESHOLD = 9;   // 超神满九日置闰
const WARM_UP_YEARS = 6;   // 约每三年必有一闰，提前六年起推即可与任意起点的历史推算重合

/**
 * 日序号；23 点起算次日，与日柱一致
 */
function dayNumber(year, month, day, hour) {
    return Math.floor(Date.UTC(year, month - 1, day) / 86400000) + (hour >= 23 ? 1 : 0);
}

function solarDayNumber(solar) {
    return dayNumber(solar.getYear(), solar.getMonth(), solar.getDay(), solar.getHour());
}

/** 时辰序号；子时自前一日 23 点起 */
function shiChenNumber(solar) {
    return Math.floor((Date.UTC(solar.getYear(), solar.getMonth() - 1, solar.getDay(), solar.getHour()) / 3600000 + 1) / 2);
}

/**
 * 置闰法：求某日所在的十五日节，返回节气与超接状态
 */
function locateByZhiRun(today, blockStart, year) {
    const termTables = new Map();
    const termDay = (y, name) => {
        if (!termTables.has(y)) termTables.set(y, Solar.fromYmd(y, 6, 1).getLunar().getJieQiTable());
        return solarDayNumber(termTables.get(y)[name]);
    };

    // 起点：若干年前冬至当日或之前最近的上元符头（与今日符头相差十五的整倍数）
    let y = year - WARM_UP_YEARS;
    const firstDongZhi = termDay(y, '冬至');
    let start = firstDongZhi - (((firstDongZhi - blockStart) % 15) + 15) % 15;

    // 逐半年推进：每半年十二节，末节（芒种 / 大雪）视超神日数决定是否重用
    for (let half = 0; ; half = 1 - half) {
        const lastStart = start + 11 * 15;
        const isRun = termDay(y, half === 0 ? '芒种' : '大雪') - lastStart >= RUN_THRESHOLD;
        const nextStart = lastStart + (isRun ? 30 : 15);

        if (today < nextStart) {
            const n = Math.floor((today - start) / 15);
            if (n === 12) return { index: half * 12 + 11, state: '置闰' };
            const index = half * 12 + n;
            const name = JIE_QI_JU[index][0];
            const diff = termDay(y, name) - (start + n * 15);
            return { index, state: diff > 0 ? '超神' : diff < 0 ? '接气' : '正授' };
        }
        start = nextStart;
        if (half === 1) y++;
    }
}

/**
 * 定局
 * @param {Date} date
 * @param {String} juMethod 见 JU_METHODS
 * @returns {Object} { jieQiName, type, number, yuan, method, state, fullName }
 */
function dingJu(date, juMethod = JU_METHODS[0]) {
    if (!JU_METHODS.includes(juMethod)) throw new Error(`不支持的定局方法：${juMethod}`);

    const lunar = Lunar.fromDate(date);
    const dayIndex = ganZhiIndex(lunar.getDayInGanZhiExact());
    let yuan = Math.floor((dayIndex % 15) / 5);

    let index;
    let state = '';
    if (juMethod === '置闰') {
        const today = dayNumber(date.getFullYear(), date.getMonth() + 1, date.getDate(), date.getHours());
        ({ index, state } = locateByZhiRun(today, today - dayIndex % 15, date.getFullYear()));
    } else {
        const jieQi = lunar.getPrevJieQi(false);
        index = JIE_QI_JU.findIndex(item => item[0] === jieQi.getName());
        if (juMethod === '茅山') {
            const elapsed = shiChenNumber(Solar.fromDate(date)) - shiChenNumber(jieQi.getSolar());
            yuan = Math.min(2, Math.floor(elapsed / 60));
        }
    }

    const [jieQiName, numbers] = JIE_QI_JU[index];
    const type = index < 12 ? 'yang' : 'yin';
    const number = numbers.charAt(yuan);
    return {
        jieQiName,
        type,
        number,
        yuan: YUAN[yuan],
        method: juMethod,
        state,
        fullName: `${type === 'yang' ? '阳遁' : '阴遁'}${number}局（${jieQiName}${YUAN[yuan]}）`
    };
}

module.exports = { dingJu, JU_METHODS };
