'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');

const qimen = require('../lib/qimen');
const { dingJu } = require('../lib/dingju');

const pan = (s, options) => qimen.calculate(new Date(s), options);

test('年柱以立春换年，不以春节换年', () => {
    // 2026 立春 02-04，春节 02-17
    assert.equal(pan('2026-02-10T12:00:00').siZhu.year, '丙午');
    assert.equal(pan('2026-02-03T12:00:00').siZhu.year, '乙巳');
});

test('23 点起换日，日柱与时柱同步', () => {
    const before = pan('2026-06-14T22:30:00').siZhu;
    const after = pan('2026-06-14T23:30:00').siZhu;
    const next = pan('2026-06-15T00:30:00').siZhu;
    assert.equal(before.day, '己未');
    assert.equal(after.day, '庚申');
    assert.equal(after.time, '丙子');
    assert.deepEqual(after, next);
});

test('置闰法超神：符头先到即用未到之节气', () => {
    // 己酉上元符头 06-04，芒种 06-05 23:48 交节
    const ju = dingJu(new Date('2026-06-04T12:00:00'), '置闰');
    assert.equal(ju.jieQiName, '芒种');
    assert.equal(ju.number, '6');
    assert.equal(ju.state, '超神');
});

test('拆补法以精确交节时刻换局', () => {
    assert.equal(dingJu(new Date('2026-06-05T16:52:00'), '拆补').jieQiName, '小满');
    assert.equal(dingJu(new Date('2026-06-05T23:50:00'), '拆补').jieQiName, '芒种');
});

test('2024 年闰大雪：超神满九日，大雪三元重用一次', () => {
    // 己酉 11-26 起大雪正局，甲子 12-11 起闰大雪，己卯 12-26 才起冬至
    const at = d => dingJu(new Date(d + 'T12:00:00'), '置闰');
    assert.deepEqual([at('2024-11-27').jieQiName, at('2024-11-27').state], ['大雪', '超神']);
    assert.deepEqual([at('2024-12-12').jieQiName, at('2024-12-12').state], ['大雪', '置闰']);
    assert.equal(at('2024-12-25').jieQiName, '大雪');
    assert.deepEqual([at('2024-12-27').jieQiName, at('2024-12-27').state], ['冬至', '接气']);
});

test('置闰法全程连续：每元五日，节气依次推进，只在芒种大雪重复', () => {
    const order = ['冬至', '小寒', '大寒', '立春', '雨水', '惊蛰', '春分', '清明', '谷雨', '立夏', '小满', '芒种',
        '夏至', '小暑', '大暑', '立秋', '处暑', '白露', '秋分', '寒露', '霜降', '立冬', '小雪', '大雪'];
    let prev = null;
    let run = 0;
    for (let i = 0; i < 365 * 6; i++) {
        const ju = dingJu(new Date(2022, 0, 1 + i, 12), '置闰');
        if (prev && ju.jieQiName !== prev) {
            assert.equal(order.indexOf(ju.jieQiName), (order.indexOf(prev) + 1) % 24, `${prev}→${ju.jieQiName}`);
            run = 0;
        }
        run++;
        assert.ok(run <= 15 || ['芒种', '大雪'].includes(ju.jieQiName), `${ju.jieQiName} 超过 15 日`);
        assert.ok(run <= 30);
        prev = ju.jieQiName;
    }
});

/* 中五宫：在全年盘中按局数与时柱找到对应的盘 */
function find(type, number, time, options) {
    for (let i = 0; i < 4400; i++) {
        const p = qimen.calculate(new Date(2026, 0, 1, 2 * i, 30), options);
        if (p.juShu.type === type && p.juShu.number === number && p.siZhu.time === time) return p;
    }
    throw new Error('未找到');
}

