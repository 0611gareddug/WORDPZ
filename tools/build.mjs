// 빌드: src → docs (GitHub Pages 배포 폴더)
//   npm run build      : 번들 + 압축 + 난독화 (배포용)
//   npm run build:dev  : 번들만 (난독화·보호 기능 끔, 디버깅용)
import { build } from 'esbuild';
import JavaScriptObfuscator from 'javascript-obfuscator';
import { promises as fs, existsSync, readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import path from 'node:path';

const DEV = process.argv.includes('--dev');
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const SRC = path.join(ROOT, 'src');
const OUT = path.join(ROOT, 'docs');
const ASSETS = path.join(OUT, 'assets');
const BUILD = Date.now().toString(36);

// 기존 Firebase 설정 보존
const cfgOut = path.join(OUT, 'firebase-config.js');
let keepCfg = null;
if (existsSync(cfgOut)) {
  const t = readFileSync(cfgOut, 'utf8');
  if (/apiKey:\s*['"][^'"]+['"]/.test(t)) keepCfg = t;
}

await fs.rm(ASSETS, { recursive: true, force: true });
await fs.mkdir(path.join(OUT, 'data'), { recursive: true });
await fs.mkdir(ASSETS, { recursive: true });

// 1) JS 번들
const res = await build({
  entryPoints: [path.join(SRC, 'js/main.js')],
  bundle: true, splitting: true, format: 'esm', outdir: ASSETS,
  entryNames: 'app', chunkNames: 'c-[hash]',
  minify: true, target: ['es2020', 'safari14'], legalComments: 'inline',
  define: { __DEV__: DEV ? 'true' : 'false' },
  metafile: true, logLevel: 'warning',
});

// 2) 난독화
if (!DEV) {
  const files = Object.keys(res.metafile.outputs).filter((f) => f.endsWith('.js'));
  for (const rel of files) {
    const f = path.join(ROOT, rel);
    const code = await fs.readFile(f, 'utf8');
    const isVendor = code.length > 150000; // Firebase SDK 청크는 가볍게 처리
    const ob = JavaScriptObfuscator.obfuscate(code, {
      compact: true,
      target: 'browser',
      sourceType: 'module',
      identifierNamesGenerator: 'hexadecimal',
      renameGlobals: false,
      stringArray: true,
      stringArrayEncoding: isVendor ? [] : ['base64'],
      stringArrayThreshold: isVendor ? 0.3 : 0.75,
      stringArrayRotate: true,
      stringArrayShuffle: true,
      splitStrings: !isVendor,
      splitStringsChunkLength: 8,
      controlFlowFlattening: !isVendor,
      controlFlowFlatteningThreshold: 0.25,
      deadCodeInjection: false,
      numbersToExpressions: !isVendor,
      transformObjectKeys: false,
      selfDefending: false,
      disableConsoleOutput: true,
      unicodeEscapeSequence: false,
    });
    await fs.writeFile(f, ob.getObfuscatedCode());
  }
}

// 3) CSS
await build({
  entryPoints: [path.join(SRC, 'css/style.css')],
  bundle: true, minify: true, outfile: path.join(ASSETS, 'style.css'), logLevel: 'warning',
});

// 4) HTML
let html = await fs.readFile(path.join(SRC, 'index.html'), 'utf8');
html = html.replace(/__BUILD__/g, BUILD).replace(/\n\s*/g, '\n');
await fs.writeFile(path.join(OUT, 'index.html'), html);

// 5) 데이터
for (const f of ['words.txt', 'rel.bin', 'tiers.json', 'vec.bin', 'hub.bin']) {
  await fs.copyFile(path.join(SRC, 'data', f), path.join(OUT, 'data', f));
}
const vec = await fs.readFile(path.join(SRC, 'data/vec.bin'));
await fs.writeFile(path.join(OUT, 'data/vec.bin.gz'), gzipSync(vec, { level: 9 }));

// 6) 설정 · 기타
await fs.writeFile(cfgOut, keepCfg ?? (await fs.readFile(path.join(SRC, 'firebase-config.js'), 'utf8')));
await fs.writeFile(path.join(OUT, '.nojekyll'), '');

const sizes = [];
for (const f of await fs.readdir(ASSETS)) sizes.push(`${f} ${((await fs.stat(path.join(ASSETS, f))).size / 1024).toFixed(0)}KB`);
console.log(`[build] ${DEV ? 'DEV' : 'PROD'} ${BUILD}\n  ${sizes.join('\n  ')}`);
