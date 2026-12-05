/* QR de la wifi: todo en el navegador. No guarda ni envía nada. */
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  var ssid = $("ssid"), tipo = $("tipo"), pw = $("pw"), oculta = $("oculta"), mostrarPw = $("mostrar-pw");
  var canvas = $("qr"), err = $("err");
  var actual = null; // { texto, matriz }

  // Formato estándar de wifi en QR. Se escapan \ ; , : y " con una barra.
  function esc(s) { return s.replace(/([\\;,:"])/g, "\\$1"); }
  function textoWifi() {
    var t = tipo.value;
    // WPA3: se usa T:WPA, que es lo que entienden iPhone y Android; el móvil negocia WPA3 al conectar.
    var T = t === "nopass" ? "nopass" : "WPA";
    var s = "WIFI:T:" + T + ";S:" + esc(ssid.value) + ";";
    if (t !== "nopass") s += "P:" + esc(pw.value) + ";";
    if (oculta.checked) s += "H:true;";
    return s + ";";
  }

  function validar() {
    if (!ssid.value) return "";
    if (tipo.value !== "nopass") {
      if (!pw.value) return "Falta la contraseña.";
      if (pw.value.length < 8) return "Las contraseñas WPA tienen al menos 8 caracteres. Revisa que esté completa.";
    }
    return null;
  }

  function dibujar(ctx, m, x0, y0, tam) {
    var q = 4, n = m.size + q * 2, celda = tam / n;
    ctx.fillStyle = "#fff"; ctx.fillRect(x0, y0, tam, tam);
    ctx.fillStyle = "#111";
    for (var y = 0; y < m.size; y++) for (var x = 0; x < m.size; x++) {
      if (m.get(x, y)) {
        // Redondeo a píxeles enteros para que no queden rayas entre módulos
        var px = Math.round(x0 + (x + q) * celda), py = Math.round(y0 + (y + q) * celda);
        var pw2 = Math.round(x0 + (x + q + 1) * celda) - px, ph = Math.round(y0 + (y + q + 1) * celda) - py;
        ctx.fillRect(px, py, pw2, ph);
      }
    }
  }

  function actualizar() {
    var problema = validar();
    var listo = problema === null;
    err.textContent = problema || "";
    $("bloque-pw").hidden = tipo.value === "nopass";
    $("descargar").disabled = !listo; $("imprimir").disabled = !listo;
    canvas.hidden = !listo; $("datos").hidden = !listo; $("vacio").hidden = listo;
    if (!listo) { actual = null; return; }

    var texto = textoWifi(), m;
    try { m = QR.encode(texto); }
    catch (e) { err.textContent = "Los datos son demasiado largos para el QR."; actual = null; return; }
    actual = { texto: texto, m: m };

    var dpr = Math.min(window.devicePixelRatio || 1, 3), css = 300, px = Math.round(css * dpr);
    canvas.width = px; canvas.height = px;
    dibujar(canvas.getContext("2d"), m, 0, 0, px);

    $("d-ssid").textContent = ssid.value;
    var abierta = tipo.value === "nopass";
    $("d-pw-fila").hidden = !abierta && !mostrarPw.checked;
    $("d-pw").textContent = abierta ? "sin contraseña" : pw.value;
  }

  ["input", "change"].forEach(function (ev) { $("form").addEventListener(ev, actualizar); });
  $("form").addEventListener("submit", function (e) { e.preventDefault(); });

  $("ver").addEventListener("click", function () {
    var mostrar = pw.type === "password";
    pw.type = mostrar ? "text" : "password";
    this.textContent = mostrar ? "Ocultar" : "Mostrar";
    this.setAttribute("aria-pressed", mostrar ? "true" : "false");
  });

  $("imprimir").addEventListener("click", function () { window.print(); });

  // Imagen para descargar: tarjeta blanca con título, QR y datos.
  $("descargar").addEventListener("click", function () {
    if (!actual) return;
    var W = 1000, pad = 70, qr = W - pad * 2;
    var lineas = [["Red", ssid.value]];
    if (tipo.value === "nopass") lineas.push(["Contraseña", "sin contraseña"]);
    else if (mostrarPw.checked) lineas.push(["Contraseña", pw.value]);
    var H = pad + 70 + 50 + 30 + qr + 40 + lineas.length * 62 + pad;
    var c = document.createElement("canvas"); c.width = W; c.height = H;
    var x = c.getContext("2d");
    x.fillStyle = "#fff"; x.fillRect(0, 0, W, H);
    x.textAlign = "center"; x.fillStyle = "#111";
    var font = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
    x.font = "800 60px " + font; x.fillText("Wifi para invitados", W / 2, pad + 55);
    x.fillStyle = "#555"; x.font = "32px " + font; x.fillText("Apunta con la cámara del móvil", W / 2, pad + 115);
    dibujar(x, actual.m, pad, pad + 150, qr);
    var y = pad + 150 + qr + 60;
    lineas.forEach(function (l) {
      x.fillStyle = "#666"; x.font = "34px " + font;
      var etiqueta = l[0] + ": ", wE = x.measureText(etiqueta).width;
      x.font = "700 40px ui-monospace, Consolas, monospace";
      var wV = x.measureText(l[1]).width;
      var size = 40;
      while (wE + wV > W - pad * 2 && size > 18) { size -= 2; x.font = "700 " + size + "px ui-monospace, Consolas, monospace"; wV = x.measureText(l[1]).width; }
      var inicio = (W - wE - wV) / 2;
      x.textAlign = "left";
      x.fillStyle = "#666"; x.font = "34px " + font; x.fillText(etiqueta, inicio, y);
      x.fillStyle = "#111"; x.font = "700 " + size + "px ui-monospace, Consolas, monospace"; x.fillText(l[1], inicio + wE, y);
      x.textAlign = "center";
      y += 62;
    });
    c.toBlob(function (blob) {
      var url = URL.createObjectURL(blob), a = document.createElement("a");
      a.href = url; a.download = "wifi-invitados.png";
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
    }, "image/png");
  });

  // Al volver a la página con «atrás», no recuperar los datos
  window.addEventListener("pageshow", function (e) { if (e.persisted) { $("form").reset(); actualizar(); } });
  actualizar();
})();
