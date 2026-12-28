'use strict';

// 用一个假的外部断局模块，核对依据只发给输对密码的人
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'qimen-pro-'));
fs.writeFileSync(path.join(dir, 'index.js'), `module.exports = () => ({ PURPOSES: ['综合', '事业', '财运', '婚姻', '健康', '学业', '出行', '失物', '寻人', '官司'], analyze() {
    const plain = { overallJiXiong: 'da_ji', overallJiXiongText: '大吉', summary: '公开总断', suggestions: ['公开建议'],
        steps: [{ title: '公开标题', lines: [{ text: '公开结论' }] }], timing: ['公开应期'] };
    const full = { overallJiXiong: 'da_ji', overallJiXiongText: '大吉', summary: '机密总断', suggestions: ['机密建议'],
        steps: [{ title: '第一步', lines: [{ text: '机密结论', basis: '机密依据' }] }], timing: ['机密应期'],
        roles: [{ key: 'yong', label: '机密用神', gong: '1', gongName: '坎', direction: '正北', jiXiong: 'ping', jiXiongText: '平' }],
        gongs: { 1: { jiXiong: 'ping', jiXiongText: '平', factors: [{ text: '机密判断', score: 0 }], explain: '机密判断' } } };
    return process.env.TEST_NO_PLAIN ? full : Object.defineProperty(full, 'plain', { value: plain });
} });`);
process.env.QIMEN_CORE = dir;
delete process.env.QIMEN_PASSWORD;

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const app = require('../app');

const PASSWORD = '开门见山 & 7';
const setPassword = text => fs.writeFileSync(path.join(dir, 'password'), text + '\n');
let server;
let base;
before(async () => {
    server = app.listen(0);
    await new Promise(r => server.once('listening', r));
    base = `http://localhost:${server.address().port}`;
});
after(() => {
    server.close();
    fs.rmSync(dir, { recursive: true });
});

const PAGE = '/custom?date=2026-06-09&time=10%3A00&birth=1990';
const page = async (cookie = '') => (await fetch(base + PAGE, { headers: { cookie } })).text();
const api = async (cookie = '') => (await fetch(`${base}/api/qimen?date=2026-06-09&time=10:00&birth=1990`, { headers: { cookie } })).text();
const enter = body => fetch(`${base}/pro`, { method: 'POST', redirect: 'manual', body: new URLSearchParams({ back: PAGE, ...body }) });
const copyOf = text => {
    const context = {};
    vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../public/js/app.js'), 'utf8'), context);
    return context.buildCopyText(JSON.parse(text.match(/QIMEN_PAN_DATA = (.*);<\/script>/)[1]));
};
const cookieOf = res => (res.headers.get('set-cookie') || '').split(';')[0];

test('没设密码：依据谁也看不到，也不显示入口', async () => {
    const html = await page();
    assert.ok(html.includes('复制盘面给 AI') && !html.includes('机密') && !html.includes('专业模式'));
    assert.equal((await enter({ password: '' })).status, 404);
});

test('访客看得到结论，页面和接口都没有依据，伪造的 cookie 也不行', async () => {
    setPassword(PASSWORD);
    for (const cookie of ['', 'qmpro=1', `qmpro=${'0'.repeat(64)}`]) {
        const [html, json] = [await page(cookie), await api(cookie)];
        assert.ok(html.includes('复制盘面给 AI') && html.includes('专业模式'));
        for (const word of ['公开总断', '公开结论', '公开建议', '公开应期']) assert.ok(html.includes(word) && json.includes(word), word);
        assert.ok(!/机密/.test(html + json), '泄露了依据');
        assert.ok(!/<b>用<\/b>|看的是哪几宫|推演过程/.test(html));
        assert.equal(html.match(/id="copyPanBtn"/g).length, 1);
    }
});

test('断局模块没有备访客那一份时，访客只有排盘', async t => {
    process.env.TEST_NO_PLAIN = '1';
    t.after(() => delete process.env.TEST_NO_PLAIN);
    const [html, json] = [await page(), await api()];
    assert.equal(JSON.parse(json).analysis, null);
    assert.ok(!/机密/.test(html + json) && html.includes('<h1>全盘格局'));
});

test('输对密码才看得到，改密码后旧登录失效，也能退出', async () => {
    const wrong = await enter({ password: 'x' });
    assert.equal(wrong.headers.get('location'), `${PAGE}#pro-wrong`);
    assert.equal(wrong.headers.get('set-cookie'), null);

    const ok = await enter({ password: PASSWORD });
    assert.equal(ok.headers.get('location'), PAGE);
    assert.match(ok.headers.get('set-cookie'), /HttpOnly/i);
    const cookie = cookieOf(ok);
    assert.ok(!decodeURIComponent(cookie).includes(PASSWORD));
    const html = await page(cookie);
    for (const word of ['机密总断', '机密依据', '机密用神', '机密判断', '机密应期', '退出专业模式']) assert.ok(html.includes(word), word);
    assert.ok((await api(cookie)).includes('机密依据'));
    // 专业模式复制给 AI 的，和访客一字不差，推演不外带
    const copied = copyOf(html);
    assert.equal(copied, copyOf(await page()));
    assert.ok(copied.includes('【奇门遁甲排盘】') && !/机密|公开/.test(copied));
    // 带解盘的页面不得被中间缓存留给别人
    assert.match((await fetch(base + PAGE, { headers: { cookie } })).headers.get('cache-control'), /private/);

    assert.match((await enter({ leave: '1' })).headers.get('set-cookie'), /qmpro=;/);
    setPassword('换了');
    assert.ok(!(await page(cookie)).includes('机密'));
    setPassword(PASSWORD);
});

