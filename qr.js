/*
 * Codificador QR propio (ISO/IEC 18004), sin dependencias.
 * Modo byte (UTF-8), corrección de errores M, versiones 1 a 10 (hasta 213 bytes).
 * Uso: const m = QR.encode("texto"); // m.size, m.get(x, y) -> true si el módulo es oscuro
 */
(function (global) {
  "use strict";

  // Corrección M: códigos de corrección por bloque y número de bloques, por versión (índice = versión).
  var EC_PER_BLOCK = [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26];
  var NUM_BLOCKS   = [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5];
  var EC_BITS_M = 0; // bits de nivel en la información de formato: L=01, M=00, Q=11, H=10

  // --- Aritmética en GF(256), polinomio 0x11D ---
  var EXP = new Array(512), LOG = new Array(256);
  (function () {
    var x = 1;
    for (var i = 0; i < 255; i++) {
      EXP[i] = x; LOG[x] = i;
      x <<= 1; if (x & 0x100) x ^= 0x11D;
    }
    for (var j = 255; j < 512; j++) EXP[j] = EXP[j - 255];
  })();
  function mul(a, b) { return (a === 0 || b === 0) ? 0 : EXP[LOG[a] + LOG[b]]; }

  // Polinomio generador de grado n (coeficientes sin el término principal, de mayor a menor grado).
  function generator(n) {
    var g = [1];
    for (var i = 0; i < n; i++) {
      var next = new Array(g.length + 1).fill(0);
      for (var j = 0; j < g.length; j++) {
        next[j] ^= g[j];
        next[j + 1] ^= mul(g[j], EXP[i]);
      }
      g = next;
    }
    return g.slice(1);
  }
  function rsRemainder(data, n) {
    var gen = generator(n), rem = new Array(n).fill(0);
    for (var i = 0; i < data.length; i++) {
      var factor = data[i] ^ rem.shift();
      rem.push(0);
      for (var j = 0; j < n; j++) rem[j] ^= mul(gen[j], factor);
    }
    return rem;
  }

  function rawModules(ver) {
    var r = (16 * ver + 128) * ver + 64;
    if (ver >= 2) {
      var na = Math.floor(ver / 7) + 2;
      r -= (25 * na - 10) * na - 55;
      if (ver >= 7) r -= 36;
    }
    return r;
  }
  function totalCodewords(ver) { return Math.floor(rawModules(ver) / 8); }
  function dataCodewords(ver) { return totalCodewords(ver) - EC_PER_BLOCK[ver] * NUM_BLOCKS[ver]; }

  function alignmentPositions(ver) {
    if (ver === 1) return [];
    var size = ver * 4 + 17, na = Math.floor(ver / 7) + 2;
    var step = Math.ceil((ver * 4 + 4) / (na * 2 - 2)) * 2;
    var res = [6];
    for (var pos = size - 7; res.length < na; pos -= step) res.splice(1, 0, pos);
    return res;
  }

  function utf8(str) {
    return Array.from(new TextEncoder().encode(str));
  }

  function encode(text) {
    var bytes = utf8(text);
    var ver = 0;
    for (var v = 1; v <= 10; v++) {
      var ccBits = v <= 9 ? 8 : 16;
      if (4 + ccBits + bytes.length * 8 <= dataCodewords(v) * 8) { ver = v; break; }
    }
    if (!ver) throw new Error("Texto demasiado largo para el QR");

    // --- Flujo de bits ---
    var bits = [];
    function put(val, len) { for (var i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1); }
    put(4, 4); // modo byte
    put(bytes.length, ver <= 9 ? 8 : 16);
    bytes.forEach(function (b) { put(b, 8); });
    var capBits = dataCodewords(ver) * 8;
    put(0, Math.min(4, capBits - bits.length));     // terminador
    put(0, (8 - bits.length % 8) % 8);               // completar byte
    for (var pad = 0xEC; bits.length < capBits; pad ^= 0xEC ^ 0x11) put(pad, 8);
    var data = [];
    for (var k = 0; k < bits.length; k += 8) {
      var byte = 0;
      for (var b2 = 0; b2 < 8; b2++) byte = (byte << 1) | bits[k + b2];
      data.push(byte);
    }

    // --- Bloques, corrección y entrelazado ---
    var nb = NUM_BLOCKS[ver], ecLen = EC_PER_BLOCK[ver], total = totalCodewords(ver);
    var numShort = nb - total % nb, shortLen = Math.floor(total / nb) - ecLen;
    var blocks = [], ecs = [], off = 0;
    for (var i = 0; i < nb; i++) {
      var len = shortLen + (i < numShort ? 0 : 1);
      var blk = data.slice(off, off + len); off += len;
      blocks.push(blk); ecs.push(rsRemainder(blk, ecLen));
    }
    var final = [];
    for (var c = 0; c <= shortLen; c++)
      for (var bi = 0; bi < nb; bi++) if (c < blocks[bi].length) final.push(blocks[bi][c]);
    for (var e = 0; e < ecLen; e++)
      for (var bj = 0; bj < nb; bj++) final.push(ecs[bj][e]);

    // --- Matriz ---
    var size = ver * 4 + 17;
    var mod = [], fn = [];
    for (var y = 0; y < size; y++) { mod.push(new Array(size).fill(false)); fn.push(new Array(size).fill(false)); }
    function setF(x, y, dark) { mod[y][x] = dark; fn[y][x] = true; }

    for (var t = 0; t < size; t++) { setF(6, t, t % 2 === 0); setF(t, 6, t % 2 === 0); } // temporización
    function finder(cx, cy) {
      for (var dy = -4; dy <= 4; dy++) for (var dx = -4; dx <= 4; dx++) {
        var xx = cx + dx, yy = cy + dy;
        if (xx < 0 || yy < 0 || xx >= size || yy >= size) continue;
        var d = Math.max(Math.abs(dx), Math.abs(dy));
        setF(xx, yy, d !== 2 && d !== 4);
      }
    }
    finder(3, 3); finder(size - 4, 3); finder(3, size - 4);
    var al = alignmentPositions(ver), n = al.length;
    for (var ai = 0; ai < n; ai++) for (var aj = 0; aj < n; aj++) {
      if ((ai === 0 && aj === 0) || (ai === 0 && aj === n - 1) || (ai === n - 1 && aj === 0)) continue;
      for (var dy2 = -2; dy2 <= 2; dy2++) for (var dx2 = -2; dx2 <= 2; dx2++)
        setF(al[ai] + dx2, al[aj] + dy2, Math.max(Math.abs(dx2), Math.abs(dy2)) !== 1);
    }
    function drawFormat(mask) {
      var d = (EC_BITS_M << 3) | mask, r = d;
      for (var q = 0; q < 10; q++) r = (r << 1) ^ ((r >>> 9) * 0x537);
      var f = ((d << 10) | r) ^ 0x5412;
      function bit(i) { return ((f >>> i) & 1) === 1; }
      for (var i = 0; i <= 5; i++) setF(8, i, bit(i));
      setF(8, 7, bit(6)); setF(8, 8, bit(7)); setF(7, 8, bit(8));
      for (i = 9; i < 15; i++) setF(14 - i, 8, bit(i));
      for (i = 0; i < 8; i++) setF(size - 1 - i, 8, bit(i));
      for (i = 8; i < 15; i++) setF(8, size - 15 + i, bit(i));
      setF(8, size - 8, true); // módulo oscuro fijo
    }
    drawFormat(0); // reserva las zonas
    if (ver >= 7) {
      var r2 = ver;
      for (var q2 = 0; q2 < 12; q2++) r2 = (r2 << 1) ^ ((r2 >>> 11) * 0x1F25);
      var vb = (ver << 12) | r2;
      for (var vi = 0; vi < 18; vi++) {
        var bitv = ((vb >>> vi) & 1) === 1, a = size - 11 + vi % 3, bb = Math.floor(vi / 3);
        setF(a, bb, bitv); setF(bb, a, bitv);
      }
    }

    // Colocación en zigzag
    var idx = 0;
    for (var right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (var vert = 0; vert < size; vert++) for (var j = 0; j < 2; j++) {
        var x = right - j, upward = ((right + 1) & 2) === 0;
        var yy2 = upward ? size - 1 - vert : vert;
        if (!fn[yy2][x] && idx < final.length * 8) {
          mod[yy2][x] = ((final[idx >>> 3] >>> (7 - (idx & 7))) & 1) === 1;
          idx++;
        }
      }
    }

    function maskFn(m, x, y) {
      switch (m) {
        case 0: return (x + y) % 2 === 0;
        case 1: return y % 2 === 0;
        case 2: return x % 3 === 0;
        case 3: return (x + y) % 3 === 0;
        case 4: return (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0;
        case 5: return x * y % 2 + x * y % 3 === 0;
        case 6: return (x * y % 2 + x * y % 3) % 2 === 0;
        default: return ((x + y) % 2 + x * y % 3) % 2 === 0;
      }
    }
    function applyMask(m) {
      for (var y = 0; y < size; y++) for (var x = 0; x < size; x++)
        if (!fn[y][x] && maskFn(m, x, y)) mod[y][x] = !mod[y][x];
    }
    function penalty() {
      var p = 0, x, y, dark = 0;
      function lines(get) {
        for (var a = 0; a < size; a++) {
          var run = 1, line = [];
          for (var b = 0; b < size; b++) line.push(get(a, b));
          for (b = 1; b <= size; b++) {
            if (b < size && line[b] === line[b - 1]) run++;
            else { if (run >= 5) p += run - 2; run = 1; }
          }
          // patrón parecido al localizador, con 4 claros a un lado
          var s = line.map(function (v) { return v ? 1 : 0; }).join("");
          var pad = "0000" + s + "0000";
          for (var i = 0; i + 11 <= pad.length; i++) {
            var w = pad.substr(i, 11);
            if (w === "10111010000" || w === "00001011101") p += 40;
          }
        }
      }
      lines(function (a, b) { return mod[a][b]; });
      lines(function (a, b) { return mod[b][a]; });
      for (y = 0; y < size - 1; y++) for (x = 0; x < size - 1; x++) {
        var c0 = mod[y][x];
        if (c0 === mod[y][x + 1] && c0 === mod[y + 1][x] && c0 === mod[y + 1][x + 1]) p += 3;
      }
      for (y = 0; y < size; y++) for (x = 0; x < size; x++) if (mod[y][x]) dark++;
      var tot = size * size;
      p += (Math.ceil(Math.abs(dark * 20 - tot * 10) / tot) - 1) * 10;
      return p;
    }

    var best = 0, bestP = Infinity;
    for (var m = 0; m < 8; m++) {
      applyMask(m); drawFormat(m);
      var pen = penalty();
      if (pen < bestP) { bestP = pen; best = m; }
      applyMask(m); // deshacer (XOR)
    }
    applyMask(best); drawFormat(best);

    return {
      size: size, version: ver, mask: best,
      get: function (x, y) { return mod[y][x]; }
    };
  }

  global.QR = { encode: encode, _rsRemainder: rsRemainder };
})(window);