test('《遁甲演义》例：阳三局丙寅时，中五庚随天禽加地盘己于四宫，为刑格', () => {
    const p = find('yang', '3', '丙寅', { jiMethod: '坤二' });
    assert.equal(p.zhiFuXing, '天冲');
    assert.equal(p.zhiFuGong, '1');
    assert.deepEqual(p.tianPanJi, { gong: '4', gan: '庚' });
    assert.equal(p.jiuXing['4'], '禽芮');
    assert.equal(p.diPan['4'], '己');
    assert.ok(p.geju.some(g => g.gong === '4' && g.explain.includes('天盘庚加地盘己')));
});

test('《遁甲演义》例：阳五局庚午时，甲子在中五，值符天禽加七宫，值使死门', () => {
    const p = find('yang', '5', '庚午', { jiMethod: '坤二' });
    assert.equal(p.zhiFuXing, '天禽');
    assert.equal(p.zhiFuYuanGong, '5');
    assert.equal(p.zhiFuGong, '7');
    assert.equal(p.zhiShiMen, '死门');
    // 自中五起甲子，顺数 乙丑6 丙寅7 丁卯8 戊辰9 己巳1 庚午2
    assert.equal(p.zhiShiGong, '2');
});

test('参数有误时抛错，不返回残缺的盘', () => {
    assert.throws(() => qimen.calculate(new Date('bad')));
    assert.throws(() => pan('2026-06-05T12:00:00', { juMethod: '乱写' }));
    assert.throws(() => pan('2026-06-05T12:00:00', { jiMethod: '乱写' }));
});

test('茅山法：交节即上元，每满六十时辰换元，不看符头', () => {
    // 2026 芒种 06-05 23:48 交节，所在子时为第一个时辰；夏至 06-21 16:24
    const at = s => {
        const ju = dingJu(new Date(s), '茅山');
        return [ju.jieQiName, ju.yuan, ju.number];
    };
    assert.deepEqual(at('2026-06-05T23:40:00'), ['小满', '下元', '8']);
    assert.deepEqual(at('2026-06-05T23:50:00'), ['芒种', '上元', '6']);
    assert.deepEqual(at('2026-06-10T22:59:00'), ['芒种', '上元', '6']);
    assert.deepEqual(at('2026-06-10T23:00:00'), ['芒种', '中元', '3']);
    assert.deepEqual(at('2026-06-15T23:00:00'), ['芒种', '下元', '9']);
    // 下元用满而夏至未到，续用下元
    assert.deepEqual(at('2026-06-21T12:00:00'), ['芒种', '下元', '9']);
    assert.deepEqual(at('2026-06-21T17:00:00'), ['夏至', '上元', '9']);
});

test('茅山法全年：元只按上中下推进，新节必从上元起', () => {
    let prev = null;
    for (let i = 0; i < 4400; i++) {
        const ju = dingJu(new Date(2026, 0, 1, 2 * i, 30), '茅山');
        if (prev && prev.jieQiName !== ju.jieQiName) assert.equal(ju.yuan, '上元');
        else if (prev && prev.yuan !== ju.yuan) assert.ok(['上元中元', '中元下元'].includes(prev.yuan + ju.yuan));
        prev = ju;
    }
});

const TEACHING = { juMethod: '茅山', jiMethod: '阴阳' };

test('整盘实例：2008-04-21 巳时，谷雨上元阳五局，天禽寄艮随天任', () => {
    const p = pan('2008-04-21T10:00:00', TEACHING);
    assert.deepEqual(p.siZhu, { year: '戊子', month: '丙辰', day: '辛卯', time: '癸巳' });
    assert.deepEqual([p.juShu.jieQiName, p.juShu.yuan, p.juShu.type, p.juShu.number], ['谷雨', '上元', 'yang', '5']);
    assert.deepEqual([p.zhiFuXing, p.zhiFuGong, p.zhiShiMen, p.zhiShiGong], ['天柱', '1', '惊门', '7']);
    assert.deepEqual(p.jiuXing, { 1: '天柱', 8: '天心', 3: '天蓬', 4: '禽任', 9: '天冲', 2: '天辅', 7: '天英', 6: '天芮', 5: '' });
    assert.deepEqual(p.tianPanJi, { gong: '4', gan: '戊' });
    assert.equal(p.tianPan['9'], '丙');
});