test('先填出生年再解盘：没填时只给盘，页面和接口都不给结论', async () => {
    const cookie = cookieOf(await enter({ password: PASSWORD }));
    const at = (route, params, headers = {}) => fetch(`${base}${route}?${new URLSearchParams({ date: '2026-06-09', time: '10:00', ...params })}`, { headers });
    const cases = [
        // 参数，该先填谁的
        [{}, '求测人'], [{ purpose: '财运', other: '1990' }, '求测人'], [{ birth: '1990' }, ''], [{ seat: '9' }, ''], [{ nobirth: '1' }, ''],
        // 问别人的事，坐位和起局的日子都代替不了
        [{ purpose: '健康' }, '病人'], [{ purpose: '健康', seat: '9', nobirth: '1' }, '病人'], [{ purpose: '健康', other: '1990' }, ''], [{ purpose: '健康', birth: '1990' }, ''],
        [{ purpose: '寻人', birth: '1990', seat: '9', nobirth: '1' }, '走失的人'], [{ purpose: '寻人', other: '1990' }, ''],
        [{ purpose: '事业', birth: '1990' }, ''], [{ purpose: '事业', proxy: '1', birth: '1990' }, ''],
        [{ purpose: '事业', proxy: '1', seat: '9', nobirth: '1', other: '1990' }, '当事人'],
        ...['综合', '财运', '婚姻', '出行', '失物', '官司'].flatMap(purpose => [
            [{ purpose, proxy: '1', birth: '1990' }, ''], [{ purpose, proxy: '1', seat: '9', nobirth: '1', other: '1990' }, '当事人']
        ]),
        [{ purpose: '学业', proxy: '1', birth: '1990' }, ''], [{ purpose: '学业', proxy: '1', seat: '9', nobirth: '1' }, '考生'],
        // 只劝人请律师，用不着出生年
        [{ purpose: '官司', kind: '被抓被查' }, ''], [{ purpose: '官司', kind: '被人起诉' }, '求测人']
    ];
    for (const [params, need] of cases) {
        for (const headers of [{}, { cookie }]) {
            const why = JSON.stringify([params, headers.cookie ? '专业' : '访客']);
            const html = await (await at('/custom', params, headers)).text();
            const json = await (await at('/api/qimen', params, headers)).json();
            assert.equal(html.match(/<a class="gong /g).length, 9, why);
            assert.ok(!/undefined|NaN|\[object/.test(html), why);
            assert.equal(json.needBirth, need, why);
            assert.equal(html.includes(`先填${need}的出生年，再解盘`), !!need, why);
            assert.equal(json.analysis === null, !!need, why);
            assert.equal(/(公开|机密)总断/.test(html), !need, why);
            if (need) assert.ok(!/怎么办|class="mark"/.test(html) && html.includes('>解盘</button>'), why);
            // 没有解盘也不能从逐宫详解里漏出判断
            if (!headers.cookie) assert.ok(!/机密/.test(html + JSON.stringify(json)), why);
        }
    }
    // 确实不知道的，有一条路可走，之后换时辰、换事类都记着
    const blank = await (await at('/custom', {})).text();
    const href = blank.match(/<a class="to-ask" href="([^"]+)"/)[1].replace(/&(amp|#38);/g, '&');
    const skipped = await (await fetch(new URL(href, base))).text();
    assert.ok(skipped.includes('公开总断'));
    const links = [...skipped.matchAll(/href="(\/[^"]*\?[^"]+)"/g)].map(m => new URL(m[1].replace(/&(amp|#38);/g, '&'), base));
    assert.ok(links.length > 5 && links.every(u => (u.searchParams.get('nobirth') === '1') !== (u.searchParams.get('proxy') === '1')));
    assert.match(skipped, /<dialog id="timeDialog"[\s\S]*name="nobirth" value="1"[\s\S]*<\/dialog>/);
    // 填上以后就不再带着
    assert.ok(!(await (await at('/custom', { birth: '1990', nobirth: '1' })).text()).includes('nobirth'));
    for (const purpose of ['健康', '寻人']) assert.ok(!(await (await at('/custom', { purpose })).text()).includes('不知道出生年'), purpose);
    assert.match(await (await at('/custom', { purpose: '寻人' })).text(), /先报警/);
    // 必须填的那一栏不能写“选填”
    const optional = async purpose => (await (await at('/custom', { purpose })).text()).match(/<input type="number" name="(\w+)"[^>]*placeholder="选填"/)[1];
    assert.deepEqual([await optional('财运'), await optional('健康'), await optional('寻人')], ['other', 'birth', 'birth']);
    assert.equal((await at('/custom', { nobirth: 'x' })).status, 400);
});

test('只跳回本站的盘', async () => {
    for (const back of ['//evil.example', 'https://evil.example', '/\\evil.example', '/api/qimen', '/custom?a#b']) {
        assert.equal((await enter({ password: PASSWORD, back })).headers.get('location'), '/', back);
    }
});

test('连续输错会暂停，暂停时输对也不放行', async () => {
    for (let i = 0; i < 25; i++) await enter({ password: `猜${i}` });
    const res = await enter({ password: PASSWORD });
    assert.match(res.headers.get('location'), /#pro-busy$/);
    assert.equal(res.headers.get('set-cookie'), null);
});
