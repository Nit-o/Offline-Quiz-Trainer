/* 打包/发布前自动更新离线第三方资源：
     KaTeX       → 从 npm latest 覆盖 vendor/katex/
     smiles-drawer → 从 npm latest 覆盖 vendor/smiles-drawer/，并同步 package.json / README
     ts-fsrs     → 仅检查最新版；它是手工移植进 index.html 的 FsrsEngine，
                   算法/权重变化无法靠换文件自动升级，因此发现新版时直接失败，
                   由维护者完成移植并更新 FSRS_TS_VERSION 后再构建。
   用法：node scripts/update-deps.cjs
   说明：CI 中工作区改动不会回写仓库，只影响本次打包产物。 */
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const VENDOR_KATEX = path.join(ROOT, 'vendor', 'katex');
const VENDOR_SMILES = path.join(ROOT, 'vendor', 'smiles-drawer');
const INDEX_HTML = path.join(ROOT, 'index.html');
const PACKAGE_JSON = path.join(ROOT, 'package.json');
const README = path.join(ROOT, 'README.md');
const IS_WIN = process.platform === 'win32';

const log = msg => console.log(`[update-deps] ${msg}`);
const fail = msg => { console.error(`[update-deps] ${msg}`); process.exit(1); };
const exists = p => fs.existsSync(p);

function run(cmd, args, { capture = false } = {}) {
    const env = {
        ...process.env,
        npm_config_update_notifier: 'false',
        npm_config_audit: 'false',
        npm_config_fund: 'false',
    };
    let outFile = '', errFile = '';
    let stdio = 'inherit';
    if (capture) {
        /* 不用管道捕获：受限环境里 Node 的 spawn 可能因管道报 EPERM；
           用临时文件 fd 既兼容 CI，也能拿到 npm view 的输出 */
        outFile = path.join(os.tmpdir(), `quiztrainer-deps-${process.pid}-${Date.now()}.out`);
        errFile = `${outFile}.err`;
        stdio = ['ignore', fs.openSync(outFile, 'w'), fs.openSync(errFile, 'w')];
    }
    const r = spawnSync(cmd, args, {
        cwd: ROOT,
        shell: IS_WIN,
        stdio,
        encoding: 'utf8',
        env,
    });
    let stdout = '', stderr = '';
    if (capture) {
        fs.closeSync(stdio[1]);
        fs.closeSync(stdio[2]);
        stdout = fs.readFileSync(outFile, 'utf8');
        stderr = fs.readFileSync(errFile, 'utf8');
        fs.rmSync(outFile, { force: true });
        fs.rmSync(errFile, { force: true });
    }
    if (r.error) fail(`无法执行 ${cmd}：${r.error.message}`);
    if (r.status !== 0) {
        if (capture) {
            if (stdout) process.stderr.write(stdout);
            if (stderr) process.stderr.write(stderr);
        }
        fail(`${cmd} ${args.join(' ')} 失败（退出码 ${r.status}）`);
    }
    return capture ? stdout.trim() : '';
}

function latestVersion(pkg) {
    /* 用 npm view 而不是硬编码 registry，自动遵循项目 .npmrc（镜像/代理） */
    const out = run('npm', ['view', `${pkg}@latest`, 'version', '--json'], { capture: true });
    let version;
    try { version = JSON.parse(out); } catch { version = out.replace(/^"|"$/g, ''); }
    if (typeof version !== 'string' || !/^\d+\.\d+\.\d+(?:[-+].+)?$/.test(version))
        fail(`无法解析 ${pkg} 最新版本：${out}`);
    return version;
}

/* 仅比较主/次/修订号；预发布版不应被当作正式版自动采用 */
function compareVersion(a, b) {
    const pa = a.split(/[.-]/).slice(0, 3).map(Number);
    const pb = b.split(/[.-]/).slice(0, 3).map(Number);
    for (let i = 0; i < 3; i++) {
        if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) > (pb[i] || 0) ? 1 : -1;
    }
    return 0;
}

function writeVersion(dir, version) {
    fs.writeFileSync(path.join(dir, 'VERSION'), `${version}\n`);
}

function copyFile(src, dst, label) {
    if (!exists(src)) fail(`依赖包缺少 ${label}：${src}`);
    fs.mkdirSync(path.dirname(dst), { recursive: true });
    fs.copyFileSync(src, dst);
}

function replaceReadmeVersions(content, updates) {
    /* 只改「包名之后、同一行内」的第一个版本号，避免一行出现多个依赖时互相覆盖 */
    let lines = content.split('\n');
    for (const [name, version] of Object.entries(updates)) {
        const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const re = new RegExp(`(${escaped}[^\\n]*?)\\bv\\d+\\.\\d+\\.\\d+\\b`, 'i');
        lines = lines.map(line => re.test(line) ? line.replace(re, `$1v${version}`) : line);
        const check = lines.join('\n').match(new RegExp(`${escaped}\\b[^\\n]*?\\bv(\\d+\\.\\d+\\.\\d+)`, 'i'));
        if (!check || check[1] !== version) fail(`README 中无法同步 ${name} 的版本号到 ${version}`);
    }
    return lines.join('\n');
}

