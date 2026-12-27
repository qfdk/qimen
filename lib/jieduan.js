/**
 * 盘面注释：逐宫写明星、门、神、干的通行含义与生克，识别全盘格局。
 * 只注释，不下结论；结论交给 AI，或由外部断局模块给出。
 */

'use strict';

const path = require('node:path');
const constants = require('./constants');
const { lookupKeYing } = require('./keying');

const {
    JIU_GONG, JIU_XING, BA_MEN, BA_SHEN, LUO_SHU_ORDER, DUI_GONG,
    GAN_WUXING, ZHI_WUXING, TIAN_GAN
} = constants;

/* ============ 五行 ============ */

const SHENG = { mu: 'huo', huo: 'tu', tu: 'jin', jin: 'shui', shui: 'mu' };
const KE = { mu: 'tu', tu: 'shui', shui: 'huo', huo: 'jin', jin: 'mu' };

const sheng = (a, b) => !!a && SHENG[a] === b;
const ke = (a, b) => !!a && KE[a] === b;

/**
 * 以 a 为主体描述 a 与 b 的关系
 * @returns {'比和'|'生出'|'生入'|'克出'|'克入'|''}
 */
function relation(a, b) {
    if (!a || !b) return '';
    if (a === b) return '比和';
    if (sheng(a, b)) return '生出';
    if (sheng(b, a)) return '生入';
    return ke(a, b) ? '克出' : '克入';
}

/**
 * 九星月令旺衰，依《烟波钓叟歌》：我生之月为旺，同我为相，我克为休，克我为囚，生我为废
 */
const XING_WANG_SHUAI = { '生出': '旺', '比和': '相', '克出': '休', '克入': '囚', '生入': '废' };

/* ============ 干与宫 ============ */

// 六仪击刑：天盘六仪加临与旬首地支相刑之宫（《烟波钓叟歌》）
const JI_XING_GONG = { '戊': '3', '己': '2', '庚': '8', '辛': '9', '壬': '4', '癸': '4' };
// 三奇入墓：乙临坤（未）、乾（戌），丙临乾（戌），丁临艮（丑）
const RU_MU_GONG = { '乙': ['2', '6'], '丙': ['6'], '丁': ['8'] };
// 三奇得使：乙逢犬马、丙逢鼠猴、丁逢龙虎
const DE_SHI = new Set(['乙己', '乙辛', '丙戊', '丙庚', '丁壬', '丁癸']);
// 时干入墓
const SHI_MU = new Set(['戊戌', '壬辰', '丙戌', '癸未', '丁丑', '己丑']);

/** 宫中天盘干：天禽所在宫另有随行的中五之干 */
function tianGansOf(pan, g) {
    const gans = pan.tianPan[g] ? [pan.tianPan[g]] : [];
    if (pan.tianPanJi && pan.tianPanJi.gong === g) gans.push(pan.tianPanJi.gan);
    return gans;
}

/** 某干在天盘的落宫（中五之干取其寄行之宫） */
function gongOfGan(pan, gan) {
    return LUO_SHU_ORDER.find(g => tianGansOf(pan, g).includes(gan)) || '';
}

/* ============ 逐宫 ============ */

/** 门与宫：吉门喜得助，凶门得助则凶势更盛、受制则凶势减 */
function describeMenGong(men, rel) {
    const type = BA_MEN[men].type;
    if (rel === '克出') return type === 'xiong' ? `${men}克宫为门迫，凶门更凶` : `${men}克宫为门迫，好事难成`;
    if (rel === '克入') return type === 'xiong' ? '宫克门，凶门受制，凶势减轻' : '宫克门，门受制，力量打折';
    if (rel === '生出') return '门生宫，门力外泄';
    return `${rel === '比和' ? '门宫比和' : '宫生门'}，${{ ji: '吉门得力', xiong: '凶门得势' }[type] || '门得力'}`;
}

/** 星与月令 */
function describeXing(xing, monthZhi) {
    const info = JIU_XING[xing];
    const state = monthZhi ? XING_WANG_SHUAI[relation(info.element, ZHI_WUXING[monthZhi])] : '';
    const nature = info.level === 'ji' ? '吉星' : info.level === 'ping' ? '吉凶参半' : '凶星';
    return [`${xing}为${nature}${state ? `，当月${state}` : ''}，${info.feature}`, state];
}

/**
 * 分析单宫
 * @param {String} g 宫位 '1'..'9'
 * @param {Object} pan 盘
 */
