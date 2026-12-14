#!/usr/bin/env node
'use strict';
// 《心动双人行Ⅱ · 星愿守护战》零依赖局域网联机服务端（Node.js 18+）
// 与 android/.../LanServer.kt 严格共用同一套 HTTP /api/lan 与 RFC 6455 /ws 协议。
import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_ROOT = path.resolve(__dirname, '..');

const WS_MAGIC = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
const ROOM_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const MAX_FRAME_BYTES = 512 * 1024;
const IDLE_TIMEOUT_MS = 35_000;
const ROOM_EXPIRE_MS = 120_000;
const ROOM_MAX_IDLE_MS = 15 * 60_000;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.htm': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.cjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
};

const EXCLUDED_IFACE = /(rmnet|ccmni|pdp|wwan|^lo$|dummy|tun|tap|veth|docker|br-|vmnet|vbox|utun|tailscale|^wg|zerotier|vethernet|wsl|hyper-v|bluetooth|teredo|isatap)/i;
const HOTSPOT_IFACE = /^(ap\d*|swlan\d*|wlan1|softap|rndis|hotspot|local area connection\*)/i;

function isPrivateOrLanIPv4(ip) {
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some(n => !Number.isInteger(n) || n < 0 || n > 255)) return false;
  const [a, b] = parts;
  if (a === 127) return false; // loopback
  if (a === 169 && b === 254) return false; // link-local
  if (a === 100 && b >= 64 && b <= 127) return false; // CGNAT / cellular carrier
  if (a === 0 || a >= 224) return false; // unspecified / multicast
  return true;
}

function classifyHost(iface, ip) {
  const parts = ip.split('.').map(Number);
  const [a, b, c] = parts;
  const isHotspotSubnet = a === 192 && b === 168 && (c === 43 || c === 137 || c === 42 || c === 49);
  if (HOTSPOT_IFACE.test(iface) || isHotspotSubnet) {
    return { score: 100, label: '个人热点' };
  }
  if (a === 192 && b === 168) {
    return { score: 75, label: '局域网 Wi-Fi' };
  }
  if (a === 10 || (a === 172 && b >= 16 && b <= 31)) {
    return { score: 60, label: '局域网' };
  }
  return { score: 30, label: '本机网络' };
}

export function listLanHosts() {
  const nets = os.networkInterfaces();
  const seen = new Set();
  const list = [];
  for (const [iface, addrs] of Object.entries(nets)) {
    if (!addrs || EXCLUDED_IFACE.test(iface)) continue;
    for (const info of addrs) {
      const fam = typeof info.family === 'number' ? info.family === 4 : info.family === 'IPv4';
      if (!fam || info.internal || !info.address) continue;
      if (!isPrivateOrLanIPv4(info.address) || seen.has(info.address)) continue;
      seen.add(info.address);
      const { score, label } = classifyHost(iface, info.address);
      list.push({ ip: info.address, label, iface, score });
    }
  }
  list.sort((x, y) => y.score - x.score || x.ip.localeCompare(y.ip));
  if (!list.length) {
    return [{ ip: '127.0.0.1', label: '本机测试', iface: 'lo', preferred: true }];
  }
  return list.map((item, idx) => ({
    ip: item.ip,
    label: item.label,
    iface: item.iface,
    preferred: idx === 0,
  }));
}

function randomCode(len, alphabet = ROOM_CHARS) {
  const bytes = crypto.randomBytes(len);
  let out = '';
  for (let i = 0; i < len; i++) out += alphabet[bytes[i] % alphabet.length];
  return out;
}

