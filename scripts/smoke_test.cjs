/* DOM-stub smoke test for Offline-Quiz-Trainer index.html module script.
   Simulates: init → file import (parse+cache) → cached load → delete → export chooser
   (share/save chains) → stats 累计/近3次 toggle & reset → daily-new estimate → trend dialog. */
'use strict';
const fs = require('fs');
const vm = require('vm');

const html = fs.readFileSync('index.html', 'utf8');
let src = html.match(/<script type="module">([\s\S]*?)<\/script>/)[1];
/* index.html 里 FSRS_TS_VERSION 用 export 暴露（供 tsc 的 noUnusedLocals 与对拍脚本读取）；
   vm 沙箱按脚本（非模块）执行，需去掉 export 关键字 */
src = src.replace(/^export\s+(const\s+FSRS_TS_VERSION)/m, "$1");
/* 替换「Capacitor 原生桥」为可注入桩：
   - isNative() 恒为 true，但 Share/Filesystem/SaveFile 默认全空 → 走 Web 降级链；
   - CapacitorShareTarget 捕获回调，供「接收分享」测试触发；
   - ready 用可手动 resolve 的 deferred：验证主逻辑“先等桥就绪、再注册 shareReceived
     监听”的时序（回归：ready 曾恒为已 resolved，导致监听在桥加载完成前被跳过，
     接收分享在 APK 中永久失效）；
   - 测试可随时改写 sandbox.CapacitorBridge（分享/保存/接收均运行时读取该对象）。 */
src = src.replace(/\/\* ===== Capacitor 原生桥[\s\S]*?\/\* ===== Capacitor 原生桥 End ===== \*\//,
`globalThis.__bridgeReady = {};
globalThis.__bridgeReady.promise = new Promise(r => { globalThis.__bridgeReady.resolve = r; });
globalThis.CapacitorBridge = {
    isNative: () => true,
    Share: null, Filesystem: null, Directory: {}, Encoding: {}, SaveFile: null, FolderImport: null,
    CapacitorShareTarget: {
        _cb: null,
        addListener(ev, cb) { this._cb = cb; return Promise.resolve({ remove() {} }); },
    },
    ready: globalThis.__bridgeReady.promise,
};`);
const md = fs.readFileSync('doc/B类题库_origin.md', 'utf8');

/* ---------- Element stub ---------- */
class El {
    constructor(tag = 'div') {
        this.tagName = tag.toUpperCase();
        this.children = [];
        this.listeners = {};
        this.dataset = {};
        this.style = {};
        this.attributes = {};
        this.classList = {
            _s: new Set(),
            add: (...c) => c.forEach(x => this.classList._s.add(x)),
            remove: (...c) => c.forEach(x => this.classList._s.delete(x)),
            toggle: (c, force) => { const on = force !== undefined ? !!force : !this.classList._s.has(c); on ? this.classList._s.add(c) : this.classList._s.delete(c); return on; },
            contains: c => this.classList._s.has(c),
        };
        this.textContent = '';
        this.innerText = '';
        this.value = '';
        this.checked = false;
        this.disabled = false;
        this.hidden = false;
        this.open = false;
        this.tabIndex = 0;
        this.files = [];
        this.className = '';
        this.title = '';
        this.type = '';
    }
    addEventListener(ev, cb) { (this.listeners[ev] ||= []).push(cb); }
    trigger(ev, ...args) {
        const event = args[0] || {};
        if (!event.target) event.target = this;
        let el = this;
        while (el) { (el.listeners[ev] || []).forEach(cb => cb(event)); el = el._parent; }
    }
    click() { this.trigger('click', { target: this }); }
    setAttribute(k, v) { this.attributes[k] = String(v); }
    getAttribute(k) { return this.attributes[k] ?? null; }
    appendChild(c) { this.children.push(c); c._parent = this; return c; }
    append(...cs) { cs.forEach(c => { if (c && typeof c === 'object') { this.children.push(c); c._parent = this; } }); }
    replaceChildren(...cs) { this.children = []; cs.forEach(c => { this.children.push(c); c._parent = this; }); }
    removeChild(c) { this.children = this.children.filter(x => x !== c); }
    remove() { /* noop */ }
    querySelector(sel) { return this.querySelectorAll(sel)[0] ?? null; }
    querySelectorAll(sel) {
        const out = [];
        const walk = el => {
            el.children.forEach(c => { if (c.matches?.(sel)) out.push(c); walk(c); });
        };
        walk(this);
        return out;
    }
    matches(sel) {
        if ((this._sel ?? '') === sel) return true;
        if (sel.startsWith('#')) return (this.attributes.id ?? null) === sel.slice(1);
        if (sel.startsWith('.')) return this.className.split(/\s+/).includes(sel.slice(1));
        if (sel.startsWith('[') && sel.endsWith(']')) {
            const attr = sel.slice(1, -1).split('=')[0];
            const key = attr.replace(/^data-/, '').replace(/-([a-z])/g, (_, c) => c.toUpperCase());
            return this.dataset[key] !== undefined;
        }
        if (!sel.startsWith('[')) return this.tagName === sel.toUpperCase();
        return false;
    }
    focus() {}
    select() {}
    showModal() { this.open = true; }
    close() { this.open = false; }
    closest(sel) { let el = this; while (el) { if (el.matches?.(sel)) return el; el = el._parent; } return null; }
    get innerHTML() { return this._html ?? ''; }
    /* 组件用 innerHTML 字符串渲染，再 querySelector("#xxx") 找回其中的按钮绑事件
       （多选题/主观题的「提交答案」）。桩不解析 HTML 会让这些按钮永远找不到、点不动，
       故这里只为带 id 的 <button> 造出子桩（应用代码本身不遍历 children，不影响其它断言）。 */
    set innerHTML(v) {
        this._html = v; this.children = [];
        for (const m of String(v).matchAll(/<button\b([^>]*)>/g)) {
            const attrs = m[1];
            const idm = attrs.match(/\bid="([^"]+)"/);
            if (!idm) continue;
            const b = new El('button');
            b.attributes.id = idm[1];
            b.className = (attrs.match(/\bclass="([^"]+)"/) ?? [, ''])[1];
            b.disabled = /\bdisabled\b/.test(attrs);
            b.setAttribute('aria-label', (attrs.match(/aria-label="([^"]+)"/) ?? [, ''])[1]);
            this.children.push(b); b._parent = this;
        }
    }
    get firstChild() { return this.children[0] ?? null; }
}

/* ---------- document / window / globals ---------- */
const els = {};
const collections = { '.theme-option': [], '.mode-card': [], '.preset-row': [], '.swipe-indicator.left': [], '.swipe-indicator.right': [], '[data-import-panel]': [] };
const byId = [
    'menuPanel','fileInput','folderInput','openImportDialogBtn','fileDropZone','fileList','fileStatus','bankCacheList','bankCacheCount','modeSection','startQuizBtn',
    'bankCacheBar','bankCacheSelCount','bankCacheSelAll','bankCacheSelLoad','bankCacheSelDel',
    'importFsrsDialog','importFsrsDialogClose','importFsrsDialogTitle','importFsrsDialogHint',
    'importFileBtn','importFolderBtn','importClipboardBtn','importBackupBtn',
    'clipboardImportText','clipboardImportConfirm','clipboardImportCancel',
    'shuffleOptionsToggle',
    'autoNextToggle','autoNextDelay','showHistoryToggle','hideMasteredToggle','fsrsEnabledToggle',
    'fsrsSettingsRow','fsrsSettingsBtn','fsrsSettingsDialog','fsrsSettingsDialogClose',
    'themeDrawer','themeDrawerBtn','themeDrawerClose','themeCurrentValue',
    'settingsDrawer','settingsDrawerBtn','settingsDrawerClose','settingsSummary',
    'autoRatePresetSelect','autoRateCustomToggle','presetDialog','presetDialogClose',
    'presetResetBtn','presetSaveBtn','retentionInput','dailyNewInput','resetFsrsBtn','exportFsrsBtn','copyFsrsBtn',
    'importFsrsBtn','fsrsImportInput','fsrsTotalCards','fsrsDueToday','fsrsAvgStability','ovSessions','ovAnswered',
    'ovAccuracy','ovMastered','ovReps','ovLapses','ovAvgTime','trendChart','fc0','fc1','fc2','trendChartWide',
    'ovSessionsLabel','ovAnsweredLabel','ovAccuracyLabel','statsModeBtn','statsResetBtn','statsGrid','dailyNewEstimate',
    'fsrsHint',
    'trendDetailBtn','trendDialog','trendDialogClose','backupDialog','backupDialogClose','backupShareBtn','backupSaveBtn',
    'quizSection','resultSection','questionContainer','answerFeedback','prevBtn','nextBtn','markBtn','masterBtn',
    'restartBtn','reviewBtn','wrongContainer','exportBtn','exportPanel','exportLinks','copyExportBtn','closeExportBtn',
    'historyPanel','historyList','snackbar','curTime','totalTime','progressBar','currentQ','totalQ','correctCount',
    'incorrectCount','unansweredCount','subjectiveCount','subjectiveStat','scoreValue','totalScore','resultTotalTime','avgTime','resCorrect','resIncorrect',
    'resUnanswered','resSubjective','resSubjectiveStat','resultGrid','resultMsg','touchSwipeZone','questionSlideWrap','markBadge','navFab','navOverlay','navOverlayClose',
    'navSubmitBtn','questionNav',
];
byId.forEach(id => { els[id] = new El(); if (id === 'quizSection' || id === 'modeSection' || id === 'resultSection') els[id].classList.add('hidden'); });
/* 与真实 DOM 一致：「主观」计数与结果页「主观」磁贴默认隐藏，只在本卷含主观题时出现 */
els.subjectiveStat.classList.add('hidden');
els.resSubjectiveStat.classList.add('hidden');
// masterBtn/markBtn 内的 .btn-text
els.markBtn._sel = 'markBtn';
els.masterBtn._sel = 'masterBtn';
// 合并导入对话框的三个动作按钮：真实 DOM 里带 data-import-action 且是对话框子节点
// （桩不解析 HTML，故手动补 dataset 并把它们挂进对话框的 children——事件委托依赖冒泡路径）
els.importFileBtn.dataset.importAction = 'file';
els.importFolderBtn.dataset.importAction = 'folder';
els.importClipboardBtn.dataset.importAction = 'clipboard';
els.importBackupBtn.dataset.importAction = 'backup';
els.importFsrsDialog.append(els.importFileBtn, els.importFolderBtn, els.importClipboardBtn, els.importBackupBtn);
els.importFsrsDialog.append(els.clipboardImportConfirm, els.clipboardImportCancel, els.importFsrsDialogClose);
// 计时容器（真实 DOM 上的 data-timer-box）：TimerDisplay 把 .timer-paused 挂在其上
els.curTime._sel = 'curTime';
els.totalTime._sel = 'totalTime';

// 合并导入对话框的两个面板（data-import-panel）：合并入口 / 手动粘贴
collections['[data-import-panel]'] = ['merge', 'paste'].map(mode => {
    const p = new El('div');
    p.dataset.importPanel = mode;
    return p;
});
const importPanel = mode => collections['[data-import-panel]'].find(p => p.dataset.importPanel === mode);

const keyListeners = [];
const visibilityListeners = [];
const document = {
    getElementById: id => els[id] ?? null,
    querySelectorAll: sel => collections[sel] ?? [],
    querySelector: sel => (collections[sel] ?? [])[0] ?? null,
    createElement: tag => new El(tag),
    createElementNS: (ns, tag) => new El(tag),
    createDocumentFragment: () => new El(),
    execCommand: () => true,
    documentElement: new El('html'),
    visibilityState: 'visible',
    addEventListener(ev, cb) { if (ev === 'keydown') keyListeners.push(cb); else if (ev === 'visibilitychange') visibilityListeners.push(cb); },
    body: new El('body'),
};
const dispatchKey = key => { const e = { key, preventDefault() {}, shiftKey: false, target: document.body }; keyListeners.forEach(cb => cb(e)); };
/* 模拟前后台切换：document.visibilityState 变化 + visibilitychange 事件 */
/* 模拟前后台切换：document.visibilityState 变化 + visibilitychange 事件。
   计时模块读的是沙箱内的 document.visibilityState，必须同时更新它，否则事件触发了、
   状态却仍是 visible（#applyAppState 会误判为「回前台」）。 */
const setVisibility = state => {
    document.visibilityState = state;
    if (sandbox?.document) sandbox.document.visibilityState = state;
    visibilityListeners.forEach(cb => cb());
};
const listeners = {};

/* localStorage */
const store = new Map();
const localStorage = {
    getItem: k => store.has(k) ? store.get(k) : null,
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: k => store.delete(k),
};
/* 配额模拟：超过 5MB（接近真实 localStorage 上限）抛错 */
const origSet = localStorage.setItem.bind(localStorage);
localStorage.setItem = (k, v) => { if (String(v).length > 5000000) { const e = new Error('QuotaExceededError'); e.name = 'QuotaExceededError'; throw e; } origSet(k, v); };

/* navigator / share 桩 */
const shareCalls = [];
const shareBehavior = []; // 'ok' | 'fail' | 'abort'
/* VM 沙箱里的 navigator 是代理对象，直接改写 navigator.share 不会生效（沙箱读取仍走原对象），
   故行为强制项经变量下发：webShareMode = 'ok' | 'fail' | 'abort' 时忽略 shareBehavior 队列。 */
let webShareMode = null;
const navigator = {
    userAgent: 'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 Chrome/120 Mobile',
    share: async data => {
        shareCalls.push({ ...data, _files: data.files?.length });
        const mode = webShareMode ?? shareBehavior.shift() ?? 'ok';
        if (mode === 'fail') throw new Error('NotAllowedError');
        if (mode === 'abort') { const e = new Error('AbortError'); e.name = 'AbortError'; throw e; }
    },
    canShare: () => false, // 模拟旧 WebView：canShare 存在但返回 false（修复前的行为）
    /* 剪贴板桩：writeText 记录内容；readText 由 readTextImpl 控制（默认拒绝，
       模拟 Android WebView 无读取权限 → 走手动粘贴对话框） */
    clipboard: {
        writeText: async text => { clipboardWrites.push(text); },
        readText: async () => readTextImpl(),
    },
};
/* 剪贴板读取实现可替换：返回字符串 = 成功；抛错/null = 不可用（转手动粘贴） */
const clipboardWrites = [];
let readTextImpl = async () => { throw new Error('NotAllowedError'); };

const matchMedia = () => ({ matches: false, addEventListener() {} });
const performance = { now: () => Date.now() };
/* 下载链路观测点：blob 下载兜底的 <a download="..."> 由 createElement('a') + click() 触发，
   直接记录 click 时读到的 download 属性，用于断言「文件分享失败 → JSON 下载」。 */
