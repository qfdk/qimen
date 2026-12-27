/**
 * 专业模式：输对密码的浏览器才能看到外部断局模块的解盘，其他人只看到排盘
 * 密码取自环境变量 QIMEN_PASSWORD，或外部断局模块目录下的 password 文件；都没有则此模式不可用
 */

'use strict';

const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const COOKIE = 'qmpro';
const YEAR = 365 * 24 * 3600 * 1000;
// 连续输错太多次就暂停一阵，防止逐个试
const MAX_FAILS = 20;
const WINDOW = 15 * 60 * 1000;
let fails = [];

/** 每次现读，改了密码不用重启，旧的登录随即失效 */
function password() {
    if (!process.env.QIMEN_CORE) return '';
    if (process.env.QIMEN_PASSWORD) return process.env.QIMEN_PASSWORD;
    try {
        return fs.readFileSync(path.resolve(process.env.QIMEN_CORE, 'password'), 'utf8').trim();
    } catch (error) {
        if (error.code !== 'ENOENT') console.error('读取专业模式密码失败:', error.code);
        return '';
    }
}

const digest = text => crypto.createHash('sha256').update(String(text)).digest();
const same = (a, b) => crypto.timingSafeEqual(digest(a), digest(b));
const tokenOf = secret => crypto.createHmac('sha256', secret).update('qimen-pro').digest('hex');

function isPro(req) {
    const secret = password();
    const m = /(?:^|;\s*)qmpro=([0-9a-f]{64})(?:;|$)/.exec(req.headers.cookie || '');
    return !!secret && !!m && same(m[1], tokenOf(secret));
}

/** POST /pro：输密码进入，带 leave 则退出；完成后回到原来的盘 */
function handlePro(req, res) {
    const { password: input = '', back = '/', leave } = req.body || {};
    const home = /^\/(custom)?(\?[^#\\]*)?$/.test(back) ? back : '/';
    const options = { httpOnly: true, sameSite: 'lax', path: '/', secure: req.secure || req.get('x-forwarded-proto') === 'https' };
    if (leave) {
        res.clearCookie(COOKIE, options);
        return res.redirect(303, home);
    }
    const secret = password();
    if (!secret) return res.status(404).type('text').send('没有开启专业模式');
    const now = Date.now();
    fails = fails.filter(t => now - t < WINDOW);
    if (fails.length >= MAX_FAILS) return res.redirect(303, `${home}#pro-busy`);
    if (!same(input, secret)) {
        fails.push(now);
        return res.redirect(303, `${home}#pro-wrong`);
    }
    res.cookie(COOKIE, tokenOf(secret), { ...options, maxAge: YEAR });
    res.redirect(303, home);
}

module.exports = { isPro, handlePro, hasPassword: () => !!password() };