function makeWsFrame(opcode, payloadBuf) {
  const payload = Buffer.isBuffer(payloadBuf) ? payloadBuf : Buffer.from(payloadBuf || '');
  const len = payload.length;
  let header;
  if (len < 126) {
    header = Buffer.allocUnsafe(2);
    header[0] = 0x80 | (opcode & 0x0f);
    header[1] = len;
  } else if (len < 65536) {
    header = Buffer.allocUnsafe(4);
    header[0] = 0x80 | (opcode & 0x0f);
    header[1] = 126;
    header.writeUInt16BE(len, 2);
  } else {
    header = Buffer.allocUnsafe(10);
    header[0] = 0x80 | (opcode & 0x0f);
    header[1] = 127;
    header.writeBigUInt64BE(BigInt(len), 2);
  }
  return Buffer.concat([header, payload]);
}

class WsClient {
  constructor(socket, onMessage, onClose) {
    this.socket = socket;
    this.onMessage = onMessage;
    this.onClose = onClose;
    this.buf = Buffer.alloc(0);
    this.fragOp = 0;
    this.fragChunks = [];
    this.closed = false;
    this.lastSeen = Date.now();
    this.room = null;
    this.role = null;
    this.token = null;

    socket.setNoDelay(true);
    socket.on('data', chunk => this._onData(chunk));
    socket.on('error', () => this.terminate());
    socket.on('close', () => this._cleanup());
    socket.on('end', () => this._cleanup());
  }

  sendJson(obj) {
    if (this.closed || this.socket.destroyed) return false;
    try {
      const data = Buffer.from(JSON.stringify(obj), 'utf8');
      this.socket.write(makeWsFrame(0x1, data));
      return true;
    } catch {
      this.terminate();
      return false;
    }
  }

  ping() {
    if (this.closed || this.socket.destroyed) return;
    try {
      this.socket.write(makeWsFrame(0x9, Buffer.alloc(0)));
    } catch {
      this.terminate();
    }
  }

  close(code = 1000) {
    if (this.closed) return;
    try {
      const b = Buffer.allocUnsafe(2);
      b.writeUInt16BE(code, 0);
      this.socket.write(makeWsFrame(0x8, b));
    } catch {}
    this.terminate();
  }

  terminate() {
    if (this.closed) return;
    this._cleanup();
    try { this.socket.destroy(); } catch {}
  }

  _cleanup() {
    if (this.closed) return;
    this.closed = true;
    this.buf = Buffer.alloc(0);
    this.fragChunks = [];
    this.onClose(this);
  }

  _onData(chunk) {
    this.lastSeen = Date.now();
    this.buf = this.buf.length ? Buffer.concat([this.buf, chunk]) : chunk;

    while (this.buf.length >= 2) {
      const b0 = this.buf[0];
      const b1 = this.buf[1];
      const fin = (b0 & 0x80) !== 0;
      const opcode = b0 & 0x0f;
      const masked = (b1 & 0x80) !== 0;
      let len = b1 & 0x7f;
      let offset = 2;

      if (len === 126) {
        if (this.buf.length < 4) return;
        len = this.buf.readUInt16BE(2);
        offset = 4;
      } else if (len === 127) {
        if (this.buf.length < 10) return;
        const big = this.buf.readBigUInt64BE(2);
        if (big > BigInt(MAX_FRAME_BYTES)) { this.close(1009); return; }
        len = Number(big);
        offset = 10;
      }

      if (len > MAX_FRAME_BYTES) { this.close(1009); return; }
      const total = offset + (masked ? 4 : 0) + len;
      if (this.buf.length < total) return;

      let payload;
      if (masked) {
        const mask = this.buf.subarray(offset, offset + 4);
        offset += 4;
        payload = Buffer.allocUnsafe(len);
        for (let i = 0; i < len; i++) payload[i] = this.buf[offset + i] ^ mask[i & 3];
      } else {
        payload = Buffer.from(this.buf.subarray(offset, offset + len));
      }
      this.buf = this.buf.subarray(total);

      if (opcode === 0x8) { // close
        this.close(1000);
        return;
      }
      if (opcode === 0x9) { // ping
        if (!this.closed && !this.socket.destroyed) {
          try { this.socket.write(makeWsFrame(0xa, payload)); } catch {}
        }
        continue;
      }
      if (opcode === 0xa) { // pong
        continue;
      }

      if (opcode === 0x1 || opcode === 0x2) {
        if (fin) {
          if (opcode === 0x1) this.onMessage(this, payload.toString('utf8'));
        } else {
          this.fragOp = opcode;
          this.fragChunks = [payload];
        }
      } else if (opcode === 0x0 && this.fragOp) {
        this.fragChunks.push(payload);
        let size = 0;
        for (const c of this.fragChunks) size += c.length;
        if (size > MAX_FRAME_BYTES) { this.close(1009); return; }
        if (fin) {
          const merged = Buffer.concat(this.fragChunks);
          const op = this.fragOp;
          this.fragOp = 0;
          this.fragChunks = [];
          if (op === 0x1) this.onMessage(this, merged.toString('utf8'));
        }
      }
    }
  }
}

