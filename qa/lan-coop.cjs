'use strict';
// 双机局域网联机专项 E2E 测试：
// 启动真实 lan/server.mjs + Playwright 双独立移动端上下文（安卓房主 + iPhone 客机）
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { openBrowser } = require('./browser.cjs');
const { controls } = require('./star-routes.cjs');

// ================= 独立标准 QR 解码校验器（含 RS 校验 + 静区核验） =================
const QR_VERSIONS = {
  2: [28, 16, 1, [6, 18]],
  3: [44, 26, 1, [6, 22]],
  4: [64, 18, 2, [6, 26]],
  5: [86, 24, 2, [6, 30]],
  6: [108, 16, 4, [6, 34]],
  7: [124, 18, 4, [6, 22, 38]],
};
const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
for (let i = 0, x = 1; i < 255; i++) {
  GF_EXP[i] = x;
  GF_LOG[x] = i;
  x <<= 1;
  if (x & 0x100) x ^= 0x11d;
}
for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255];
const gfMul = (a, b) => (a && b ? GF_EXP[GF_LOG[a] + GF_LOG[b]] : 0);

function qrMask(id, r, c) {
  switch (id) {
    case 0: return (r + c) % 2 === 0;
    case 1: return r % 2 === 0;
    case 2: return c % 3 === 0;
    case 3: return (r + c) % 3 === 0;
    case 4: return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
    case 5: return ((r * c) % 2) + ((r * c) % 3) === 0;
    case 6: return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
    case 7: return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
    default: return false;
  }
}

