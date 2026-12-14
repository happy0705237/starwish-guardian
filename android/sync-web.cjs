#!/usr/bin/env node
'use strict';
// 将星愿守护战运行所需的全部前端资源同步复制到 android/app/src/main/assets/www/
// 自动排除 qa/、测试日志、源码压缩包、离线单文件本身及非运行文件。
const fs = require('node:fs');
const path = require('node:path');

const projectRoot = path.resolve(__dirname, '..');
const targetDir = path.join(__dirname, 'app', 'src', 'main', 'assets', 'www');

function cleanDir(dir) {
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
}

function copyDir(src, dst) {
  fs.mkdirSync(dst, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, entry.name);
    const d = path.join(dst, entry.name);
    if (entry.isDirectory()) copyDir(s, d);
    else fs.copyFileSync(s, d);
  }
}

cleanDir(targetDir);

const copied = [];
const indexHtml = fs.readFileSync(path.join(projectRoot, 'index.html'), 'utf8');
const referenced = new Set(['index.html']);
for (const m of indexHtml.matchAll(/<(?:link[^>]+href|script[^>]+src)="([^"]+)"/g)) {
  if (!/^https?:\/\//.test(m[1])) referenced.add(m[1]);
}

// Copy index.html + all referenced .js/.css + any other runtime .js/.css at root
for (const entry of fs.readdirSync(projectRoot, { withFileTypes: true })) {
  if (!entry.isFile()) continue;
  const name = entry.name;
  if (name === 'index.html' || /\.(?:js|css)$/.test(name) || referenced.has(name)) {
    fs.copyFileSync(path.join(projectRoot, name), path.join(targetDir, name));
    copied.push(name);
  }
}

// Copy assets/ (pixel.woff2, licenses, etc.)
const assetsSrc = path.join(projectRoot, 'assets');
if (fs.existsSync(assetsSrc)) {
  copyDir(assetsSrc, path.join(targetDir, 'assets'));
  copied.push('assets/');
}

// Verify every asset referenced in index.html exists in targetDir
for (const rel of referenced) {
  const full = path.join(targetDir, rel);
  if (!fs.existsSync(full)) {
    throw new Error('Missing web asset in Android www/: ' + rel);
  }
}

console.log('Synced', copied.length, 'entries to', path.relative(projectRoot, targetDir));
