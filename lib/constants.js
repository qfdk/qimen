/**
 * 奇门遁甲常量：九宫、九星、八门、八神、干支的唯一定义处
 */

'use strict';

const TIAN_GAN = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
const DI_ZHI = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];

// 三奇六仪排布顺序
const SAN_QI_LIU_YI = ['戊', '己', '庚', '辛', '壬', '癸', '丁', '丙', '乙'];

// 旬首 → 所遁六仪
const XUN_SHOU_YI = {
    '甲子': '戊', '甲戌': '己', '甲申': '庚',
    '甲午': '辛', '甲辰': '壬', '甲寅': '癸'
};

// 外八宫顺时针次序（不含中五）
const LUO_SHU_ORDER = ['1', '8', '3', '4', '9', '2', '7', '6'];

const DUI_GONG = { '1': '9', '9': '1', '2': '8', '8': '2', '3': '7', '7': '3', '4': '6', '6': '4' };

const ZHI_GONG = {
    '子': '1', '丑': '8', '寅': '8', '卯': '3', '辰': '4', '巳': '4',
    '午': '9', '未': '2', '申': '2', '酉': '7', '戌': '6', '亥': '6'
};

const GAN_WUXING = {
    '甲': 'mu', '乙': 'mu', '丙': 'huo', '丁': 'huo', '戊': 'tu',
    '己': 'tu', '庚': 'jin', '辛': 'jin', '壬': 'shui', '癸': 'shui'
};

const ZHI_WUXING = {
    '子': 'shui', '丑': 'tu', '寅': 'mu', '卯': 'mu', '辰': 'tu', '巳': 'huo',
    '午': 'huo', '未': 'tu', '申': 'jin', '酉': 'jin', '戌': 'tu', '亥': 'shui'
};

const WUXING_CN = { mu: '木', huo: '火', tu: '土', jin: '金', shui: '水' };

const JIU_GONG = {
    '1': { name: '坎', cn: '一', direction: '正北', element: 'shui', yi: '事业、财源、流动、隐秘' },
    '2': { name: '坤', cn: '二', direction: '西南', element: 'tu', yi: '婚姻、母亲、田宅、众人' },
    '3': { name: '震', cn: '三', direction: '正东', element: 'mu', yi: '创业、行动、长男、惊扰' },
    '4': { name: '巽', cn: '四', direction: '东南', element: 'mu', yi: '文书、女子、风评、出行' },
    '5': { name: '中', cn: '五', direction: '中宫', element: 'tu', yi: '枢纽、核心' },
    '6': { name: '乾', cn: '六', direction: '西北', element: 'jin', yi: '父亲、权威、官贵、远行' },
    '7': { name: '兑', cn: '七', direction: '正西', element: 'jin', yi: '口舌、沟通、少女、毁折' },
    '8': { name: '艮', cn: '八', direction: '东北', element: 'tu', yi: '阻隔、变化、少男、田产' },
    '9': { name: '离', cn: '九', direction: '正南', element: 'huo', yi: '名声、文书、眼目、光明' }
};

/**
 * 九星。level 依《烟波钓叟歌》：辅冲任禽心为吉，蓬芮大凶，英柱小凶。
 * alias 为北斗九星名。
 */
const JIU_XING = {
    '天蓬': { gong: '1', alias: '贪狼', element: 'shui', level: 'da_xiong', feature: '主胆大冒险、暗中谋划，亦主破耗盗失' },
    '天芮': { gong: '2', alias: '巨门', element: 'tu', level: 'da_xiong', feature: '主疾病、问题，亦主求学' },
    '天冲': { gong: '3', alias: '禄存', element: 'mu', level: 'ji', feature: '主行动、冲劲、快速' },
    '天辅': { gong: '4', alias: '文曲', element: 'mu', level: 'ji', feature: '主文教、师长、扶助' },
    '天禽': { gong: '5', alias: '廉贞', element: 'tu', level: 'ji', feature: '主中正、统筹、百事皆宜' },
    '天心': { gong: '6', alias: '武曲', element: 'jin', level: 'ji', feature: '主医药、谋略、领导' },
    '天柱': { gong: '7', alias: '破军', element: 'jin', level: 'xiao_xiong', feature: '主口舌、破坏，宜固守' },
    '天任': { gong: '8', alias: '左辅', element: 'tu', level: 'ji', feature: '主稳重、担当、田产' },
    '天英': { gong: '9', alias: '右弼', element: 'huo', level: 'xiao_xiong', feature: '主声名、急躁，亦主血光' },
    // 天禽寄坤二宫则与天芮同行，寄艮八宫则与天任同行
    '禽芮': { gong: '2', alias: '巨门、廉贞', element: 'tu', level: 'ping', feature: '天禽与天芮同宫，中正之力与疾患问题并见' },
    '禽任': { gong: '8', alias: '左辅、廉贞', element: 'tu', level: 'ji', feature: '天禽与天任同宫，中正而稳重，可担当' }
};

const BA_MEN = {
    '休门': { gong: '1', element: 'shui', type: 'ji', feature: '主休养、人和，宜谒贵、会亲、调解' },
    '生门': { gong: '8', element: 'tu', type: 'ji', feature: '主生发、利润，宜求财、营造' },
    '伤门': { gong: '3', element: 'mu', type: 'xiong', feature: '主损伤、争竞，宜索债、捕猎' },
    '杜门': { gong: '4', element: 'mu', type: 'xiong', feature: '主闭塞、隐藏，宜保密、防守' },
    '景门': { gong: '9', element: 'huo', type: 'ping', feature: '主文书、考试、宣传，宜献策' },
    '死门': { gong: '2', element: 'tu', type: 'xiong', feature: '主停滞、终结，宜吊丧、了结旧事' },
    '惊门': { gong: '7', element: 'jin', type: 'xiong', feature: '主惊恐、口舌，宜诉讼、辩论' },
    '开门': { gong: '6', element: 'jin', type: 'ji', feature: '主开创、公事，宜开业、求职、远行' }
};

const BA_SHEN = {
    '值符': { element: 'mu', type: 'ji', feature: '主贵人、领导、庇护' },
    '腾蛇': { element: 'huo', type: 'xiong', feature: '主虚惊、怪异、反复' },
    '太阴': { element: 'jin', type: 'ji', feature: '主暗助、筹划、隐私' },
    '六合': { element: 'mu', type: 'ji', feature: '主和合、中介、合作' },
    '白虎': { element: 'jin', type: 'xiong', feature: '主争斗、压力、伤病' },
    '玄武': { element: 'shui', type: 'xiong', feature: '主暗昧、欺瞒、盗失' },
    '九地': { element: 'tu', type: 'ji', feature: '主稳固、长久、收藏' },
    '九天': { element: 'jin', type: 'ji', feature: '主高远、张扬、远行' }
};

module.exports = {
    TIAN_GAN, DI_ZHI, SAN_QI_LIU_YI, XUN_SHOU_YI, LUO_SHU_ORDER, DUI_GONG, ZHI_GONG,
    GAN_WUXING, ZHI_WUXING, WUXING_CN, JIU_GONG, JIU_XING, BA_MEN, BA_SHEN
};