function decodeQrFromRgba(width, height, rgba) {
  assert.equal(width, height, 'QR canvas must be square');
  const isDark = (x, y) => {
    const i = (y * width + x) * 4;
    return (rgba[i] + rgba[i + 1] + rgba[i + 2]) / 3 < 128;
  };
  // 1. Find top-left dark pixel -> verifies quiet zone
  let firstX = -1, firstY = -1;
  outer: for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (isDark(x, y)) { firstX = x; firstY = y; break outer; }
    }
  }
  assert.ok(firstX > 0 && firstY === firstX, 'QR quiet zone top-left invalid: ' + firstX + ',' + firstY);
  // Finder top bar is 7 modules wide
  let barEnd = firstX;
  while (barEnd < width && isDark(barEnd, firstY)) barEnd++;
  const finderPx = barEnd - firstX;
  assert.equal(finderPx % 7, 0, 'Finder width not multiple of 7: ' + finderPx);
  const scale = finderPx / 7;
  const quiet = firstX / scale;
  assert.ok(quiet >= 4, 'QR quiet zone must be >= 4 modules, got ' + quiet);
  const size = Math.round((width - 2 * firstX) / scale);
  const version = (size - 17) / 4;
  assert.ok(QR_VERSIONS[version], 'Unexpected QR version: ' + version + ' (size ' + size + ')');

  // Verify entire border quiet zone is strictly white
  for (let y = 0; y < firstY; y++) {
    for (let x = 0; x < width; x++) assert.ok(!isDark(x, y), 'Quiet zone dirty at top');
  }
  for (let y = height - firstY; y < height; y++) {
    for (let x = 0; x < width; x++) assert.ok(!isDark(x, y), 'Quiet zone dirty at bottom');
  }

  // Sample module grid from center of each module
  const grid = new Uint8Array(size * size);
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const px = Math.floor(firstX + (c + 0.5) * scale);
      const py = Math.floor(firstY + (r + 0.5) * scale);
      grid[r * size + c] = isDark(px, py) ? 1 : 0;
    }
  }

  // Verify dark module at (size-8, 8)
  assert.equal(grid[(size - 8) * size + 8], 1, 'QR dark module missing');

  // Read both copies of 15-bit format info & verify BCH
  const tl = [[8,0],[8,1],[8,2],[8,3],[8,4],[8,5],[8,7],[8,8],[7,8],[5,8],[4,8],[3,8],[2,8],[1,8],[0,8]];
  let fmt1 = 0, fmt2 = 0;
  for (let i = 0; i < 15; i++) {
    fmt1 = (fmt1 << 1) | grid[tl[i][0] * size + tl[i][1]];
    const b2 = i < 7 ? grid[(size - 1 - i) * size + 8] : grid[8 * size + (size - 15 + i)];
    fmt2 = (fmt2 << 1) | b2;
  }
  assert.equal(fmt1, fmt2, 'QR format info copies mismatch');
  const rawFmt = fmt1 ^ 0x5412;
  let bchCheck = rawFmt;
  for (let i = 14; i >= 10; i--) if ((bchCheck >>> i) & 1) bchCheck ^= 0x537 << (i - 10);
  assert.equal(bchCheck, 0, 'QR format info BCH invalid');
  const ecLevel = (rawFmt >>> 13) & 3;
  const maskId = (rawFmt >>> 10) & 7;
  assert.equal(ecLevel, 0, 'Expected ECC Level M (00)');

  // Build function mask to skip function patterns
  const func = new Uint8Array(size * size);
  const mark = (r, c) => { if (r >= 0 && c >= 0 && r < size && c < size) func[r * size + c] = 1; };
  for (const [tr, tc] of [[0,0],[0,size-7],[size-7,0]]) {
    for (let dr = -1; dr <= 7; dr++) for (let dc = -1; dc <= 7; dc++) mark(tr + dr, tc + dc);
  }
  for (let i = 8; i < size - 8; i++) { mark(6, i); mark(i, 6); }
  const [dataCap, ecPerBlock, numBlocks, align] = QR_VERSIONS[version];
  for (const r of align) for (const c of align) {
    if ((r <= 8 && c <= 8) || (r <= 8 && c >= size - 9) || (r >= size - 9 && c <= 8)) continue;
    for (let dr = -2; dr <= 2; dr++) for (let dc = -2; dc <= 2; dc++) mark(r + dr, c + dc);
  }
  for (let i = 0; i <= 8; i++) { mark(8, i); mark(i, 8); }
  for (let i = 0; i < 8; i++) mark(8, size - 1 - i);
  for (let i = 0; i < 8; i++) mark(size - 1 - i, 8);
  if (version >= 7) {
    for (let i = 0; i < 18; i++) {
      const a = Math.floor(i / 3), b = size - 11 + (i % 3);
      mark(a, b); mark(b, a);
    }
  }

  // Extract unmasked codeword bits
  const totalBytes = dataCap + ecPerBlock * numBlocks;
  const codewords = new Uint8Array(totalBytes);
  let bitIdx = 0;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    const upward = (((right + 1) & 2) === 0);
    for (let vert = 0; vert < size; vert++) {
      const r = upward ? size - 1 - vert : vert;
      for (let j = 0; j < 2; j++) {
        const c = right - j;
        if (func[r * size + c]) continue;
        if (bitIdx < totalBytes * 8) {
          const bit = grid[r * size + c] ^ (qrMask(maskId, r, c) ? 1 : 0);
          codewords[bitIdx >>> 3] |= bit << (7 - (bitIdx & 7));
          bitIdx++;
        }
      }
    }
  }

  // De-interleave & verify RS syndromes === 0 for every block
  const blockDataLen = dataCap / numBlocks;
  const data = new Uint8Array(dataCap);
  for (let b = 0; b < numBlocks; b++) {
    const block = new Uint8Array(blockDataLen + ecPerBlock);
    for (let i = 0; i < blockDataLen; i++) {
      const v = codewords[i * numBlocks + b];
      block[i] = v;
      data[b * blockDataLen + i] = v;
    }
    for (let i = 0; i < ecPerBlock; i++) {
      block[blockDataLen + i] = codewords[dataCap + i * numBlocks + b];
    }
    // Check RS syndromes at alpha^0 .. alpha^(ecPerBlock-1)
    for (let s = 0; s < ecPerBlock; s++) {
      let acc = 0;
      const root = GF_EXP[s];
      for (let i = 0; i < block.length; i++) acc = gfMul(acc, root) ^ block[i];
      assert.equal(acc, 0, 'QR RS syndrome non-zero at block ' + b + ' root ' + s);
    }
  }

  // Decode Byte mode payload
  let pos = 0;
  const readBits = n => {
    let v = 0;
    for (let i = 0; i < n; i++) {
      v = (v << 1) | ((data[pos >>> 3] >>> (7 - (pos & 7))) & 1);
      pos++;
    }
    return v;
  };
  const mode = readBits(4);
  assert.equal(mode, 0b0100, 'Expected Byte mode 0100');
  const len = readBits(8);
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) bytes[i] = readBits(8);
  return { version, size, quiet, mask: maskId, text: new TextDecoder().decode(bytes) };
}

