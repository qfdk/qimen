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
        copyText(buildCopyText(window.QIMEN_PAN_DATA), function(ok) {
            showToast(ok ? '已复制，去 AI 对话里粘贴吧' : '复制失败，请手动选择页面内容复制', !ok);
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
 * 把盘面拼成给 AI 的纯文本。只写盘面事实，吉凶解释、总断、推演一律不带，
 * 专业模式复制出去的也和访客一样
 */
function buildCopyText(pan) {
    // 按显示宽度居中（中文/全角占 2 列）
    function padC(s, w) {
        var d = w;
        for (var i = 0; i < s.length; i++) d -= s.charCodeAt(i) >= 0x2E80 ? 2 : 1;
        if (d <= 0) return s;
        var l = Math.floor(d / 2);
        return ' '.repeat(l) + s + ' '.repeat(d - l);
    }

    var b = pan.basicInfo;
    var sz = pan.siZhu;
    var js = pan.juShu;
    var ga = pan.jiuGongAnalysis;
    var place = function(g) { return ga[g].gongName + '一二三四五六七八九'[g - 1]; };
    var purpose = b.purpose;
    // 病人、走失的人不在跟前，坐位代替不了
    var seated = pan.seat && !pan.nianMing.self && purpose !== '健康' && purpose !== '寻人' && b.kind !== '被抓被查' && !b.proxy;
    var L = [];

    L.push('【奇门遁甲排盘】');
    L.push('公历：' + b.date.slice(0, 16));
    L.push('农历：' + b.lunarDate);
    L.push('四柱：' + [sz.year, sz.month, sz.day, sz.time].join(' '));
    L.push('排法：时家转盘，' + js.method + '法定局，中五寄' + (pan.jiGong === '8' ? '艮八' : '坤二') + '宫，暗干：' + b.anMethod);
    L.push('局数：' + js.fullName + '，旬首：' + pan.xunShouName + pan.xunShou);
    L.push('值符：' + pan.zhiFuXing + '落' + place(pan.zhiFuGong) + '宫，值使：' + pan.zhiShiMen + '落' + place(pan.zhiShiGong) + '宫');
    L.push('日柱空亡：' + pan.kongWangZhi.join('') + '，驿马：' + pan.maStar.zhi);
    L.push('所问之事：' + purpose + (b.kind ? '（' + b.kind + '）' : ''));
    var asker = purpose === '学业' ? '考生' : b.proxy ? '当事人' : '求测人';
    if (b.proxy) L.push('替别人问，下面的' + asker + '不是来问的人');
    [['self', asker],
        ['other', { '健康': '病人', '寻人': '走失的人', '事业': '竞争对手' }[purpose] || (b.kind === '被抓被查' ? '当事人' : '对方')]].forEach(function(item) {
        var who = pan.nianMing[item[0]];
        if (who) L.push(item[1] + '：' + who.year + ' 年生，年命' + who.ganZhi + '，落' + place(who.gong) + '宫');
    });
    if (seated) L.push(asker + '：没有出生年，坐在' + ga[pan.seat].direction + '，以' + place(pan.seat) + '宫代替年命');
    L.push('');

    // 九宫格，和页面同一个排列：每宫依次为宫名、八神、九星、八门、天盘加地盘、暗干与空亡驿马
    var CW = 9;
    var border = function(left, mid, right) {
        var seg = '─'.repeat(CW + 2);
        return left + seg + mid + seg + mid + seg + right;
    };
    var cells = function(g) {
        var a = ga[g];
        var tail = [a.anGan && '暗' + a.anGan, a.kongWang && '空', a.yiMa && '马'].filter(Boolean).join(' ');
        return [place(g), a.shen, a.xing, a.men, a.tianGan + a.jiGan + '加' + a.diGan, tail].map(function(s) { return padC(s, CW); });
    };
    L.push(border('┌', '┬', '┐'));
    [['4', '9', '2'], ['3', '5', '7'], ['8', '1', '6']].forEach(function(row, r) {
        if (r) L.push(border('├', '┼', '┤'));
        var cols = row.map(cells);
        cols[0].forEach(function(_, k) {
            L.push('│ ' + cols.map(function(col) { return col[k]; }).join(' │ ') + ' │');
        });
    });
    L.push(border('└', '┴', '┘'));
    L.push('');

    L.push('盘中格局：' + (pan.geju.map(function(g) { return g.name + (g.gong ? '（' + place(g.gong) + '宫）' : ''); }).join('、') || '无'));
    L.push('');

    L.push('请根据这个盘分析所问之事。');
    L.push('- 上面只有盘面，没有附任何判断，请你自己断，每条都说明看的是哪一宫。');
    L.push('- 盘已排好，不要重排，也不要改动。每格从上到下是宫名、八神、九星、八门、天盘干加地盘干、暗干；“空”是空亡，“马”是驿马。');
    L.push('- 天盘写着两个干的那一宫，第二个是中五宫寄来的干。');
    if (!pan.nianMing.self && !seated) L.push('- 没有' + asker + '的出生年，需要的话先问清楚。');
    L.push('- 拿不准就直说。涉及健康、法律、投资或人身安全，提醒找专业人士或报警。');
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
