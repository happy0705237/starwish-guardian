'use strict';
// 纯离线标准 QR Code（ISO/IEC 18004，Byte 模式，纠错等级 M，自动适配 Version 2–7）。
// 零第三方依赖、零外网请求，保留标准 4 模块白色静区，专供面对面扫码直连。
(() => {
  // Version -> [dataCodewords, ecPerBlock, numBlocks, alignPositions]
  const VERSIONS = {
    2: [28, 16, 1, [6, 18]],
    3: [44, 26, 1, [6, 22]],
    4: [64, 18, 2, [6, 26]],
    5: [86, 24, 2, [6, 30]],
    6: [108, 16, 4, [6, 34]],
    7: [124, 18, 4, [6, 22, 38]],
  };

  // GF(256) with primitive polynomial 0x11d
  const EXP = new Uint8Array(512);
  const LOG = new Uint8Array(256);
  for (let i = 0, x = 1; i < 255; i++) {
    EXP[i] = x;
    LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];

  const gfMul = (a, b) => (a && b ? EXP[LOG[a] + LOG[b]] : 0);

  function rsGenerator(degree) {
    let poly = new Uint8Array([1]);
    for (let i = 0; i < degree; i++) {
      const next = new Uint8Array(poly.length + 1);
      const root = EXP[i];
      for (let j = 0; j < poly.length; j++) {
        next[j] ^= poly[j];
        next[j + 1] ^= gfMul(poly[j], root);
      }
      poly = next;
    }
    return poly;
  }

  function rsRemainder(data, ecLen) {
    const gen = rsGenerator(ecLen);
    const rem = new Uint8Array(ecLen);
    for (let i = 0; i < data.length; i++) {
      const factor = data[i] ^ rem[0];
      for (let j = 0; j < ecLen - 1; j++) rem[j] = rem[j + 1];
      rem[ecLen - 1] = 0;
      for (let j = 0; j < ecLen; j++) rem[j] ^= gfMul(gen[j + 1], factor);
    }
    return rem;
  }

  function utf8Bytes(str) {
    if (typeof TextEncoder !== 'undefined') return Array.from(new TextEncoder().encode(str));
    const out = [];
    for (let i = 0; i < str.length; i++) {
      let c = str.charCodeAt(i);
      if (c < 0x80) out.push(c);
      else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 0x3f));
      else out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
    }
    return out;
  }

  function buildCodewords(bytes, version) {
    const [dataCap, ecPerBlock, numBlocks] = VERSIONS[version];
    const bits = [];
    const pushBits = (val, len) => {
      for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1);
    };
    pushBits(0b0100, 4); // Byte mode
    pushBits(bytes.length, 8); // Char count (Version 1-9)
    for (const b of bytes) pushBits(b, 8);
    // Terminator (up to 4 zero bits)
    const maxBits = dataCap * 8;
    for (let i = 0; i < 4 && bits.length < maxBits; i++) bits.push(0);
    // Byte alignment
    while (bits.length % 8) bits.push(0);
    // Pad codewords 0xEC, 0x11
    const data = new Uint8Array(dataCap);
    for (let i = 0; i < bits.length / 8; i++) {
      let v = 0;
      for (let j = 0; j < 8; j++) v = (v << 1) | bits[i * 8 + j];
      data[i] = v;
    }
    for (let i = bits.length / 8, toggle = 0; i < dataCap; i++, toggle ^= 1) {
      data[i] = toggle ? 0x11 : 0xec;
    }

    const blockDataLen = dataCap / numBlocks;
    const dataBlocks = [];
    const ecBlocks = [];
    for (let b = 0; b < numBlocks; b++) {
      const slice = data.subarray(b * blockDataLen, (b + 1) * blockDataLen);
      dataBlocks.push(slice);
      ecBlocks.push(rsRemainder(slice, ecPerBlock));
    }
    const out = [];
    for (let i = 0; i < blockDataLen; i++) {
      for (let b = 0; b < numBlocks; b++) out.push(dataBlocks[b][i]);
    }
    for (let i = 0; i < ecPerBlock; i++) {
      for (let b = 0; b < numBlocks; b++) out.push(ecBlocks[b][i]);
    }
    return out;
  }

  function formatBits(maskId) {
    // ECC Level M = 0b00
    const data = (0b00 << 3) | (maskId & 7);
    let rem = data << 10;
    for (let i = 14; i >= 10; i--) {
      if ((rem >>> i) & 1) rem ^= 0x537 << (i - 10);
    }
    return ((data << 10) | rem) ^ 0x5412;
  }

  function versionBits(version) {
    let rem = version << 12;
    for (let i = 17; i >= 12; i--) {
      if ((rem >>> i) & 1) rem ^= 0x1f25 << (i - 12);
    }
    return (version << 12) | rem;
  }

  function maskFn(id, r, c) {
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

  function penaltyScore(grid, size) {
    let score = 0;
    // Rule 1: 5+ same-colored modules in row/col
    for (let r = 0; r < size; r++) {
      let run = 1, last = grid[r * size];
      for (let c = 1; c < size; c++) {
        const v = grid[r * size + c];
        if (v === last) { run++; if (run === 5) score += 3; else if (run > 5) score++; }
        else { last = v; run = 1; }
      }
    }
    for (let c = 0; c < size; c++) {
      let run = 1, last = grid[c];
      for (let r = 1; r < size; r++) {
        const v = grid[r * size + c];
        if (v === last) { run++; if (run === 5) score += 3; else if (run > 5) score++; }
        else { last = v; run = 1; }
      }
    }
    // Rule 2: 2x2 blocks
    for (let r = 0; r < size - 1; r++) {
      for (let c = 0; c < size - 1; c++) {
        const v = grid[r * size + c];
        if (v === grid[r * size + c + 1] && v === grid[(r + 1) * size + c] && v === grid[(r + 1) * size + c + 1]) {
          score += 3;
        }
      }
    }
    // Rule 3: finder-like patterns 10111010000 or 00001011101
    const matchFinder = (arr, i) => {
      const a = arr[i] === 1 && arr[i+1] === 0 && arr[i+2] === 1 && arr[i+3] === 1 && arr[i+4] === 1 && arr[i+5] === 0 && arr[i+6] === 1 &&
                arr[i+7] === 0 && arr[i+8] === 0 && arr[i+9] === 0 && arr[i+10] === 0;
      const b = arr[i] === 0 && arr[i+1] === 0 && arr[i+2] === 0 && arr[i+3] === 0 && arr[i+4] === 1 && arr[i+5] === 0 && arr[i+6] === 1 &&
                arr[i+7] === 1 && arr[i+8] === 1 && arr[i+9] === 0 && arr[i+10] === 1;
      return a || b;
    };
    const line = new Uint8Array(size);
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) line[c] = grid[r * size + c];
      for (let c = 0; c <= size - 11; c++) if (matchFinder(line, c)) score += 40;
    }
    for (let c = 0; c < size; c++) {
      for (let r = 0; r < size; r++) line[r] = grid[r * size + c];
      for (let r = 0; r <= size - 11; r++) if (matchFinder(line, r)) score += 40;
    }
    // Rule 4: dark ratio balance
    let dark = 0;
    for (let i = 0; i < grid.length; i++) dark += grid[i];
    const pct = Math.abs(Math.round((dark * 100) / grid.length) - 50);
    score += Math.floor(pct / 5) * 10;
    return score;
  }

  function encode(text) {
    const bytes = utf8Bytes(String(text));
    let version = 0;
    for (const v of [2, 3, 4, 5, 6, 7]) {
      if (bytes.length <= VERSIONS[v][0] - 2) { version = v; break; }
    }
    if (!version) throw new Error('QR payload too long: ' + bytes.length + ' bytes');

    const size = version * 4 + 17;
    const base = new Uint8Array(size * size);
    const func = new Uint8Array(size * size);

    const setFunc = (r, c, val) => {
      if (r < 0 || c < 0 || r >= size || c >= size) return;
      base[r * size + c] = val ? 1 : 0;
      func[r * size + c] = 1;
    };

    // Finder patterns + separators
    const drawFinder = (tr, tc) => {
      for (let dr = -1; dr <= 7; dr++) {
        for (let dc = -1; dc <= 7; dc++) {
          const r = tr + dr, c = tc + dc;
          if (r < 0 || c < 0 || r >= size || c >= size) continue;
          const inside = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
          const dark = inside && (
            dr === 0 || dr === 6 || dc === 0 || dc === 6 ||
            (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4)
          );
          setFunc(r, c, dark ? 1 : 0);
        }
      }
    };
    drawFinder(0, 0);
    drawFinder(0, size - 7);
    drawFinder(size - 7, 0);

    // Timing patterns
    for (let i = 8; i < size - 8; i++) {
      setFunc(6, i, i % 2 === 0 ? 1 : 0);
      setFunc(i, 6, i % 2 === 0 ? 1 : 0);
    }

    // Alignment patterns
    const pos = VERSIONS[version][3];
    for (const r of pos) {
      for (const c of pos) {
        if ((r <= 8 && c <= 8) || (r <= 8 && c >= size - 9) || (r >= size - 9 && c <= 8)) continue;
        for (let dr = -2; dr <= 2; dr++) {
          for (let dc = -2; dc <= 2; dc++) {
            const d = Math.max(Math.abs(dr), Math.abs(dc));
            setFunc(r + dr, c + dc, d === 0 || d === 2 ? 1 : 0);
          }
        }
      }
    }

    // Reserve format info areas & dark module
    for (let i = 0; i <= 8; i++) {
      if (i !== 6) { setFunc(8, i, 0); setFunc(i, 8, 0); }
    }
    for (let i = 0; i < 8; i++) setFunc(8, size - 1 - i, 0);
    for (let i = 0; i < 7; i++) setFunc(size - 1 - i, 8, 0);
    setFunc(size - 8, 8, 1); // Dark module

    // Version info for Version 7
    if (version >= 7) {
      const vb = versionBits(version);
      for (let i = 0; i < 18; i++) {
        const bit = (vb >>> i) & 1;
        const a = Math.floor(i / 3);
        const b = size - 11 + (i % 3);
        setFunc(a, b, bit);
        setFunc(b, a, bit);
      }
    }

    // Place data codewords in zig-zag order
    const codewords = buildCodewords(bytes, version);
    let bitIndex = 0;
    const totalBits = codewords.length * 8;
    for (let right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      const upward = (((right + 1) & 2) === 0);
      for (let vert = 0; vert < size; vert++) {
        const r = upward ? size - 1 - vert : vert;
        for (let j = 0; j < 2; j++) {
          const c = right - j;
          if (func[r * size + c]) continue;
          let bit = 0;
          if (bitIndex < totalBits) {
            bit = (codewords[bitIndex >>> 3] >>> (7 - (bitIndex & 7))) & 1;
            bitIndex++;
          }
          base[r * size + c] = bit;
        }
      }
    }

    // Try all 8 masks and pick the lowest penalty
    let bestMask = 0;
    let bestScore = Infinity;
    let bestGrid = null;

    for (let m = 0; m < 8; m++) {
      const grid = new Uint8Array(base);
      for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
          if (!func[r * size + c] && maskFn(m, r, c)) {
            grid[r * size + c] ^= 1;
          }
        }
      }
      // Write format info
      const fb = formatBits(m);
      const topLeftCoords = [
        [8,0],[8,1],[8,2],[8,3],[8,4],[8,5],[8,7],[8,8],
        [7,8],[5,8],[4,8],[3,8],[2,8],[1,8],[0,8]
      ];
      for (let i = 0; i < 15; i++) {
        const bit = (fb >>> (14 - i)) & 1;
        const [r1, c1] = topLeftCoords[i];
        grid[r1 * size + c1] = bit;
        if (i < 7) grid[(size - 1 - i) * size + 8] = bit;
        else grid[8 * size + (size - 15 + i)] = bit;
      }

      const sc = penaltyScore(grid, size);
      if (sc < bestScore) {
        bestScore = sc;
        bestMask = m;
        bestGrid = grid;
      }
    }

    return {
      version,
      size,
      mask: bestMask,
      modules: bestGrid,
      get(r, c) { return bestGrid[r * size + c] === 1; },
    };
  }

  function draw(canvas, text, options = {}) {
    const qr = encode(text);
    const quiet = options.quiet ?? 4;
    const total = qr.size + quiet * 2;
    const targetPx = options.size || canvas.width || 220;
    const scale = Math.max(2, Math.floor(targetPx / total));
    const dim = total * scale;
    canvas.width = dim;
    canvas.height = dim;
    const c = canvas.getContext('2d');
    c.imageSmoothingEnabled = false;
    c.fillStyle = options.light || '#ffffff';
    c.fillRect(0, 0, dim, dim);
    c.fillStyle = options.dark || '#111111';
    for (let r = 0; r < qr.size; r++) {
      for (let col = 0; col < qr.size; col++) {
        if (qr.get(r, col)) {
          c.fillRect((col + quiet) * scale, (r + quiet) * scale, scale, scale);
        }
      }
    }
    return { ...qr, quiet, scale, width: dim };
  }

  window.StarQR = { encode, draw };
})();
