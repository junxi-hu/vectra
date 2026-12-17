import { cp, mkdir, rm, stat } from 'node:fs/promises';
import path from 'node:path';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const workspace = path.resolve(root, '..');
const ide = path.join(workspace, 'ide');
const ideDist = path.join(ide, 'dist');

if (!existsSync(path.join(ideDist, 'index.html'))) {
  throw new Error('未找到 IDE 构建产物，请先在 D:\\Vectra\\ide 执行 npm run build');
}

await mkdir(path.join(root, 'renderer'), { recursive: true });
await rm(path.join(root, 'renderer'), { recursive: true, force: true });
await cp(ideDist, path.join(root, 'renderer'), { recursive: true });

const cache = path.join(root, '.build', 'cache');
const temp = path.join(root, '.build', 'temp');
await mkdir(cache, { recursive: true });
await mkdir(temp, { recursive: true });

const env = {
  ...process.env,
  ELECTRON_CACHE: path.join(cache, 'electron'),
  ELECTRON_BUILDER_CACHE: path.join(cache, 'electron-builder'),
  ELECTRON_BUILDER_BINARIES_MIRROR: process.env.ELECTRON_BUILDER_BINARIES_MIRROR || 'https://npmmirror.com/mirrors/electron-builder-binaries/',
  ELECTRON_MIRROR: process.env.ELECTRON_MIRROR || 'https://npmmirror.com/mirrors/electron/',
  TEMP: temp,
  TMP: temp,
  CSC_IDENTITY_AUTO_DISCOVERY: 'false',
  USE_HARD_LINKS: 'false',
};

const builder = path.join(root, 'node_modules', 'electron-builder', 'cli.js');
const args = [builder, '--win', 'nsis', '--x64', '--publish', 'never'];
if (process.argv.includes('--dir')) args.push('--dir');

const result = spawnSync(process.execPath, args, {
  cwd: root,
  env,
  stdio: 'inherit',
});
if (result.error) throw result.error;
process.exit(result.status ?? 1);
