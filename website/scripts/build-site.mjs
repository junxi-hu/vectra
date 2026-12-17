import { cp, mkdir, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { zipSync } from 'fflate';

const here = path.dirname(fileURLToPath(import.meta.url));
const site = path.resolve(here, '..');
const workspace = path.resolve(site, '..');
// 兼容 D:\Vectra\{ide,website} 与旧工作区中的 chi-ide / vectra-site 布局。
const ide = [path.join(workspace, 'ide'), path.join(workspace, 'chi-ide')]
  .find((candidate) => existsSync(path.join(candidate, 'package.json')));
if (!ide) throw new Error('找不到 Vectra IDE 工程（应位于同级 ide 或 chi-ide 目录）');

// 英文页由中文主页生成，每次发布前同步，避免两套页面内容漂移。
const englishResult = spawnSync(process.execPath, [path.join(here, 'make-english.mjs')], { stdio: 'inherit' });
if (englishResult.error) throw englishResult.error;
if (englishResult.status !== 0) process.exit(englishResult.status ?? 1);

const downloadName = 'vectra-ide-0.2.0-source.zip';
const downloadPath = path.join(site, 'downloads', downloadName);

await mkdir(path.join(site, 'downloads'), { recursive: true });
await mkdir(path.join(site, '.build'), { recursive: true });

// 仅打包源码和必要工程文件，不包含 node_modules、dist 或本地工作区状态。
const staging = path.join(site, '.build', 'package', 'vectra-ide-0.2.0');
await rm(path.dirname(staging), { recursive: true, force: true });
await mkdir(staging, { recursive: true });
for (const file of ['package.json', 'package-lock.json', 'tsconfig.json', 'vite.config.ts', 'index.html', 'postcss.config.js', '启动Vectra.cmd']) {
  await cp(path.join(ide, file), path.join(staging, file));
}
await cp(path.join(ide, 'src'), path.join(staging, 'src'), { recursive: true });
await cp(path.join(ide, 'scripts'), path.join(staging, 'scripts'), { recursive: true });
await cp(path.join(here, 'BUILD_README.txt'), path.join(staging, 'README.txt'));
await cp(path.join(workspace, 'LICENSE'), path.join(staging, 'LICENSE'));

// 使用标准 ZIP 条目（/ 分隔），确保 Windows、macOS 与 Linux 均可解压。
const zipFiles = {};
for (const file of await listFiles(staging)) {
  const relative = path.relative(path.dirname(staging), file).split(path.sep).join('/');
  zipFiles[relative] = await readFile(file);
}
const zipBytes = zipSync(zipFiles, { level: 6 });
await writeFile(downloadPath, zipBytes);

const zipData = await readFile(downloadPath);
const sha256 = createHash('sha256').update(zipData).digest('hex');
await writeFile(`${downloadPath}.sha256.txt`, `${sha256}  ${downloadName}\n`);

const releasePath = path.join(site, 'assets', 'release.js');
let release = await readFile(releasePath, 'utf8');
release = release.replace(/size: .*/, `size: ${zipData.length},`);
release = release.replace(/sha256: .*/, `sha256: '${sha256}',`);

// 若桌面安装包已构建，同步到官网下载目录并更新其独立元数据。
const desktopSetup = path.join(workspace, 'desktop', 'release', 'Vectra-Setup-0.2.0-x64.exe');
if (existsSync(desktopSetup)) {
  const installerData = await readFile(desktopSetup);
  const installerSha = createHash('sha256').update(installerData).digest('hex');
  const installerName = path.basename(desktopSetup);
  const installerTarget = path.join(site, 'downloads', installerName);
  let sameInstaller = false;
  if (existsSync(installerTarget)) {
    const existingData = await readFile(installerTarget);
    sameInstaller = createHash('sha256').update(existingData).digest('hex') === installerSha;
  }
  if (!sameInstaller) await cp(desktopSetup, installerTarget);
  await writeFile(`${installerTarget}.sha256.txt`, `${installerSha}  ${installerName}\n`);
  release = release.replace(/installer:\s*{[\s\S]*?},/, `installer: {
    version: '0.2.0',
    file: '${installerName}',
    size: ${installerData.length},
    sha256: '${installerSha}',
  },`);
}
await writeFile(releasePath, release);

// 复制 IDE 生产构建到官网 ide/ 子目录。
const ideDist = path.join(ide, 'dist');
if (!(await stat(ideDist).catch(() => null))) throw new Error('请先在 chi-ide 中执行 npm run build');
await rm(path.join(site, 'ide'), { recursive: true, force: true });
await cp(ideDist, path.join(site, 'ide'), { recursive: true });

// 生成可独立部署的 dist 官网目录。
const output = path.join(site, 'dist');
await rm(output, { recursive: true, force: true });
await mkdir(output, { recursive: true });
for (const entry of ['index.html', 'en', 'assets', 'downloads', 'ide']) {
  await cp(path.join(site, entry), path.join(output, entry), { recursive: true });
}

console.log(`源码包：${downloadName} (${zipData.length} bytes)`);
console.log(`SHA256：${sha256}`);
console.log(`官网构建：${output}`);

async function listFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) files.push(...await listFiles(full));
    else files.push(full);
  }
  return files;
}
void listFiles;