export function createLanApp(rootDir = DEFAULT_ROOT) {
  const rooms = new Map();
  const clients = new Set();

  function uniqueRoomCode() {
    for (let i = 0; i < 64; i++) {
      const code = randomCode(4);
      if (!rooms.has(code)) return code;
    }
    return randomCode(5);
  }

  function peerOf(room, role) {
    return role === 'host' ? room.guest : room.host;
  }

  function removeRoom(code, reason) {
    const room = rooms.get(code);
    if (!room) return;
    rooms.delete(code);
    for (const slot of [room.host, room.guest]) {
      if (slot?.client && !slot.client.closed) {
        slot.client.room = null;
        slot.client.role = null;
        if (reason) slot.client.sendJson({ t: 'closed', reason });
      }
    }
  }

  function handleLeave(client) {
    if (!client.room) return;
    const code = client.room;
    const role = client.role;
    const room = rooms.get(code);
    client.room = null;
    client.role = null;
    client.token = null;
    if (!room) return;
    if (role === 'host') {
      if (room.guest?.client && !room.guest.client.closed) {
        room.guest.client.sendJson({ t: 'closed', reason: 'host_left' });
        room.guest.client.room = null;
        room.guest.client.role = null;
      }
      rooms.delete(code);
    } else if (role === 'guest') {
      room.guest = null;
      room.updatedAt = Date.now();
      if (room.host?.client && !room.host.client.closed) {
        room.host.client.sendJson({ t: 'peer', online: false, role: 'guest', left: true });
      }
    }
  }

  function handleDisconnect(client) {
    clients.delete(client);
    if (!client.room) return;
    const room = rooms.get(client.room);
    if (!room) return;
    const slot = client.role === 'host' ? room.host : room.guest;
    if (slot && slot.client === client) {
      slot.client = null;
      slot.offlineAt = Date.now();
      room.updatedAt = Date.now();
      const other = peerOf(room, client.role);
      if (other?.client && !other.client.closed) {
        other.client.sendJson({ t: 'peer', online: false, role: client.role });
      }
    }
  }

  function handleMessage(client, raw) {
    let msg;
    try { msg = JSON.parse(raw); } catch { return; }
    if (!msg || typeof msg !== 'object') return;
    const t = msg.t;

    if (t === 'ping') {
      client.sendJson({ t: 'pong', ts: msg.ts ?? 0, serverTs: Date.now() });
      return;
    }

    if (t === 'create') {
      handleLeave(client);
      const code = uniqueRoomCode();
      const token = randomCode(16, 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789');
      const room = {
        code,
        createdAt: Date.now(),
        updatedAt: Date.now(),
        host: { token, client, offlineAt: 0 },
        guest: null,
      };
      rooms.set(code, room);
      client.room = code;
      client.role = 'host';
      client.token = token;
      client.sendJson({ t: 'created', room: code, role: 'host', token });
      return;
    }

    if (t === 'join') {
      const code = String(msg.room || '').trim().toUpperCase();
      const room = rooms.get(code);
      if (!room) {
        client.sendJson({ t: 'error', code: 'NOT_FOUND', msg: '未找到房间 ' + (code || '----') + '，请核对 4 位房间号' });
        return;
      }
      if (room.guest?.client && !room.guest.client.closed) {
        client.sendJson({ t: 'error', code: 'FULL', msg: '房间已满（最多 2 人）' });
        return;
      }
      handleLeave(client);
      const token = randomCode(16, 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789');
      room.guest = { token, client, offlineAt: 0 };
      room.updatedAt = Date.now();
      client.room = code;
      client.role = 'guest';
      client.token = token;
      const hostOnline = !!(room.host?.client && !room.host.client.closed);
      client.sendJson({ t: 'joined', room: code, role: 'guest', token, peerOnline: hostOnline });
      if (hostOnline) {
        room.host.client.sendJson({ t: 'peer', online: true, role: 'guest' });
      }
      return;
    }

    if (t === 'rejoin') {
      const code = String(msg.room || '').trim().toUpperCase();
      const token = String(msg.token || '');
      const room = rooms.get(code);
      if (!room || !token) {
        client.sendJson({ t: 'error', code: 'NOT_FOUND', msg: '房间已关闭或连接已过期' });
        return;
      }
      let role = null;
      let slot = null;
      if (room.host?.token === token) { role = 'host'; slot = room.host; }
      else if (room.guest?.token === token) { role = 'guest'; slot = room.guest; }
      if (!role || !slot) {
        client.sendJson({ t: 'error', code: 'INVALID_TOKEN', msg: '房间身份已失效，请重新加入' });
        return;
      }
      if (slot.client && slot.client !== client) {
        const old = slot.client;
        old.room = null;
        old.role = null;
        old.close(1000);
      }
      slot.client = client;
      slot.offlineAt = 0;
      room.updatedAt = Date.now();
      client.room = code;
      client.role = role;
      client.token = token;
      const other = peerOf(room, role);
      const peerOnline = !!(other?.client && !other.client.closed);
      client.sendJson({ t: 'rejoined', room: code, role, token, peerOnline });
      if (peerOnline) {
        other.client.sendJson({ t: 'peer', online: true, role, rejoined: true });
      }
      return;
    }

    if (t === 'leave') {
      handleLeave(client);
      client.sendJson({ t: 'left' });
      return;
    }

    if (t === 'relay') {
      if (!client.room) return;
      const room = rooms.get(client.room);
      if (!room) return;
      room.updatedAt = Date.now();
      const other = peerOf(room, client.role);
      if (other?.client && !other.client.closed) {
        other.client.sendJson({ t: 'relay', from: client.role, data: msg.data });
      }
    }
  }

  let actualPort = 8765;

  const server = http.createServer((req, res) => {
    const reqUrl = new URL(req.url || '/', 'http://127.0.0.1');
    const pathname = decodeURIComponent(reqUrl.pathname);

    if (pathname === '/api/lan') {
      const payload = JSON.stringify({
        port: actualPort,
        hosts: listLanHosts(),
      });
      res.writeHead(200, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
        'Access-Control-Allow-Origin': '*',
      });
      res.end(payload);
      return;
    }

    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Method Not Allowed');
      return;
    }

    const rel = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
    const full = path.resolve(rootDir, rel);
    if (!full.startsWith(rootDir + path.sep) && full !== rootDir) {
      res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Forbidden');
      return;
    }

    fs.stat(full, (err, stat) => {
      if (err || !stat.isFile()) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Not Found');
        return;
      }
      const ext = path.extname(full).toLowerCase();
      const mime = MIME_TYPES[ext] || 'application/octet-stream';
      const cache = /\.(woff2|png|jpg|jpeg)$/.test(ext) ? 'public, max-age=3600' : 'no-cache';
      res.writeHead(200, {
        'Content-Type': mime,
        'Content-Length': stat.size,
        'Cache-Control': cache,
      });
      if (req.method === 'HEAD') {
        res.end();
        return;
      }
      fs.createReadStream(full).pipe(res);
    });
  });

  server.on('upgrade', (req, socket, head) => {
    const reqUrl = new URL(req.url || '/', 'http://127.0.0.1');
    if (reqUrl.pathname !== '/ws') {
      socket.write('HTTP/1.1 404 Not Found\r\nConnection: close\r\n\r\n');
      socket.destroy();
      return;
    }
    const key = req.headers['sec-websocket-key'];
    const upgrade = String(req.headers.upgrade || '').toLowerCase();
    if (!key || upgrade !== 'websocket') {
      socket.write('HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n');
      socket.destroy();
      return;
    }
    const accept = crypto.createHash('sha1').update(String(key).trim() + WS_MAGIC).digest('base64');
    socket.write(
      'HTTP/1.1 101 Switching Protocols\r\n' +
      'Upgrade: websocket\r\n' +
      'Connection: Upgrade\r\n' +
      'Sec-WebSocket-Accept: ' + accept + '\r\n\r\n'
    );
    const client = new WsClient(socket, handleMessage, handleDisconnect);
    clients.add(client);
    if (head?.length) client._onData(head);
  });

  const sweepTimer = setInterval(() => {
    const now = Date.now();
    for (const client of clients) {
      if (now - client.lastSeen > IDLE_TIMEOUT_MS) {
        client.terminate();
      } else if (now - client.lastSeen > 12_000) {
        client.ping();
      }
    }
    for (const [code, room] of rooms) {
      const hostOn = !!(room.host?.client && !room.host.client.closed);
      const guestOn = !!(room.guest?.client && !room.guest.client.closed);
      if (!hostOn && !guestOn && now - room.updatedAt > ROOM_EXPIRE_MS) {
        removeRoom(code);
      } else if (now - room.updatedAt > ROOM_MAX_IDLE_MS) {
        removeRoom(code, 'idle_timeout');
      }
    }
  }, 10_000);
  sweepTimer.unref?.();

  server.on('close', () => {
    clearInterval(sweepTimer);
    for (const c of clients) c.terminate();
    rooms.clear();
  });

  return {
    server,
    rooms,
    setPort(p) { actualPort = p; },
    getPort() { return actualPort; },
  };
}