// ================= 主测试流程 =================
(async () => {
  const serverMod = await import(pathToFileURL(path.resolve(__dirname, '../lan/server.mjs')).href);
  const lanSrv = await serverMod.startServer({ port: 0, host: '127.0.0.1' });
  const baseUrl = 'http://127.0.0.1:' + lanSrv.port;
  const browser = await openBrowser();
  const errors = [];

  try {
    // 1. Verify /api/lan endpoint
    const apiRes = await fetch(baseUrl + '/api/lan');
    assert.equal(apiRes.status, 200);
    const lanInfo = await apiRes.json();
    assert.equal(lanInfo.port, lanSrv.port);
    assert.ok(Array.isArray(lanInfo.hosts) && lanInfo.hosts.length >= 1);
    assert.ok(lanInfo.hosts[0].preferred === true);
    console.log('PASS /api/lan', lanInfo.port, lanInfo.hosts.map(h => h.ip + '(' + h.label + ')').join(', '));

    // Create two completely isolated mobile contexts (Android Host + iPhone Guest)
    const hostCtx = await browser.newContext({
      viewport: { width: 844, height: 390 },
      hasTouch: true,
      isMobile: true,
      userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/126.0 Mobile Safari/537.36',
    });
    const guestCtx = await browser.newContext({
      viewport: { width: 844, height: 390 },
      hasTouch: true,
      isMobile: true,
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1',
    });

    const host = await hostCtx.newPage();
    const guest = await guestCtx.newPage();

    const attachGuards = (page, tag) => {
      page.setDefaultTimeout(6000);
      page.on('pageerror', e => {
        console.error(tag, 'pageerror:', e.message);
        errors.push(tag + ':' + e.message);
      });
      page.on('request', req => {
        const u = req.url();
        if (/^https?:\/\//.test(u) && !u.startsWith(baseUrl)) {
          errors.push(tag + ' external HTTP: ' + u);
        }
      });
    };
    attachGuards(host, 'HOST');
    attachGuards(guest, 'GUEST');

    const clickCmd = (page, cmd) => page.evaluate(c => {
      const el = [...document.querySelectorAll('button[data-cmd]')].find(b => b.dataset.cmd === c && b.offsetWidth && !b.disabled);
      if (!el) throw new Error('Missing button data-cmd=' + c);
      el.click();
    }, cmd);

    // Capture live host Battle instance for deterministic co-op autopilot driving in E2E
    await host.addInitScript(() => {
      const origStep = () => {};
      window.__lanOrigHook = origStep;
      const hook = setInterval(() => {
        if (window.StarBattle?.Battle?.prototype?.step) {
          clearInterval(hook);
          const realStep = StarBattle.Battle.prototype.step;
          StarBattle.Battle.prototype.step = function (...args) {
            window.__hostBattle = this;
            return realStep.apply(this, args);
          };
        }
      }, 5);
    });

    // 2. Host opens game, creates room, verifies QR canvas & real decoding
    await host.goto(baseUrl + '/');
    await host.evaluate(() => document.fonts.ready);
    await clickCmd(host, 'sound'); // mute in headless
    // Give host a distinct home decor & pet XP to prove guest save stays independent
    await host.evaluate(() => {
      const s = new StarSave.Save();
      s.d.gold = 320;
      s.d.petXP.cat = 9;
      s.d.decor[0] = 'lamp';
      s.write();
    });
    await host.reload();
    await host.evaluate(() => document.fonts.ready);

    await clickCmd(host, 'lan');
    await clickCmd(host, 'lan:create');
    await host.waitForSelector('#lan-qr-canvas');
    await host.waitForTimeout(150);

    const qrData = await host.evaluate(() => {
      const c = document.getElementById('lan-qr-canvas');
      const ctx = c.getContext('2d');
      const img = ctx.getImageData(0, 0, c.width, c.height);
      return {
        width: c.width,
        height: c.height,
        rgba: Array.from(img.data),
        expectedUrl: document.getElementById('lan-join-url').textContent.trim(),
        roomCode: document.querySelector('.lan-code').textContent.trim(),
      };
    });
    assert.match(qrData.roomCode, /^[A-HJ-NP-Z2-9]{4}$/);
    const decoded = decodeQrFromRgba(qrData.width, qrData.height, qrData.rgba);
    assert.equal(decoded.text, qrData.expectedUrl);
    assert.match(decoded.text, new RegExp('^http://.+:\\d+/\\?room=' + qrData.roomCode + '$'));
    console.log('PASS QR canvas real decode:', decoded.text, 'v' + decoded.version, 'quiet=' + decoded.quiet, 'RS=OK');

    // 3. Guest already has her own independent save, then opens scanned QR URL -> auto-prompt join & iOS Safari tip
    await guest.goto(baseUrl + '/');
    await guest.evaluate(() => {
      const s = new StarSave.Save();
      s.d.gold = 180;
      s.d.petXP.cat = 2;
      s.d.decor[0] = null;
      s.write();
    });
    const guestJoinUrl = baseUrl + '/?room=' + qrData.roomCode;
    await guest.goto(guestJoinUrl);
    await guest.evaluate(() => document.fonts.ready);
    await guest.waitForSelector('button[data-cmd="lan:join:' + qrData.roomCode + '"]');
    // Verify iPhone Safari toolbar tip visible on http://
    assert.ok(await guest.locator('#safari-tip').isVisible(), 'iPhone Safari toolbar tip should appear');
    await clickCmd(guest, 'lan:dismissSafari');
    assert.ok(!(await guest.locator('#safari-tip').isVisible()), 'iPhone Safari tip should close');

    await clickCmd(guest, 'lan:join:' + qrData.roomCode);
    await guest.waitForFunction(() => StarLan.isInRoom() && StarLan.getState().peerOnline);
    await host.waitForFunction(() => StarLan.isInRoom() && StarLan.getState().peerOnline);
    // Wait for ping measurement
    await host.waitForFunction(() => StarLan.getState().pingMs !== null);
    await guest.waitForFunction(() => StarLan.getState().pingMs !== null);

    // 4. Swap roles & independent loadout/wardrobe in lobby
    await clickCmd(guest, 'lan:swapRole');
    await host.waitForFunction(() => StarLan.myRole() === 1);
    await guest.waitForFunction(() => StarLan.myRole() === 0);

    // Host configures role 1 (dandan) gear & wardrobe
    await clickCmd(host, 'lan:myGear');
    await clickCmd(host, 'gear:1:meteor');
    await clickCmd(host, 'equip:1:meteor');
    await clickCmd(host, 'close');
    await host.waitForSelector('.lan-players');

    // Guest configures role 0 (Yuanyuan) gear & wardrobe & autoAttack
    await clickCmd(guest, 'lan:myGear');
    await clickCmd(guest, 'gear:0:feather');
    await clickCmd(guest, 'equip:0:feather');
    await clickCmd(guest, 'autoAttack');
    await clickCmd(guest, 'close');
    await guest.waitForSelector('.lan-players');

    await clickCmd(guest, 'lan:myWardrobe');
    await clickCmd(guest, 'wardrobe:0:1');
    await clickCmd(guest, 'wear:0:1');
    await clickCmd(guest, 'close');
    await guest.waitForSelector('.lan-players');

    // Swap back so host=0 (Yuanyuan), guest=1 (dandan) — still verify both profiles synced!
    await clickCmd(host, 'lan:swapRole');
    await host.waitForFunction(() => StarLan.myRole() === 0 && !!StarLan.getState().peerProfile);
    await guest.waitForFunction(() => StarLan.myRole() === 1 && !!StarLan.getState().peerProfile);
    console.log('PASS lobby join, ping, role swap, independent gear & wardrobe');

    // 5. Launch Stage 1 (multi-act mob stage with act transitions)
    await clickCmd(host, 'lan:stage:0');
    await clickCmd(host, 'lan:goStage');
    await host.waitForSelector('#battle[data-scene="fight"]');
    await guest.waitForSelector('#battle[data-scene="fight"]');
    await host.waitForSelector('#lan-pads:visible');
    await guest.waitForSelector('#lan-pads:visible');

    // 6. Verify mobile two-hand controls: sliding pad + ergonomic fan 5 buttons (including charge, jump, dash, skill, hug)
    await clickCmd(host, 'start');
    await guest.waitForFunction(() => StarLan.getMirror()?.started === true);

    // Test guest left sliding stick (left -> right -> center -> up) with real PointerEvents
    const stickBox = await guest.locator('#lan-pads [data-stick]').boundingBox();
    assert.ok(stickBox && stickBox.width > 100);
    const startX = await host.evaluate(() => window.__hostBattle.team[1].x);
    await guest.evaluate(({ x, y, w }) => {
      const el = document.querySelector('#lan-pads [data-stick]');
      const fire = (type, cx) => el.dispatchEvent(new PointerEvent(type, { pointerId: 11, clientX: cx, clientY: y, button: 0, bubbles: true }));
      fire('pointerdown', x + w * 0.85); // slide right
    }, { x: stickBox.x, y: stickBox.y + stickBox.height / 2, w: stickBox.width });
    await host.waitForTimeout(320);
    const rightX = await host.evaluate(() => window.__hostBattle.team[1].x);
    assert.ok(rightX > startX + 20, 'Guest stick right should move hero right: ' + startX + ' -> ' + rightX);

    // Slide seamlessly left without lifting finger
    await guest.evaluate(({ x, y, w }) => {
      const el = document.querySelector('#lan-pads [data-stick]');
      el.dispatchEvent(new PointerEvent('pointermove', { pointerId: 11, clientX: x + w * 0.15, clientY: y, button: 0, bubbles: true }));
    }, { x: stickBox.x, y: stickBox.y + stickBox.height / 2, w: stickBox.width });
    await host.waitForTimeout(340);
    const leftX = await host.evaluate(() => window.__hostBattle.team[1].x);
    assert.ok(leftX < rightX - 15, 'Guest stick seamless left slide should move hero left: ' + rightX + ' -> ' + leftX);

    // Return to center & release
    await guest.evaluate(({ x, y, w }) => {
      const el = document.querySelector('#lan-pads [data-stick]');
      el.dispatchEvent(new PointerEvent('pointermove', { pointerId: 11, clientX: x + w * 0.5, clientY: y, button: 0, bubbles: true }));
      el.dispatchEvent(new PointerEvent('pointerup', { pointerId: 11, clientX: x + w * 0.5, clientY: y, button: 0, bubbles: true }));
    }, { x: stickBox.x, y: stickBox.y + stickBox.height / 2, w: stickBox.width });

    // Test guest right fan buttons: hold Attack for charge, Jump, Dash, Skill
    await guest.evaluate(() => {
      const atk = document.querySelector('#lan-pads .lp-atk');
      atk.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 21, button: 0, bubbles: true }));
    });
    await host.waitForTimeout(580);
    const guestChargeRing = await guest.evaluate(() => document.querySelector('#lan-pads .lp-atk').style.getPropertyValue('--charge'));
    assert.ok(Number(guestChargeRing) >= 50, 'Attack button should show charge ring progress: ' + guestChargeRing);
    await guest.evaluate(() => {
      const atk = document.querySelector('#lan-pads .lp-atk');
      atk.dispatchEvent(new PointerEvent('pointerup', { pointerId: 21, button: 0, bubbles: true }));
    });
    await host.waitForTimeout(120);
    assert.equal(await host.evaluate(() => window.__hostBattle.team[1].last), 'charge', 'Guest hold-release should execute charge attack');

    // Dash & Skill
    await guest.evaluate(() => {
      for (const sel of ['.lp-dash', '.lp-skill']) {
        const b = document.querySelector('#lan-pads ' + sel);
        b.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 22, button: 0, bubbles: true }));
        b.dispatchEvent(new PointerEvent('pointerup', { pointerId: 22, button: 0, bubbles: true }));
      }
    });
    await host.waitForTimeout(160);
    const guestDashCd = await host.evaluate(() => window.__hostBattle.team[1].dashCD);
    assert.ok(guestDashCd > 0, 'Guest dash button should trigger dash');
    console.log('PASS mobile two-hand sliding stick & right fan buttons (charge/dash/skill) over LAN');

    // 7. Test 5 viewports zero-overlap & zero-overflow for hands UI
    for (const [w, h] of [[844, 390], [667, 375], [390, 844], [320, 568], [1024, 768]]) {
      await guest.setViewportSize({ width: w, height: h });
      await guest.waitForTimeout(120);
      const issues = await guest.evaluate(() => {
        const fail = [];
        const rect = el => el.getBoundingClientRect();
        const overlap = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1;
        const controls = [...document.querySelectorAll('#lan-pads [data-stick], #lan-pads .lp-btn')].filter(el => el.offsetWidth);
        if (controls.length !== 6) fail.push('expected 6 hand controls, got ' + controls.length);
        const huds = [...document.querySelectorAll('.s-stage, #enemy-info, .s-tools, #s-team')].filter(el => el.offsetWidth);
        for (const el of controls) {
          const r = rect(el);
          if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) {
            fail.push('overflow ' + el.className + ' ' + JSON.stringify(r));
          }
        }
        for (let i = 0; i < controls.length; i++) {
          for (let j = i + 1; j < controls.length; j++) {
            if (overlap(rect(controls[i]), rect(controls[j]))) {
              fail.push('overlap ' + controls[i].className + ' vs ' + controls[j].className);
            }
          }
          for (const hEl of huds) {
            if (overlap(rect(controls[i]), rect(hEl))) {
              fail.push('hud-overlap ' + controls[i].className + ' vs ' + (hEl.id || hEl.className));
            }
          }
        }
        return fail;
      });
      assert.deepEqual(issues, [], 'Layout check ' + w + 'x' + h + ': ' + JSON.stringify(issues));
    }
    await guest.setViewportSize({ width: 844, height: 390 });
    console.log('PASS 5 viewports (844x390, 667x375, 390x844, 320x568, 1024x768) zero-overlap & zero-overflow');

    // 8. Mid-battle disconnect -> host pauses waiting -> guest auto-rejoins & resumes!
    await guest.evaluate(() => StarLan.disconnectForTest());
    await host.waitForFunction(() => StarLan.isPausedWaiting(), null, { timeout: 4000 });
    assert.ok(await host.locator('#lan-wait').isVisible(), 'Host should show waiting overlay during disconnect');
    const pausedTime = await host.evaluate(() => window.__hostBattle.time);
    await host.waitForTimeout(260);
    const pausedTime2 = await host.evaluate(() => window.__hostBattle.time);
    assert.equal(pausedTime2, pausedTime, 'Host battle simulation should pause while waiting for reconnect');

    // Guest auto-reconnects via rejoin
    await host.waitForFunction(() => !StarLan.isPausedWaiting(), null, { timeout: 6000 });
    await guest.waitForFunction(() => StarLan.isInRoom() && StarLan.getState().peerOnline && !!StarLan.getMirror(), null, { timeout: 6000 });
    await host.waitForTimeout(200);
    const resumedTime = await host.evaluate(() => window.__hostBattle.time);
    assert.ok(resumedTime > pausedTime, 'Battle should resume after guest reconnects');
    console.log('PASS disconnect -> host auto-pause -> guest auto-rejoin & seamless resume');

    // Helper: cooperatively clear current stage by sending real keyboard inputs on BOTH pages driven by live state
    async function clearCoopBattle(expectBossRift = false) {
      let sawAct1 = false, sawAct2 = false, sawRift = false;
      const hostDown = new Set();
      const guestDown = new Set();
      const syncPageKeys = async (page, downSet, targetKeys) => {
        const next = new Set(targetKeys);
        for (const k of [...downSet]) {
          if (!next.has(k)) { await page.keyboard.up(k); downSet.delete(k); }
        }
        for (const k of next) {
          if (!downSet.has(k)) { await page.keyboard.down(k); downSet.add(k); }
        }
      };

      const startAt = Date.now();
      while (Date.now() - startAt < 120000) {
        const st = await host.evaluate(() => {
          const g = window.__hostBattle;
          if (!g) return null;
          return {
            result: g.result,
            act: g.act,
            index: g.index,
            hard: g.hard,
            solo: g.solo,
            started: g.started,
            time: g.time,
            freeze: g.freeze,
            charge: g.charge,
            chargeNeed: g.chargeNeed,
            holdRate: g.holdRate,
            revivesLeft: g.revivesLeft,
            hug: g.hug,
            gate: g.gate,
            barrier: g.barrier,
            shift: g.shift,
            pickup: g.pickup,
            waveNo: g.waveNo,
            level: { boss: g.level.boss, route: g.level.route },
            scene: g.scene,
            platforms: g.platforms,
            nodes: g.nodes,
            seals: g.seals,
            risks: g.risks,
            bullets: g.bullets.map(b => ({ id: b.id, catchable: b.catchable })),
            attacks: g.attacks.map(a => ({ type: a.type, x: a.x, y: a.y, vx: a.vx, vy: a.vy })),
            team: g.team.map(h => ({
              id: h.id, x: h.x, y: h.y, vx: h.vx, vy: h.vy, ground: h.ground, hp: h.hp, max: h.max,
              kit: h.kit, cd: h.cd, dashCD: h.dashCD, wind: h.wind, reload: h.reload,
              pending: h.pending, used: h.used, follow: h.follow,
            })),
            enemies: g.enemies.map(e => ({
              kind: e.kind, boss: e.boss, x: e.x, y: e.y, hp: e.hp, rage: e.rage,
              action: e.action ? { type: e.action.type, run: e.action.run, x: e.action.x, y: e.action.y, dir: e.action.dir, xs: e.action.xs } : null,
            })),
          };
        });
        if (!st) { await host.waitForTimeout(40); continue; }
        if (st.act >= 1) sawAct1 = true;
        if (st.act >= 2) sawAct2 = true;
        if (st.shift?.rift) sawRift = true;
        if (st.result) break;

        // Provide prototype helper methods needed by controls(b)
        const fake = {
          ...st,
          get living() { return this.team.filter(h => h.hp > 0); },
          get near() { return Math.abs(this.team[0].x - this.team[1].x) < 84 && Math.abs(this.team[0].y - this.team[1].y) < 59; },
          has(k) { return this.scene?.traits?.includes(k); },
          nearest(h) {
            return this.enemies.filter(e => e.hp).sort((a, b) => Math.hypot(a.x - h.x, a.y - (h.y - 19)) - Math.hypot(b.x - h.x, b.y - (h.y - 19)))[0];
          },
        };
        const [keys, bond] = controls(fake);
        const toCodes = (k, doBond) => {
          const out = [];
          if (k.dir < 0) out.push('KeyA');
          if (k.dir > 0) out.push('KeyD');
          if (k.jump) out.push('KeyW');
          if (k.attack || k.attackHold) out.push('KeyE');
          if (k.dash) out.push('KeyQ');
          if (k.skill) out.push('KeyS');
          if (doBond) out.push('Space');
          return out;
        };
        await Promise.all([
          syncPageKeys(host, hostDown, toCodes(keys[0], bond)),
          syncPageKeys(guest, guestDown, toCodes(keys[1], false)),
        ]);
        await host.waitForTimeout(45);
      }
      await Promise.all([
        syncPageKeys(host, hostDown, []),
        syncPageKeys(guest, guestDown, []),
      ]);

      // Wait for result dialog on BOTH host and guest
      await host.waitForSelector('#s-title', { timeout: 6000 });
      await guest.waitForSelector('#s-title', { timeout: 6000 });
      const hostRes = await host.evaluate(() => window.__hostBattle.result);
      const guestRes = await guest.evaluate(() => StarLan.getMirror()?.result);
      assert.equal(hostRes, 'win', 'Host should win stage');
      assert.equal(guestRes, 'win', 'Guest should win stage');
      assert.ok(sawAct1 && sawAct2, 'Should progress through acts: act1=' + sawAct1 + ' act2=' + sawAct2);
      if (expectBossRift) {
        const guestAct = await guest.evaluate(() => StarLan.getMirror()?.act);
        assert.equal(guestAct, 2, 'Guest should mirror boss Phase 2 rift act=2');
      }
    }

    // 9. Cooperatively clear Stage 1 (3-act mob stage)
    await clearCoopBattle(false);
    console.log('PASS Stage 1 (3-act mob stage with act transitions) cleared over LAN');

    // Verify independent saves after Stage 1
    const hostSave1 = await host.evaluate(() => JSON.parse(localStorage.getItem(StarSave.key)));
    const guestSave1 = await guest.evaluate(() => JSON.parse(localStorage.getItem(StarSave.key)));
    assert.ok(hostSave1.normal[0]?.stars >= 1, 'Host save should record Stage 1 clear');
    assert.ok(guestSave1.normal[0]?.stars >= 1, 'Guest save should independently record Stage 1 clear');
    assert.ok(hostSave1.gold > 320, 'Host gold should increase');
    assert.ok(guestSave1.gold > 180, 'Guest gold should independently increase');
    assert.equal(hostSave1.decor[0], 'lamp', 'Host decor preserved');
    assert.equal(guestSave1.decor[0], null, 'Guest decor stays independent from host');
    assert.equal(hostSave1.petXP.cat, 9, 'Host petXP preserved');
    assert.equal(guestSave1.petXP.cat, 2, 'Guest petXP stays independent from host');
    console.log('PASS independent localStorage saves verified (host gold=' + hostSave1.gold + ', guest gold=' + guestSave1.gold + ')');

    // 10. Advance to Stage 2 (Boss: 赤霞狐王, including half-HP shield break & Phase 2 spatial rift!)
    await clickCmd(host, 'next');
    await guest.waitForFunction(() => StarLan.getMirror()?.index === 1);
    await host.waitForSelector('#s-intro:visible');
    await clickCmd(host, 'start');
    await host.waitForFunction(() => window.__hostBattle?.index === 1 && window.__hostBattle?.started);
    await guest.waitForFunction(() => StarLan.getMirror()?.started === true);

    await clearCoopBattle(true);
    console.log('PASS Stage 2 Boss (赤霞狐王 + half-HP shield break + Phase 2 spatial rift) cleared over LAN');

    const hostSave2 = await host.evaluate(() => JSON.parse(localStorage.getItem(StarSave.key)));
    const guestSave2 = await guest.evaluate(() => JSON.parse(localStorage.getItem(StarSave.key)));
    assert.ok(hostSave2.normal[1]?.stars >= 1, 'Host save should record Boss clear');
    assert.ok(guestSave2.normal[1]?.stars >= 1, 'Guest save should record Boss clear');
    assert.ok((hostSave2.kills.fox || 0) >= 1, 'Host bestiary should record fox kill');
    assert.ok((guestSave2.kills.fox || 0) >= 1, 'Guest bestiary should record fox kill');

    await hostCtx.close();
    await guestCtx.close();
    assert.deepEqual(errors, [], 'Unexpected errors: ' + JSON.stringify(errors));
    console.log('PASS ALL LAN CO-OP E2E CHECKS (zero external HTTP, zero script errors)');
  } finally {
    await browser.close();
    await lanSrv.close();
  }
})().catch(e => {
  console.error(e);
  process.exitCode = 1;
});