function analyzeGongDeep(g, pan) {
    const gong = JIU_GONG[g];
    const xing = pan.jiuXing[g] || '';
    const men = pan.baMen[g] || '';
    const shen = pan.baShen[g] || '';
    const tianGans = tianGansOf(pan, g);
    const diGan = pan.diPan[g] || '';
    const kongWang = pan.kongWangGong.includes(g);
    const yiMa = pan.maStar.gong === g;

    const base = {
        gongNumber: g,
        gongName: gong.name,
        direction: gong.direction,
        element: gong.element,
        xing,
        xingAlias: xing ? JIU_XING[xing].alias : '',
        men,
        shen,
        tianGan: pan.tianPan[g] || '',
        jiGan: tianGans[1] || '',
        diGan,
        anGan: pan.anGan[g] || '',
        kongWang,
        yiMa
    };

    if (g === '5') {
        return Object.assign(base, {
            xingState: '', menGongRel: '', menPo: false, jiXing: false, ruMu: false,
            keYing: null, factors: [], jiXiong: 'ping', jiXiongText: `寄${JIU_GONG[pan.jiGong].name}`,
            explain: `中五宫不布星、门、神，地盘${diGan}寄${JIU_GONG[pan.jiGong].name}${JIU_GONG[pan.jiGong].cn}宫，天盘${base.tianGan}随天禽寄行，不单独论吉凶。`
        });
    }

    const factors = [];
    const add = text => factors.push({ text });

    let menGongRel = '';
    if (men) {
        add(`${men}${BA_MEN[men].feature}`);
        menGongRel = relation(BA_MEN[men].element, gong.element);
        add(describeMenGong(men, menGongRel));
    }
    let xingState = '';
    if (xing) {
        const monthZhi = (pan.siZhu.month || '').charAt(1);
        const [text, state] = describeXing(xing, monthZhi);
        xingState = state;
        add(text);
    }
    if (shen) add(`${shen}${BA_SHEN[shen].feature}`);

    const keYings = tianGans.map(gan => lookupKeYing(gan, diGan)).filter(Boolean);
    for (const k of keYings) {
        add(`天盘${k.tianGan}加地盘${k.diGan}为「${k.name}」，${k.explain}`);
    }
    const xingGan = tianGans.find(gan => JI_XING_GONG[gan] === g);
    if (xingGan) add(`${xingGan}在${gong.name}宫为六仪击刑，主伤损、急躁生变`);
    const muGan = tianGans.find(gan => (RU_MU_GONG[gan] || []).includes(g));
    if (muGan) add(`${muGan}奇在${gong.name}宫入墓，有力难施`);

    const notes = factors.map(f => f.text);
    if (kongWang) notes.push('本宫空亡，吉凶都减半，事情暂时落空');
    if (yiMa) notes.push('驿马临宫，主变动、出行、来得快');

    return Object.assign(base, {
        xingState,
        menGongRel,
        menPo: menGongRel === '克出',
        jiXing: !!xingGan,
        ruMu: !!muGan,
        keYing: keYings[0] || null,
        factors,
        explain: `${gong.name}宫主${gong.yi}。${notes.join('；')}。`
    });
}

/* ============ 格局 ============ */

// 值得单独提示的十干克应；其余只在逐宫中列出
const FAMOUS_KEYING = new Set([
    '青龙返首', '飞鸟跌穴', '荧入太白', '太白入荧', '青龙逃走', '白虎猖狂',
    '朱雀投江', '螣蛇夭矫', '反吟大格', '官府刑格', '天网四张'
]);

const JI_MEN = ['休门', '生门', '开门'];

// 诸遁：取《奇门宝鉴》《遁甲演义》《统宗》说法一致者；神遁、鬼遁诸书不一，不列
const DUN = [
    { name: '天遁', men: ['生门'], tian: '丙', di: '丁', use: '百事皆宜，利谋划进取' },
    { name: '地遁', men: ['开门'], tian: '乙', di: '己', use: '宜安营、置业、隐藏' },
    { name: '人遁', men: ['休门'], tian: '丁', shen: '太阴', use: '宜求贤、和谈、密谋' },
    { name: '风遁', men: JI_MEN, tian: '乙', gong: '4', use: '宜宣传、传播、出行' },
    { name: '云遁', men: JI_MEN, tian: '乙', di: '辛', use: '宜求援、筹备' },
    { name: '龙遁', men: ['休门'], tian: '乙', gong: '1', use: '宜水路、水事' },
    { name: '虎遁', men: ['休门'], tian: '乙', di: '辛', gong: '8', use: '宜据守、招抚' }
];

/**
 * @returns {Array<{name, jiXiong, gong?, explain}>}
 */
