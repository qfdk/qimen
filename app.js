const express = require('express');
const path = require('path');

const qimen = require('./lib/qimen');
const constants = require('./lib/constants');
const {resolveUserDate} = require('./lib/localtime');
const {plainView} = require('./lib/jieduan');
const {isPro, handlePro, hasPassword} = require('./lib/pro');

const app = express();
// 参数都是平铺的，用内置 querystring 解析即可，不走 qs 的嵌套语法；须在第一个 app.use 之前设置
app.set('query parser', 'simple');

// view engine setup
app.set('views', path.join(__dirname, 'views'));
app.set('view engine', 'html');
app.engine('html', require('ejs').renderFile);
// public files
app.use(express.static(path.join(__dirname, 'public')));
app.disable('view cache');

const DATE_RE = /^(\d{4})-\d{2}-\d{2}$/;
const YEAR_RE = /^(1[89]|20)\d{2}$/;
const TIME_RE = /^\d{2}:\d{2}(:\d{2})?$/;
// 公历 1582 年改历，之前的日期换算口径不一，不支持
const MIN_YEAR = 1600;

/**
 * 校验请求参数并排盘；参数有误时抛出带 status 的错误
 */
function panFromRequest(req) {
    const {date: dateStr, time: timeStr, method = '时家', purpose = '综合', kind = (qimen.KINDS[purpose] || [''])[0], ju: juMethod = qimen.JU_METHODS[0], ji: jiMethod = qimen.JI_METHODS[0], an: anMethod = qimen.AN_METHODS[0], birth = '', other = '', seat = '', nobirth = '', proxy = ''} = req.query;
    const reject = (message) => {
        throw Object.assign(new Error(message), {status: 400});
    };

    if (method !== '时家') reject('目前只支持时家奇门');
    if (!qimen.PURPOSES.includes(purpose)) reject('不支持的所问之事');
    if (!(qimen.KINDS[purpose] || ['']).includes(kind)) reject('不支持的细分');
    if (!qimen.JU_METHODS.includes(juMethod)) reject('不支持的定局方法');
    if (!qimen.JI_METHODS.includes(jiMethod)) reject('不支持的寄宫方法');
    if (!qimen.AN_METHODS.includes(anMethod)) reject('不支持的暗干排法');
    if (seat && !qimen.SEATS.includes(seat)) reject('不支持的方位');
    if (![nobirth, proxy].every(v => ['', '1'].includes(v))) reject('无效的参数');
    if (proxy && !qimen.canProxy({purpose, kind})) reject('这类事不分替谁问');
    const [birthYear, otherYear] = [birth, other].map(year => {
        if (year === '') return undefined;
        if (!YEAR_RE.test(year)) reject('无效的出生年');
        return Number(year);
    });

    let date;
    if (dateStr || timeStr) {
        const m = DATE_RE.exec(dateStr);
        date = m && Number(m[1]) >= MIN_YEAR && TIME_RE.test(timeStr) ? new Date(`${dateStr}T${timeStr}`) : null;
        // 2 月 30 日之类会被 Date 顺延成别的日子，一并拦下
        if (!date || Number.isNaN(date.getTime()) || date.getDate() !== Number(dateStr.slice(8))) reject('无效的日期时间');
    } else {
        date = resolveUserDate(req.headers.cookie);
    }
    if ([birthYear, otherYear].some(year => year > date.getFullYear())) reject('出生年不能晚于起局的年份');
    const pan = qimen.calculate(date, {purpose, kind, juMethod, jiMethod, anMethod, proxy: proxy === '1', birthYear, otherYear, seat});
    const pro = isPro(req);
    const view = pro ? pan : plainView(pan);
    // 先有出生年，才知道哪一宫是当事的人；缺了就只给盘，不给结论。没接断局模块时本来就只排盘
    const need = view.analysis ? qimen.needBirth(pan, nobirth === '1') : '';
    return {date, pro, nobirth: nobirth === '1' && !birthYear, pan: {...(need ? plainView(pan) : view), ...(need && {analysis: null}), needBirth: need}};
}

