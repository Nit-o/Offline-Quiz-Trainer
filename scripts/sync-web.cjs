/* 生成 Capacitor webDir（dist/）：以仓库根目录为唯一数据源，避免手工复制导致 APK 里是旧页面。
   产物：
     dist/index.html
     dist/vendor/katex/            （KaTeX 离线渲染，原样拷贝）
     dist/vendor/smiles-drawer/    （smiles-drawer UMD 单文件，经典脚本按需加载）
     dist/vendor/capacitor/        （@capacitor/core 及各插件的 ESM 运行库，esbuild 打包，
                                    由 index.html 的 importmap 引用）
   dist/ 由 index.html 中的 <script type="importmap"> 决定解析关系；同步新增依赖时需同步更新 importmap。 */
'use strict';
const fs = require('fs');
const path = require('path');
const esbuild = require('esbuild');

const ROOT = path.resolve(__dirname, '..');
const DIST = path.join(ROOT, 'dist');
const NM = path.join(ROOT, 'node_modules');
const VC = path.join(DIST, 'vendor', 'capacitor');

const rmrf = p => fs.rmSync(p, { recursive: true, force: true });
const cp = (src, dst) => { fs.mkdirSync(path.dirname(dst), { recursive: true }); fs.copyFileSync(src, dst); };
/* dereference: pnpm 的 node_modules 是指向 pnpm store 的符号链接，必须解引用拷贝真实内容，
   否则 dist/ 里会留下指向 store 的坏链接，打进 APK 后无法使用 */
const cpDir = (src, dst) => fs.cpSync(src, dst, { recursive: true, dereference: true });
const exists = p => fs.existsSync(p);
const fail = msg => { console.error('[sync-web] ' + msg); process.exit(1); };

rmrf(DIST);
fs.mkdirSync(VC, { recursive: true });

/* 1. 网页本体 */
cp(path.join(ROOT, 'index.html'), path.join(DIST, 'index.html'));
if (!exists(path.join(ROOT, 'vendor', 'katex'))) fail('缺少 vendor/katex（KaTeX 离线渲染资源）');
cpDir(path.join(ROOT, 'vendor', 'katex'), path.join(DIST, 'vendor', 'katex'));
/* 1.4 smiles-drawer：仓库内的 UMD 单文件（经典脚本）。不依赖 importmap/dynamic import，
   因此 file:// 直开也能加载；dist/APK 直接原样拷贝。 */
const smilesVendor = path.join(ROOT, 'vendor', 'smiles-drawer');
if (!exists(path.join(smilesVendor, 'smiles-drawer.min.js'))) fail('缺少 vendor/smiles-drawer/smiles-drawer.min.js');
cpDir(smilesVendor, path.join(DIST, 'vendor', 'smiles-drawer'));

/* 1.5 KaTeX 白名单：index.html 只加载 min 版，未压缩源码（katex.js / katex.mjs /
   katex.css / katex-swap.css 等）约 1.3MB 纯属包体浪费 → 按白名单剔除；
   必需文件缺失则构建失败，不静默降级。 */
const katexDist = path.join(DIST, 'vendor', 'katex');
const KATEX_KEEP = new Set(['katex.min.css', 'katex.min.js', 'LICENSE', 'README.md', 'VERSION', 'fonts', 'contrib']);
/* mhchem：\ce{} / \pu{} 化学式与单位宏，题库提示词要求使用，必须保留 */
const KATEX_CONTRIB_KEEP = new Set(['auto-render.min.js', 'mhchem.min.js']);
const contribDir = path.join(katexDist, 'contrib');
if (exists(contribDir)) {
    for (const f of fs.readdirSync(contribDir)) {
        if (!KATEX_CONTRIB_KEEP.has(f)) rmrf(path.join(contribDir, f));
    }
}
let katexRemoved = 0;
for (const f of fs.readdirSync(katexDist)) {
    if (KATEX_KEEP.has(f)) continue;
    rmrf(path.join(katexDist, f));
    katexRemoved++;
}
for (const rel of ['katex.min.css', 'katex.min.js', path.join('contrib', 'auto-render.min.js'), path.join('contrib', 'mhchem.min.js')]) {
    if (!exists(path.join(katexDist, rel))) fail(`vendor/katex 缺少 ${rel}（KaTeX 资源不完整）`);
}
console.log(`[sync-web] KaTeX 白名单：保留 min 版 + 字体 + 渲染扩展，剔除 ${katexRemoved} 个未引用文件`);