function detectGeju(pan) {
    const geju = [];
    const add = (name, jiXiong, explain, gong) => geju.push(gong ? { name, jiXiong, gong, explain } : { name, jiXiong, explain });
    const dayGan = (pan.siZhu.day || '').charAt(0);
    const timeGan = (pan.siZhu.time || '').charAt(0);

    // 时辰格局
    const gap = TIAN_GAN.indexOf(timeGan) - TIAN_GAN.indexOf(dayGan);
    if (ke(GAN_WUXING[timeGan], GAN_WUXING[dayGan]) && gap % 2 === 0) {
        add('五不遇时', 'xiong', `时干${timeGan}克日干${dayGan}，这个时辰办事多阻，能改时辰就改`);
    }
    if (SHI_MU.has(pan.siZhu.time)) add('时干入墓', 'xiong', `${pan.siZhu.time}时时干入墓，所问之事暂难施展`);

    const all = test => LUO_SHU_ORDER.every(test);
    const benGong = (table, name) => (table[name] || {}).gong;
    if (all(g => benGong(JIU_XING, pan.jiuXing[g]) === g)) add('九星伏吟', 'ping', '九星各在本位，好事坏事都来得慢，要等');
    if (all(g => benGong(JIU_XING, pan.jiuXing[g]) === DUI_GONG[g])) add('九星反吟', 'ping', '九星尽到对宫，来得快，也容易反复');
    if (all(g => benGong(BA_MEN, pan.baMen[g]) === g)) add('八门伏吟', 'ping', '八门各在本位，人事不动，需要等待');
    if (all(g => benGong(BA_MEN, pan.baMen[g]) === DUI_GONG[g])) add('八门反吟', 'ping', '八门尽到对宫，人事多变，容易中途变卦');

    // 玉女守门以值使真实落宫的地盘丁论，值使落中五时不计
    if (pan.zhiShiGongRaw && pan.zhiShiGongRaw !== '5' && pan.diPan[pan.zhiShiGongRaw] === '丁') {
        add('玉女守门', 'ji', `值使${pan.zhiShiMen}加地盘丁，利宴会、和合、私下商谈`, pan.zhiShiGongRaw);
    }

    for (const g of LUO_SHU_ORDER) {
        const name = JIU_GONG[g].name;
        const di = pan.diPan[g];
        const men = pan.baMen[g];
        for (const tian of tianGansOf(pan, g)) {
            const pair = `${name}宫天盘${tian}加地盘${di}`;
            const keYing = lookupKeYing(tian, di);
            if (keYing && FAMOUS_KEYING.has(keYing.name)) add(keYing.name, keYing.jiXiong, `${pair}，${keYing.explain}`, g);
            if (DE_SHI.has(tian + di)) add('三奇得使', 'ji', `${pair}，得人相助，利于用事`, g);
            if (JI_XING_GONG[tian] === g) {
                const heavy = g === pan.zhiFuGong && tian === pan.xunShou;
                add('六仪击刑', 'xiong', `天盘${tian}临${name}宫，主伤损、争执${heavy ? '；值符自身受刑，尤其不宜妄动' : ''}`, g);
            }
            if ((RU_MU_GONG[tian] || []).includes(g)) add('三奇入墓', 'xiong', `${tian}奇临${name}宫入墓，吉事也难发力`, g);
            if (tian === '庚' && di && di === dayGan) add('伏干格', 'xiong', `${pair}（日干），对己方不利，防外来压力`, g);
            if (di === '庚' && tian === dayGan) add('飞干格', 'xiong', `${pair}，日干加庚，主动出击两败俱伤`, g);

            for (const d of DUN) {
                if (d.tian === tian && d.men.includes(men) && (!d.di || d.di === di)
                    && (!d.shen || d.shen === pan.baShen[g]) && (!d.gong || d.gong === g)) {
                    add(d.name, 'ji', `${name}宫${men}合${tian}奇，${d.use}`, g);
                }
            }
        }
    }
    return geju;
}

/* ============ 入口 ============ */

const PURPOSES = ['综合', '事业', '财运', '婚姻', '健康', '学业', '出行', '失物', '寻人', '官司'];

// 本项目只排盘，不断事。可用 QIMEN_CORE 指定外部断局模块的目录；指定了却加载不到时直接报错
const engine = process.env.QIMEN_CORE
    ? require(path.resolve(process.env.QIMEN_CORE))({ constants, relation, gongOfGan, JI_MEN })
    : { PURPOSES, analyze: () => null };

/**
 * @param {Object} pan 排好的盘
 * @returns {{ jiuGongAnalysis, geju, analysis }} 没有外部断局模块时 analysis 为 null
 */
function jieduan(pan) {
    const jiuGongAnalysis = {};
    for (const g of Object.keys(JIU_GONG)) jiuGongAnalysis[g] = analyzeGongDeep(g, pan);
    const geju = detectGeju(pan);
    const analysis = engine.analyze(pan, jiuGongAnalysis, geju);
    if (analysis) {
        // 外部模块的逐宫判断并入各宫
        for (const [g, detail] of Object.entries(analysis.gongs || {})) Object.assign(jiuGongAnalysis[g], detail);
        delete analysis.gongs;
    }
    return { jiuGongAnalysis, geju, analysis };
}

/** 给访客看的盘：外部断局模块若备有不带依据的一份（plain），只给那一份；没有就只排盘 */
function plainView(pan) {
    const jiuGongAnalysis = Object.fromEntries(Object.keys(JIU_GONG).map(g => [g, analyzeGongDeep(g, pan)]));
    return { ...pan, jiuGongAnalysis, analysis: (pan.analysis && pan.analysis.plain) || null };
}

module.exports = { jieduan, plainView, analyzeGongDeep, detectGeju, gongOfGan, relation, sheng, ke, PURPOSES: engine.PURPOSES };
