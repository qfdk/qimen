'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');

const jd = require('../lib/jieduan');
const { lookupKeYing } = require('../lib/keying');
const qimen = require('../lib/qimen');

/* ---------- 五行生克工具 ---------- */

test('sheng / ke 基础关系', () => {
    assert.ok(jd.sheng('mu', 'huo'));   // 木生火
    assert.ok(jd.sheng('shui', 'mu'));  // 水生木
    assert.ok(!jd.sheng('huo', 'mu'));
    assert.ok(jd.ke('mu', 'tu'));       // 木克土
    assert.ok(jd.ke('shui', 'huo'));    // 水克火
    assert.ok(!jd.ke('tu', 'mu'));
});

test('relation 以主体视角判方向', () => {
    assert.equal(jd.relation('mu', 'mu'), '比和');
    assert.equal(jd.relation('mu', 'huo'), '生出'); // 木生火，木为主泄气
    assert.equal(jd.relation('huo', 'mu'), '生入'); // 木生火，火为主得生
    assert.equal(jd.relation('mu', 'tu'), '克出');  // 木克土
    assert.equal(jd.relation('tu', 'mu'), '克入');  // 木克土，土受克
    assert.equal(jd.relation('mu', ''), '');
});

/* ---------- 十干克应表 ---------- */

test('十干克应关键组合', () => {
    assert.equal(lookupKeYing('戊', '丙').name, '青龙返首');
    assert.equal(lookupKeYing('戊', '丙').jiXiong, 'ji');
    assert.equal(lookupKeYing('丙', '戊').name, '飞鸟跌穴');
    assert.equal(lookupKeYing('丙', '庚').name, '荧入太白');
    assert.equal(lookupKeYing('丙', '庚').jiXiong, 'xiong');
    assert.equal(lookupKeYing('庚', '丙').name, '太白入荧');
    assert.equal(lookupKeYing('乙', '乙').name, '日奇伏吟');
    assert.equal(lookupKeYing('癸', '戊').jiXiong, 'ji'); // 天乙合会
    // 甲按戊论（甲遁于六仪戊）
    assert.equal(lookupKeYing('甲', '丙').name, '青龙返首');
});

