/* Orbe de Aura: canvas animado que sigue al ratón o al dedo. Sin dependencias. */
(function () {
  "use strict";
  var canvas = document.getElementById("orbe");
  if (!canvas || !canvas.getContext) return;
  var ctx = canvas.getContext("2d");
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var small = Math.min(window.innerWidth, window.innerHeight) < 700;

  var COLORS = [[124, 92, 255], [34, 211, 238], [244, 114, 182]];
  var W = 0, H = 0, R = 0, dpr = 1;
  var pointer = { x: 0, y: 0, active: false };   // relativo al centro, en unidades de R
  var look = { x: 0, y: 0 };                      // posición suavizada
  var energy = 0, ripples = [], taps = [];
  var particles = [];

  function resize() {
    var rect = canvas.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = rect.width; H = rect.height;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    R = Math.min(W, H) * 0.27;
  }

  function makeParticles() {
    particles = [];
    var n = small ? 26 : 46;
    for (var i = 0; i < n; i++) {
      particles.push({
        a: Math.random() * Math.PI * 2,
        r: 1.25 + Math.random() * 0.6,
        s0: (0.08 + Math.random() * 0.18) * (Math.random() < 0.5 ? -1 : 1),
        s: 0,
        z: Math.random(),
        c: COLORS[i % 3],
        ox: 0, oy: 0
      });
      particles[i].s = particles[i].s0;
    }
  }

  function setPointer(clientX, clientY) {
    var rect = canvas.getBoundingClientRect();
    var cx = rect.left + rect.width / 2, cy = rect.top + rect.height / 2;
    var nx = (clientX - cx) / R, ny = (clientY - cy) / R;
    var dist = Math.hypot(nx, ny);
    var lim = 4;                                   // más allá, la influencia se apaga
    if (dist > lim) { nx *= lim / dist; ny *= lim / dist; }
    var moved = Math.hypot(nx - pointer.x, ny - pointer.y);
    pointer.x = nx; pointer.y = ny; pointer.active = true;
    energy = Math.min(1, energy + moved * 0.08);
    wake();
  }

  window.addEventListener("mousemove", function (e) { setPointer(e.clientX, e.clientY); }, { passive: true });
  window.addEventListener("touchmove", function (e) {
    if (e.touches[0]) setPointer(e.touches[0].clientX, e.touches[0].clientY);
  }, { passive: true });
  window.addEventListener("touchstart", function (e) {
    if (e.touches[0]) setPointer(e.touches[0].clientX, e.touches[0].clientY);
  }, { passive: true });
  document.addEventListener("mouseleave", function () { pointer.active = false; });
  window.addEventListener("touchend", function () { setTimeout(function () { pointer.active = false; }, 600); }, { passive: true });

  canvas.addEventListener("click", function (e) {
    var rect = canvas.getBoundingClientRect();
    ripples.push({ t: 0, x: e.clientX - rect.left - W / 2, y: e.clientY - rect.top - H / 2 });
    energy = 1;
    particles.forEach(function (p) { p.s *= 1.8; });
    var now = performance.now();
    taps = taps.filter(function (t) { return now - t < 2500; });
    taps.push(now);
    if (taps.length >= 5 && window.AuraTerminal) { taps = []; window.AuraTerminal.open(); }
    wake();
    if (reduced) draw(0);
  });

  // Contorno ondulado: suma de senos que cambia con el tiempo y se estira hacia el puntero.
  function radiusAt(th, t, phase, k) {
    var r = 1
      + 0.055 * Math.sin(3 * th + t * 0.9 + phase)
      + 0.04 * Math.sin(5 * th - t * 1.3 + phase * 2)
      + 0.025 * Math.sin(7 * th + t * 1.7 - phase);
    var pa = Math.atan2(look.y, look.x), pd = Math.min(1.5, Math.hypot(look.x, look.y));
    var toward = Math.max(0, Math.cos(th - pa));
    r += (0.06 + 0.12 * energy) * Math.pow(toward, 3) * Math.min(1, pd) * k;
    r += 0.05 * energy * Math.sin(9 * th + t * 6);
    return r;
  }

  function blob(cx, cy, scale, t, phase, k) {
    var N = 72;
    ctx.beginPath();
    for (var i = 0; i <= N; i++) {
      var th = i / N * Math.PI * 2;
      var r = R * scale * radiusAt(th, t, phase, k);
      var x = cx + Math.cos(th) * r, y = cy + Math.sin(th) * r;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath();
  }

  function rgba(c, a) { return "rgba(" + c[0] + "," + c[1] + "," + c[2] + "," + a + ")"; }

  function draw(t) {
    ctx.clearRect(0, 0, W, H);
    var tx = pointer.active ? pointer.x : 0, ty = pointer.active ? pointer.y : 0;
    look.x += (tx - look.x) * 0.06; look.y += (ty - look.y) * 0.06;
    energy *= 0.975;

    var cx = W / 2 + look.x * R * 0.12, cy = H / 2 + look.y * R * 0.12;
    var breathe = 1 + 0.03 * Math.sin(t * 1.2);

    // Halo
    var halo = ctx.createRadialGradient(cx, cy, R * 0.3, cx, cy, R * 2.1);
    halo.addColorStop(0, "rgba(124,92,255," + (0.35 + 0.25 * energy) + ")");
    halo.addColorStop(0.5, "rgba(34,211,238,0.10)");
    halo.addColorStop(1, "rgba(7,7,13,0)");
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, W, H);

    // Partículas en órbita (las de detrás)
    drawParticles(t, cx, cy, false);

    // Tres capas de color que se suman
    ctx.globalCompositeOperation = "lighter";
    for (var i = 0; i < 3; i++) {
      var ang = t * (0.35 + i * 0.12) + i * 2.1;
      var ox = Math.cos(ang) * R * 0.16, oy = Math.sin(ang * 1.3) * R * 0.16;
      blob(cx + ox * 0.4, cy + oy * 0.4, 0.92 * breathe, t, i * 1.7, 1);
      var g = ctx.createRadialGradient(cx + ox, cy + oy, 0, cx + ox, cy + oy, R * 1.15);
      g.addColorStop(0, rgba(COLORS[i], 0.95));
      g.addColorStop(0.55, rgba(COLORS[i], 0.45));
      g.addColorStop(1, rgba(COLORS[i], 0));
      ctx.fillStyle = g;
      ctx.fill();
    }
    ctx.globalCompositeOperation = "source-over";

    // Núcleo oscuro con brillo interior (como el anillo original)
    blob(cx + look.x * R * 0.06, cy + look.y * R * 0.06, 0.62 * breathe, t + 3, 4, 0.6);
    var core = ctx.createRadialGradient(cx - R * 0.15, cy - R * 0.2, R * 0.05, cx, cy, R * 0.7);
    core.addColorStop(0, "rgba(40,28,90,0.7)");
    core.addColorStop(0.7, "rgba(9,8,22,0.92)");
    core.addColorStop(1, "rgba(9,8,22,0.5)");
    ctx.fillStyle = core;
    ctx.fill();

    // Reflejo
    var hl = ctx.createRadialGradient(cx - R * 0.35, cy - R * 0.45, 0, cx - R * 0.35, cy - R * 0.45, R * 0.5);
    hl.addColorStop(0, "rgba(255,255,255,0.22)");
    hl.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = hl;
    ctx.beginPath(); ctx.arc(cx - R * 0.35, cy - R * 0.45, R * 0.5, 0, Math.PI * 2); ctx.fill();

    // Pupila: un punto de luz que mira hacia el puntero
    var px = cx + Math.max(-1, Math.min(1, look.x)) * R * 0.22, py = cy + Math.max(-1, Math.min(1, look.y)) * R * 0.22;
    var pg = ctx.createRadialGradient(px, py, 0, px, py, R * 0.22);
    pg.addColorStop(0, "rgba(220,250,255," + (0.75 + 0.25 * energy) + ")");
    pg.addColorStop(0.35, "rgba(34,211,238,0.35)");
    pg.addColorStop(1, "rgba(34,211,238,0)");
    ctx.fillStyle = pg;
    ctx.beginPath(); ctx.arc(px, py, R * 0.22, 0, Math.PI * 2); ctx.fill();

    drawParticles(t, cx, cy, true);

    // Ondas al tocar
    ripples = ripples.filter(function (rp) { return rp.t < 1; });
    ripples.forEach(function (rp) {
      rp.t += 0.018;
      ctx.beginPath();
      ctx.arc(W / 2, H / 2, R * (0.9 + rp.t * 1.1), 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(34,211,238," + (0.6 * (1 - rp.t)) + ")";
      ctx.lineWidth = 2 * (1 - rp.t) + 0.5;
      ctx.stroke();
    });
  }

  function drawParticles(t, cx, cy, front) {
    for (var i = 0; i < particles.length; i++) {
      var p = particles[i];
      var depth = Math.sin(p.a);                   // >0 delante, <0 detrás
      if ((depth > 0) !== front) continue;
      var x = cx + Math.cos(p.a) * R * p.r, y = cy + depth * R * p.r * 0.38 + (p.z - 0.5) * R * 0.5;
      // El puntero las empuja un poco
      var dx = x - (W / 2 + pointer.x * R), dy = y - (H / 2 + pointer.y * R), d2 = dx * dx + dy * dy;
      var push = pointer.active ? Math.min(30, (R * R * 0.6) / (d2 + 200)) : 0;
      var dd = Math.sqrt(d2) || 1;
      p.ox += ((dx / dd) * push - p.ox) * 0.1; p.oy += ((dy / dd) * push - p.oy) * 0.1;
      var size = (front ? 1.8 : 1.1) + p.z * 1.4;
      ctx.beginPath();
      ctx.arc(x + p.ox, y + p.oy, size, 0, Math.PI * 2);
      ctx.fillStyle = rgba(p.c, front ? 0.9 : 0.45);
      ctx.fill();
    }
  }

  function step(dt) {
    for (var i = 0; i < particles.length; i++) {
      var p = particles[i];
      p.a += p.s * dt * (1 + energy * 2);
      p.s += (p.s0 - p.s) * 0.02;                  // tras un toque, vuelven poco a poco a su velocidad
    }
  }

  var running = false, visible = true, onScreen = true, last = 0, t0 = performance.now();
  function frame(now) {
    if (!visible || !onScreen) { running = false; return; }
    var dt = Math.min(0.05, (now - last) / 1000); last = now;
    step(dt);
    draw((now - t0) / 1000);
    requestAnimationFrame(frame);
  }
  function wake() {
    if (reduced || running || !visible || !onScreen) return;
    running = true; last = performance.now();
    requestAnimationFrame(frame);
  }

  document.addEventListener("visibilitychange", function () { visible = !document.hidden; wake(); });
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (entries) { onScreen = entries[0].isIntersecting; wake(); }).observe(canvas);
  }
  var rt;
  window.addEventListener("resize", function () { clearTimeout(rt); rt = setTimeout(function () { resize(); if (reduced) draw(0); }, 150); });

  resize(); makeParticles();
  if (reduced) draw(0); else wake();
})();
