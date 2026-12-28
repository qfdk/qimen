'use strict';

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const app = require('../app');
const qimen = require('../lib/qimen');

let server;
let base;
before(async () => {
    server = app.listen(0);
    await new Promise(r => server.once('listening', r));
    base = `http://localhost:${server.address().port}`;
});
after(() => server.close());

const get = (route, params) => fetch(`${base}${route}?${new URLSearchParams(params)}`);
const AT = { date: '2026-06-09', time: '10:00' };

test('每类事、各种定局与寄宫法的页面都能渲染', async () => {
    for (const purpose of qimen.PURPOSES) {
        for (const ju of qimen.JU_METHODS) {
            for (const ji of qimen.JI_METHODS) {
                const res = await get('/custom', { ...AT, purpose, ju, ji });
                const html = await res.text();
                assert.equal(res.status, 200);
                assert.ok(!/undefined|NaN|\[object/.test(html), purpose);
                assert.equal(html.match(/<a class="gong /g).length, 9);
                assert.equal(html.match(/id="copyPanBtn"/g).length, 1);
                assert.ok(html.includes('>复制盘面给 AI</button>') && !html.includes('<textarea') && !html.includes('推演过程'));
                assert.ok(html.includes(`ji=${encodeURIComponent(ji)}`), '换时辰的链接应保留寄宫法');
            }
        }
    }
});

test('手机上不能双指缩放，输入框字号够大，聚焦时也不会自己放大', async () => {
    const html = await (await get('/custom', AT)).text();
    assert.match(html, /<meta name="viewport" content="[^"]*maximum-scale=1, user-scalable=no/);
    const read = file => fs.readFileSync(path.join(__dirname, '../public', file), 'utf8');
    // iOS 不理会 viewport 的限制，要靠样式和脚本
    assert.match(read('css/style-new.css'), /html, dialog \{[^}]*touch-action: pan-x pan-y/);
    assert.match(read('css/style-new.css'), /input, select \{[^}]*font-size: 16px/);
    const handlers = {};
    const context = { document: { addEventListener: (type, fn) => { handlers[type] = fn; } } };
    vm.runInNewContext(read('js/app.js'), context);
    let stopped = 0;
    handlers.gesturestart({ preventDefault: () => { stopped += 1; } });
    assert.equal(stopped, 1);
});

test('无效参数返回 400，不返回残缺的盘', async () => {
    const bad = [
        { date: '2026-02-30', time: '10:00' }, { date: 'x', time: '10:00' }, { date: '2026-06-09' },
        { date: '1500-01-01', time: '10:00' }, { ...AT, method: '月家' },
        { ...AT, purpose: '<script>' }, { ...AT, ju: 'x' }, { ...AT, ji: 'x' }, { ...AT, an: 'x' }, { ...AT, birth: '19a0' }, { ...AT, other: '3000' }, { ...AT, seat: '5' }, { ...AT, seat: 'x' }
    ];
    for (const params of bad) {
        for (const route of ['/custom', '/api/qimen']) {
            const res = await get(route, params);
            assert.equal(res.status, 400, JSON.stringify(params));
            assert.ok(!(await res.text()).includes('<script>'));
        }
    }
});

test('复制给 AI 的文本完整：有盘、有年命，不带结论', () => {
    const context = {};
    vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../public/js/app.js'), 'utf8'), context);
    for (const purpose of qimen.PURPOSES) {
        const pan = qimen.calculate(new Date('2026-06-09T10:00:00'), { purpose, juMethod: '拆补', jiMethod: '坤二', birthYear: 1988 });
        const text = context.buildCopyText(pan);
        assert.ok(!/undefined|NaN|\[object/.test(text), text);
        assert.ok(text.includes('乙庚加壬'));
        assert.match(text, /求测人：1988 年生，年命戊辰，落.\d宫/);
        assert.ok(text.includes('AI看盘提示'));
        assert.ok(!/【解盘】|总断：/.test(text));
        assert.ok(!text.includes('先问清楚再断'));
        assert.ok(context.buildCopyText({ ...pan, nianMing: {} }).includes('先问清楚再断'));
    }
});

test('“此刻起局”保留所问之事与出生年，且不带时间', async () => {
    const html = await (await fetch(`${base}/custom?date=2026-06-09&time=10:00&purpose=${encodeURIComponent('婚姻')}&birth=1988&other=1990`)).text();
    const href = html.match(/<a href="([^"]+)"[^>]*>此刻起局/)[1].replace(/&(amp|#38);/g, '&');
    const url = new URL(href, base);
    assert.equal(url.pathname, '/');
    assert.equal(url.searchParams.has('date'), false);
    assert.deepEqual(['purpose', 'birth', 'other'].map(k => url.searchParams.get(k)), ['婚姻', '1988', '1990']);
    assert.equal((await fetch(url)).status, 200);
});

test('没有出生年可选坐位：盘上标人，链接保留；填了出生年就不看它', async () => {
    const marks = html => [...html.matchAll(/<b>人<\/b><\/span>/g)].length;
    const seated = await (await get('/custom', { ...AT, purpose: '事业', kind: '求职', seat: '9' })).text();
    assert.equal(marks(seated), 1);
    assert.match(seated, /<option value="9" selected>正南/);
    assert.ok(!seated.includes('才能看出盘中哪一宫是你'));
    const links = [...seated.matchAll(/href="(\/[^"]*\?[^"]+)"/g)].map(m => new URL(m[1].replace(/&(amp|#38);/g, '&'), base));
    assert.ok(links.length && links.every(u => u.searchParams.get('seat') === '9'));
    const at = o => qimen.calculate(new Date('2026-06-09T10:00:00'), { seat: '9', ...o });
    const both = await (await get('/custom', { ...AT, seat: '9', birth: '1988' })).text();
    assert.equal(marks(both), 1);
    assert.notEqual(at({ birthYear: 1988 }).nianMing.self.gong, '9');
    const sick = await (await get('/custom', { ...AT, purpose: '健康', seat: '9' })).text();
    assert.equal(marks(sick), 0);
    assert.ok(!sick.includes('<select name="seat">'));
    const context = {};
    vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../public/js/app.js'), 'utf8'), context);
    assert.match(context.buildCopyText(at({})), /坐在正南，以离9宫代替年命/);
    assert.ok(!/代替年命|先问清楚/.test(context.buildCopyText(at({ birthYear: 1988 }))));
});

test('财运可分投资、买卖、借钱、讨债；换时辰保留，换事类则去掉', async () => {
    const html = await (await get('/custom', { ...AT, purpose: '财运', kind: '讨债' })).text();
    const hrefs = [...html.matchAll(/href="(\/[^"]*\?[^"]+)"/g)].map(m => new URL(m[1].replace(/&(amp|#38);/g, '&'), base));
    const of = purpose => hrefs.filter(u => u.searchParams.get('purpose') === purpose);
    assert.ok(of('婚姻').length && of('婚姻').every(u => !u.searchParams.has('kind')));
    assert.ok(of('财运').filter(u => u.searchParams.get('kind') === '讨债').length >= 3);
    for (const u of hrefs) assert.equal((await fetch(u)).status, 200, u.href);
    assert.equal(html.match(/name="kind" value="讨债"/g).length, 2);
    assert.equal((await get('/custom', { ...AT, purpose: '财运', kind: 'x' })).status, 400);
    assert.match(await (await get('/custom', { ...AT, purpose: '失物', kind: '车' })).text(), /aria-label="失物的哪一种"/);
    assert.match(await (await get('/custom', { ...AT, purpose: '学业', kind: '路考' })).text(), /name="kind" value="路考"/);
    assert.equal((await get('/custom', { ...AT, purpose: '婚姻', kind: '讨债' })).status, 400);
    const { basicInfo } = await (await get('/api/qimen', { ...AT, purpose: '财运' })).json();
    assert.equal(basicInfo.kind, '投资');
});

test('页面引用的样式、脚本与图标都存在', async () => {
    const html = await (await fetch(base)).text();
    const files = [...html.matchAll(/(?:src|href)="(\/[^"?#]+\.(?:css|js|ico))"/g)].map(m => m[1]);
    assert.ok(files.length >= 3);
    const css = await (await fetch(`${base}/css/style-new.css`)).text();
    const images = [...css.matchAll(/url\("(\/[^"]+)"\)/g)].map(m => m[1]);
    assert.ok(images.length);
    for (const file of [...files, ...images]) assert.equal((await fetch(base + file)).status, 200, file);
});

test('查询参数不解析嵌套语法，重复的参数按无效处理', async () => {
    assert.equal((await fetch(`${base}/api/qimen?purpose[x]=1&birth[]=1`)).status, 200);
    for (const q of ['purpose=综合&purpose=财运', 'date=2026-06-09&date=2026-06-10&time=10:00', 'birth=1988&birth=1990']) {
        assert.equal((await fetch(`${base}/api/qimen?${q}`)).status, 400, q);
    }
});
