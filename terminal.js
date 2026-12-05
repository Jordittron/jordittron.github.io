/* Terminal de broma. No ejecuta nada de verdad: solo responde con textos. */
(function () {
  "use strict";
  var box = document.getElementById("terminal");
  var out = document.getElementById("term-out");
  var form = document.getElementById("term-form");
  var input = document.getElementById("term-input");
  if (!box) return;
  var historial = [], pos = 0, lastFocus = null;

  function print(text, cls) {
    var el = document.createElement("div");
    if (cls) el.className = cls;
    el.textContent = text;
    out.appendChild(el);
    out.scrollTop = out.scrollHeight;
  }
  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

  var CHISTES = [
    "—¿Por qué el ordenador fue al médico?\n—Porque tenía un virus. Le recetaron reiniciar y mucho líquido de refrigeración.",
    "Hay 10 tipos de personas: las que entienden binario y las que no.",
    "—Aura, ¿me quieres?\n—Te tengo en alta estima. Y en copia de seguridad.",
    "Mi contraseña es «incorrecta». Así, cuando me equivoco, el ordenador me la recuerda.",
    "Un fallero entra en un bar... y a los cinco minutos ya ha montado una mascletà."
  ];

  var CMDS = {
    help: function () {
      print("Órdenes disponibles:", "h");
      print("  help        esta ayuda\n  whoami      ¿quién eres?\n  ls          lista de archivos\n  cat <arch>  leer un archivo\n  fecha       fecha y hora\n  fallas      ¿cuánto falta?\n  paella      la receta oficial\n  chiste      uno malo\n  dado        tira un dado\n  moneda      cara o cruz\n  cafe        ☕\n  hackear     modo película\n  neofetch    info del sistema\n  sudo <algo> inténtalo\n  clear       limpiar pantalla\n  exit        salir", "d");
      print("(hay alguna orden escondida más...)", "d");
    },
    ayuda: function () { CMDS.help(); },
    whoami: function () { print("invitado. Aura sospecha que eres de la familia. O un amigo con buen gusto."); },
    ls: function () { print("notas/   recetas/   memes/   secretos.txt   planes_para_dominar_el_mundo.txt"); },
    cat: function (a) {
      var f = (a[0] || "").toLowerCase();
      if (!f) return print("cat: ¿qué archivo? Prueba con «ls».", "e");
      if (f === "secretos.txt") return print("Permiso denegado.\n...\nBueno, vale, solo uno: la paella lleva garrofó.");
      if (f.indexOf("planes") === 0) return print("1. Organizar la agenda de su propietario.\n2. Recordarle que beba agua.\n3. ...\n4. Eso es todo. Muy malvada no soy.");
      if (f.replace(/\/$/, "") === "memes") return print("cat: memes/ es una carpeta. Y están todos repetidos.", "e");
      print("cat: " + a[0] + ": no existe. Aquí tienes otro gato: 🐈", "e");
    },
    sudo: function (a) {
      var o = a.join(" ");
      print(o.indexOf("rm") === 0 ? "Buen intento 😏 Pero no." : "Buen intento 😏 Este incidente será comunicado... a nadie, tranquilo.", "e");
    },
    su: function () { print("Buen intento 😏", "e"); },
    rm: function () { print("Ni lo sueñes. Aura se queda donde está.", "e"); },
    ssh: function () { print("Buen intento 😏 Aquí no hay nada a lo que conectarse: esto es una página web.", "e"); },
    fecha: function () {
      print(new Date().toLocaleString("es-ES", { weekday: "long", day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" }));
    },
    date: function () { CMDS.fecha(); },
    fallas: function () {
      var d = window.AuraFechas ? window.AuraFechas.diasHasta("fallas") : null;
      if (d === 0) print("¡Hoy es la Cremà! 🔥🔥🔥");
      else print("Faltan " + d + " días para la Cremà. 🔥\nVe preparando los petardos (con cuidado).");
    },
    paella: function () {
      print("Receta oficial:\n  arroz, pollo, conejo, judía verde (ferraura), garrofó,\n  tomate, aceite, pimentón, azafrán, agua y sal.\n\n⚠️  Con chorizo: no. Nunca. Ni se te ocurra.");
    },
    chiste: function () { print(pick(CHISTES)); },
    dado: function () { print("🎲 Ha salido un " + (1 + Math.floor(Math.random() * 6)) + "."); },
    moneda: function () { print(Math.random() < 0.5 ? "🪙 Cara." : "🪙 Cruz."); },
    cafe: function () { print("☕ Preparando café...\nError 418: soy una tetera.", "e"); },
    "café": function () { CMDS.cafe(); },
    hola: function () { print(pick(["¡Hola! 👋", "¡Buenas! ¿Qué tal?", "Hola, humano. 🤖"])); },
    aura: function () { print("Esa soy yo ✨"); },
    ping: function () { print("pong 🏓 (0 ms: no hemos salido de tu navegador)"); },
    "42": function () { print("La respuesta a la vida, el universo y todo lo demás. Ahora falta saber la pregunta."); },
    gracias: function () { print("¡De nada! 💜"); },
    echo: function (a) { print(a.join(" ")); },
    neofetch: function () {
      print("      .-~~-.        invitado@aura\n    .´  ◉   `.      -------------\n   (    ✦     )     SO: AuraOS (inventado)\n    `.      .´      Ánimo: excelente\n      `-..-´        Cafeína: 87 %\n                    Chistes malos: ilimitados\n                    Tiempo encendida: más que tú", "p");
    },
    hackear: function () {
      var pasos = ["Conectando con el mainframe...", "Saltándose el cortafuegos...", "Descargando más RAM...", "Hackeando la NASA (es broma)..."];
      var i = 0;
      input.disabled = true;
      (function sig() {
        if (i < pasos.length) {
          var n = i + 1;
          print("[" + "█".repeat(n * 4) + "░".repeat(16 - n * 4) + "] " + pasos[i], "p");
          i++; setTimeout(sig, 550);
        } else {
          print("✅ Hackeo completado: has hackeado... tu propia paciencia.");
          input.disabled = false; input.focus();
        }
      })();
    },
    hack: function () { CMDS.hackear(); },
    matrix: function () { print("Despierta, Neo... 🐇\nSigue al conejo blanco. O mejor, sigue con la cena.", "p"); },
    history: function () { historial.forEach(function (h, i) { print("  " + (i + 1) + "  " + h, "d"); }); },
    clear: function () { out.innerHTML = ""; },
    cls: function () { out.innerHTML = ""; },
    exit: function () { close(); },
    salir: function () { close(); }
  };

  function run(line) {
    print("invitado@aura:~$ " + line, "p");
    var parts = line.trim().split(/\s+/), cmd = (parts.shift() || "").toLowerCase();
    if (!cmd) return;
    if (CMDS.hasOwnProperty(cmd)) CMDS[cmd](parts);
    else print("orden no encontrada: " + cmd + ". Prueba con «help».", "e");
  }

  function open() {
    if (box.classList.contains("open")) return;
    lastFocus = document.activeElement;
    box.classList.add("open");
    if (!out.childNodes.length) {
      print("AuraOS 1.0 · terminal de invitados", "h");
      print("Nada de esto es real: es una broma dentro de la página. Escribe «help».", "d");
    }
    setTimeout(function () { input.focus(); }, 50);
  }
  function close() {
    box.classList.remove("open");
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var v = input.value;
    input.value = "";
    if (v.trim()) { historial.push(v); }
    pos = historial.length;
    run(v);
  });
  input.addEventListener("keydown", function (e) {
    if (e.key === "ArrowUp" && pos > 0) { pos--; input.value = historial[pos]; e.preventDefault(); }
    else if (e.key === "ArrowDown") { pos = Math.min(historial.length, pos + 1); input.value = historial[pos] || ""; e.preventDefault(); }
  });
  document.getElementById("term-close").addEventListener("click", close);
  document.getElementById("term-btn").addEventListener("click", open);
  box.addEventListener("click", function (e) { if (e.target === box) close(); });

  // Atajos: Escape cierra; escribir «aura» o pulsar ~ en cualquier sitio la abre.
  var buffer = "";
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && box.classList.contains("open")) { close(); return; }
    var t = e.target;
    if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
    if (e.key === "~" || e.key === "º") { e.preventDefault(); open(); return; }
    if (e.key.length === 1) {
      buffer = (buffer + e.key.toLowerCase()).slice(-4);
      if (buffer === "aura") { buffer = ""; open(); }
    }
  });

  window.AuraTerminal = { open: open };
})();
