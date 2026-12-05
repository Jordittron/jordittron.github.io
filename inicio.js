/* Portada: aparición al hacer scroll, demo de chat simulada y cuentas atrás. */
(function () {
  "use strict";
  document.documentElement.classList.add("js");
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // --- Aparición al hacer scroll ---
  var reveals = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window && !reduced) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
      });
    }, { rootMargin: "0px 0px -8% 0px" });
    reveals.forEach(function (el, i) { el.style.transitionDelay = (i % 4) * 0.08 + "s"; io.observe(el); });
  } else {
    reveals.forEach(function (el) { el.classList.add("in"); });
  }

  // --- Demo de chat (todo inventado) ---
  // Cada paso: [quién, texto, hora opcional]; "sep" es un separador de tiempo.
  var GUIONES = {
    agenda: [
      ["yo", "Buenos días, ¿qué tengo hoy?", "8:02"],
      ["aura", "¡Buenos días! Hoy tienes tres cosas:\n\n🦷 10:00 · Dentista\n🍝 14:30 · Comida con Marta\n🏃 19:00 · Entreno\n\nEntre el dentista y la comida te queda un hueco de casi tres horas.", "8:02"],
      ["yo", "¿Y mañana?", "8:03"],
      ["aura", "Mañana solo tienes la reunión de vecinos a las 20:00. Día tranquilo 😌", "8:03"]
    ],
    recordatorio: [
      ["yo", "Recuérdame mañana a las 9 que llame a la abuela", "22:41"],
      ["aura", "Hecho ✅ Mañana a las 9:00 te escribo para que llames a la abuela.", "22:41"],
      ["sep", "Al día siguiente"],
      ["aura", "⏰ ¡Son las 9! Toca llamar a la abuela 📞", "9:00"],
      ["yo", "Gracias, ya la he llamado", "9:12"],
      ["aura", "¡Genial! Seguro que le ha hecho ilusión 💜", "9:12"]
    ],
    correo: [
      ["aura", "✉️ Tienes 3 correos nuevos que pueden importarte:\n\n• Academia: el jueves la clase pasa a las 18:00.\n• Tienda online: tu pedido llega mañana entre las 10 y las 14.\n• Banco: ha llegado un correo. Por seguridad, no leo su contenido.", "12:30"],
      ["yo", "¿Me lo pones en la agenda lo del jueves?", "12:34"],
      ["aura", "No puedo: con el correo y el calendario solo tengo permiso de lectura, así que no puedo cambiar nada. Lo que sí puedo hacer es recordártelo el jueves a las 17:00. ¿Te parece?", "12:34"],
      ["yo", "Vale", "12:35"],
      ["aura", "Apuntado 👍", "12:35"]
    ],
    wifi: [
      ["aura", "📡 Se ha conectado a la wifi un dispositivo que no conozco: «Galaxy-A54», a las 21:14.\n¿Es de alguien de casa?", "21:15"],
      ["yo", "Sí, es el móvil de mi primo, que ha venido a cenar", "21:17"],
      ["aura", "Perfecto, lo marco como conocido y no vuelvo a avisar de él 👌", "21:17"]
    ]
  };

  var msgs = document.getElementById("msgs");
  var chips = document.querySelectorAll(".chip");
  var timers = [], playing = null;

  function clearTimers() { timers.forEach(clearTimeout); timers = []; }
  function later(fn, ms) { timers.push(setTimeout(fn, reduced ? 0 : ms)); }
  function scrollDown() { msgs.scrollTop = msgs.scrollHeight; }

  function addMsg(who, text, time) {
    var el = document.createElement("div");
    if (who === "sep") { el.className = "sep"; el.textContent = text; }
    else {
      el.className = "msg " + who;
      el.textContent = text;
      if (time) { var t = document.createElement("time"); t.textContent = time; el.appendChild(t); }
    }
    msgs.appendChild(el); scrollDown();
  }
  function typing() {
    var el = document.createElement("div");
    el.className = "typing"; el.setAttribute("aria-label", "Aura está escribiendo");
    el.innerHTML = "<i></i><i></i><i></i>";
    msgs.appendChild(el); scrollDown();
    return el;
  }

  function play(name) {
    clearTimers(); playing = name;
    chips.forEach(function (c) { c.setAttribute("aria-pressed", c.dataset.demo === name ? "true" : "false"); });
    msgs.innerHTML = "";
    var steps = GUIONES[name], at = 300;
    steps.forEach(function (s) {
      if (s[0] === "aura") {
        var tEl;
        later(function () { tEl = typing(); }, at);
        at += 600 + Math.min(1800, s[1].length * 14);
        later(function () { if (tEl) tEl.remove(); addMsg(s[0], s[1], s[2]); }, at);
        at += 500;
      } else if (s[0] === "sep") {
        later(function () { addMsg("sep", s[1]); }, at); at += 700;
      } else {
        later(function () { addMsg(s[0], s[1], s[2]); }, at); at += 700;
      }
    });
  }

  chips.forEach(function (c) { c.addEventListener("click", function () { play(c.dataset.demo); }); });
  // Empieza sola la primera vez que se ve el móvil
  if ("IntersectionObserver" in window) {
    var started = false;
    var io2 = new IntersectionObserver(function (entries) {
      if (entries[0].isIntersecting && !started) { started = true; play("agenda"); io2.disconnect(); }
    }, { threshold: 0.4 });
    io2.observe(msgs);
  } else { play("agenda"); }

  // --- Cuentas atrás (hora local de quien mira) ---
  var DIA = 86400000;
  var EVENTOS = [
    { id: "fallas", em: "🔥", nombre: "La Cremà", cuando: "19 de marzo · Fallas", hoy: "¡Hoy es la Cremà! 🔥", color: "#ff7a3d",
      inicio: function (y) { return new Date(y, 2, 19); }, dura: DIA },
    { id: "navidad", em: "🎄", nombre: "Navidad", cuando: "25 de diciembre", hoy: "¡Feliz Navidad! 🎄", color: "#34d399",
      inicio: function (y) { return new Date(y, 11, 25); }, dura: DIA },
    { id: "nochevieja", em: "🥂", nombre: "Nochevieja", cuando: "Campanadas · 31 de diciembre a medianoche", hoy: "¡Feliz año nuevo! 🥂", color: "#f5c542",
      inicio: function (y) { return new Date(y + 1, 0, 1); }, dura: DIA }
  ];
  // Si la fecha de este año ya pasó (y terminó su día), salta a la del año siguiente.
  function siguiente(ev, now) {
    for (var y = now.getFullYear() - 1; y <= now.getFullYear() + 1; y++) {
      var s = ev.inicio(y);
      if (now < s.getTime() + ev.dura) return s;
    }
  }
  var cont = document.getElementById("countdowns");
  var refs = {};
  EVENTOS.forEach(function (ev) {
    var el = document.createElement("article");
    el.className = "cd reveal in"; el.style.setProperty("--c", ev.color);
    el.innerHTML = '<div class="em" aria-hidden="true">' + ev.em + '</div><h3></h3><div class="when"></div><div class="body"></div>';
    el.querySelector("h3").textContent = ev.nombre;
    el.querySelector(".when").textContent = ev.cuando;
    cont.appendChild(el);
    refs[ev.id] = el.querySelector(".body");
  });
  function two(n) { return n < 10 ? "0" + n : "" + n; }
  var lastHTML = {};
  function tick() {
    var now = new Date();
    EVENTOS.forEach(function (ev) {
      var s = siguiente(ev, now), diff = s - now, html;
      if (diff <= 0) html = '<div class="today">' + ev.hoy + "</div>";
      else {
        var d = Math.floor(diff / DIA), h = Math.floor(diff / 3600000) % 24, m = Math.floor(diff / 60000) % 60, sec = Math.floor(diff / 1000) % 60;
        html = '<div class="nums" aria-label="Faltan ' + d + " días, " + h + " horas y " + m + ' minutos">' +
          "<div><b>" + d + "</b><small>días</small></div><div><b>" + two(h) + "</b><small>horas</small></div>" +
          "<div><b>" + two(m) + "</b><small>min</small></div><div><b>" + two(sec) + "</b><small>seg</small></div></div>";
      }
      if (lastHTML[ev.id] !== html) { refs[ev.id].innerHTML = html; lastHTML[ev.id] = html; }
    });
  }
  tick();
  setInterval(function () { if (!document.hidden) tick(); }, 1000);

  // Para la terminal
  window.AuraFechas = { diasHasta: function (id) {
    var ev = EVENTOS.filter(function (e) { return e.id === id; })[0], now = new Date();
    return Math.max(0, Math.ceil((siguiente(ev, now) - now) / DIA));
  } };
})();
