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

// 页面上的盘怎么复制，就用同一份数据和同一个函数
const appJs = {};
vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../public/js/app.js'), 'utf8'), appJs);
const copyOf = html => appJs.buildCopyText(JSON.parse(html.match(/QIMEN_PAN_DATA = (.*);<\/script>/)[1]));

test('复制给 AI 的盘与页面逐宫一致，各种排法都一样', async () => {
    let n = 0;
    for (const ju of qimen.JU_METHODS) for (const ji of qimen.JI_METHODS) for (const an of qimen.AN_METHODS) {
        for (const [date, time] of [['2026-06-09', '10:00'], ['2025-12-28', '03:30'], ['2024-02-29', '23:10'], ['2023-09-17', '16:45']]) {
            const html = await (await get('/custom', { date, time, ju, ji, an, birth: '1988', other: '1990' })).text();
            const text = copyOf(html);
            const rows = text.split('\n').filter(l => l.startsWith('│')).map(l => l.split('│').slice(1, 4).map(s => s.trim()));
            assert.equal(rows.length, 18);
            const shown = [...html.matchAll(/<a class="gong [\s\S]*?<\/a>/g)].map(m => {
                const pick = cls => m[0].match(new RegExp(`<span class="${cls}[^>]*>([\\s\\S]*?)</span>`))[1].replace(/<[^>]+>/g, '').trim();
                return [pick('name'), pick('shen'), pick('xing'), pick('men'), `${pick('tian')}${pick('ji')}加${pick('di')}`,
                    [pick('an') && `暗${pick('an')}`, ...pick('flags')].filter(Boolean).join(' ')];
            });
            shown.forEach((cell, k) => cell.forEach((v, line) => assert.equal(rows[Math.floor(k / 3) * 6 + line][k % 3], v, `${date} ${ju} ${ji} ${an}`)));
            for (const [, name] of html.matchAll(/<\/span><strong>([^<]+)<\/strong>：/g)) assert.ok(text.includes(name), name);
            for (const m of html.matchAll(/<b>(人|对)<\/b>[\s\S]*?class="name">([^<]+)</g)) assert.match(text, new RegExp(`${m[1] === '人' ? '求测人' : '对方'}：.*落${m[2]}宫`));
            assert.ok(text.includes(`${date} ${time}\n`) && text.includes(`${ju}法`) && text.includes(`暗干：${an}`));
            n += 1;
        }
    }
    assert.ok(n >= 40);
});