export async function startServer({ port = Number(process.env.PORT) || 8765, host = process.env.HOST || '0.0.0.0', rootDir = DEFAULT_ROOT, maxTries = 20 } = {}) {
  const app = createLanApp(rootDir);
  for (let i = 0; i < maxTries; i++) {
    const tryPort = port === 0 ? 0 : port + i;
    try {
      await new Promise((resolve, reject) => {
        const onError = err => {
          app.server.off('listening', onListen);
          reject(err);
        };
        const onListen = () => {
          app.server.off('error', onError);
          resolve();
        };
        app.server.once('error', onError);
        app.server.once('listening', onListen);
        app.server.listen(tryPort, host);
      });
      const addr = app.server.address();
      const boundPort = typeof addr === 'object' && addr ? addr.port : tryPort;
      app.setPort(boundPort);
      return { ...app, port: boundPort, close: () => new Promise(r => app.server.close(() => r())) };
    } catch (err) {
      if (err?.code === 'EADDRINUSE' && port !== 0 && i + 1 < maxTries) continue;
      throw err;
    }
  }
  throw new Error('Unable to bind LAN server port');
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  startServer().then(({ port }) => {
    const hosts = listLanHosts();
    console.log('');
    console.log('★ 星愿守护战 · 局域网联机服务已启动（端口 ' + port + '）');
    console.log('  本机打开：http://127.0.0.1:' + port + '/');
    for (const h of hosts) {
      console.log('  ' + (h.preferred ? '推荐 ' : '备用 ') + h.label + '：http://' + h.ip + ':' + port + '/');
    }
    console.log('  提示：安卓开个人热点让 iPhone 连接，或在同 Wi-Fi 下扫码即可直连。');
    console.log('');
  }).catch(err => {
    console.error('启动局域网服务失败：', err);
    process.exitCode = 1;
  });
}