const downloadedFiles = [];
class AnchorEl extends El {
    click() { if (this.download) downloadedFiles.push({ download: this.download, href: this.href }); this.trigger('click', { target: this }); }
}
const sandbox = {
    document: { ...document, createElement: tag => (tag === 'a' ? new AnchorEl(tag) : new El(tag)) },
    localStorage, navigator, matchMedia, performance,
    requestAnimationFrame: () => 1, cancelAnimationFrame: () => {},
    confirm: () => true,
    File: class { constructor(parts, name, opts) { this.name = name; this.type = opts?.type; this._parts = parts; } async text() { return this._parts.join(''); } },
    FileReader: class { readAsText() {} },
    Blob: class { constructor(parts, opts) { this._parts = parts; this.type = opts?.type; } },
    URL: { createObjectURL: () => 'blob:fake', revokeObjectURL: () => {} },
    /* 接收分享（#onSharedContent）用：base64 → 二进制串 → TextDecoder 还原 UTF-8 */
    atob: b64 => Buffer.from(b64, 'base64').toString('latin1'),
    TextDecoder: class { decode(bytes) { return Buffer.from(bytes).toString('utf8'); } },
    window: {},
    console, setTimeout, clearTimeout, setInterval, clearInterval, Date, Math, JSON, Array, Object, String, Number, Map, Set, Promise, Error, RegExp, isNaN, parseInt, parseFloat,
};
sandbox.window = sandbox;

vm.createContext(sandbox);
vm.runInContext(src, sandbox, { filename: 'index-module.mjs' });

/* ---------- 断言辅助 ---------- */
let failed = 0;
const assert = (cond, msg) => { if (cond) console.log('  ✓', msg); else { failed++; console.error('  ✗ FAIL:', msg); } };
const flush = () => new Promise(r => setTimeout(r, 30));