test('复制给 AI 的只有盘面事实，不带吉凶判断和断法', () => {
    for (const purpose of qimen.PURPOSES) {
        for (let day = 1; day <= 28; day++) {
            const pan = qimen.calculate(new Date(2026, 5, day, day % 24), { purpose, juMethod: '拆补', jiMethod: '坤二', birthYear: 1988 });
            const text = appJs.buildCopyText(pan);
            assert.ok(!/undefined|NaN|\[object/.test(text), text);
            assert.ok(!/[\[【]?(大吉|小吉|大凶|小凶)|\[[吉凶平]\]|为吉|为凶|总断|解盘|应期|用神|九宫详解|主[^要]/.test(text), text);
            for (const g of pan.geju) assert.ok(!text.includes(g.explain), g.explain);
            for (const a of Object.values(pan.jiuGongAnalysis)) for (const f of a.factors) assert.ok(!text.includes(f.text), f.text);
            assert.match(text, /1988 年生，年命戊辰，落.[一二三四五六七八九]宫/);
            assert.ok(!text.includes('先问清楚'));
            assert.ok(appJs.buildCopyText({ ...pan, nianMing: {} }).includes('先问清楚'));
        }
    }
});

test('复制的文字里，人的称呼和坐位与页面一致', () => {
    const text = (purpose, o) => appJs.buildCopyText(qimen.calculate(new Date('2026-06-09T10:00:00'), { purpose, ...o }));
    for (const [purpose, name] of [['健康', '病人'], ['寻人', '走失的人'], ['事业', '竞争对手'], ['婚姻', '对方']]) {
        assert.match(text(purpose, { otherYear: 1990 }), new RegExp(`\n${name}：1990 年生`));
    }
    assert.match(text('学业', { birthYear: 1988 }), /\n考生：1988 年生/);
    assert.match(text('事业', { seat: '9' }), /坐在正南/);
    // 病人、走失的人不在跟前，页面不看坐位，复制时也不能写
    for (const purpose of ['健康', '寻人']) assert.ok(!/坐在/.test(text(purpose, { seat: '9' })));
    assert.ok(!/坐在/.test(text('官司', { kind: '被抓被查', seat: '9' })));
    assert.match(text('官司', { kind: '被抓被查', otherYear: 1990 }), /\n当事人：1990 年生/);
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
    const seated = await (await get('/custom', { ...AT, purpose: '事业', kind: '应聘', seat: '9' })).text();
    assert.equal(marks(seated), 1);
    assert.match(seated, /<option value="9" selected>正南/);
    assert.ok(!seated.includes('才能看出盘中哪一宫是你'));
    const links = [...seated.matchAll(/href="(\/[^"]*\?[^"]+)"/g)].map(m => new URL(m[1].replace(/&(amp|#38);/g, '&'), base));
    // 换成替别人问时，坐位是自己的，不带过去
    assert.ok(links.length && links.every(u => (u.searchParams.get('seat') === '9') !== (u.searchParams.get('proxy') === '1')));
    const at = o => qimen.calculate(new Date('2026-06-09T10:00:00'), { seat: '9', ...o });
    const both = await (await get('/custom', { ...AT, seat: '9', birth: '1988' })).text();
    assert.equal(marks(both), 1);
    assert.notEqual(at({ birthYear: 1988 }).nianMing.self.gong, '9');
    const sick = await (await get('/custom', { ...AT, purpose: '健康', seat: '9' })).text();
    assert.equal(marks(sick), 0);
    assert.ok(!sick.includes('<select name="seat">'));
    assert.match(appJs.buildCopyText(at({})), /坐在正南，以离九宫代替年命/);
    assert.ok(!/代替年命|先问清楚/.test(appJs.buildCopyText(at({ birthYear: 1988 }))));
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
    assert.match(await (await get('/custom', { ...AT, purpose: '学业', kind: '考证' })).text(), /name="kind" value="考证"/);
    // 没接断局模块的只排盘，不拿出生年拦人
    assert.ok(!html.includes('再解盘'));
    // 还没认准哪一家，谈不上竞争对手
    const asks = async kind => (await (await get('/custom', { ...AT, purpose: '事业', kind })).text()).includes('竞争对手的出生年');
    assert.deepEqual([await asks('找工作'), await asks('应聘'), await asks('复职')], [false, true, false]);
    // 被抓被查：问的是当事人，坐位代替不了，盘上也不标
    const held = await (await get('/custom', { ...AT, purpose: '官司', kind: '被抓被查', seat: 9 })).text();
    assert.match(held, /当事人的出生年/);
    assert.ok(!/坐位（代替出生年）|<b>人<\/b>/.test(held));
    assert.match(await (await get('/custom', { ...AT, purpose: '官司', seat: 9 })).text(), /对方的出生年[\s\S]*坐位（代替出生年）/);
    assert.equal((await get('/custom', { ...AT, purpose: '婚姻', kind: '讨债' })).status, 400);
    const { basicInfo } = await (await get('/api/qimen', { ...AT, purpose: '财运' })).json();
    assert.equal(basicInfo.kind, '投资');
});

test('能替别人问的事类：填当事人的出生年，换回自己、换事类时都不会认错人', async () => {
    const hrefs = html => [...html.matchAll(/href="(\/[^"]*\?[^"]+)"/g)].map(m => new URL(m[1].replace(/&(amp|#38);/g, '&'), base));
    const copyOf = html => appJs.buildCopyText(JSON.parse(html.match(/QIMEN_PAN_DATA = (\{.*\});/)[1]));
    const asks = qimen.PURPOSES.flatMap(purpose => (qimen.KINDS[purpose] || ['']).map(kind => ({ purpose, ...(kind && { kind }) })));
    const at = async params => (await get('/custom', { ...AT, ...params })).text();
    // 病人、走失的人、被抓的人另有一栏，不用再分替谁问
    const apart = ({ purpose, kind }) => ['健康', '寻人'].includes(purpose) || kind === '被抓被查';
    assert.equal(asks.filter(apart).length, 3);
    for (const ask of asks) {
        const why = JSON.stringify(ask);
        if (apart(ask)) {
            assert.ok(!(await at(ask)).includes('proxy=1'), why);
            assert.equal((await get('/custom', { ...AT, ...ask, proxy: '1' })).status, 400, why);
            assert.throws(() => qimen.calculate(new Date(), { ...ask, proxy: true }), /替谁问/);
            continue;
        }
        const name = ask.purpose === '学业' ? '考生' : '当事人';
        const self = await at({ ...ask, birth: '1975', other: '1960', seat: '9', nobirth: '1' });
        assert.ok(self.includes(`${ask.purpose === '学业' ? '考生' : '求测人'}的出生年`), why);
        const toProxy = hrefs(self).filter(u => u.searchParams.get('proxy') === '1');
        assert.equal(toProxy.length, 1, why);
        // 换人问，原来填的是自己的，不能当成家人的；对方还是那个人
        assert.deepEqual(['birth', 'seat', 'nobirth', 'other', 'kind'].map(k => toProxy[0].searchParams.get(k) || ''), ['', '', '', '1960', ask.kind || ''], why);

        const html = await at({ ...ask, proxy: '1', birth: '1973', other: '1960', seat: '9' });
        assert.ok(html.includes(`${name}的出生年`), why);
        assert.ok(!/求测人的出生年|坐位（代替出生年）|是你[，。]/.test(html), why);
        assert.ok(html.includes(`<b>人</b>是${name}`), why);
        assert.equal(html.match(/<b>人<\/b><\/span>/g).length, 1, why);
        assert.equal(html.match(/name="proxy" value="1"/g).length, 2, why);
        for (const u of hrefs(html)) {
            const q = k => u.searchParams.get(k) || '';
            const to = { purpose: q('purpose'), kind: q('kind') };
            const back = !q('proxy');
            // 家人的出生年只跟着“替别人问”走；回到自己问、换到另有一栏的事类，都要去掉
            assert.equal(q('birth'), back ? '' : '1973', `${why} ${u.search}`);
            if (apart(to)) assert.ok(back, `${why} ${u.search}`);
            // 换了事，或者第二个人不再是同一种身份，就不带过去
            assert.equal(q('other'), to.purpose === ask.purpose && !apart(to) ? '1960' : '', `${why} ${u.search}`);
        }
        const copied = copyOf(html);
        assert.ok(copied.includes(`\n替别人问，下面的${name}不是来问的人\n${name}：1973 年生`), why);
        assert.ok(!/求测人|坐在/.test(copied), why);
        assert.ok(copyOf(await at({ ...ask, proxy: '1' })).includes(`没有${name}的出生年`), why);
    }
    for (const u of hrefs(await at({ purpose: '官司', kind: '被人起诉', proxy: '1', birth: '1973', other: '1960' }))) assert.equal((await fetch(u)).status, 200, u.href);
    assert.equal((await get('/custom', { ...AT, proxy: 'x' })).status, 400);
    // 用不上第二个人的事类不问，免得把孩子填到“对方”里
    for (const [purpose, asked] of [['学业', false], ['出行', false], ['失物', false], ['综合', true], ['财运', true], ['婚姻', true], ['官司', true]]) {
        assert.equal((await at({ purpose })).includes('<label>对方的出生年'), asked, purpose);
    }
    for (const kind of qimen.KINDS['财运']) {
        assert.equal((await at({ purpose: '财运', kind })).includes('<label>对方的出生年'), ['投资', '借出'].includes(kind), kind);
    }
    // 替孩子问考试，页面要说清楚怎么填
    assert.match(await at({ purpose: '学业' }), /替孩子问，点“替别人问”/);
    assert.ok(!(await at({ purpose: '学业', proxy: '1' })).includes('替孩子问'));
});

test('换所问之事，不把病人、走失的人当成另一件事里的对方', async () => {
    for (const purpose of ['健康', '寻人', '婚姻']) {
        const html = await (await get('/custom', { ...AT, purpose, birth: '1992', other: '1964' })).text();
        const links = [...html.matchAll(/href="(\/[^"]*\?[^"]+)"/g)].map(m => new URL(m[1].replace(/&(amp|#38);/g, '&'), base).searchParams);
        assert.ok(links.some(q => q.get('purpose') !== purpose));
        for (const q of links) {
            assert.equal(q.get('other') || '', q.get('purpose') === purpose ? '1964' : '', `${purpose} ${q}`);
            if (!q.get('proxy')) assert.equal(q.get('birth'), '1992');
        }
    }
    // 对方换成了被抓的人，也不是同一个
    const sue = await (await get('/custom', { ...AT, purpose: '官司', kind: '起诉对方', birth: '1992', other: '1964' })).text();
    const other = kind => new URL(sue.match(new RegExp(`href="([^"]*kind=${encodeURIComponent(kind)}[^"]*)"[^>]*>${kind}<`))[1].replace(/&(amp|#38);/g, '&'), base).searchParams.get('other');
    assert.deepEqual([other('被人起诉'), other('被抓被查')], ['1964', null]);
});

test('出生年不能晚于起局的年份', async () => {
    for (const who of ['birth', 'other']) {
        const late = await get('/custom', { ...AT, purpose: '婚姻', [who]: '2027' });
        assert.equal(late.status, 400);
        assert.match(await late.text(), /出生年不能晚于起局的年份/);
        assert.equal((await get('/api/qimen', { ...AT, purpose: '婚姻', [who]: '2026' })).status, 200);
    }
    const html = await (await get('/custom', { ...AT, purpose: '婚姻' })).text();
    assert.equal(html.match(/<input type="number"[^>]*max="2026"/g).length, 2);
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
