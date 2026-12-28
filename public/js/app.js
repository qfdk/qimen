/* 页面交互：弹窗、宫位详解、复制 */
if (typeof document !== 'undefined' && document.addEventListener) {
    document.addEventListener('DOMContentLoaded', init);
    // iOS 不理会 viewport 里的禁止缩放，双指手势要在这里拦
    document.addEventListener('gesturestart', function(e) { e.preventDefault(); }, { passive: false });
}

function init() {
    document.addEventListener('click', function(e) {
        var opener = e.target.closest('[data-open]');
        if (opener) return document.getElementById(opener.dataset.open).showModal();
        if (e.target.closest('[data-close]')) return e.target.closest('dialog').close();
        // 点弹窗以外的遮罩即关闭
        if (e.target.tagName === 'DIALOG') {
            var r = e.target.getBoundingClientRect();
            if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) e.target.close();
            return;
        }
        // 点宫格或角色，就地弹出该宫详解，不跳走
        var link = e.target.closest('a[href^="#gong-"]');
        if (link) {
            e.preventDefault();
            showGong(link.getAttribute('href').slice(1));
        }
    });

    document.getElementById('copyPanBtn').addEventListener('click', function() {
        var question = document.getElementById('question');
        copyText(buildCopyText(window.QIMEN_PAN_DATA, question ? question.value : ''), function(ok) {
            showToast(ok ? (question ? '已复制，去 AI 对话里粘贴吧' : '已复制，可直接粘贴分享') : '复制失败，请手动选择页面内容复制', !ok);
        });
    });

    // 专业模式密码没通过，回来后说明原因
    var proDialog = document.getElementById('proDialog');
    var proNote = { '#pro-wrong': '密码不对，再试一次。', '#pro-busy': '试得太多了，过一刻钟再来。' }[location.hash];
    if (proDialog && proNote) {
        document.getElementById('proHint').textContent = proNote;
        proDialog.showModal();
        history.replaceState(null, '', location.pathname + location.search);
    }

    // 手机上事类可横滑，让当前项露出来
    var current = document.querySelector('.purposes [aria-current]');
    if (current) current.parentNode.scrollLeft = current.offsetLeft - current.parentNode.clientWidth / 2 + current.offsetWidth / 2;
}

function showGong(id) {
    var dialog = document.getElementById('gongDialog');
    var copy = document.getElementById(id).cloneNode(true);
    copy.removeAttribute('id');
    dialog.querySelector('.dialog-body').replaceChildren(copy);
    dialog.showModal();
}

var JIXIONG_CN = { ji: '吉', xiong: '凶', ping: '平' };

/** 轻提示：固定定位的浮层，不会挤动页面 */
var toastTimer = null;
function showToast(msg, isError) {
    var toast = document.getElementById('toast');
    if (!toast) {
        toast = document.createElement('div');
        toast.id = 'toast';
        toast.setAttribute('role', 'status');
        document.body.appendChild(toast);
    }
    toast.textContent = msg;
    toast.className = 'visible' + (isError ? ' error' : '');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function() { toast.className = isError ? 'error' : ''; }, 2200);
}

/**
 * 把排盘数据拼成便于分享的纯文本，末尾附给 AI 的要求
 * @param {String} [question] 具体想问的事
 */