/* 1.6 KaTeX 版本号单一来源：vendor/katex/VERSION → 注入 dist/index.html 的 __KATEX_VERSION__。
   仓库里的 index.html 保持占位符（避免手工维护的版本注释与实际 vendor 漂移）。 */
const KATEX_VERSION_FILE = path.join(ROOT, 'vendor', 'katex', 'VERSION');
if (!exists(KATEX_VERSION_FILE)) fail('缺少 vendor/katex/VERSION（KaTeX 版本号单一来源）');
const katexVersion = fs.readFileSync(KATEX_VERSION_FILE, 'utf8').trim();
if (!/^\d+\.\d+\.\d+/.test(katexVersion)) fail(`vendor/katex/VERSION 内容非法：${katexVersion}`);
const distHtmlPath = path.join(DIST, 'index.html');
let distHtml = fs.readFileSync(distHtmlPath, 'utf8');
if (!distHtml.includes('__KATEX_VERSION__')) fail('index.html 缺少 __KATEX_VERSION__ 占位符');
distHtml = distHtml.split('__KATEX_VERSION__').join(katexVersion);
fs.writeFileSync(distHtmlPath, distHtml);
console.log(`[sync-web] KaTeX 版本注入：${katexVersion}`);

/* 2. Capacitor ESM 运行库（importmap 键 → 文件）：esbuild 逐包打包，
      裸包名（跨包引用，如 filesystem → @capacitor/synapse）保持 external，
      由 index.html 的 importmap 解析到各自 bundle，保证单例（core 不能被内联两份）：
     "@capacitor/core"                → core/index.js（dist/index.js，单文件自包含 ESM）
     "@capacitor/share"               → share/index.js（dist/esm/index.js 打包）
     "@capacitor/filesystem"          → filesystem/index.js（dist/esm/index.js 打包）
     "@capacitor/synapse"             → synapse.mjs（filesystem 的 ESM 依赖）
     "@capgo/capacitor-share-target"  → share-target/index.js（dist/esm/index.js 打包）
     "com.quiztrainer.savefile"       → save-file/index.js（本地插件 dist/esm/index.js 打包）
     "com.quiztrainer.folderimport"   → folder-import/index.js（本地插件 dist/esm/index.js 打包）
     存储使用 IndexedDB + Capacitor Filesystem，不依赖原生 SQLite。 */
const entries = [
    ['@capacitor/core', 'dist/index.js', 'core/index.js'],
    ['@capacitor/share', null, 'share/index.js'],
    ['@capacitor/filesystem', null, 'filesystem/index.js'],
    ['@capacitor/synapse', 'dist/synapse.mjs', 'synapse.mjs'],
    ['@capgo/capacitor-share-target', null, 'share-target/index.js'],
    ['com.quiztrainer.savefile', null, 'save-file/index.js'],
    ['com.quiztrainer.folderimport', null, 'folder-import/index.js'],
];
/* 本地插件（package.json 里 file: 协议）解析到仓库原目录：
   pnpm 会把 file: 依赖复制进 node_modules/.pnpm 虚拟存储且不随源码更新，
   构建产物 dist/esm 是 build:plugin 现场生成的，必须从原目录读取（CI 同理） */