/**
 * 以当前盘为基础生成链接，只改动给定的条件
 */
function linkBuilder(date, pan, nobirth) {
    const pad = (n) => String(n).padStart(2, '0');
    const {purpose, kind, proxy} = pan.basicInfo;
    // now 为真时不带时间，回到此刻起局
    return ({now = false, shiftHours = 0, ...changes} = {}) => {
        const d = new Date(date.getTime());
        d.setHours(d.getHours() + shiftHours);
        // 换了所问之事，细分就不再适用
        const to = {purpose, ...(kind && !changes.purpose && {kind}), ...changes};
        // 替人问时填的是当事人的出生年，只能跟着“替别人问”走
        const stays = !proxy || qimen.canProxy(to);
        // 换了事，或第二个人换了身份，就不是同一个人了
        const sameOther = to.purpose === purpose && qimen.otherName(to) === qimen.otherName({purpose, kind});
        const query = new URLSearchParams({
            ...(!now && {
                date: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`,
                time: `${pad(d.getHours())}:${pad(d.getMinutes())}`
            }),
            purpose,
            ...(to.kind && {kind: to.kind}),
            ju: pan.basicInfo.juMethod,
            ji: pan.basicInfo.jiMethod,
            an: pan.basicInfo.anMethod,
            ...(proxy && stays && {proxy: 1}),
            ...(pan.nianMing.self && stays && {birth: pan.nianMing.self.year}),
            ...(pan.nianMing.other && sameOther && {other: pan.nianMing.other.year}),
            ...(pan.seat && {seat: pan.seat}),
            ...(nobirth && {nobirth: 1}),
            ...changes
        });
        // 改成空的就是去掉
        for (const [key, value] of [...query]) if (!value) query.delete(key);
        return `${now ? '/' : '/custom'}?${query}`;
    };
}

// 首页实时排盘；/custom 按参数排盘
app.get(['/', '/custom'], (req, res) => {
    try {
        const {date, pan, pro, nobirth} = panFromRequest(req);
        res.set('Cache-Control', 'private, no-cache');
        res.render('index', {
            qimen: pan,
            constants,
            purposes: qimen.PURPOSES,
            kinds: qimen.KINDS[pan.basicInfo.purpose] || [],
            seats: qimen.SEATS,
            juMethods: qimen.JU_METHODS,
            jiMethods: qimen.JI_METHODS,
            anMethods: qimen.AN_METHODS,
            link: linkBuilder(date, pan, nobirth),
            nobirth,
            canProxy: qimen.canProxy(pan.basicInfo),
            canSit: qimen.takesSeat(pan.basicInfo),
            selfName: qimen.selfName(pan.basicInfo),
            otherName: qimen.otherName(pan.basicInfo),
            isRealtime: req.path === '/',
            pro,
            canPro: hasPassword()
        });
    } catch (error) {
        if (error.status === 400) return res.status(400).type('text').send(error.message);
        console.error('排盘错误:', error);
        res.status(500).send('排盘错误');
    }
});

// 专业模式：输密码进入或退出
app.post('/pro', express.urlencoded({extended: false, limit: '4kb'}), handlePro);

// API接口 - 获取奇门排盘数据
app.get('/api/qimen', (req, res) => {
    try {
        const {pan} = panFromRequest(req);
        res.set('Cache-Control', 'private, no-cache').json(pan);
    } catch (error) {
        if (error.status === 400) return res.status(400).json({error: error.message});
        console.error('API排盘错误:', error);
        res.status(500).json({error: '排盘错误'});
    }
});

// 启动服务器（被 require 时只导出 app，供测试挂载）
if (require.main === module) {
    const port = process.env.PORT || 3000;
    app.listen(port, () => {
        console.log(`奇门遁甲排盘系统正在运行，请访问 http://localhost:${port}`);
    });
}

module.exports = app;