function buildCopyText(pan, question) {
    // 按显示宽度补齐（中文/全角占 2 列）
    function dispWidth(s) {
        s = String(s == null ? '' : s);
        var w = 0;
        for (var i = 0; i < s.length; i++) {
            var c = s.charCodeAt(i);
            w += (c >= 0x2E80 && c <= 0x9FFF) ||
                 (c >= 0xAC00 && c <= 0xD7A3) ||
                 (c >= 0xF900 && c <= 0xFAFF) ||
                 (c >= 0xFE30 && c <= 0xFE6F) ||
                 (c >= 0xFF00 && c <= 0xFF60) ||
                 (c >= 0xFFE0 && c <= 0xFFE6) ? 2 : 1;
        }
        return w;
    }
    function padR(s, w) {
        s = String(s == null ? '' : s);
        var d = w - dispWidth(s);
        return d > 0 ? s + new Array(d + 1).join(' ') : s;
    }
    function padC(s, w) {
        s = String(s == null ? '' : s);
        var d = w - dispWidth(s);
        if (d <= 0) return s;
        var l = Math.floor(d / 2);
        return new Array(l + 1).join(' ') + s + new Array(d - l + 1).join(' ');
    }

    var b = pan.basicInfo || {};
    var sz = pan.siZhu || {};
    var js = pan.juShu || {};
    // 访客的解盘不带所看的宫，复制时只给盘面，由 AI 自己断
    var an = pan.analysis && pan.analysis.roles ? pan.analysis : null;
    var ga = pan.jiuGongAnalysis || {};
    var L = [];

    L.push('【奇门遁甲排盘】');
    L.push('公历：' + (b.date || ''));
    L.push('农历：' + (b.lunarDate || ''));
    L.push('四柱：' + [sz.year, sz.month, sz.day, sz.time].filter(Boolean).join(' '));
    L.push('时家转盘奇门，' + js.method + '法定局' + (js.state ? '（' + js.state + '）' : ''));
    L.push('局数：' + js.fullName + '　旬首：' + pan.xunShouName + pan.xunShou);
    L.push('所问之事：' + b.purpose + (b.kind ? '（' + b.kind + '）' : ''));
    question = String(question || '').trim();
    if (question) L.push('具体问题：' + question);
    [['self', '求测人'], ['other', '对方或当事人']].forEach(function(item) {
        var who = pan.nianMing[item[0]];
        if (who) L.push(item[1] + '：' + who.year + ' 年生，年命' + who.ganZhi + '，落' + ga[who.gong].gongName + who.gong + '宫');
    });
    var seated = pan.seat && !pan.nianMing.self;
    if (seated) L.push('求测人：没有出生年，坐在' + ga[pan.seat].direction + '，以' + ga[pan.seat].gongName + pan.seat + '宫代替年命');
    L.push('值符：' + (pan.zhiFuXing || '') + '(' + (pan.zhiFuGong || '') + '宫)'
         + '　值使：' + (pan.zhiShiMen || '') + '(' + (pan.zhiShiGong || '') + '宫)');
    var kw = (pan.kongWangZhi || []).join('') || '无';
    var ma = (pan.maStar && pan.maStar.zhi) || '无';
    L.push('空亡：' + kw + '　驿马：' + ma + (an ? '　总断：' + an.overallJiXiongText : ''));
    L.push('');

    // 九宫格（屏幕排列：4-9-2 / 3-5-7 / 8-1-6）
    var NUM_CN = {'1':'一','2':'二','3':'三','4':'四','5':'五','6':'六','7':'七','8':'八','9':'九'};
    var layout = [['4','9','2'], ['3','5','7'], ['8','1','6']];
    var CW = 9;
    function cellLines(g) {
        var a = ga[g] || {};
        var name = (a.gongName || '') + (NUM_CN[g] || '');
        var shen = a.shen || '';
        var xing = a.xing || '';
        var men  = a.men || '';
        var td   = a.tianGan + a.jiGan + '加' + a.diGan;
        // 末行：暗干 + 空亡/驿马标记
        var tail = '';
        if (a.anGan) tail += '暗' + a.anGan;
        if (a.kongWang) tail += ' 空';
        if (a.yiMa) tail += ' 马';
        return [
            padC(name, CW),
            padC(shen, CW),
            padC(xing, CW),
            padC(men, CW),
            padC(td, CW),
            padC(tail, CW)
        ];
    }
    function rowBorder(left, mid, right) {
        var seg = new Array(CW + 3).join('─');
        return left + seg + mid + seg + mid + seg + right;
    }
    L.push(rowBorder('┌', '┬', '┐'));
    for (var r = 0; r < layout.length; r++) {
        var cells = layout[r].map(cellLines);
        for (var li = 0; li < 6; li++) {
            L.push('│ ' + cells[0][li] + ' │ ' + cells[1][li] + ' │ ' + cells[2][li] + ' │');
        }
        if (r < layout.length - 1) L.push(rowBorder('├', '┼', '┤'));
    }
    L.push(rowBorder('└', '┴', '┘'));
    L.push('');

    // 格局
    L.push('【格局】');
    if (pan.geju && pan.geju.length) {
        pan.geju.forEach(function(g) {
            var tag = '[' + (JIXIONG_CN[g.jiXiong] || '平') + ']';
            var where = g.gong ? '（' + g.gong + '宫）' : '';
            L.push(tag + ' ' + g.name + where + ' — ' + g.explain);
        });
    } else {
        L.push('本盘未见显著格局。');
    }
    L.push('');

    // 解盘
    if (an) {
        L.push('【解盘】');
        L.push(an.overallJiXiongText + '：' + an.summary);
        an.roles.forEach(function(r) {
            L.push('- ' + r.label + '：落' + r.gongName + r.gong + '宫（' + r.direction + '），' + r.jiXiongText + (r.kongWang ? '，空亡' : ''));
        });
        (an.steps || []).forEach(function(s) {
            L.push('■ ' + s.title);
            s.lines.forEach(function(l) { L.push('  - ' + l.text + (l.basis ? '〔' + l.basis + '〕' : '')); });
        });
        if (an.timing.length) L.push('应期：' + an.timing.join('；'));
        an.suggestions.forEach(function(s, i) {
            L.push((i + 1) + '. ' + s);
        });
        L.push('');
    }

    // 九宫详解
    L.push('【九宫详解】');
    for (var gi = 1; gi <= 9; gi++) {
        var a = ga[gi];
        if (!a) continue;
        var head = gi + '宫 ' + (a.gongName || '') + '（' + (a.direction || '') + '）'
                 + (a.jiXiongText || '');
        var elems = [];
        if (a.shen) elems.push(a.shen);
        if (a.xing) elems.push(a.xing + (a.xingAlias ? '(' + a.xingAlias + ')' : ''));
        if (a.men) elems.push(a.men);
        var ganLine = '';
        if (a.tianGan || a.diGan) ganLine = a.tianGan + a.jiGan + '加' + a.diGan;
        if (a.anGan) ganLine += (ganLine ? ' ' : '') + '暗' + a.anGan;
        var tags = [];
        if (a.keYing) tags.push('[' + (JIXIONG_CN[a.keYing.jiXiong] || '平') + ']' + a.keYing.name);
        if (a.menPo) tags.push('门迫');
        if (a.kongWang) tags.push('空亡');
        if (a.yiMa) tags.push('驿马');
        L.push(head + (elems.length ? '｜' + elems.join('·') : '')
                 + (ganLine ? '｜' + ganLine : '')
                 + (tags.length ? '｜' + tags.join(' ') : ''));
        if (a.explain) L.push(a.explain);
        L.push('');
    }

    // AI 看盘提示（随盘复制，约束 AI 严格按本盘解断，勿自行排盘或生造格局）
    var tips = [
        '以本盘所列星门神干为准。本盘中五宫寄' + (pan.jiGong === '8' ? '艮八宫，天禽与天任同宫（显示“禽任”）' : '坤二宫，天禽与天芮同宫（显示“禽芮”）') + '，该宫天盘的第二个干是中五之干。',
        an ? '结合上面“解盘”所列各宫，看强弱与宫间生克。' : '先按所问之事选定用神，说明为什么选它，再看用神宫、求测人年命宫与值符、值使宫之间的生克。',
        '八门：休、生、开为吉，景为平，伤、杜、死、惊为凶。门克宫为门迫；凶门受宫克则凶势减轻。',
        '九星：辅、冲、任、禽、心为吉，英、柱小凶，蓬、芮大凶，再看月令旺衰。',
        '八神：值符、太阴、六合、九地、九天为吉，腾蛇、白虎、玄武为凶。',
        '空亡之宫吉凶减半，待填实或冲实；驿马主变动、快速。格局只用盘中已标注的，勿编造。',
        '输出顺序：总断、用神、关键格局、可执行的建议。' + (an ? '上面的“解盘”由固定规则算出，如有不同判断请说明理由；' : '每条判断都写明依据盘中哪一宫；') + '不确定处明说。',
        '涉及健康、法律、投资或人身安全时，提醒找专业人士或报警，不要只凭盘面下结论。'
    ];
    if (!an && !pan.nianMing.self && !seated) tips.push('没有提供求测人的出生年。如果需要，先问清楚再断。');
    L.push('【AI看盘提示】');
    L.push('以上为时家转盘奇门排盘结果，请严格按以下规则分析，勿自行重新排盘或改动盘内数据：');
    tips.forEach(function(t, i) { L.push((i + 1) + '. ' + t); });

    return L.join('\n');
}

/**
 * 复制文本到剪贴板：优先 Clipboard API，失败回退 execCommand
 */
function copyText(text, cb) {
    if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(text).then(function() {
            cb(true);
        }).catch(function() {
            fallbackCopy(text, cb);
        });
    } else {
        fallbackCopy(text, cb);
    }
}
function fallbackCopy(text, cb) {
    try {
        var ta = document.createElement('textarea');
        ta.value = text;
        // 留在视口内并做成 1px 透明，避免浏览器为了聚焦而滚动页面
        ta.style.position = 'fixed';
        ta.style.top = '0';
        ta.style.left = '0';
        ta.style.width = '1px';
        ta.style.height = '1px';
        ta.style.padding = '0';
        ta.style.border = 'none';
        ta.style.opacity = '0';
        ta.setAttribute('readonly', '');
        document.body.appendChild(ta);
        if (ta.focus) ta.focus({ preventScroll: true });
        ta.select();
        ta.setSelectionRange(0, ta.value.length);
        var ok = document.execCommand('copy');
        document.body.removeChild(ta);
        cb(ok);
    } catch (e) {
        cb(false);
    }
}