const localDeps = (() => {
    const map = {};
    try {
        const pkgJson = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
        for (const [k, v] of Object.entries(pkgJson.dependencies || {})) {
            if (typeof v === 'string' && v.startsWith('file:')) map[k] = path.resolve(ROOT, v.slice(5));
        }
    } catch { /* 读取失败则全部走 node_modules */ }
    return map;
})();
const IMPORTMAP_KEYS = entries.map(([pkg]) => pkg);
for (const [pkg, file, dst] of entries) {
    const srcDir = localDeps[pkg] || path.join(NM, pkg);
    if (!exists(srcDir)) fail(`缺少依赖 ${pkg}，请先执行 npm install`);
    /* dir 条目：包的 ESM 入口 dist/esm/index.js；file 条目：包内指定的产物文件 */
    const entry = path.join(srcDir, file ?? path.join('dist', 'esm', 'index.js'));
    if (!exists(entry)) fail(`${pkg} 缺少入口 ${path.relative(srcDir, entry)}`);
    const outfile = path.join(VC, dst);
    try {
        esbuild.buildSync({
            entryPoints: [entry],
            outfile,
            bundle: true,
            format: 'esm',
            target: 'es2022',
            charset: 'utf8',
            logLevel: 'warning',
            /* 裸包名一律 external：跨包依赖经 importmap 解析（core 必须全局单例） */
            external: IMPORTMAP_KEYS,
        });
    } catch (e) {
        fail(`esbuild 打包 ${pkg} 失败：${e?.message || e}`);
    }
}
console.log(`[sync-web] esbuild 打包 ${entries.length} 个 Capacitor 模块 → vendor/capacitor/`);

/* 2.5 Markdown 渲染库（纯 JS、完全离线，无安装脚本/原生代码/网络请求）：
      markdown-it → vendor/markdown-it/index.js（ESM 入口 dist/markdown-it.mjs，依赖全部内联）
      dompurify   → vendor/dompurify/index.js（ESM 入口 dist/purify.es.mjs，零依赖）
      与 KaTeX 一样本地打包，不引入任何远程资源。 */
const renderLibs = [
    ['markdown-it', path.join('dist', 'markdown-it.mjs'), path.join(DIST, 'vendor', 'markdown-it', 'index.js')],
    ['dompurify', path.join('dist', 'purify.es.mjs'), path.join(DIST, 'vendor', 'dompurify', 'index.js')],
];
for (const [pkg, file, outfile] of renderLibs) {
    const entry = path.join(NM, pkg, file);
    if (!exists(entry)) fail(`缺少依赖 ${pkg}（${file}），请先执行 pnpm install`);
    try {
        esbuild.buildSync({
            entryPoints: [entry],
            outfile,
            bundle: true,
            format: 'esm',
            target: 'es2022',
            charset: 'utf8',
            logLevel: 'warning',
        });
    } catch (e) {
        fail(`esbuild 打包 ${pkg} 失败：${e?.message || e}`);
    }
}
console.log(`[sync-web] esbuild 打包 ${renderLibs.length} 个渲染库 → vendor/markdown-it + vendor/dompurify`);

/* 3. 自检：index.html 的 importmap 与产物一一对应 */
const html = fs.readFileSync(path.join(DIST, 'index.html'), 'utf8');
const mapMatch = html.match(/<script type="importmap">\s*(\{[\s\S]*?\})\s*<\/script>/);
if (!mapMatch) fail('index.html 缺少 importmap');
let map;
try { map = JSON.parse(mapMatch[1]); } catch (e) { fail('importmap 不是合法 JSON: ' + e.message); }
const missing = [];
for (const [spec, rel] of Object.entries(map.imports || {})) {
    const p = path.join(DIST, rel);
    if (!exists(p)) missing.push(`${spec} → ${rel}`);
}
if (missing.length) fail('importmap 指向缺失文件：' + missing.join('、'));
if (!exists(path.join(DIST, 'vendor', 'smiles-drawer', 'smiles-drawer.min.js'))) fail('dist 缺少 vendor/smiles-drawer/smiles-drawer.min.js');
console.log(`[sync-web] dist/ 已生成：index.html + vendor/katex + vendor/smiles-drawer + ${Object.keys(map.imports).length} 个 Capacitor 模块`);