(async () => {
    /* App Entry 是 async（PersistKV.init → new QuizController），DOM 首次渲染发生在微任务之后，
       故先等一轮再断言初始态。 */
    await flush();
    console.log('== 1. 初始化 ==');
    assert(els.fileStatus.innerText === '', '初始化后无加载文案');
    assert(els.bankCacheList.children.length === 1 && els.bankCacheList.children[0].className === 'bank-cache-empty', '缓存列表显示空状态');
    /* 回归：ready 必须等桥加载完成后再注册 shareReceived 监听（曾因 ready 恒为已 resolved，
       监听在桥就绪前被 isNative()=false 跳过 → APK 接收分享失效） */
    assert(typeof sandbox.CapacitorBridge.CapacitorShareTarget._cb !== 'function', '桥未就绪时不注册 shareReceived 监听');
    sandbox.__bridgeReady.resolve(); /* 桥就绪 */
    await flush();
    assert(typeof sandbox.CapacitorBridge.CapacitorShareTarget._cb === 'function', '桥就绪后注册 shareReceived 监听');

    /* ---------- 原生调用专项回归（见「原生调用完成度专项评价」） ---------- */
    const flushRounds = async n => { for (let i = 0; i < n; i++) await flush(); };
    const installBridge = stub => Object.assign(sandbox.CapacitorBridge, {
        Share: null, Filesystem: null, SaveFile: null, FolderImport: null, App: null,
        Directory: {}, Encoding: {},
    }, stub);

    console.log('== 1.1 原生保存契约：{success:true} → 成功；{success:false,cancelled:true} → 静默不降级 ==');
    const saveCalls = [];
    let saveImpl = async () => ({ success: true });
    installBridge({ SaveFile: { saveFile: async opts => { saveCalls.push(opts); return saveImpl(opts); } } });
    els.exportFsrsBtn.trigger('click');
    els.backupSaveBtn.trigger('click');
    await flushRounds(2);
    assert(saveCalls.length === 1, '调起一次原生保存');
    assert(els.snackbar.textContent.includes('备份已保存到本地'), `{success:true} 成功提示: "${els.snackbar.textContent}"`);
    /* 回归：返回 {success:true}（非旧实现的 "ok" 字符串）必须判定为成功并 return，
       否则会继续走 ② File System Access / ③ <a download> 降级链（重复保存） */
    saveImpl = async () => ({ success: false, cancelled: true });
    const saveCountBefore = saveCalls.length;
    els.exportFsrsBtn.trigger('click');
    els.backupSaveBtn.trigger('click');
    await flushRounds(2);
    assert(saveCalls.length === saveCountBefore + 1, '取消路径仍调用原生保存');
    assert(!/失败|无法|超时/.test(els.snackbar.textContent), `用户取消保存不提示错误: "${els.snackbar.textContent}"`);
    /* 回归：旧实现用 "timeout" 字符串判定超时并提示「保存超时，请重试」。
       现已改为按返回结构判定，且不再有 15s 计时器 —— 取消后 15s 内不应出现超时提示。 */
    assert(!/保存超时/.test(els.snackbar.textContent), '取消后不出现「保存超时，请重试」假失败提示');

    console.log('== 1.2 分享导入：读取后清理缓存、超大文件拒收绕过 readFile ==');
    const shareCb = sandbox.CapacitorBridge.CapacitorShareTarget._cb;
    const mdOne = '## 一、单选题\n\n### 1. 分享题\nA. 甲\nB. 乙\n**答案： A**\n';
    const shareOps = [];
    let statImpl = async () => ({ size: 1024 });
    let readImpl = async () => ({ data: Buffer.from(mdOne, 'utf8').toString('base64') });
    installBridge({
        Filesystem: {
            stat: async opts => { shareOps.push(['stat', opts.path]); return statImpl(opts); },
            readFile: async opts => { shareOps.push(['read', opts.path]); return readImpl(opts); },
            deleteFile: async opts => { shareOps.push(['delete', opts.path]); },
        },
    });
    shareCb({ title: '', texts: [], files: [{ name: '来自分享.md', mimeType: 'text/markdown', uri: '/cache/shared_files/来自分享.md' }] });
    await flushRounds(3);
    assert(/成功加载 1 题/.test(els.fileStatus.innerText), `分享文件导入: "${els.fileStatus.innerText}"`);
    /* 回归：插件每次都把分享文件复制到 cacheDir/shared_files（同名静默覆盖），
       不删除会让缓存只增不减 */
    assert(
        shareOps.some(o => o[0] === 'read') && shareOps.some(o => o[0] === 'delete' && o[1] === '/cache/shared_files/来自分享.md'),
        '读取后删除插件复制的缓存副本（shareOps: ' + JSON.stringify(shareOps) + '）'
    );
    /* 回归：大文件必须在 stat 阶段拒绝，绝不进入 readFile（base64 解码会同时持有三份副本） */
    shareOps.length = 0;
    statImpl = async () => ({ size: 5 * 1024 * 1024 });
    shareCb({ title: '', texts: [], files: [{ name: '超大题库.md', mimeType: 'text/markdown', uri: '/cache/shared_files/超大题库.md' }] });
    await flushRounds(3);
    assert(!shareOps.some(o => o[0] === 'read'), '超大文件不进入 readFile（避免 OOM）');
    assert(/过大/.test(els.snackbar.textContent), `超大文件给出明确提示: "${els.snackbar.textContent}"`);
    assert(shareOps.some(o => o[0] === 'delete'), '被拒收的文件同样清理缓存副本');
    /* 回归：读取失败也要清理（否则损坏/无权限文件会在缓存里永久堆积） */
    shareOps.length = 0;
    statImpl = async () => ({ size: 1024 });
    readImpl = async () => { throw new Error('denied'); };
    shareCb({ title: '', texts: [], files: [{ name: '读不了.md', mimeType: 'text/markdown', uri: '/cache/shared_files/读不了.md' }] });
    await flushRounds(3);
    assert(shareOps.some(o => o[0] === 'delete' && o[1] === '/cache/shared_files/读不了.md'), '读取失败也清理缓存副本');

    console.log('== 1.3 前后台切换：Timer.pause/resume 用时口径 ==');
    /* 独立构造 Timer（纯逻辑，无 DOM）。注入的 performance/rAF 必须以形参形式在类作用域内
       遮蔽全局：只写 new Function('performance', …) 却不引用该形参时不会遮蔽，
       模块内 performance.now() 仍走真实时钟（这会让假时钟断言失真）。 */
    const timerSrc = html.slice(html.indexOf('class Timer {'), html.indexOf('/* ===== Storage'))
        .replace(/\bperformance\.now\(\)/g, '__perf.now()')
        .replace(/\brequestAnimationFrame\(/g, '__raf(')
        .replace(/\bcancelAnimationFrame\(/g, '__caf(');
    let fakeNow = 1000;
    const Timer = new Function('__perf', '__raf', '__caf', `${timerSrc}\nreturn Timer;`)(
        { now: () => fakeNow }, () => 1, () => {});
    const t = new Timer({ emit() {} });
    /* 时间线必须单调递增（performance.now() 语义）：假时钟若回退，断言本身就无意义 */
    t.start();                            /* t=1_000 */
    fakeNow = 6_000;                      /* 前台已答 5s */
    t.pause();                            /* 切后台 */
    fakeNow = 60_000;                     /* 后台停留 54s */
    assert(t.getTotalTime() === 5_000, `暂停期间不计入总用时: ${t.getTotalTime()}ms（期望 5000）`);
    assert(t.getQuestionTime(0) === 5_000, `暂停期间单题用时冻结: ${t.getQuestionTime(0)}ms（期望 5000）`);
    t.resume();                           /* 回前台 */
    assert(t.getTotalTime() === 5_000, `恢复瞬间总用时仍为 5000ms: ${t.getTotalTime()}ms`);
    fakeNow = 61_000;                     /* 前台再走 1s */
    assert(t.getTotalTime() === 6_000, `恢复后继续累计: ${t.getTotalTime()}ms（期望 6000）`);
    assert(t.getQuestionTime(0) === 6_000, `单题用时同样排除暂停: ${t.getQuestionTime(0)}ms`);
    t.stop();
    assert(t.getTotalTime() === 6_000, `stop() 后仍为前台累计: ${t.getTotalTime()}ms（期望 6000）`);
    /* 复位：本节把 1 题小样本写进了题库缓存，后面各节都假设缓存为空/单条，
       故清掉本节产生的缓存与桥桩（Section 2 会重新导入 1143 题主题库）。
       只重建列表 DOM，不触发文件导入，避免干扰 fileStatus/fileInput 的既有断言。 */
    [...store.keys()].filter(k => k.startsWith('quiz_bank_')).forEach(k => store.delete(k));
    sandbox.CapacitorBridge.Filesystem = null;
    sandbox.CapacitorBridge.Share = null;
    sandbox.CapacitorBridge.SaveFile = null;
    {
        const empty = new El('p');
        empty.className = 'bank-cache-empty';
        els.bankCacheList.replaceChildren(empty);
    }

    console.log('== 2. 文件导入（解析 + 自动缓存）==');
    els.fileInput.files = [{ name: 'B类题库_origin.md', text: async () => md }];
    els.fileInput.trigger('change');
    await flush();
    const st = els.fileStatus.innerText;
    assert(/成功加载 1143 题，已缓存到本地/.test(st), `状态文案正确: "${st}"`);
    assert(els.fileStatus.getAttribute('aria-busy') === 'false', 'aria-busy 已复位');
    assert(els.fileInput.value === '', '导入后文件选择器已清空（可重选同一文件）');
    assert(!els.modeSection.classList.contains('hidden'), '模式选择已显示');
    assert(els.quizSection.classList.contains('hidden'), '答题区已收起');
    assert(els.bankCacheList.children.length === 1 && els.bankCacheList.children[0].className === 'bank-cache-item', '缓存列表出现 1 条记录');
    const item = els.bankCacheList.children[0];
    const loadBtn = item.querySelectorAll('button').find(b => b.dataset.bankLoad);
    const delBtn = item.querySelectorAll('button').find(b => b.dataset.bankDel);
    assert(!!loadBtn && !!delBtn, '条目含加载/删除按钮');
    assert(item.querySelectorAll('.bank-cache-name')[0].textContent === 'B类题库_origin.md', '缓存名称正确');
    assert(/1143 题/.test(item.querySelectorAll('.bank-cache-sub')[0].textContent), '缓存题数正确');
    assert(els.bankCacheCount.textContent === '1 份', `缓存计数回显份数: "${els.bankCacheCount.textContent}"`);

    console.log('== 3. 从缓存加载（免选文件）==');
    loadBtn.click();
    await flush();
    assert(/已从缓存加载 1143 题（B类题库_origin.md）/.test(els.fileStatus.innerText), `缓存加载状态: "${els.fileStatus.innerText}"`);
    assert(!els.modeSection.classList.contains('hidden'), '缓存加载后显示模式选择');

    console.log('== 4. 删除缓存 ==');
    delBtn.click();
    await flush();
    assert(els.bankCacheList.children[0].className === 'bank-cache-empty', '删除后回到空状态');

    console.log('== 5. 导出备份：点击先弹出导出方式选择 ==');
    els.exportFsrsBtn.trigger('click');
    await flush();
    assert(els.backupDialog.open, '导出按钮调起导出方式对话框');

    console.log('== 6. 分享（canShare=false 时仍调起系统分享）==');
    els.backupShareBtn.trigger('click');
    await flush();
    assert(shareCalls.length >= 1 && shareCalls[0]._files === 1, `首次分享携带文件（调起系统分享面板）`);
    assert(els.snackbar.textContent.includes('备份已通过系统分享导出'), `分享成功提示: "${els.snackbar.textContent}"`);
    assert(!els.backupDialog.open, '分享后对话框已关闭');

    console.log('== 7. 分享降级链：文件分享失败 → JSON 下载/复制（绝不分享纯文本）==');
    shareBehavior.push('fail');
    const downloadsBefore = downloadedFiles.length;
    els.exportFsrsBtn.trigger('click');
    els.backupShareBtn.trigger('click');
    await flush();
    assert(shareCalls.length === 2 && shareCalls[1]._files === 1, '第二次导出先尝试文件分享');
    assert(!shareCalls.some(c => !c._files && c.text), '任何一次分享都不以纯文本作为分享内容');
    assert(downloadedFiles.length === downloadsBefore + 1 && /^fsrs-backup-\d{4}-\d{2}-\d{2}\.json$/.test(downloadedFiles.at(-1).download), `文件分享失败 → 降级 .json 下载: ${JSON.stringify(downloadedFiles.at(-1))}`);
    assert(!/无法直接保存|无法自动复制/.test(els.snackbar.textContent), `降级导出不误报错误: "${els.snackbar.textContent}"`);

    console.log('== 8. 剪贴板兜底：只复制 JSON 文本（提示另存为 .json）==');
    clipboardWrites.length = 0;
    els.copyFsrsBtn.trigger('click');
    await flush();
    assert(clipboardWrites.length === 1 && clipboardWrites[0].includes('"kind": "fsrs-cards"'), '复制备份写入的是完整 JSON 文本');
    assert(els.snackbar.textContent.includes('请粘贴保存为 .json'), `复制兜底提示另存为 .json: "${els.snackbar.textContent}"`);
    readTextImpl = async () => clipboardWrites[0];

    console.log('== 9. 用户取消分享不降级（文本分享路径已删除）==');
    shareBehavior.push('abort');
    els.exportFsrsBtn.trigger('click');
    els.backupShareBtn.trigger('click');
    await flush();
    assert(els.snackbar.textContent.includes('备份已通过系统分享导出'), 'AbortError 视为完成，不降级');
    readTextImpl = async () => { throw new Error('NotAllowedError'); }; /* 复位：默认无剪贴板读取权限 */

    console.log('== 10. 保存到本地（无 File System Access 时降级并提示）==');
    els.exportFsrsBtn.trigger('click');
    els.backupSaveBtn.trigger('click');
    await flush();
    assert(els.snackbar.textContent.includes('无法直接保存'), `Android WebView 保存提示: "${els.snackbar.textContent}"`);
    assert(!els.backupDialog.open, '保存后对话框已关闭');

    console.log('== 10.5 Capacitor 原生分享/保存（优先于 navigator.share）==');
    const nativeCalls = [];
    const bridge = sandbox.CapacitorBridge;
    bridge.Directory = { Cache: 'CACHE' };
    bridge.Encoding = { UTF8: 'utf8' };
    bridge.Share = {
        /* 先记录调用再按需抛错：否则「文件分享失败」路径不会在 nativeCalls 留下痕迹，
           无法断言“失败后没有文本分享” */
        share: async opts => { nativeCalls.push(['share', opts.files ? 'file' : 'text']); },
    };    bridge.Filesystem = {
        writeFile: async opts => { nativeCalls.push(['writeFile', opts.path, opts.directory === bridge.Directory.Cache, opts.encoding === bridge.Encoding.UTF8]); return {}; },
        getUri: async opts => ({ uri: `file:///cache/${opts.path}` }),
    };
    bridge.SaveFile = {
        saveFile: async opts => { nativeCalls.push(['saveFile', opts.fileName, typeof opts.content]); },
    };
    const shareCallsBefore = shareCalls.length;
    els.exportFsrsBtn.trigger('click');
    els.backupShareBtn.trigger('click');
    await flush();
    assert(nativeCalls[0]?.[0] === 'writeFile' && nativeCalls[0][2] === true && nativeCalls[0][3] === true, '原生优先：备份写入缓存目录（Cache + UTF8）');
    assert(nativeCalls[1]?.[0] === 'share' && nativeCalls[1][1] === 'file', '原生优先：分享 .json 文件（FileProvider）');
    assert(els.snackbar.textContent.includes('备份已通过系统分享导出'), `原生分享成功提示: "${els.snackbar.textContent}"`);
    assert(shareCalls.length === shareCallsBefore, '原生路径不调用 navigator.share');
    // 原生文件分享失败 → 不再降级文本分享，改为 JSON 下载/复制兜底
    bridge.Share.share = async opts => { nativeCalls.push(['share', opts.files ? 'file' : 'text']); if (opts.files) throw new Error('boom'); };
    webShareMode = 'fail'; /* ② Web Share 同样不可用（沙箱 navigator 是代理，行为经变量下发） */
    const downloadsBeforeNative = downloadedFiles.length;
    const nativeCallsBeforeFallback = nativeCalls.length;
    const shareCallsBeforeFallback = shareCalls.length;
    els.exportFsrsBtn.trigger('click');
    els.backupShareBtn.trigger('click');
    await flush();
    webShareMode = null;
    const fallbackCalls = nativeCalls.slice(nativeCallsBeforeFallback);
    assert(
        fallbackCalls.length === 2 && fallbackCalls[0][0] === 'writeFile' &&
        fallbackCalls[1][0] === 'share' && fallbackCalls[1][1] === 'file' &&
        !fallbackCalls.some(c => c[1] === 'text'),
        `文件分享失败后写缓存并只重试 .json 文件，无文本分享: ${JSON.stringify(fallbackCalls)}`
    );
    assert(downloadedFiles.length === downloadsBeforeNative + 1 && /\.json$/.test(downloadedFiles.at(-1).download), `文件分享失败 → 降级 .json 下载: ${JSON.stringify(downloadedFiles.at(-1))}`);
    assert(shareCalls.length === shareCallsBeforeFallback + 1 && shareCalls.at(-1)._files === 1 && !shareCalls.at(-1).text, '降级只尝试一次文件分享，未把纯文本交给分享面板');
    // 原生分享被用户取消 → 视为完成，不降级不报错
    bridge.Share.share = async () => { throw new Error('Share canceled'); };
    els.exportFsrsBtn.trigger('click');
    els.backupShareBtn.trigger('click');
    await flush();
    assert(els.snackbar.textContent.includes('备份已通过系统分享导出'), '用户取消分享视为完成，不降级');
    // 原生保存优先于 Web 降级
    bridge.Share.share = async opts => { nativeCalls.push(['share', opts.files ? 'file' : 'text']); };
    els.exportFsrsBtn.trigger('click');
    els.backupSaveBtn.trigger('click');
    await flush();
    assert(nativeCalls.at(-1)?.[0] === 'saveFile' && nativeCalls.at(-1)[2] === 'string', '原生保存到本地优先');
    assert(els.snackbar.textContent.includes('备份已保存到本地'), `原生保存成功提示: "${els.snackbar.textContent}"`);
    // 原生保存取消 → 静默
    bridge.SaveFile.saveFile = async () => { throw new Error('cancelled'); };
    els.exportFsrsBtn.trigger('click');
    els.backupSaveBtn.trigger('click');
    await flush();
    assert(!/失败|无法/.test(els.snackbar.textContent), '用户取消保存不提示错误');

    console.log('== 10.6 接收分享（share-target）：外部 .md 文件 / 文本自动导入 ==');
    const shareTarget = bridge.CapacitorShareTarget;
    assert(typeof shareTarget._cb === 'function', 'share-target 监听已在初始化时注册');
    bridge.Filesystem = {
        readFile: async opts => {
            nativeCalls.push(['readFile', opts.path]);
            const mdText = '## 一、单选题\n\n### 1. 来自分享的题\nA. 甲\nB. 乙\n**答案： A**\n';
            return { data: Buffer.from(mdText, 'utf8').toString('base64') };
        },
    };
    shareTarget._cb({ title: '测试', texts: [], files: [{ name: '来自分享.md', mimeType: 'text/markdown', uri: '/data/user/0/com.quiztrainer.app/cache/shared_files/来自分享.md' }] });
    await flush();
    assert(/成功加载 1 题/.test(els.fileStatus.innerText), `分享 .md 文件自动导入: "${els.fileStatus.innerText}"`);
    // 纯文本分享
    shareTarget._cb({ title: '', texts: ['## 一、单选题\n\n### 1. 文本分享题\nA. 甲\nB. 乙\n**答案： A**\n'], files: [] });
    await flush();
    assert(/成功加载 1 题/.test(els.fileStatus.innerText), '分享文本自动导入');
    // 非文本内容 → 明确提示
    bridge.Filesystem.readFile = async () => { throw new Error('denied'); };
    shareTarget._cb({ title: '', texts: [], files: [{ name: '图.png', mimeType: 'image/png', uri: '/x.png' }] });
    await flush();
    assert(els.snackbar.textContent.includes('不是可导入的题库'), `非文本分享给出提示: "${els.snackbar.textContent}"`);
    // 复位桥桩，避免影响后续用例
    bridge.Share = null; bridge.Filesystem = null; bridge.SaveFile = null; bridge.Directory = {}; bridge.Encoding = {};

    console.log('== 10.7 从剪贴板导入：一键读取（Markdown / FSRS JSON）/ 无权限 → 手动粘贴 ==');
    const clipMd = '## 一、单选题\n\n### 1. 剪贴板题\nA. 甲\nB. 乙\n**答案： A**\n';
    /* ① 读取被拒 → 同一个对话框切到「手动粘贴」面板（Android WebView 无 readText 权限） */
    readTextImpl = async () => { throw new Error('NotAllowedError'); };
    els.importClipboardBtn.trigger('click', { target: els.importClipboardBtn });
    await flush();
    assert(els.importFsrsDialog.open, '「从剪贴板导入」打开统一导入对话框');
    assert(importPanel('merge').hidden && !importPanel('paste').hidden, '读取被拒 → 切到手动粘贴面板');
    assert(els.importFsrsDialogTitle.textContent === '手动粘贴导入', `面板标题已切换: "${els.importFsrsDialogTitle.textContent}"`);
    /* ② 弹窗里粘贴 Markdown → 走 #load（解析 → 缓存 → 应用） */
    els.clipboardImportText.value = clipMd;
    els.clipboardImportConfirm.trigger('click');
    await flush();
    assert(!els.importFsrsDialog.open, '导入后关闭粘贴对话框');
    assert(/成功加载 1 题/.test(els.fileStatus.innerText), `手动粘贴 Markdown 导入: "${els.fileStatus.innerText}"`);
    /* ③ 弹窗里空内容 → 明确提示，不误报“无有效题目”，且对话框保持打开 */
    els.importClipboardBtn.trigger('click', { target: els.importClipboardBtn });
    await flush();
    els.clipboardImportText.value = '   \n  ';
    els.clipboardImportConfirm.trigger('click');
    await flush();
    assert(els.importFsrsDialog.open && /请先粘贴/.test(els.snackbar.textContent), `空粘贴给出提示: "${els.snackbar.textContent}"`);
    els.clipboardImportCancel.trigger('click');
    assert(!els.importFsrsDialog.open, '取消关闭粘贴对话框');
    /* ④ 剪贴板可直接读取：Markdown 一键导入（不弹粘贴面板） */
    readTextImpl = async () => clipMd;
    els.importClipboardBtn.trigger('click', { target: els.importClipboardBtn });
    await flush();
    assert(!els.importFsrsDialog.open, '可读取剪贴板时不留对话框');
    assert(/成功加载 1 题/.test(els.fileStatus.innerText), `剪贴板 Markdown 一键导入: "${els.fileStatus.innerText}"`);
    /* ⑤ 导入入口唯一化：「导入备份」直接调起备份文件选择器；「更多导入方式…」打开统一对话框合并面板 */
    let fileInputClicks = 0, backupInputClicks = 0;
    /* 只计数不转发：模块调用 input.click() 后若再走一次桩自身的 click 会重复计数 */
    els.fileInput.click = () => { fileInputClicks++; };
    els.fsrsImportInput.click = () => { backupInputClicks++; };
    els.importFsrsBtn.trigger('click');
    assert(backupInputClicks === 1, '「导入备份」直接调起备份文件选择器');
    els.openImportDialogBtn.trigger('click');
    await flush();
    assert(els.importFsrsDialog.open && !importPanel('merge').hidden, '「更多导入方式…」打开统一导入对话框');
    els.importFileBtn.trigger('click', { target: els.importFileBtn });
    assert(fileInputClicks === 1 && !els.importFsrsDialog.open, '「选择题库文件」关闭对话框并调起题库文件选择器');
    els.openImportDialogBtn.trigger('click');
    await flush();
    els.importBackupBtn.trigger('click', { target: els.importBackupBtn });
    assert(backupInputClicks === 2 && fileInputClicks === 1, `「导入 FSRS 备份」调起备份文件选择器: file=${fileInputClicks} backup=${backupInputClicks}`);
    /* ⑥ 合并入口里的「从剪贴板导入」：读取成功 → 关闭对话框并导入 */
    readTextImpl = async () => clipMd;
    els.openImportDialogBtn.trigger('click');
    await flush();
    els.importClipboardBtn.trigger('click', { target: els.importClipboardBtn });
    await flush();
    assert(/成功加载 1 题/.test(els.fileStatus.innerText), `合并入口的剪贴板导入: "${els.fileStatus.innerText}"`);
    assert(!els.importFsrsDialog.open, '剪贴板读取成功后关闭对话框');
    /* ⑦ 剪贴板为 FSRS 备份 JSON → 走 #importFsrsFromText（备份内容原样写入，不做字段校验） */
    const card = { dueAt: Date.now() + 86400000, lastReviewAt: Date.now(), stability: 2.5, stabilityFast: 2, difficulty: 5, state: 2, reps: 1, lapses: 0, scheduledDays: 1, learningStep: 0, scheduleStatus: 'review' };
    const backup = JSON.stringify({ app: 'Offline-Quiz-Trainer', kind: 'fsrs-cards', version: 1, cards: { '剪贴板题': card, '坏卡': { dueAt: 'nope' } } });
    readTextImpl = async () => backup;
    els.importClipboardBtn.trigger('click', { target: els.importClipboardBtn });
    await flush();
    assert(/已导入 2 张卡/.test(els.snackbar.textContent), `剪贴板 FSRS 备份路由正确: "${els.snackbar.textContent}"`);
    assert(JSON.parse(store.get('fsrs_cards_v2'))['剪贴板题']?.stability === 2.5, 'FSRS 备份写入 v2 卡表（原样保留，含无法解析的坏卡）');
    assert(!store.has('fsrs_cards_v1'), '不再读写 FSRS-6 时代的 fsrs_cards_v1');
    /* ⑧ 以 { 开头但 JSON 无效 → 明确提示（不静默按 Markdown 处理） */
    readTextImpl = async () => '{"kind":"fsrs-cards", bad json';
    els.importClipboardBtn.trigger('click', { target: els.importClipboardBtn });
    await flush();
    assert(/JSON 格式无效/.test(els.snackbar.textContent), `无效 JSON 明确提示: "${els.snackbar.textContent}"`);
    /* ⑨ 合法 JSON 但不是备份（无 cards）→ 明确提示，不落进 Markdown 解析 */
    readTextImpl = async () => '{"foo":"bar","n":1}';
    els.importClipboardBtn.trigger('click', { target: els.importClipboardBtn });
    await flush();
    assert(/未找到有效的卡片表/.test(els.snackbar.textContent), `非备份 JSON 明确提示: "${els.snackbar.textContent}"`);
    readTextImpl = async () => { throw new Error('NotAllowedError'); }; /* 复位 */
    /* 恢复主题库（10.6/10.7 导入的是 1 题小样本，后续用例按 1143 题主题库假设） */
    els.fileInput.files = [{ name: 'B类题库_origin.md', text: async () => md }];
    els.fileInput.trigger('change');
    await flush();
    assert(/成功加载 1143 题/.test(els.fileStatus.innerText), '恢复 1143 题主题库');

    console.log('== 11. 数据统计：累计 ↔ 近 3 次切换 + 重置 ==');
    store.set('quiz_stats', JSON.stringify({
        sessions: 5, answered: 100, correct: 80, timeMs: 600000, daily: {}, recent: [
            { answered: 10, correct: 8, timeMs: 60000, at: '2026-08-05T10:00:00Z' },
            { answered: 20, correct: 14, timeMs: 120000, at: '2026-08-06T10:00:00Z' },
            { answered: 5, correct: 3, timeMs: 30000, at: '2026-08-07T10:00:00Z' },
        ],
    }));
    els.menuPanel.trigger('toggle');
    assert(String(els.ovSessions.textContent) === '5' && String(els.ovAnswered.textContent) === '100' && els.ovAccuracy.textContent === '80%', `累计显示正确: ${els.ovSessions.textContent}/${els.ovAnswered.textContent}/${els.ovAccuracy.textContent}`);
    assert(els.statsGrid.getAttribute('aria-pressed') === 'false', '默认累计模式');
    els.statsGrid.trigger('click');
    assert(els.statsGrid.getAttribute('aria-pressed') === 'true', '点击面板切换为近 3 次');
    assert(String(els.ovSessions.textContent) === '3' && String(els.ovAnswered.textContent) === '35' && els.ovAccuracy.textContent === `${Math.round((25 / 35) * 100)}%`, `近 3 次数值正确: ${els.ovSessions.textContent}/${els.ovAnswered.textContent}/${els.ovAccuracy.textContent}`);
    assert(els.ovSessionsLabel.textContent === '近 3 次练习' && els.ovAnsweredLabel.textContent === '近 3 次答题', `标签已切换: "${els.ovSessionsLabel.textContent}"`);
    els.statsResetBtn.trigger('click');
    els.menuPanel.trigger('toggle');
    assert(String(els.ovSessions.textContent) === '0' && String(els.ovAnswered.textContent) === '0', '重置后统计归零');

    console.log('== 12. 每日新卡上限预计完成时间 ==');
    els.dailyNewInput.value = '20';
    els.dailyNewInput.trigger('change');
    assert(els.dailyNewEstimate.hidden === false && /预计 58 天/.test(els.dailyNewEstimate.textContent), `预计完成时间提示: "${els.dailyNewEstimate.textContent}"`);
    els.dailyNewInput.value = '0';
    els.dailyNewInput.trigger('change');
    assert(els.dailyNewEstimate.hidden === true, '上限为 0（不限量）时隐藏估算');

    console.log('== 13. 周明细弹窗：点击打开，点击空白处关闭 ==');
    els.trendDetailBtn.trigger('click');
    assert(els.trendDialog.open, '「近 1 周实际 / 未来 1 周预计」弹窗已打开');
    els.trendDialog.trigger('click');
    assert(!els.trendDialog.open, '点击空白处关闭弹窗');

    console.log('== 13.1 菜单弹窗与抽屉：FSRS 设置（居中模态）+ 主题（右侧抽屉）==');
    els.fsrsEnabledToggle.checked = true;
    els.fsrsEnabledToggle.trigger('change');
    assert(els.fsrsSettingsRow.hidden === false, 'FSRS 启用后「FSRS 设置」入口出现');
    els.fsrsSettingsBtn.trigger('click');
    assert(els.fsrsSettingsDialog.open, '「FSRS 设置」按钮打开对话框');
    els.fsrsSettingsDialog.trigger('click');
    assert(!els.fsrsSettingsDialog.open, '点击空白处关闭 FSRS 设置对话框');
    els.fsrsSettingsBtn.trigger('click');
    els.fsrsSettingsDialogClose.trigger('click');
    assert(!els.fsrsSettingsDialog.open, '× 按钮关闭 FSRS 设置对话框');
    /* 记忆保持率：合法自定义直接生效并持久化；越界/留空回落 0.90（FSRS-7 求解要求 0<dr<1） */
    els.retentionInput.value = '0.95';
    els.retentionInput.trigger('change');
    assert(Number(els.retentionInput.value) === 0.95 && JSON.parse(store.get('quiz_settings')).retention === 0.95, `合法保持率保留: "${els.retentionInput.value}"`);
    assert(/记忆保持率已设为 0\.95/.test(els.snackbar.textContent), `保持率变更提示: "${els.snackbar.textContent}"`);
    els.retentionInput.value = '1.5';
    els.retentionInput.trigger('change');
    assert(Number(els.retentionInput.value) === 0.9 && JSON.parse(store.get('quiz_settings')).retention === 0.9, '越界保持率回落 0.90');
    els.retentionInput.value = '';
    els.retentionInput.trigger('change');
    assert(JSON.parse(store.get('quiz_settings')).retention === 0.9, '留空保持率回落 0.90（引擎不因非法值构造失败）');
    els.retentionInput.value = '0.9';
    els.retentionInput.trigger('change');
    els.fsrsEnabledToggle.checked = false;
    els.fsrsEnabledToggle.trigger('change');
    assert(els.fsrsSettingsRow.hidden, '关闭 FSRS 后入口隐藏');
    /* 复位：后续小节的答题流程默认跑在非 FSRS 模式 */
    els.themeDrawerBtn.trigger('click');
    assert(els.themeDrawer.open, '「主题设置」打开右侧抽屉');
    els.themeDrawer.trigger('click');
    assert(!els.themeDrawer.open, '点击遮罩关闭主题抽屉');
    assert(els.themeCurrentValue.textContent === '跟随系统', '选择器收进抽屉后菜单入口仍回显当前主题');

    console.log('== 13.2 设置抽屉：菜单只留入口 + 摘要，开关在抽屉里照常生效 ==');
    els.settingsDrawerBtn.trigger('click');
    assert(els.settingsDrawer.open, '「打开设置」打开右侧抽屉');
    els.autoNextToggle.checked = true;
    els.autoNextToggle.trigger('change');
    els.autoNextDelay.value = '1.2';
    els.autoNextDelay.trigger('change');
    els.showHistoryToggle.checked = true;
    els.showHistoryToggle.trigger('change');
    assert(JSON.parse(store.get('quiz_settings')).autoDelay === 1.2, '抽屉内改延迟即时持久化');
    assert(els.settingsSummary.textContent === '自动下一题 1.2s · 显示历史', `菜单入口回显已开启项: "${els.settingsSummary.textContent}"`);
    els.fsrsEnabledToggle.checked = true;
    els.fsrsEnabledToggle.trigger('change');
    assert(!els.fsrsSettingsRow.hidden, 'FSRS 启用后抽屉内出现「FSRS 设置」入口');
    assert(/FSRS$/.test(els.settingsSummary.textContent), `启用 FSRS 后摘要追加: "${els.settingsSummary.textContent}"`);
    /* 抽屉之上再叠居中模态：子弹窗关闭不能连带关掉设置抽屉 */
    els.fsrsSettingsBtn.trigger('click');
    assert(els.fsrsSettingsDialog.open && els.settingsDrawer.open, 'FSRS 设置弹窗叠在设置抽屉之上');
    els.fsrsSettingsDialogClose.trigger('click');
    assert(!els.fsrsSettingsDialog.open && els.settingsDrawer.open, '关闭子弹窗后设置抽屉仍打开');
    els.fsrsEnabledToggle.checked = false;
    els.fsrsEnabledToggle.trigger('change');
    els.autoNextDelay.value = '0.5';
    els.autoNextDelay.trigger('change');
    assert(els.settingsSummary.textContent === '自动下一题 0.5s · 显示历史', `关闭项从摘要移除: "${els.settingsSummary.textContent}"`);
    els.settingsDrawerClose.trigger('click');
    assert(!els.settingsDrawer.open, '× 按钮关闭设置抽屉');
    els.settingsDrawerBtn.trigger('click');
    els.settingsDrawer.trigger('click');
    assert(!els.settingsDrawer.open, '点击遮罩关闭设置抽屉');

    console.log('== 14. 多行题干续行 + 代码块内容保护 ==');
    els.fileInput.files = [{ name: 'multi.md', text: async () => [
        '## 一、单选题',
        '',
        '[Q] 心脏位于胸腔',
        '的哪个位置？',
        '[A] 左前方',
        '[B] 右前方',
        '[T] A',
        '**解析：** 见代码：',
        '```',
        '# 注释不是标题',
        '**不是加粗**',
        '```',
        '',
        '### 2. 二选一',
        'A. 甲',
        'B. 乙',
        '**答案： B**',
        '**解析：** 使用 `**行内代码**` 原样。',
    ].join('\n') }];
    els.fileInput.trigger('change');
    await flush();
    assert(/成功加载 2 题/.test(els.fileStatus.innerText), `多行题干与代码块题库解析: "${els.fileStatus.innerText}"`);
    assert(els.fileInput.value === '', '再次导入后文件选择器已清空');

    /* 解析器类本体（第 15 节 MarkdownParser 同款做法）：下面几节按题库文本直接验解析语义 */
    const QuestionParser = new Function(`${html.slice(html.indexOf('class QuestionParser'), html.indexOf('/* ===== Quiz State ===== */'))}\nreturn QuestionParser;`)();
    /* 回归：`**解析：** 内容` 是 doc/示例.md 文档里的标准写法，正文必须真的被捕获。
       曾经为了兼容 PDF 题库的 `答案分析：` 把 explain 改成多分支，其中一支只匹配
       `**解析：**` 前缀而没有捕获组 → m[1] 为 undefined，所有解析静默变空。 */
    const ep = new QuestionParser();
    const eqs = ep.parseMarkdown([
        '## 一、单选题',
        '### 1. 甲题', 'A. 甲', 'B. 乙', '**答案： A**', '**解析：** 星号标题 + 空格。',
        '### 2. 乙题', 'A. 甲', 'B. 乙', '**答案： A**', '**解析：**紧挨星号。',
        '### 3. 丙题', 'A. 甲', 'B. 乙', '**答案： A**', '答案分析： PDF 题库常见的裸标签。',
        '### 4. 丁题', 'A. 甲', 'B. 乙', '**答案： A**', '解析：裸标签无星号。',
    ].join('\n'), 'explain.md');
    assert(JSON.stringify(eqs.map(q => q.explanation)) === JSON.stringify(['星号标题 + 空格。', '紧挨星号。', 'PDF 题库常见的裸标签。', '裸标签无星号。']),
        `四种解析写法（**解析：** x / **解析：**x / 答案分析：x / 解析：x）都能捕获正文: ${JSON.stringify(eqs.map(q => q.explanation))}`);

    console.log('== 15. MarkdownParser：代码/行内代码内容不被二次改写 ==');
    const escSrc = html.match(/const esc = [^\n]*\n/)[0];
    const parserClass = html.slice(html.indexOf('class MarkdownParser'), html.indexOf('/* ===== Timer'));
    const makeParser = new Function(`${escSrc}\n${parserClass}\nreturn MarkdownParser;`);
    const MarkdownParser = makeParser();
    const parsed = MarkdownParser.parse('使用 `**行内代码**` 与 \n\n\`\`\`js\n# 注释不是标题\n**不是加粗**\n\`\`\`');
    assert(parsed.includes('<code>**行内代码**</code>') && !parsed.includes('<strong>**行内代码**</strong>'), '行内代码内容不被加粗');
    assert(parsed.includes('<pre><code>js\n# 注释不是标题\n**不是加粗**\n</code></pre>'), '代码块内容原样保留（无 <h3>/加粗/<br>）');
    assert(!parsed.includes('<h3>'), '代码块内 # 行未被转为标题');

    console.log('== 15. MarkdownParser：XSS 白名单（题库文本整体转义，仅放行 br/sub/sup） ==');
    /* 回归：曾经只转义 markdown 捕获组，组外 <img onerror> 原样进 innerHTML（CSP 含 unsafe-inline 拦不住） */
    const xss = MarkdownParser.parse('<img src=x onerror=alert(1)> 与 <script>alert(2)</script> 及 <b onclick=alert(3)>粗</b>');
    assert(!/<(img|script|b)[\s>]/i.test(xss), `白名单外标签全部转义（无原生 <img>/<script>/<b>）: ${xss}`);
    assert(xss.includes('&lt;img') && xss.includes('&lt;script&gt;'), '危险标签以纯文本显示');
    const wl = MarkdownParser.parse('H<sub>2</sub>O 与 E=mc<sup>2</sup>，1<br>2 换行 <BR/> 大写');
    assert(wl.includes('<sub>2</sub>') && wl.includes('<sup>2</sup>'), '化学式上下标 <sub>/<sup> 仍渲染');
    assert((wl.match(/<br>/g) || []).length === 2, '白名单 <br>（含大写自闭合 <BR/>）仍渲染');
    const attr = MarkdownParser.parse('<sub onclick=alert(1)>x</sub>');
    assert(attr.includes('&lt;sub') && !attr.includes('<sub '), '带属性的白名单标签不放行');
    const codeWl = MarkdownParser.parse('`<br>` 与 <br>');
    assert(codeWl.includes('<code>&lt;br&gt;</code>'), '行内代码里的 <br> 按字面显示');
    const boldWl = MarkdownParser.parse('**H<sub>2</sub>O**');
    assert(boldWl.includes('<strong>H<sub>2</sub>O</strong>'), '加粗与白名单标签可嵌套');

    console.log('== 15. 随机选项排列：顺序稳定（多次 render 不跳位）、开关恢复、序号按位置重编 ==');
    /* 反馈面板同样是 innerHTML 字符串：按 data-rating 解析四档按钮及其高亮状态 */
    const ratingButtons = () => [...els.answerFeedback.innerHTML.matchAll(/<button[^>]*data-rating="(\d)"[^>]*>/g)]
        .map(m => ({ rating: +m[1], accent: m[0].includes('btn-accent'), pressed: m[0].includes('aria-pressed="true"'), el: els.answerFeedback }));
    const renderedOptions = () => [...(els.questionContainer.innerHTML.matchAll(/<button[^>]*class="option[^"]*"[^>]*data-key="([A-E])"[^>]*>(?:<span>)?([^<]*)/g))]
        .map(m => ({ key: m[1], text: m[2] }));
    els.fileInput.files = [{ name: 'shuffle.md', text: async () => [
        '## 一、单选题',
        '',
        '### 1. 选项顺序题',   /* 稳定洗牌对该题干为反序：[B, A] */
        'A. 甲',
        'B. 乙',
        '**答案： A**',
    ].join('\n') }];
    els.fileInput.trigger('change');
    await flush();
    assert(els.shuffleOptionsToggle.checked === false, '默认关闭随机选项排列');
    els.startQuizBtn.click();
    await flush();
    assert(JSON.stringify(renderedOptions()) === JSON.stringify([{ key: 'A', text: 'A. 甲' }, { key: 'B', text: 'B. 乙' }]), `关闭时保持原始顺序: ${JSON.stringify(renderedOptions())}`);
    dispatchKey('1');
    await flush();
    assert(String(els.correctCount.textContent) === '1', '原始顺序下按 1 → A 判对');
    els.navSubmitBtn.click();
    await flush();
    /* 开启随机排列：当前题立即按稳定顺序重排（该题为反序 → B 在前） */
    els.shuffleOptionsToggle.checked = true;
    els.shuffleOptionsToggle.trigger('change');
    await flush();
    assert(/已开启随机选项排列/.test(els.snackbar.textContent), `开启提示: "${els.snackbar.textContent}"`);
    const shuffled1 = renderedOptions();
    assert(JSON.stringify(shuffled1) === JSON.stringify([{ key: 'B', text: 'A. 乙' }, { key: 'A', text: 'B. 甲' }]), `开启后按稳定顺序重排，序号按显示位置重编（原始 B 显示为 A）: ${JSON.stringify(shuffled1)}`);
    /* 稳定性：反馈/评分/重渲染都不会再次重排 */
    dispatchKey('2'); // 屏幕上第 2 项 = 原始 A → 判对
    await flush();
    assert(String(els.correctCount.textContent) === '1', '序号重编后按 2 = 选中屏幕上第 2 项（原始 A），答案判定正确');
    els.restartBtn.click();
    await flush();
    els.menuPanel.trigger('toggle');
    els.menuPanel.trigger('toggle');
    assert(JSON.stringify(renderedOptions()) === JSON.stringify(shuffled1), `重新开始后同一题顺序不变: ${JSON.stringify(renderedOptions())}`);
    /* 关闭后恢复原始顺序 */
    els.shuffleOptionsToggle.checked = false;
    els.shuffleOptionsToggle.trigger('change');
    await flush();
    assert(JSON.stringify(renderedOptions()) === JSON.stringify([{ key: 'A', text: 'A. 甲' }, { key: 'B', text: 'B. 乙' }]), `关闭后恢复原始顺序: ${JSON.stringify(renderedOptions())}`);
    /* 洗牌函数本身的确定性（直接取 index.html 的实现，按大括号配平截取完整箭头函数体） */
    const srcOf = marker => {
        const s = html.indexOf(marker);
        const open = html.indexOf('{', s);
        let depth = 0;
        for (let i = open; i < html.length; i++) {
            if (html[i] === '{') depth++;
            else if (html[i] === '}' && --depth === 0) return html.slice(s, i + 1);
        }
        throw new Error('未找到函数体: ' + marker);
    };
    const orderFactory = new Function(`${srcOf('const hashSeed')};\n${srcOf('const shuffledOrder')};\nreturn { hashSeed, shuffledOrder };`);
    const { hashSeed, shuffledOrder } = orderFactory();
    assert(JSON.stringify(shuffledOrder(5, hashSeed('题目甲'))) === JSON.stringify(shuffledOrder(5, hashSeed('题目甲'))), '同一题干两次洗牌结果一致（稳定）');
    assert(JSON.stringify([...shuffledOrder(6, hashSeed('题目甲'))].sort()) === JSON.stringify([0, 1, 2, 3, 4, 5]), '洗牌结果是 0..n-1 的排列（不丢不重）');

    console.log('== 16. 答题流程：普通模式作答/导航/交卷/错题回顾/重新开始 ==');
    els.autoNextToggle.checked = false; // 关闭自动下一题，保证断言时序
    els.autoNextToggle.trigger('change');
    els.fileInput.files = [{ name: 'flow.md', text: async () => [
        '## 一、单选题',
        '',
        '### 1. 第一题',
        'A. 甲',
        'B. 乙',
        '**答案： A**',
        '**解析：** 解析一。',
        '',
        '### 2. 第二题',
        'A. 甲',
        'B. 乙',
        '**答案： A**',
    ].join('\n') }];
    els.fileInput.trigger('change');
    await flush();
    els.startQuizBtn.click();
    await flush();
    assert(!els.quizSection.classList.contains('hidden'), '开始后答题区显示');
    assert(String(els.totalQ.textContent) === '2', '总题数显示 2');
    assert(els.questionContainer.innerHTML.includes('第一题'), '第 1 题题干已渲染');
    assert(String(els.currentQ.textContent) === '1', '当前题号 1');

    dispatchKey('1'); // 选 A → 正确
    await flush();
    assert(!els.answerFeedback.classList.contains('hidden'), '作答后反馈显示');
    assert(els.answerFeedback.innerHTML.includes('正确'), '答对反馈');
    assert(String(els.correctCount.textContent) === '1', '正确计数 1');

    dispatchKey('ArrowRight');
    await flush();
    assert(String(els.currentQ.textContent) === '2', '导航到第 2 题');
    dispatchKey('2'); // 选 B → 错误
    await flush();
    assert(els.answerFeedback.innerHTML.includes('错误'), '答错反馈');
    assert(els.answerFeedback.innerHTML.includes('您的答案'), '错误时展示您的答案/正确答案');
    assert(String(els.incorrectCount.textContent) === '1', '错误计数 1');

    els.navSubmitBtn.click();
    await flush();
    assert(!els.resultSection.classList.contains('hidden'), '交卷后结果区显示');
    assert(String(els.resCorrect.textContent) === '1' && String(els.resIncorrect.textContent) === '1' && String(els.resUnanswered.textContent) === '0', '结果统计 1/1/0');
    els.reviewBtn.click();
    assert(els.wrongContainer.innerHTML.includes('错题回顾') && els.wrongContainer.innerHTML.includes('第二题'), '错题回顾列出错题');

    els.restartBtn.click();
    await flush();
    assert(!els.quizSection.classList.contains('hidden'), '重新开始后答题区显示');
    assert(els.resultSection.classList.contains('hidden'), '结果区已隐藏');
    assert(String(els.totalQ.textContent) === '2', '重新开始后总题数仍为 2');

    console.log('== 17. FSRS 模式：评分 → 交卷 → 重新开始（队列重建后题数更新） ==');
    els.fsrsEnabledToggle.checked = true;
    els.fsrsEnabledToggle.trigger('change');
    els.startQuizBtn.click();
    await flush();
    assert(!els.quizSection.classList.contains('hidden'), 'FSRS 模式开始答题');
    assert(String(els.totalQ.textContent) === '2', 'FSRS 首次队列 2 题（全部新卡）');
    dispatchKey('1'); // 作答：自动评分已无开关，作答瞬间直接打分
    await flush();
    assert(/已评分「(简单|良好|困难|忘记了)」/.test(els.answerFeedback.innerHTML), 'FSRS 作答即自动评分（不再有手动评分条）');
    assert(els.answerFeedback.innerHTML.includes('rating-bar--relevel'), '自动评分后评分条变成「改评价」条');
    dispatchKey('3'); // 改评价为 Good
    await flush();
    assert(els.answerFeedback.innerHTML.includes('下次复习'), '改评价后显示下次复习时间');
    els.menuPanel.trigger('toggle'); // 菜单刷新 → 复习数据摘要
    assert(String(els.fsrsTotalCards.textContent) === '3', `已写入 1 张复习卡，且换题库不再清理孤儿卡（10.7 导入的 2 张仍在）: "${els.fsrsTotalCards.textContent}"`);
    els.navSubmitBtn.click();
    await flush();
    els.restartBtn.click();
    await flush();
    assert(String(els.totalQ.textContent) === '1', '重建队列后总题数更新为 1（仅剩新卡）');

    console.log('== 18. FSRS 评分后可改评价（重评从原始卡快照重算，间隔不滚雪球）+ 分钟级学习步重排队尾 ==');
    /* 预置一张到期卡：让本题走「已有记录」路径，避免新卡基线恰好也等于空卡而掩盖快照错误。
       必须经 FsrsStore.save 写入：FsrsStore 有内存缓存，直接写 localStorage 不会被读到。
       期望值同样由 index.html 里的 FsrsEngine 现算（间隔取决于卡上的 stability/stabilityFast/
       difficulty 与毫秒级 elapsed，写死数字会失真）。 */
    const fsimSrc = html.slice(html.indexOf('const FSRS_STATE'), html.indexOf('/* ===== FsrsStore'));
    const FsrsEngine = new Function(`${fsimSrc}\nreturn FsrsEngine;`)();
    const simEngine = new FsrsEngine();
    const cardShape = next => ({
        dueAt: next.dueAt instanceof Date ? next.dueAt.getTime() : next.dueAt,
        lastReviewAt: next.lastReviewAt ? (next.lastReviewAt instanceof Date ? next.lastReviewAt.getTime() : next.lastReviewAt) : null,
        stability: next.stability, stabilityFast: next.stabilityFast, difficulty: next.difficulty,
        scheduledDays: next.scheduledDays, learningStep: next.learningStep, scheduleStatus: next.scheduleStatus,
        state: next.state, reps: next.reps, lapses: next.lapses,
    });
    const baseCard = { dueAt: Date.now() - 1000, lastReviewAt: Date.now() - 5 * 86400000, stability: 5, stabilityFast: 4, difficulty: 5, scheduledDays: 5, learningStep: 0, scheduleStatus: 'review', state: 2, reps: 3, lapses: 0 };
    sandbox.FsrsStore.save({ '重评题': baseCard });
    assert(JSON.parse(store.get('fsrs_cards_v2'))['重评题'].stability === 5, '预置到期卡已落盘（v2 卡表）');
    els.fileInput.files = [{ name: 'relevel.md', text: async () => [
        '## 一、单选题',
        '',
        '### 1. 重评题',
        'A. 甲',
        'B. 乙',
        '**答案： A**',
        '**解析：** 重评解析。',
    ].join('\n') }];
    els.fileInput.trigger('change');
    await flush();
    els.startQuizBtn.click();
    await flush();
    assert(String(els.totalQ.textContent) === '1', '到期卡进入复习队列');
    const navButtons = () => els.questionNav.children.length;
    const navBefore = navButtons();
    dispatchKey('1');
    await flush();
    assert(els.answerFeedback.innerHTML.includes('评分'), '作答后显示评分条');
    dispatchKey('3'); /* Good */
    await flush();
    const cardAfter3 = JSON.parse(store.get('fsrs_cards_v2'))['重评题'];
    const expect3 = cardShape(simEngine.next(baseCard, new Date(cardAfter3.lastReviewAt), 3));
    assert(cardAfter3.reps === 4 && cardAfter3.stability === expect3.stability, `首次评分 Good 基于原始卡（reps 3→4, stability ${baseCard.stability}→${expect3.stability}）: ${JSON.stringify(cardAfter3)}`);
    assert(Math.abs(cardAfter3.dueAt - expect3.dueAt) <= 2 && cardAfter3.scheduledDays === expect3.scheduledDays, `首次评分与 engine.next(原始卡, now, Good) 完全一致（dueAt/scheduledDays 同步）`);
    assert(cardAfter3.stabilityFast === expect3.stabilityFast, `FSRS-7 快轨迹同步写入（stabilityFast ${baseCard.stabilityFast}→${expect3.stabilityFast}）`);
    assert(els.answerFeedback.innerHTML.includes('rating-bar--relevel'), '已评分后显示可改评价的评分条');
    const ratingBtns = ratingButtons();
    assert(ratingBtns.length === 4, `重评条含四档按钮: ${ratingBtns.length}`);
    assert(ratingBtns[2].accent && ratingBtns[2].pressed, '当前档（良好）高亮且 aria-pressed=true');
    assert(!ratingBtns[0].accent, '非当前档不高亮');
    assert(els.answerFeedback.innerHTML.includes('修改将重新计算下次复习'), '提示重评会重新计算');
    /* 记录沙箱定时器：验证分钟级学习步「到点才入队」——延迟≈10 分钟的入队定时器是否被排定/取消/触发。
       包装仍委托真实 setTimeout（其余用例行为不变），仅额外记录；用例末尾恢复真实定时器。 */
    const realSetTimeout = sandbox.setTimeout, realClearTimeout = sandbox.clearTimeout;
    const requeueLog = [];
    sandbox.setTimeout = (cb, delay, ...rest) => { const id = realSetTimeout(cb, delay, ...rest); requeueLog.push({ id, delay, cb, cleared: false }); return id; };
    sandbox.clearTimeout = (id) => { const e = requeueLog.find(x => x.id === id); if (e) e.cleared = true; return realClearTimeout(id); };
    const activeRequeueTimer = () => requeueLog.find(e => !e.cleared && e.delay > 300000);
    /* 键盘改评价：1 = 忘记了 → FSRS-7 给出 10 分钟的学习步（未到毕业间隔） */
    dispatchKey('1');
    await flush();
    const cardAfter1 = JSON.parse(store.get('fsrs_cards_v2'))['重评题'];
    const expect1 = cardShape(simEngine.next(baseCard, new Date(cardAfter1.lastReviewAt), 1));
    assert(cardAfter1.stability === expect1.stability && cardAfter1.reps === 4, `改评价为「忘记了」仍从原始卡重算（stability ${expect3.stability}→${expect1.stability}，reps 仍为 4）: ${JSON.stringify(cardAfter1)}`);
    assert(cardAfter1.dueAt === expect1.dueAt && cardAfter1.dueAt < cardAfter3.dueAt, '改评价后下次复习时间随之重算（更早）');
    assert(/已改为/.test(els.snackbar.textContent), `改评价提示: "${els.snackbar.textContent}"`);
    assert(ratingButtons()[0].accent, '改评价后高亮切到新档位（忘记了）');
    /* FSRS-7 分钟级语义：10 分钟后再见 → 面板按「分钟后」表述；副本「到点才入队」，未到点不出现在待答区 */
    assert(cardAfter1.scheduledDays < 1 && Math.abs(cardAfter1.scheduledDays * 1440 - 10) < 1e-6, `复习失败的间隔为 10 分钟（${cardAfter1.scheduledDays} 天）`);
    assert(cardAfter1.state === 3 && cardAfter1.lapses === 1, '复习态 + 忘记了 → 进入重学并计一次遗忘');
    assert(els.answerFeedback.innerHTML.includes('下次复习：10 分钟后'), `下次复习按分钟表述: ${(els.answerFeedback.innerHTML.match(/下次复习：[^<]*/) ?? [''])[0]}`);
    assert(String(els.totalQ.textContent) === '1' && navButtons() === navBefore, `未到复习时间不追加副本（总题数仍 1，导航不变）: totalQ=${els.totalQ.textContent} nav=${navButtons()}`);
    const againTimer = activeRequeueTimer();
    assert(againTimer && Math.abs(againTimer.delay - 600000) < 5000, `已排定 10 分钟后入队的定时器（delay≈600000ms）: ${againTimer && againTimer.delay}`);
    /* 改评价为「简单」（≥1 天）→ 毕业：取消未到点的入队定时器，待答区仍无副本 */
    dispatchKey('4');
    await flush();
    const cardAfter4 = JSON.parse(store.get('fsrs_cards_v2'))['重评题'];
    const expect4 = cardShape(simEngine.next(baseCard, new Date(cardAfter4.lastReviewAt), 4));
    assert(cardAfter4.stability === expect4.stability && cardAfter4.reps === 4, `改评价为「简单」同样从原始卡重算: ${JSON.stringify(cardAfter4)}`);
    assert(String(els.totalQ.textContent) === '1' && navButtons() === navBefore, '毕业档（≥1 天）不追加副本，待答区仍无副本');
    assert(againTimer.cleared && !activeRequeueTimer(), '改回毕业档后取消未到点的入队定时器');
    /* 刷新后的「下次复习/用时」面板：档位文案与 due 一致（QuizState 的 rating/nextDue 私有，
       这里用渲染结果验证它确实被同步刷新） */
    assert(els.answerFeedback.innerHTML.includes('已评分「简单」'), `面板显示当前评分: ${els.answerFeedback.innerHTML.slice(0, 200)}`);
    const daysText = `下次复习：${Math.max(1, Math.round(cardAfter4.scheduledDays))} 天后`;
    assert(els.answerFeedback.innerHTML.includes(daysText), `面板显示与重算结果一致的下次复习时间（${daysText}）`);
    assert(/用时/.test(els.answerFeedback.innerHTML), '面板显示本题用时');
    /* 点当前档不重算：再评 4 不应改变任何字段 */
    const snapshot4 = store.get('fsrs_cards_v2');
    dispatchKey('4');
    await flush();
    assert(store.get('fsrs_cards_v2') === snapshot4, '重复选择当前档不重算（卡数据不变）');
    /* 连续重评不会滚雪球：始终等价于 engine.next(原始卡, now, rating) */
    dispatchKey('3');
    await flush();
    const cardBack3 = JSON.parse(store.get('fsrs_cards_v2'))['重评题'];
    /* dueAt 必须按各自评分时刻重算（两次调用相隔数 ms，绝对时刻必然不同）。
       FSRS-7 的 elapsed 按毫秒折算，故用相对容差比较 —— 结果同量级即证明「无滚雪球」：
       间隔只取决于原始卡 + 当前档位，与之前评过什么无关 */
    const relClose = (a, b) => Math.abs(a - b) <= Math.max(1e-6, Math.abs(b) * 1e-6);
    assert(relClose(cardBack3.stability, cardAfter3.stability) && relClose(cardBack3.scheduledDays, cardAfter3.scheduledDays), `反复重评回到 Good 与首次一致（无滚雪球）: ${cardBack3.stability}/${cardBack3.scheduledDays}天 vs ${cardAfter3.stability}/${cardAfter3.scheduledDays}天`);
    assert(cardBack3.lastReviewAt >= baseCard.lastReviewAt, 'reps 与 lastReviewAt 由原始卡 + 当前时刻决定');
    /* 答对可改评价；答错同理，且判定仍以原始答案为准 */
    assert(els.answerFeedback.innerHTML.includes('正确'), '改评价不影响对错判定');
    /* 到点才入队：再评「忘记了」排定 10 分钟定时器，手动触发（模拟到点）后副本才追加到队尾 */
    dispatchKey('1');
    await flush();
    assert(String(els.totalQ.textContent) === '1' && navButtons() === navBefore, '到点前仍不追加副本');
    const dueTimer = activeRequeueTimer();
    assert(dueTimer, '再次评「忘记了」重新排定入队定时器');
    realClearTimeout(dueTimer.id); dueTimer.cleared = true; dueTimer.cb(); /* 模拟 10 分钟到点 */
    await flush();
    assert(String(els.totalQ.textContent) === '2' && navButtons() === navBefore + 1, `到点后副本追加到队尾（总题数 1→2，导航 +1）: totalQ=${els.totalQ.textContent} nav=${navButtons()}`);
    /* 恢复真实定时器，避免影响后续用例 */
    sandbox.setTimeout = realSetTimeout; sandbox.clearTimeout = realClearTimeout;

    console.log('== 19. Timer 自动暂停：答题后停表 / 切题恢复 / 后台不累计 / 重复事件幂等 ==');
    /* 假时钟：Timer 通过全局 performance.now() 取时，替换沙箱里的 performance 即可精确驱动 */
    let fakeMs = 1000000;
    sandbox.performance = { now: () => fakeMs };
    store.set('fsrs_cards_v2', JSON.stringify({})); /* 清空复习卡：让两道题都作为新卡入队 */
    sandbox.FsrsStore.save({});
    els.fsrsEnabledToggle.checked = false;
    els.fsrsEnabledToggle.trigger('change');
    els.autoNextToggle.checked = false;
    els.autoNextToggle.trigger('change');
    setVisibility('visible');
    els.fileInput.files = [{ name: 'timing.md', text: async () => [
        '## 一、单选题',
        '',
        '### 1. 计时题一',
        'A. 甲',
        'B. 乙',
        '**答案： A**',
        '',
        '### 2. 计时题二',
        'A. 甲',
        'B. 乙',
        '**答案： A**',
    ].join('\n') }];
    els.fileInput.trigger('change');
    await flush();
    els.startQuizBtn.click();
    await flush();
    fakeMs += 5000;
    dispatchKey('1'); /* 答对 → 立即停表 */
    await flush();
    assert(els.curTime.textContent === '00:05' && els.totalTime.textContent === '00:05', `作答后停表（本题/总用时均为 5s）: ${els.curTime.textContent}/${els.totalTime.textContent}`);
    assert(els.totalTime.classList.contains('timer-paused'), '暂停态对用户可见（弱化样式）');
    fakeMs += 50000; /* 解读解析 50s：不应计入 */
    assert(els.totalTime.textContent === '00:05' && els.curTime.textContent === '00:05', `答题后停留不计时: ${els.curTime.textContent}/${els.totalTime.textContent}`);
    /* 当前题已完成：切后台/回前台的 visible 不应把表重新拉起来 */
    setVisibility('hidden');
    fakeMs += 60000;
    setVisibility('hidden'); /* 重复 hidden：幂等，不重复结算 */
    assert(els.totalTime.textContent === '00:05', `已完成题回前台不自动续跑（重复 hidden 也安全）: ${els.totalTime.textContent}`);
    setVisibility('visible');
    assert(els.totalTime.classList.contains('timer-paused') && els.totalTime.textContent === '00:05', `当前题已完成时 visible 不恢复计时: ${els.totalTime.textContent}`);
    dispatchKey('ArrowRight'); /* 切到未作答的第 2 题 → 恢复计时 */
    await flush();
    assert(!els.totalTime.classList.contains('timer-paused'), '切到未答题后恢复计时（暂停样式移除）');
    fakeMs += 4000;
    dispatchKey('1');
    await flush();
    assert(els.curTime.textContent === '00:04', `第 2 题用时从切题时刻重新起算: ${els.curTime.textContent}`);
    assert(els.totalTime.textContent === '00:09', `总用时 = 5s + 4s（不含答题后的 110s）: ${els.totalTime.textContent}`);
    /* 当前题已完成：切回第 1 题保持暂停，单题显示冻结在原值 */
    dispatchKey('ArrowLeft');
    await flush();
    assert(els.totalTime.classList.contains('timer-paused'), '切回已作答的题保持暂停（不累计犹豫时间）');
    assert(els.curTime.textContent === '00:05', `已完成题的单题用时冻结在 5s: ${els.curTime.textContent}`);
    setVisibility('visible');
    els.restartBtn.click();
    await flush();
    fakeMs += 5000;
    dispatchKey('1');           /* 第 1 题答对 → 停表 */
    await flush();
    dispatchKey('ArrowRight');  /* 切到未作答的第 2 题 → 恢复计时 */
    await flush();
    assert(!els.totalTime.classList.contains('timer-paused'), '切到未作答的第 2 题再次恢复计时');
    fakeMs += 3000;
    setVisibility('hidden');
    const hideDisplay = els.totalTime.textContent;
    fakeMs += 300000; /* 后台 5 分钟 */
    setVisibility('hidden'); /* 重复 hidden：幂等 */
    assert(els.totalTime.textContent === hideDisplay, `后台期间界面停在停表值（重复 hidden 也不推进）: ${els.totalTime.textContent}`);
    setVisibility('visible');
    assert(!els.totalTime.classList.contains('timer-paused'), '回前台恢复计时');
    dispatchKey('ArrowLeft');   /* 切回第 1 题：暂停态切题会 emit 一次 tick，把真实累计值刷到界面 */
    await flush();
    assert(els.totalTime.classList.contains('timer-paused'), '切回已答完的第 1 题保持暂停');
    assert(els.totalTime.textContent === '00:08', `暂停时长不计入（累计 5s + 3s = 8s，不含后台 5 分钟）: ${els.totalTime.textContent}`);
    assert(els.curTime.textContent === '00:05', `已完成题单题用时冻结在 5s: ${els.curTime.textContent}`);
    setVisibility('visible'); /* 重复 visible：resume 幂等（当前题已完成，不应续跑） */
    assert(els.totalTime.classList.contains('timer-paused'), '当前题已完成时重复 visible 也不续跑');
    /* 暂停态切题的纯逻辑验证（走 index.html 的 Timer 本体，第 1.3 节同款注入） */
    const timerSrc2 = html.slice(html.indexOf('class Timer {'), html.indexOf('/* ===== Storage'))
        .replace(/\bperformance\.now\(\)/g, '__perf.now()')
        .replace(/\brequestAnimationFrame\(/g, '__raf(')
        .replace(/\bcancelAnimationFrame\(/g, '__caf(');
    let tNow = 0;
    const TimerClass = new Function('__perf', '__raf', '__caf', `${timerSrc2}\nreturn Timer;`)({ now: () => tNow }, () => 1, () => {});
    const ticks = [];
    const t2 = new TimerClass({ emit: (ev, payload) => { if (ev === 'timer:tick') ticks.push(payload); } });
    t2.start();                       /* t=0 */
    tNow = 4000;
    t2.switchQuestion(0, 1);          /* 运行中切题：结算 0 → 4s，新题基准重置 */
    assert(t2.getQuestionTime(0) === 4000, `运行中切题结算旧题 4s: ${t2.getQuestionTime(0)}`);
    assert(t2.getQuestionTime(1) === 0, `新题从 0 起算: ${t2.getQuestionTime(1)}`);
    tNow = 5000;
    t2.pause();                       /* 答完第 2 题 → 停表，单题 1s */
    assert(t2.getQuestionTime(1) === 1000, `停表结算当前题 1s: ${t2.getQuestionTime(1)}`);
    tNow = 30000;
    t2.switchQuestion(1, 0);          /* 暂停态切题：只改题号，不得重复 accrue */
    assert(t2.getQuestionTime(1) === 1000 && t2.getQuestionTime(0) === 4000, `暂停态切题不重复结算（Q1=4s/Q2=1s）: ${t2.getQuestionTime(0)}/${t2.getQuestionTime(1)}`);
    assert(ticks.at(-1).questionTime === 4000 && ticks.at(-1).totalTime === 5000, `暂停态切题的 tick 对应切过去的那一题: ${JSON.stringify(ticks.at(-1))}`);
    tNow = 40000;
    t2.resume();                      /* 从暂停恢复：暂停时长不计入 */
    assert(t2.getTotalTime() === 5000, `恢复后总用时仍为 5000ms（后台 35s 不计入）: ${t2.getTotalTime()}`);
    tNow = 42000;
    assert(t2.getQuestionTime(0) === 6000, `恢复后从当前题重新起算（4s + 2s）: ${t2.getQuestionTime(0)}`);
    t2.pause(); t2.pause();           /* 重复 pause 幂等 */
    assert(t2.getQuestionTime(0) === 6000 && t2.getTotalTime() === 7000, `重复 pause 幂等: ${t2.getQuestionTime(0)}/${t2.getTotalTime()}`);
    t2.resume(); t2.resume();         /* 重复 resume 幂等 */
    assert(t2.getTotalTime() === 7000, `重复 resume 幂等: ${t2.getTotalTime()}`);

    console.log('== 20. 主观题（填空/简答/论述）：解析 → 提交看参考答案 → 收起再自测 → 统计口径 → FSRS 手动评分 ==');
    els.fsrsEnabledToggle.checked = false;
    els.fsrsEnabledToggle.trigger('change');
    els.autoNextToggle.checked = false;
    els.autoNextToggle.trigger('change');
    store.set('fsrs_cards_v2', JSON.stringify({})); /* 清空复习卡：本节 6 题都按新卡入队 */
    sandbox.FsrsStore.save({});
    const subjMd = [
        '## 一、单选题',
        '',
        '### 1. 客观题甲',
        'A. 对',
        'B. 错',
        '**答案： A**',
        '**解析：** 客观解析。',
        '',
        '## 二、填空题',
        '',
        '### 1. 炮制方法大致可分为___、__五类。',
        '**答案：** 修治，水制。',
        '',
        '### 2. 答案跨行的填空题',
        '**答案：** 水火共制是指既要用水又要用火，常',
        '用方法有煮、蒸、炖、燀、淬等。',
        '**解析：** 填空解析。',
        '',
        '## 三、简答题',
        '',
        '### 1. 何谓中药的炮制？',
        '**答案：** 简答参考答案。',
        '',
        '## 四、论述题',
        '',
        '### 1. 中药炮制的目的是什么？',
        '**答案：** 论述参考答案。',
        '',
        '### 2. 混进主观题小节的选择题',
        'A. 甲',
        'B. 乙',
        '**答案： B**',
    ].join('\n');
    const sp = new QuestionParser();
    const sq = sp.parseMarkdown(subjMd, 'subjective.md');
    assert(sp.errors.length === 0, `填空/简答/论述小节不产生解析错误: ${JSON.stringify(sp.errors)}`);
    assert(sq.length === 6 && sq.filter(q => q.type === 'subjective').length === 4, `识别出 4 道主观题（共 ${sq.length} 题）`);
    assert(JSON.stringify(sq.filter(q => q.type === 'subjective').map(q => q.subtype)) === JSON.stringify(['fill', 'fill', 'short', 'essay']), `小节标题决定主观题细分: ${JSON.stringify(sq.map(q => q.subtype))}`);
    assert(sq[1].options.length === 0 && sq[1].answer === '修治，水制。', '填空题没有选项也能成立（只要有参考答案）');
    assert(sq[2].answer === '水火共制是指既要用水又要用火，常用方法有煮、蒸、炖、燀、淬等。', `PDF 换行的参考答案被续接而不是丢弃（中文之间不插空格）: "${sq[2].answer}"`);
    assert(sq[2].explanation === '填空解析。', '主观题同样支持解析行');
    assert(sq[5].type === 'single' && sq[5].subtype === null && sq[5].options.length === 2, '主观题小节里混进的选择题回落为客观题（选项不被吞掉，细分标签一并清除）');

    els.fileInput.files = [{ name: 'subjective.md', text: async () => subjMd }];
    els.fileInput.trigger('change');
    await flush();
    assert(/成功加载 6 题/.test(els.fileStatus.innerText), `导入结果: "${els.fileStatus.innerText}"`);
    assert(/含主观题 4 道（不批改）/.test(els.fileStatus.innerText), `导入提示点明主观题数量与「不批改」: "${els.fileStatus.innerText}"`);

    els.startQuizBtn.click();
    await flush();
    assert(String(els.totalQ.textContent) === '6', '总题数 6（客观 2 + 主观 4）');
    assert(!els.subjectiveStat.classList.contains('hidden'), '本卷含主观题 → 信息栏出现「主观」计数');
    assert(String(els.subjectiveCount.textContent) === '0' && String(els.unansweredCount.textContent) === '6', '四个计数之和恒等于总题数（主观按「已完成」累加，初始 0）');

    /* --- 填空题题面：无选项 + 提交按钮 + 不批改提示 --- */
    dispatchKey('ArrowRight');
    await flush();
    assert(els.questionContainer.innerHTML.includes('(填空)'), `题面标注细分题型: ${els.questionContainer.innerHTML.slice(0, 110)}`);
    assert(!/<button[^>]*class="option/.test(els.questionContainer.innerHTML), '主观题不渲染任何选项按钮');
    assert(els.questionContainer.innerHTML.includes('主观题不批改'), '提交前提示「不批改，先自行作答」');
    assert(els.answerFeedback.classList.contains('hidden'), '提交前不显示参考答案');
    const subjBtn = els.questionContainer.querySelector('#subjectiveSubmitBtn');
    assert(!!subjBtn && !subjBtn.disabled, '「提交答案」按钮可直接点（不像多选题要先选选项）');
    subjBtn.click();
    await flush();
    assert(!els.answerFeedback.classList.contains('hidden') && els.answerFeedback.innerHTML.includes('参考答案'), '提交后反馈面板显示「参考答案」');
    assert(els.answerFeedback.innerHTML.includes('修治，水制。'), '参考答案内容已渲染');
    assert(els.answerFeedback.innerHTML.includes('answer-feedback subjective'), '使用中性样式（不套用对/错配色）');
    assert(!els.answerFeedback.innerHTML.includes('正确') && !els.answerFeedback.innerHTML.includes('错误'), '主观题不批改：面板不出现对/错判定');
    assert(String(els.correctCount.textContent) === '0' && String(els.incorrectCount.textContent) === '0', '主观题不进正确/错误计数');
    assert(String(els.subjectiveCount.textContent) === '1' && String(els.unansweredCount.textContent) === '5', '计入答题数：主观 1、未答 5');
    assert(els.questionContainer.innerHTML.includes('收起答案') && els.questionContainer.innerHTML.includes('评分不受影响'), '提交后按钮变为「收起答案」并说明评分不受影响');

    /* --- 收起答案：回到未提交态，可再自测一遍 --- */
    els.questionContainer.querySelector('#subjectiveSubmitBtn').click();
    await flush();
    assert(els.answerFeedback.classList.contains('hidden'), '收起后参考答案隐藏');
    assert(els.questionContainer.innerHTML.includes('提交答案') && !els.questionContainer.innerHTML.includes('收起答案'), '按钮回到「提交答案」');
    assert(String(els.subjectiveCount.textContent) === '0' && String(els.unansweredCount.textContent) === '6', '收起后回到未完成（主观 0、未答 6）');
    dispatchKey('Enter');
    await flush();
    assert(els.answerFeedback.innerHTML.includes('修治，水制。'), 'Enter 快捷键同样能提交主观题');
    assert(String(els.subjectiveCount.textContent) === '1', 'Enter 提交后重新计入答题数');

    /* --- 客观题照常批改，交卷后统计口径：得分分母只算客观题 --- */
    store.set('quiz_stats', JSON.stringify({ sessions: 0, answered: 0, correct: 0, subjective: 0, timeMs: 0, daily: {}, recent: [] }));
    if (els.statsGrid.getAttribute('aria-pressed') === 'true') els.statsGrid.trigger('click'); /* 切回累计，便于断言 */
    dispatchKey('ArrowLeft');
    await flush();
    dispatchKey('2'); /* 客观题甲选 B → 错误 */
    await flush();
    assert(String(els.incorrectCount.textContent) === '1', '客观题照常批改（错误 1）');
    for (let i = 0; i < 5; i++) { dispatchKey('ArrowRight'); await flush(); }
    dispatchKey('2'); /* 末题（回落的选择题）选 B → 正确 */
    await flush();
    assert(String(els.correctCount.textContent) === '1' && String(els.currentQ.textContent) === '6', `走到第 6 题并答对: currentQ=${els.currentQ.textContent}`);
    els.navSubmitBtn.click();
    await flush();
    assert(String(els.resCorrect.textContent) === '1' && String(els.resIncorrect.textContent) === '1' && String(els.resSubjective.textContent) === '1' && String(els.resUnanswered.textContent) === '3', `结果页 1/1/1/3: ${els.resCorrect.textContent}/${els.resIncorrect.textContent}/${els.resSubjective.textContent}/${els.resUnanswered.textContent}`);
    assert(!els.resSubjectiveStat.classList.contains('hidden') && els.resultGrid.classList.contains('has-subjective'), '含主观题时结果页出现「主观」磁贴并切 4 列栅格');
    assert(String(els.totalScore.textContent) === '2' && String(els.scoreValue.textContent) === '1', `得分分母只算客观题（1/2）: ${els.scoreValue.textContent}/${els.totalScore.textContent}`);
    els.reviewBtn.click();
    assert(els.wrongContainer.innerHTML.includes('客观题甲'), '错题回顾列出答错的客观题');
    assert(!els.wrongContainer.innerHTML.includes('炮制方法大致可分为'), '错题回顾不含主观题（不批改 → 无所谓对错）');
    els.menuPanel.trigger('toggle');
    await flush();
    assert(String(els.ovAnswered.textContent) === '3', `概览答题数含主观题（1+1+1）: ${els.ovAnswered.textContent}`);
    assert(els.ovAccuracy.textContent === '50%', `概览正确率分母只算客观题（1/2）: ${els.ovAccuracy.textContent}`);
    assert(/总正确率（客观题）/.test(els.ovAccuracyLabel.textContent), `正确率标签点明口径: "${els.ovAccuracyLabel.textContent}"`);

    /* --- FSRS：主观题不参与自动评分，提交后手动选档 --- */
    els.fsrsEnabledToggle.checked = true;
    els.fsrsEnabledToggle.trigger('change');
    els.startQuizBtn.click();
    await flush();
    assert(String(els.totalQ.textContent) === '6', `FSRS 队列含全部 6 题（均为新卡）: ${els.totalQ.textContent}`);
    dispatchKey('ArrowRight'); /* 到填空题 */
    await flush();
    assert(els.answerFeedback.classList.contains('hidden'), 'FSRS 下主观题未提交时不显示面板');
    dispatchKey('Enter');
    await flush();
    assert(!/已评分/.test(els.answerFeedback.innerHTML), '主观题不参与「作答即自动评分」（没有对错可依据）');
    assert(els.answerFeedback.innerHTML.includes('修治，水制。'), 'FSRS 下提交后先显示参考答案');
    assert(ratingButtons().length === 4, '参考答案下方给出四档评分条');
    assert(ratingButtons()[2].accent && ratingButtons()[2].pressed, '预选「良好」而非「忘记了」（不批改 → 不能按答错处理）');
    assert(JSON.parse(store.get('fsrs_cards_v2'))['炮制方法大致可分为___、__五类。'] === undefined, '未评分前不写卡表');
    dispatchKey('2'); /* 手动评「困难」 */
    await flush();
    const subjCard = JSON.parse(store.get('fsrs_cards_v2'))['炮制方法大致可分为___、__五类。'];
    assert(!!subjCard && subjCard.reps === 1, `手动评分后才写入复习卡: ${JSON.stringify(subjCard)?.slice(0, 110)}`);
    assert(/已评分「困难」/.test(els.answerFeedback.innerHTML) && els.answerFeedback.innerHTML.includes('下次复习'), `评分结果与下次复习时间回显: ${els.answerFeedback.innerHTML.slice(0, 160)}`);
    assert(els.answerFeedback.innerHTML.includes('修治，水制。'), '评分后参考答案仍在（评分条之后）');
    assert(!els.questionContainer.innerHTML.includes('收起答案'), '已评分后不再提供「收起答案」（避免与评分结果打架）');

    /* --- 全主观题卷：不计得分 --- */
    els.fsrsEnabledToggle.checked = false;
    els.fsrsEnabledToggle.trigger('change');
    els.fileInput.files = [{ name: 'all-subjective.md', text: async () => ['## 一、简答题', '', '### 1. 何谓中药的炮制？', '**答案：** 参考答案。'].join('\n') }];
    els.fileInput.trigger('change');
    await flush();
    assert(/成功加载 1 题，含主观题 1 道/.test(els.fileStatus.innerText), `纯主观题题库可导入: "${els.fileStatus.innerText}"`);
    els.startQuizBtn.click();
    await flush();
    dispatchKey('Enter');
    await flush();
    els.navSubmitBtn.click();
    await flush();
    assert(String(els.totalScore.textContent) === '0' && String(els.resSubjective.textContent) === '1', `全主观题卷得分分母为 0: ${els.totalScore.textContent}`);
    assert(els.resultMsg.textContent === '本卷均为主观题，不计得分', `全主观题卷的结果文案: "${els.resultMsg.textContent}"`);

    /* --- 原始试卷格式的解析细节（不依赖具体题库文件） --- */
    const fmt = new QuestionParser();
    const fq = fmt.parseMarkdown([
        '（二）B型题（说明）',
        'A.甲 B.乙',
        'C.丙',
        '1.第一问：',
        '2.第二问：',
        '答案：1.A 2.C',
        '答案分析：甲对，故第1题答案应选A；丙对，故第2题答案应选C。',
        'A.子 B.丑',
        '3.第三问：',
        '答案：B',
        '4.第四问：',
        '答案：A',
    ].join('\n'), 'fmt.md');
    assert(fmt.errors.length === 0, `共用选项组解析零错误: ${JSON.stringify(fmt.errors)}`);
    assert(fq.length === 4 && fq[0].options.length === 3 && fq[1].options.length === 3 && fq[2].options.length === 2, `两组小题分别拿到各自的备选项: ${JSON.stringify(fq.map(q => q.options.map(o => o.text)))}`);
    assert(fq[0].answer === 'A' && fq[1].answer === 'C' && /第2小题/.test(fq[1].text), '合并答案「1.A 2.C」按题号分发并标注来源');
    assert(fq[0].explanation === '甲对，故第1题答案应选A；' && fq[1].explanation === '丙对，故第2题答案应选C。', `合并解析按题号分发: ${JSON.stringify(fq.map(q => q.explanation))}`);
    assert(fq[2].answer === 'B' && fq[3].answer === 'A' && fq[2].options[0].text === '子' && /第3小题/.test(fq[2].text), '共用选项组同样支持每题一行答案');
    const miss = new QuestionParser();
    const mq = miss.parseMarkdown(['（二）B型题（说明）', 'A.甲 B.乙', '1.有答案：', '2.没答案：', '答案：1.A'].join('\n'), 'miss.md');
    assert(mq.length === 1 && miss.errors.length === 1 && miss.errors[0].reason === '缺少答案', `共用选项组漏印答案时如实报错而不是静默丢题: ${JSON.stringify(miss.errors)}`);
    const label = new QuestionParser();
    const lq = label.parseMarkdown(['## 一、单选题', '1.甲', 'A .对', 'B．错', '正确答案：A', '【解析】入。', '2.乙', 'A、对', 'B、错', '【答案】B', '答案解析：出。'].join('\n'), 'label.md');
    assert(label.errors.length === 0 && lq.length === 2 && lq.every(q => q.options.length === 2) && lq[0].answer === 'A' && lq[0].explanation === '入。' && lq[1].answer === 'B' && lq[1].explanation === '出。', `兼容 正确答案 / 【答案】 / 【解析】 / 答案解析 / 选项号与点之间留空格: ${JSON.stringify(lq.map(q => [q.answer, q.explanation]))}`);

    /* --- 真实题库回归：doc/第三章 中药的炮制.md 原样零错误导入 ---
       这份题库是 PDF 直接转出的原始格式，不改题库文件也要能读：裸标题「（一）A1型题（…）」、
       裸题号「1.」、一行多个选项「A.润 B.漂 C.水飞」、组末合并答案「1.B 2.E」、
       合并且被版面切断的「答案分析：…；水火 / 共制法…」，以及填空/简答/论述三种主观题。 */
    const bankName = '第三章 中药的炮制.md';
    /* 题库文件属用户本地数据、不入库：缺失时跳过整块回归（其余用例不依赖它） */
    if (!fs.existsSync(`doc/${bankName}`)) {
        console.log('--（跳过）真实题库回归：doc/第三章 中药的炮制.md 不在本机 --');
    } else {
    const bankText = fs.readFileSync(`doc/${bankName}`, 'utf8');
    const bp = new QuestionParser();
    const bq = bp.parseMarkdown(bankText, bankName);
    assert(bp.errors.length === 0, `第三章原题库零解析错误: ${JSON.stringify(bp.errors)}`);
    assert(bq.length === 39, `第三章原题库共 39 题: ${bq.length}`);
    assert(bq.filter(q => q.type === 'single').length === 14 && bq.filter(q => q.type === 'multiple').length === 6, `客观题 14 单选 + 6 多选: ${JSON.stringify(bq.reduce((a, q) => (a[q.type] = (a[q.type] || 0) + 1, a), {}))}`);
    assert(JSON.stringify(bq.filter(q => q.type === 'subjective').reduce((a, q) => (a[q.subtype] = (a[q.subtype] || 0) + 1, a), {})) === JSON.stringify({ fill: 7, short: 9, essay: 3 }), '主观题 7 填空 + 9 简答 + 3 论述');
    assert(bq.every(q => !!q.answer), '每题都有参考答案');
    assert(bq.filter(q => q.type !== 'subjective').every(q => q.options.length >= 4 && q.explanation && [...q.answer].every(c => q.options.some(o => o.key === c))), '客观题选项/答案/解析齐备且答案字母都在选项内');
    assert(bq.filter(q => q.options.some(o => !o.text)).length === 0, 'OCR 丢字造成的空选项已全部补全（无空选项文本）');
    /* 一行多个选项：整行拆成 5 项，选项文本没有被切坏 */
    assert(JSON.stringify(bq[0].options.map(o => o.text)) === JSON.stringify(['润', '漂', '水飞', '淬', '燀']), `一行多选项拆分为 5 项: ${JSON.stringify(bq[0].options)}`);
    /* B/C 型题：小题共用组首的备选项，来源标注只贴一次；合并答案与合并解析按「第N题」分发 */
    assert(bq[6].text === '【B型题·第1小题，备选项共用】为了增强药物的活血作用，宜采用：' && bq[6].options.length === 5 && bq[6].answer === 'B', `B 型题第 1 小题整题成型: ${bq[6].text}`);
    assert(bq[6].explanation === '酒炙可增强药物的活血之功，故第1题答案应选B；' && bq[7].explanation === '盐炙可引药入肾和增强补肾作用，故第2题答案应选E。', `合并解析按「第N题」分回小题: ${bq[6].explanation} | ${bq[7].explanation}`);
    assert(bq.filter(q => /^【/.test(q.text)).length === 8 && bq.every(q => !/】[^【]*【/.test(q.text)), '8 道共用选项小题各带一个来源标注，且没有重复贴标');
    assert(bq[8].explanation.endsWith('故第3题答案应选B；') && bq[9].explanation.startsWith('水火共制法包括蒸、煮、炖、燀、淬等'), '被版面切断的合并解析续接后仍按题分发');
    assert(JSON.stringify(bq.slice(10, 14).map(q => q.answer)) === JSON.stringify(['A', 'B', 'B', 'C']) && bq[10].text.includes('【C型题·第1小题'), `C 型题四小题的答案与标注: ${JSON.stringify(bq.slice(10, 14).map(q => [q.text.slice(0, 14), q.answer]))}`);
    /* 「燀」字是 PDF 转出时系统性丢失的炮制术语，逐处点名验收（含 2 处按上下文推断补入的选项） */
    const opt = (q, k) => bq[q].options.find(o => o.key === k)?.text;
    assert(opt(0, 'E') === '燀' && opt(5, 'D') === '燀法' && /^燀法是将药物/.test(bq[5].explanation), 'A1 型题第 1/6 题的「燀」已补全（第 1 题 E 项为推断）');
    assert(opt(16, 'D') === '燀' && bq[16].answer === 'BCD' && opt(17, 'E') === '燀' && bq[17].answer === 'BC', 'X 型题第 3/4 题的空选项按解析推断补作「燀」');
    assert(bq[23].answer === '蒸，煮，炖，燀，淬。' && bq[35].text === '简述燀法的含义和主要目的。', '填空题第 4 题答案与简答题第 9 题题干的「燀」已补全');
    /* 端到端：原始题库走 UI 导入，题数与主观题统计正确 */
    els.fileInput.files = [{ name: bankName, text: async () => bankText }];
    els.fileInput.trigger('change');
    await flush();
    assert(/成功加载 39 题/.test(els.fileStatus.innerText) && /含主观题 19 道（不批改）/.test(els.fileStatus.innerText), `原始题库导入结果: "${els.fileStatus.innerText}"`);
    els.startQuizBtn.click();
    await flush();
    assert(String(els.totalQ.textContent) === '39', `原始题库开卷总题数 39: ${els.totalQ.textContent}`);
    } /* 真实题库回归块结束 */

    console.log('== 21. 多文件 / 文件夹导入：多选合并、去重、错误聚合、Web 文件夹、原生文件夹 ==');
    const q1 = '## 一、单选题\n\n### 1. 甲题\nA. 选项一\nB. 选项二\n**答案： A**\n';
    const q2 = '## 一、单选题\n\n### 1. 乙题\nA. 选项一\nB. 选项二\n**答案： B**\n';
    /* ① 一次多选：按文件拆分缓存（每个文件一份加载项），文件顺序按路径自然序 */
    els.fileInput.files = [
        { name: '第2章.md', text: async () => q2 },
        { name: '第1章.md', text: async () => q1 },
    ];
    els.fileInput.trigger('change');
    await flush();
    assert(/成功加载 2 题/.test(els.fileStatus.innerText), `多文件合并导入: "${els.fileStatus.innerText}"`);
    assert(/已按文件拆分缓存 2 份/.test(els.fileStatus.innerText), `拆分缓存提示: "${els.fileStatus.innerText}"`);
    const names = els.bankCacheList.children.slice(0, 2).map(c => c.querySelectorAll('.bank-cache-name')[0].textContent);
    assert(names[0] === '第2章.md' && names[1] === '第1章.md', `缓存按文件拆分、新的在前（文件按路径自然序保存）: "${names.join('、')}"`);
    /* 同名文件去重：同一文件不重复导入 */
    els.fileInput.files = [
        { name: '第1章.md', text: async () => q1 },
        { name: '第1章.md', text: async () => q1 },
    ];
    els.fileInput.trigger('change');
    await flush();
    assert(/成功加载 1 题/.test(els.fileStatus.innerText), `同名文件去重: "${els.fileStatus.innerText}"`);
    /* ② 错误聚合：多文件解析错误只列前 5 条 + 总数，不刷屏 */
    els.fileInput.files = Array.from({ length: 7 }, (_, i) => ({ name: `bad${i}.md`, text: async () => '这里没有题目' }));
    els.fileInput.trigger('change');
    await flush();
    assert(/…共 7 条/.test(els.fileStatus.innerText), `错误过多时聚合显示: "${els.fileStatus.innerText}"`);
    /* ③ Web 文件夹导入：按扩展名过滤 + 相对路径排序 + 跳过非题库文件提示 */
    els.folderInput.files = [
        { name: '图片.png', webkitRelativePath: '题库/图片.png', text: async () => '' },
        { name: 'b.md', webkitRelativePath: '题库/b.md', text: async () => q2 },
        { name: 'a.txt', webkitRelativePath: '题库/a.txt', text: async () => q1 },
    ];
    els.folderInput.trigger('change');
    await flush();
    assert(/成功加载 2 题/.test(els.fileStatus.innerText), `文件夹递归过滤导入: "${els.fileStatus.innerText}"`);
    assert(els.snackbar.textContent.includes('已跳过 1 个非题库文件'), `非题库文件跳过提示: "${els.snackbar.textContent}"`);
    assert(els.fileList.children[0]?.children[0]?.textContent === '题库/a.txt', '文件列表显示相对路径且按路径排序');
    assert(els.folderInput.value === '', '导入后文件夹选择器已清空（可重选同一文件夹）');
    /* 空文件夹（无题库文件）→ 明确提示 */
    els.folderInput.files = [{ name: 'x.png', text: async () => '' }];
    els.folderInput.trigger('change');
    await flush();
    assert(els.snackbar.textContent.includes('文件夹中没有题库文件'), `空文件夹提示: "${els.snackbar.textContent}"`);
    /* ④ 原生文件夹导入（APK）：插件返回文本 → 包成 File 走同一管线；缓存按文件拆分、名称去目录前缀 */
    let pickImpl = async () => ({ success: true, folderName: '题库', files: [
        { name: 'b.md', path: '第一章/b.md', text: q2 },
        { name: 'a.md', path: '第一章/a.md', text: q1 },
    ], skipped: 1, truncated: false });
    installBridge({ FolderImport: { pickFolder: async opts => pickImpl(opts) } });
    els.importFsrsDialog.showModal();
    els.importFolderBtn.trigger('click', { target: els.importFolderBtn });
    await flush();
    assert(/成功加载 2 题/.test(els.fileStatus.innerText), `原生文件夹导入: "${els.fileStatus.innerText}"`);
    assert(els.snackbar.textContent.includes('已跳过 1 个过大或无法读取的文件'), `原生跳过计数提示: "${els.snackbar.textContent}"`);
    const nativeNames = els.bankCacheList.children.slice(0, 2).map(c => c.querySelectorAll('.bank-cache-name')[0].textContent);
    assert(nativeNames[0] === 'b.md' && nativeNames[1] === 'a.md', `原生文件夹导入缓存按文件拆分（去目录前缀、新的在前）: "${nativeNames.join('、')}"`);
    /* 对话框「选择题库文件夹」入口同样路由到原生插件 */
    pickImpl = async () => ({ success: true, files: [{ name: 'c.md', path: 'c.md', text: q1 }] });
    els.importFsrsDialog.showModal();
    els.importFolderBtn.trigger('click');
    await flush();
    assert(!els.importFsrsDialog.open && /成功加载 1 题/.test(els.fileStatus.innerText), '对话框文件夹入口路由正确');
    /* 用户取消 → 静默，不改动状态、不提示错误 */
    pickImpl = async () => ({ success: false, cancelled: true });
    const statusBefore = els.fileStatus.innerText;
    els.importFsrsDialog.showModal();
    els.importFolderBtn.trigger('click', { target: els.importFolderBtn });
    await flush();
    assert(els.fileStatus.innerText === statusBefore, '取消文件夹选择时状态不变');
    /* 插件异常（如无系统选择器）→ 明确失败提示 */
    pickImpl = async () => { throw new Error('no picker'); };
    els.importFsrsDialog.showModal();
    els.importFolderBtn.trigger('click', { target: els.importFolderBtn });
    await flush();
    assert(els.snackbar.textContent.includes('文件夹导入失败'), `插件异常提示: "${els.snackbar.textContent}"`);
    installBridge({}); /* 复位桥桩 */

    console.log('== 21.5 缓存题库批量选择：勾选 → 全选 / 批量加载 / 批量删除 ==');
    /* 此时节前面用例已累积多份缓存（各若干题，新的在前），份数以列表实况为准 */
    const bankTotal = els.bankCacheList.children.length;
    assert(bankTotal >= 2 && els.bankCacheBar.hidden, '未勾选时批量操作条隐藏');
    const bankChecks = () => els.bankCacheList.children.map(item => item.querySelector('[data-bank-check]'));
    /* 真实浏览器里点击复选框先更新 checked 再派发 change，桩需手动同步 */
    bankChecks()[0].checked = true;
    els.bankCacheList.trigger('change', { target: bankChecks()[0] });
    assert(!els.bankCacheBar.hidden && els.bankCacheSelCount.textContent === '已选 1 份', `勾选后操作条出现: "${els.bankCacheSelCount.textContent}"`);
    assert(els.bankCacheList.children[0].classList.contains('is-selected'), '勾选行有选中态');
    bankChecks()[1].checked = true;
    els.bankCacheList.trigger('change', { target: bankChecks()[1] });
    assert(els.bankCacheSelCount.textContent === '已选 2 份', `继续勾选计数正确: "${els.bankCacheSelCount.textContent}"`);
    els.bankCacheSelAll.trigger('click');
    assert(els.bankCacheSelCount.textContent === `已选 ${bankTotal} 份` && els.bankCacheSelAll.textContent === '全不选', `全选: "${els.bankCacheSelCount.textContent}" / "${els.bankCacheSelAll.textContent}"`);
    /* 批量加载：全部按导入时间升序合并为一次加载，走 #applyQuestions 管线 */
    els.bankCacheSelLoad.trigger('click');
    await flush();
    assert(new RegExp(`已从缓存加载 \\d+ 题（合并 ${bankTotal} 份）`).test(els.fileStatus.innerText), `批量加载合并提示: "${els.fileStatus.innerText}"`);
    assert(els.bankCacheBar.hidden, '批量加载后清空选择、操作条隐藏');
    /* 批量删除：确认后移除所选项 */
    bankChecks()[0].checked = true;
    els.bankCacheList.trigger('change', { target: bankChecks()[0] });
    els.bankCacheSelDel.trigger('click');
    await flush();
    assert(els.snackbar.textContent.includes('已删除 1 份缓存题库'), `批量删除提示: "${els.snackbar.textContent}"`);
    assert(els.bankCacheList.children.length === bankTotal - 1 && els.bankCacheBar.hidden, '删除后列表与操作条状态正确');

    console.log('== 22. 题库缓存：份数不限、配额腾挪 ==');
    /* BankCache 是纯存储逻辑：抽出类源码注入「总预算」模型模拟真实配额
       （真实配额限的是总量，不是单条）。BankCache 经 PersistKV 读写，
       故注入 PersistKV 桩（而非直接注入 localStorage）——这是 PersistKV 重构后的正确接缝。
       注意：不能包含 BankStore，它引用 CapacitorBridge.Filesystem 等原生 API。 */
    const cacheStart = html.indexOf('class BankCache {');
    const storeComment = html.indexOf('/* ===== BankStore — 题库 Filesystem 存储');
    const endComment = html.indexOf('/* ===== FSRS Engine');
    const bankSrc = html.slice(cacheStart, storeComment > -1 ? storeComment : endComment);
    /* 工厂：给定配额预算返回 { C, store } */
    const makeCache = (budget = Infinity) => {
        const m = new Map();
        const size = (k, v) => k.length + v.length;
        const used = () => [...m.entries()].reduce((n, [k, v]) => n + size(k, v), 0);
        const s = {
            map: m,
            getItem: k => (m.has(k) ? m.get(k) : null),
            setItem: (k, v) => {
                const str = String(v);
                const next = used() - (m.has(k) ? size(k, m.get(k)) : 0) + size(k, str);
                if (next > budget) { const e = new Error('QuotaExceededError'); e.name = 'QuotaExceededError'; throw e; }
                m.set(k, str);
            },
            removeItem: k => m.delete(k),
        };
        const persistKV = { get: k => s.getItem(k), set: (k, v) => s.setItem(k, v), remove: k => s.removeItem(k) };
        const C = new Function('PersistKV', `${bankSrc}\nreturn BankCache;`)(persistKV);
        return { C, s };
    };
    const mkBank = (i, chars = 8) => ({ id: `b${i}`, name: `第${i}章.md`, importedAt: i, count: 1, questions: [{ text: 'x'.repeat(chars) }] });
    /* 本体键：quiz_bank_<id>；quiz_bank_index / quiz_bank_recent 是索引类键，不算本体 */
    const payloadKeys = s => [...s.map.keys()].filter(k => k.startsWith('quiz_bank_') && k !== 'quiz_bank_index' && k !== 'quiz_bank_recent');
    const consistent = (C, s) => C.list().every(b => s.map.has(`quiz_bank_${b.id}`)) && payloadKeys(s).length === C.list().length;

    {
        /* 份数不限：远超旧上限的份数全部保留，最旧的也不被挤掉 */
        const { C, s } = makeCache();
        const N = 30;
        let allOk = true;
        for (let i = 1; i <= N; i++) allOk = C.save(mkBank(i)).ok && allOk;
        assert(allOk && C.list().length === N && C.get('b1') !== null && consistent(C, s), `份数不限：连续保存 ${N} 份全部成功，最旧的仍保留`);
        /* 同 id 覆盖写不占额外名额、不淘汰其它缓存 */
        const again = C.save(mkBank(N));
        assert(again.ok && again.evicted.length === 0 && C.list().length === N, '同一份重复保存不挤掉其它缓存');
    }
    {
        /* 配额腾挪：预算只够两份大题库，写第三份时必须先挤掉最旧的再写，而不是直接失败 */
        const { C, s } = makeCache(1500);
        assert(C.save(mkBank(1, 400)).ok, '预算内第 1 份写入成功');
        assert(C.save(mkBank(2, 400)).ok, '预算内第 2 份写入成功');
        const third = C.save(mkBank(3, 400));
        assert(third.ok && third.evicted.length >= 1, `配额不足时淘汰最旧的腾空间: ${JSON.stringify(third.evicted)}`);
        assert(C.get('b3') && consistent(C, s), '新题库确实存下来了，且索引与本体一致');
        /* 单份就超预算：如实失败，不留半条数据 */
        const huge = C.save(mkBank(99, 5000));
        assert(huge.ok === false && C.get('b99') === null && consistent(C, s), '单份超出全部预算时失败且不残留孤儿数据');
    }
    {
        /* 真实应用链路：已存 20 份 → 再导入一份不淘汰，计数照常增长、无「已满」状态 */
        const seed = [];
        for (let i = 1; i <= 20; i++) {
            const b = mkBank(i);
            store.set(`quiz_bank_${b.id}`, JSON.stringify(b));
            seed.push({ id: b.id, name: b.name, importedAt: b.importedAt, count: b.count });
        }
        store.set('quiz_bank_index', JSON.stringify(seed.reverse())); /* 新的在前 */
        els.fileInput.files = [{ name: '新题库.md', text: async () => q1 }];
        els.fileInput.trigger('change');
        await flush();
        const idx = JSON.parse(store.get('quiz_bank_index'));
        assert(idx.length === 21 && idx[0].name === '新题库.md', `导入后 21 份，新题库在最前: ${idx.length}`);
        assert(store.has('quiz_bank_b1') && idx.some(b => b.id === 'b1'), '份数不限：最旧的未被挤掉');
        assert(!els.fileStatus.innerText.includes('移除最旧'), `无淘汰提示: "${els.fileStatus.innerText}"`);
        assert(els.bankCacheCount.textContent === '21 份', `计数回显份数: "${els.bankCacheCount.textContent}"`);
        assert(els.bankCacheList.children.length === 21, '列表渲染全部缓存条目');
        /* 删除一份后计数回落 */
        els.bankCacheList.children[0].querySelectorAll('button').find(b => b.dataset.bankDel).click();
        await flush();
        assert(els.bankCacheCount.textContent === '20 份', `删除后计数回落: "${els.bankCacheCount.textContent}"`);
    }

    console.log(failed ? `\n${failed} 项失败` : '\n全部通过 ✓');
    process.exit(failed ? 1 : 0);
})();