test('克应表完整 9x9 = 81 组', () => {
    const gans = ['乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
    let count = 0;
    for (const t of gans) for (const d of gans) {
        assert.ok(lookupKeYing(t, d), `缺 ${t}+${d}`);
        count++;
    }
    assert.equal(count, 81);
});

/* ---------- 格局识别 ---------- */

function basePan(overrides) {
    return Object.assign({
        jiuXing: {}, baMen: {}, baShen: {}, tianPan: {}, diPan: {}, anGan: {},
        kongWangGong: [], maStar: { zhi: '', gong: '' },
        siZhu: { year: '甲子', month: '甲子', day: '乙丑', time: '丙子' },
        zhiFuGong: '1', zhiShiGong: '1', basicInfo: { purpose: '综合' }
    }, overrides || {});
}

test('六仪击刑：看天盘六仪加临之宫，不看地盘', () => {
    const hit = jd.detectGeju(basePan({ tianPan: { '3': '戊' } }));
    assert.ok(hit.some(g => g.name === '六仪击刑' && g.gong === '3'));
    const miss = jd.detectGeju(basePan({ diPan: { '3': '戊' } }));
    assert.ok(!miss.some(g => g.name === '六仪击刑'));
});

test('五不遇时：时干克日干且同阴阳', () => {
    // 甲日庚午时：庚(阳金)克甲(阳木)
    const geju = jd.detectGeju(basePan({ siZhu: { day: '甲子', time: '庚午' } }));
    assert.ok(geju.some(g => g.name === '五不遇时'));
    // 反例：甲日辛X时，辛(阴金)克甲(阳木)，阴阳不同 → 非五不遇时
    const geju2 = jd.detectGeju(basePan({ siZhu: { day: '甲子', time: '辛未' } }));
    assert.ok(!geju2.some(g => g.name === '五不遇时'));
});

test('三奇得使 + 飞鸟跌穴：天盘丙加地盘戊', () => {
    const geju = jd.detectGeju(basePan({ tianPan: { '1': '丙' }, diPan: { '1': '戊' } }));
    assert.ok(geju.some(g => g.name === '三奇得使'));
    assert.ok(geju.some(g => g.name === '飞鸟跌穴'));
});

test('三奇入墓：天盘乙落坤二宫', () => {
    const geju = jd.detectGeju(basePan({ tianPan: { '2': '乙' } }));
    assert.ok(geju.some(g => g.name === '三奇入墓' && g.gong === '2'));
});

test('九星伏吟：九星各归本位', () => {
    const benwei = { '1': '天蓬', '2': '天芮', '3': '天冲', '4': '天辅', '6': '天心', '7': '天柱', '8': '天任', '9': '天英' };
    const geju = jd.detectGeju(basePan({ jiuXing: benwei }));
    assert.ok(geju.some(g => g.name === '九星伏吟'));
});

/* ---------- 宫位级断局 ---------- */

test('门迫：门克宫记为门迫', () => {
    // 坎一宫(水)，死门(土) → 土克水 = 门迫
    const a = jd.analyzeGongDeep('1', basePan({ baMen: { '1': '死门' } }));
    assert.equal(a.menPo, true);
    assert.match(a.explain, /门迫/);
});

test('空亡令吉凶力量减半', () => {
    // 开门(金)入坎水(金生水,门生宫)+ 值符(吉神)：本应有正分
    const normal = jd.analyzeGongDeep('1', basePan({ baMen: { '1': '开门' }, baShen: { '1': '值符' } }));
    const empty = jd.analyzeGongDeep('1', basePan({ baMen: { '1': '开门' }, baShen: { '1': '值符' }, kongWangGong: ['1'] }));
    assert.ok(normal.score > 0);
    assert.equal(empty.score, normal.score * 0.5);
    assert.equal(empty.kongWang, true);
    assert.match(empty.explain, /空亡/);
});

test('驿马临宫标注', () => {
    const a = jd.analyzeGongDeep('3', basePan({ maStar: { zhi: '寅', gong: '3' } }));
    assert.equal(a.yiMa, true);
    assert.match(a.explain, /驿马/);
});

/* ---------- 整盘快照（端到端经 calculate） ---------- */

test('凶门得宫生助不加分，受宫克则凶势减', () => {
    const men = (g, name) => jd.analyzeGongDeep(g, basePan({ baMen: { [g]: name } })).score;
    assert.ok(men('2', '死门') < men('3', '死门')); // 坤土比和更凶；震木克死门土，凶势减
    assert.ok(men('8', '生门') > men('3', '生门')); // 吉门相反
});

test('天遁：生门合丙奇加地盘丁', () => {
    const geju = jd.detectGeju(basePan({ baMen: { '4': '生门' }, tianPan: { '4': '丙' }, diPan: { '4': '丁' } }));
    assert.ok(geju.some(g => g.name === '天遁' && g.gong === '4'));
});

/* ---------- 整盘不变式：全年每个时辰、每类事 ---------- */

test('任意时辰、任意事类都给出完整且自洽的解盘', () => {
    const levels = ['da_ji', 'xiao_ji', 'ping', 'xiao_xiong', 'da_xiong'];
    for (let i = 0; i < 4380; i++) {
        const purpose = qimen.PURPOSES[i % qimen.PURPOSES.length];
        const pan = qimen.calculate(new Date(2026, 0, 1, 2 * i, 30), { purpose, juMethod: qimen.JU_METHODS[i % 3], jiMethod: qimen.JI_METHODS[i % 2] });
        const { analysis, jiuGongAnalysis } = pan;
        const at = `${pan.basicInfo.date} ${purpose}`;

        assert.ok(levels.includes(analysis.overallJiXiong), at);
        assert.ok(Number.isFinite(analysis.score), at);
        for (const role of analysis.roles) assert.ok(role.gong && role.gong !== '5', `${at} ${role.label}`);
        // 吉方必为三吉门，且不空不迫
        for (const g of analysis.goodGongs) {
            const a = jiuGongAnalysis[g];
            assert.ok(['休门', '生门', '开门'].includes(a.men) && !a.kongWang && !a.menPo, at);
        }
        // 值符神随值符落宫，值使门在值使落宫
        assert.equal(pan.baShen[pan.zhiFuGong], '值符', at);
        assert.equal(pan.baMen[pan.zhiShiGong], pan.zhiShiMen, at);
        // 星、门、神各八，互不重复
        for (const table of [pan.jiuXing, pan.baMen, pan.baShen]) {
            assert.equal(new Set(Object.values(table).filter(Boolean)).size, 8, at);
        }
    }
});