function main() {
    const latest = {
        katex: latestVersion('katex'),
        smiles: latestVersion('smiles-drawer'),
        tsfsrs: latestVersion('ts-fsrs'),
    };

    /* ---- ts-fsrs：只检查，不能自动替换内联移植 ---- */
    const html = fs.readFileSync(INDEX_HTML, 'utf8');
    const match = html.match(/export const FSRS_TS_VERSION\s*=\s*"([^"]+)"/);
    if (!match) fail('index.html 中找不到 FSRS_TS_VERSION 常量');
    const currentFsrs = match[1];
    if (compareVersion(latest.tsfsrs, currentFsrs) > 0) {
        fail(
            `ts-fsrs 已有新版 ${latest.tsfsrs}（当前内联移植为 ${currentFsrs}）。\n` +
            '  FsrsEngine 是手工移植进 index.html 的算法实现，不能靠覆盖文件自动升级。\n' +
            '  请先对照上游更新算法/权重与 FSRS_TS_VERSION，运行 pnpm run test:fsrs:compare 对拍并同步 README，再重新打包。'
        );
    }
    log(`ts-fsrs 内联移植版本 ${currentFsrs}${latest.tsfsrs === currentFsrs ? '（已是 npm latest）' : `（npm latest=${latest.tsfsrs}，无更新）`}`);

    /* ---- 读取当前 vendor 版本，决定需要下载哪些包 ---- */
    const readVersion = dir => {
        const file = path.join(dir, 'VERSION');
        return exists(file) ? fs.readFileSync(file, 'utf8').trim() : '';
    };
    const current = { katex: readVersion(VENDOR_KATEX), smiles: readVersion(VENDOR_SMILES) };
    const need = {
        katex: current.katex !== latest.katex,
        smiles: current.smiles !== latest.smiles,
    };
    log(`KaTeX: ${current.katex || '缺失'} → ${latest.katex}${need.katex ? '（更新）' : '（已是最新）'}`);
    log(`smiles-drawer: ${current.smiles || '缺失'} → ${latest.smiles}${need.smiles ? '（更新）' : '（已是最新）'}`);

    if (!need.katex && !need.smiles) {
        log('KaTeX / smiles-drawer 均已是 npm latest，无需改动');
        return;
    }

    const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'quiztrainer-deps-'));
    try {
        const specs = [];
        if (need.katex) specs.push(`katex@${latest.katex}`);
        if (need.smiles) specs.push(`smiles-drawer@${latest.smiles}`);
        log(`下载 ${specs.join('、')} …`);
        run('npm', ['install', '--prefix', tempRoot, ...specs, '--no-save', '--no-package-lock', '--no-audit', '--no-fund', '--ignore-scripts']);

        if (need.katex) {
            const pkgDir = path.join(tempRoot, 'node_modules', 'katex');
            const distDir = path.join(pkgDir, 'dist');
            if (!exists(distDir)) fail('katex 包缺少 dist/');
            fs.rmSync(VENDOR_KATEX, { recursive: true, force: true });
            fs.mkdirSync(VENDOR_KATEX, { recursive: true });
            fs.cpSync(distDir, VENDOR_KATEX, { recursive: true, dereference: true });
            copyFile(path.join(pkgDir, 'LICENSE'), path.join(VENDOR_KATEX, 'LICENSE'), 'LICENSE');
            copyFile(path.join(pkgDir, 'README.md'), path.join(VENDOR_KATEX, 'README.md'), 'README.md');
            writeVersion(VENDOR_KATEX, latest.katex);
            for (const rel of ['katex.min.css', 'katex.min.js', path.join('contrib', 'auto-render.min.js'), path.join('contrib', 'mhchem.min.js')]) {
                if (!exists(path.join(VENDOR_KATEX, rel))) fail(`KaTeX 更新后缺少 ${rel}`);
            }
            log(`KaTeX 已更新到 ${latest.katex}`);
        }

        if (need.smiles) {
            const pkgDir = path.join(tempRoot, 'node_modules', 'smiles-drawer');
            const umd = path.join(pkgDir, 'dist', 'smiles-drawer.min.js');
            if (!exists(umd)) fail('smiles-drawer 包缺少 dist/smiles-drawer.min.js（上游发布结构可能已变化）');
            fs.rmSync(VENDOR_SMILES, { recursive: true, force: true });
            fs.mkdirSync(VENDOR_SMILES, { recursive: true });
            copyFile(umd, path.join(VENDOR_SMILES, 'smiles-drawer.min.js'), 'dist/smiles-drawer.min.js');
            copyFile(path.join(pkgDir, 'LICENSE.md'), path.join(VENDOR_SMILES, 'LICENSE.md'), 'LICENSE.md');
            writeVersion(VENDOR_SMILES, latest.smiles);
            log(`smiles-drawer 已更新到 ${latest.smiles}`);

            /* package.json 里的精确版本会被 fsrs_logic_test 第 10 节校验 */
            const pkg = JSON.parse(fs.readFileSync(PACKAGE_JSON, 'utf8'));
            pkg.dependencies = pkg.dependencies || {};
            if (pkg.dependencies['smiles-drawer'] !== latest.smiles) {
                pkg.dependencies['smiles-drawer'] = latest.smiles;
                fs.writeFileSync(PACKAGE_JSON, `${JSON.stringify(pkg, null, 2)}\n`);
                /* 同步 lockfile，保证下一步 pnpm install --frozen-lockfile 通过 */
                log('同步 pnpm-lock.yaml …');
                run('pnpm', ['install', '--lockfile-only', '--no-frozen-lockfile', '--ignore-scripts']);
            }
        }

        /* README 中的版本号由测试守住，必须与 vendor/package.json 同步 */
        const readme = fs.readFileSync(README, 'utf8');
        const updates = {};
        if (need.katex) updates.KaTeX = latest.katex;
        if (need.smiles) updates['smiles-drawer'] = latest.smiles;
        const nextReadme = replaceReadmeVersions(readme, updates);
        if (nextReadme !== readme) {
            fs.writeFileSync(README, nextReadme);
            log('README 版本号已同步');
        }
    } finally {
        fs.rmSync(tempRoot, { recursive: true, force: true });
    }

    log('完成');
}

main();