test('整盘实例：2008-09-05 未时，处暑下元阴七局，天禽寄坤随天芮', () => {
    const p = pan('2008-09-05T14:00:00', TEACHING);
    assert.deepEqual(p.siZhu, { year: '戊子', month: '庚申', day: '戊申', time: '己未' });
    assert.deepEqual([p.juShu.jieQiName, p.juShu.yuan, p.juShu.type, p.juShu.number], ['处暑', '下元', 'yin', '7']);
    assert.deepEqual([p.zhiFuXing, p.zhiFuGong, p.zhiShiMen, p.zhiShiGong], ['天芮', '6', '死门', '6']);
    assert.deepEqual(p.jiuXing, { 6: '禽芮', 1: '天柱', 8: '天心', 3: '天蓬', 4: '天任', 9: '天冲', 2: '天辅', 7: '天英', 5: '' });
    assert.deepEqual([p.baMen['3'], p.tianPan['2'], p.baMen['2']], ['休门', '辛', '杜门']);
    assert.deepEqual(p.tianPanJi, { gong: '6', gan: '庚' });
});

test('阴阳分寄：阳遁旬首在中五，值符天禽、值使生门；落中五寄艮八', () => {
    // 阳五局甲子旬首在中五，自中五起：乙丑6 丙寅7 丁卯8 戊辰9 己巳1 庚午2
    const p = find('yang', '5', '庚午', TEACHING);
    assert.deepEqual([p.zhiFuXing, p.zhiFuGong, p.zhiShiMen, p.zhiShiGong], ['天禽', '7', '生门', '2']);
    assert.equal(p.jiuXing['7'], '禽任');
    const first = find('yang', '5', '甲子', TEACHING);
    assert.deepEqual([first.zhiFuGong, first.zhiShiGong, first.jiuXing['8']], ['8', '8', '禽任']);
});

test('空亡、驿马以日柱查；一宫只空一支时须阴阳相合', () => {
    // 戊申日寅卯空：震宫只含卯，必空；艮宫地盘乙属阴，配丑不配寅，不空。申日马在寅
    const p = pan('2008-09-05T14:00:00', TEACHING);
    assert.deepEqual(p.kongWangZhi, ['寅', '卯']);
    assert.deepEqual(p.kongWangGong, ['3']);
    assert.deepEqual(p.maStar, { zhi: '寅', gong: '8' });
});

test('年命：甲年取旬首所遁六仪', () => {
    const { nianMing } = pan('2008-09-05T14:00:00', { birthYear: 1984, otherYear: 1945 });
    assert.deepEqual(nianMing.self, { year: 1984, ganZhi: '甲子', gan: '戊', zhi: '子', gong: '1' });
    assert.deepEqual(nianMing.other, { year: 1945, ganZhi: '乙酉', gan: '乙', zhi: '酉', gong: '4' });
    assert.throws(() => pan('2008-09-05T14:00:00', { birthYear: 1984.5 }));
});

test('板书盘：2008-03-04 戌时，只有茅山法得阳三局', () => {
    const p = pan('2008-03-04T20:00:00', TEACHING);
    assert.equal(p.juShu.fullName, '阳遁3局（雨水下元）');
    assert.deepEqual([p.zhiFuXing, p.zhiShiMen], ['天任', '生门']);
    const at = g => [p.baShen[g], p.jiuXing[g], p.baMen[g], p.tianPan[g], p.diPan[g]].join('');
    assert.deepEqual(['8', '3', '1'].map(at), ['六合天英景门丁癸', '白虎天芮死门乙戊', '太阴天辅杜门己丙']);
});
