'use strict';

// 用一个假的外部断局模块，核对解盘只发给输对密码的人
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'qimen-pro-'));
fs.writeFileSync(path.join(dir, 'index.js'), `module.exports = () => ({ PURPOSES: ['综合', '财运'], analyze() {
    return { overallJiXiong: 'da_ji', overallJiXiongText: '大吉', summary: '机密总断', suggestions: ['机密建议'],
        steps: [{ title: '第一步', lines: [{ text: '机密结论', basis: '机密依据' }] }], timing: ['机密应期'],
        roles: [{ key: 'yong', label: '机密用神', gong: '1', gongName: '坎', direction: '正北', jiXiong: 'ping', jiXiongText: '平' }],
        gongs: { 1: { jiXiong: 'ping', jiXiongText: '平', factors: [{ text: '机密判断', score: 0 }], explain: '机密判断' } } };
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

const PAGE = '/custom?date=2026-06-09&time=10%3A00';
const page = async (cookie = '') => (await fetch(base + PAGE, { headers: { cookie } })).text();
const api = async (cookie = '') => (await fetch(`${base}/api/qimen?date=2026-06-09&time=10:00`, { headers: { cookie } })).text();
const enter = body => fetch(`${base}/pro`, { method: 'POST', redirect: 'manual', body: new URLSearchParams({ back: PAGE, ...body }) });
const cookieOf = res => (res.headers.get('set-cookie') || '').split(';')[0];

test('没设密码：解盘谁也看不到，也不显示入口', async () => {
    const html = await page();
    assert.ok(html.includes('复制盘面给 AI') && !html.includes('机密') && !html.includes('专业模式'));
    assert.equal((await enter({ password: '' })).status, 404);
});

test('访客的页面、接口只有排盘，与没接断局模块时一样，伪造的 cookie 也不行', async () => {
    setPassword(PASSWORD);
    for (const cookie of ['', 'qmpro=1', `qmpro=${'0'.repeat(64)}`]) {
        const [html, json] = [await page(cookie), await api(cookie)];
        assert.ok(html.includes('复制盘面给 AI') && html.includes('专业模式'));
        assert.equal(JSON.parse(json).analysis, null);
        assert.ok(!/机密/.test(html + json), '泄露了解盘');
        assert.ok(!html.includes('<b>用</b>'));
    }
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
    // 带解盘的页面不得被中间缓存留给别人
    assert.match((await fetch(base + PAGE, { headers: { cookie } })).headers.get('cache-control'), /private/);

    assert.match((await enter({ leave: '1' })).headers.get('set-cookie'), /qmpro=;/);
    setPassword('换了');
    assert.ok(!(await page(cookie)).includes('机密'));
    setPassword(PASSWORD);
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
