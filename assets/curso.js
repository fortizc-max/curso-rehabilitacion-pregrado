/* =====================================================================
   Curso del Manual de Rehabilitación (pregrado, UNAL), derivado del de
   Análisis de la Marcha: cuestionarios, evaluaciones con nota 0–5, ejercicios y bitácora.
   Sin dependencias. La configuración (endpoint y token) está en
   assets/config.html.

   Bitácora: cada acción del residente se envía como una fila a la hoja
   de Google (bitacora/Code.gs):
     visita · tiempo · descarga · app · cuestionario · evaluacion · ejercicio
   El sitio es público (GitHub Pages): el estudiante escribe su nombre y su
   correo una vez y quedan en este navegador.
   ===================================================================== */
(function () {
  "use strict";
  const CFG = window.CURSO || {};
  // Prefijo propio: todos los sitios de fortizc-max.github.io comparten el localStorage.
  const PREF = "rehab:";
  const LS = {
    get(k, d) { try { const v = localStorage.getItem(PREF + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(PREF + k, JSON.stringify(v)); } catch (e) { /* modo privado */ } }
  };
  const $ = (sel, el) => (el || document).querySelector(sel);
  const el = (tag, attrs, html) => {
    const n = document.createElement(tag);
    if (attrs) for (const k in attrs) n.setAttribute(k, attrs[k]);
    if (html !== undefined) n.innerHTML = html;
    return n;
  };
  const paginaLocal = location.pathname.replace(/^\/curso-rehabilitacion-pregrado/, "").replace(/index\.html$/, "").replace(/\.html$/, "") || "/";
  // Prefijo del curso: la bitácora puede ser compartida con el curso de EDX.
  const pagina = (CFG.curso ? CFG.curso + ":" : "") + paginaLocal;
  const capituloPagina = (pagina.match(/cap(\d+)/) || [])[1] || "";

  /* ---------------- Identidad ---------------- */
  let identidadPromesa = null;
  function identidad() {
    if (identidadPromesa) return identidadPromesa;
    identidadPromesa = (async () => {
      const guardada = LS.get("id", null);
      if (guardada && guardada.correo) return guardada;
      return null;
    })();
    return identidadPromesa;
  }

  function pedirIdentidad() {
    return new Promise((resolve) => {
      const fondo = el("div", { class: "curso-modal-fondo" });
      const caja = el("div", { class: "curso-modal" },
        "<h3>Antes de empezar</h3>" +
        "<p>Escriba su nombre y su correo una sola vez. Sirven para que el docente vea su avance en el curso. Use su correo institucional.</p>" +
        '<label>Nombre completo<input id="cm-nombre" autocomplete="name"></label>' +
        '<label>Correo<input id="cm-correo" type="email" autocomplete="email"></label>' +
        '<button class="btn btn-primary" id="cm-ok">Guardar</button>');
      fondo.appendChild(caja); document.body.appendChild(fondo);
      $("#cm-ok", caja).addEventListener("click", () => {
        const nombre = $("#cm-nombre", caja).value.trim();
        const correo = $("#cm-correo", caja).value.trim().toLowerCase();
        if (!nombre || !/^\S+@\S+\.\S+$/.test(correo)) { caja.classList.add("curso-error"); return; }
        const id = { correo, nombre, fuente: "manual" };
        LS.set("id", id); identidadPromesa = Promise.resolve(id);
        fondo.remove(); resolve(id);
      });
    });
  }

  /* ---------------- Bitácora ---------------- */
  function encolar(evento) {
    if (!CFG.endpoint) return;               // sin hoja configurada: no se envía nada
    const cola = LS.get("cola", []);
    cola.push(Object.assign({ ts: new Date().toISOString(), pagina, capitulo: capituloPagina }, evento));
    LS.set("cola", cola.slice(-500));
    vaciarCola();
  }

  let enviando = false;
  async function vaciarCola() {
    if (enviando || !CFG.endpoint) return;
    enviando = true;
    try {
      let id = await identidad();
      if (!id) id = await pedirIdentidad();
      let cola = LS.get("cola", []);
      while (cola.length) {
        const ev = Object.assign({ token: CFG.token, correo: id.correo, nombre: id.nombre }, cola[0]);
        await fetch(CFG.endpoint, {
          method: "POST", mode: "no-cors", keepalive: true,
          headers: { "Content-Type": "text/plain;charset=utf-8" },
          body: JSON.stringify(ev)
        });
        cola = LS.get("cola", []); cola.shift(); LS.set("cola", cola);
      }
    } catch (e) {
      /* sin conexión: la cola se reintenta en la próxima página */
    } finally { enviando = false; }
  }

  // Visita: una por página y por día
  function registrarVisita() {
    const hoy = new Date().toISOString().slice(0, 10);
    const vistas = LS.get("visitas", {});
    if (vistas[pagina] === hoy) return;
    vistas[pagina] = hoy; LS.set("visitas", vistas);
    encolar({ tipo: "visita", detalle: document.title });
  }

  // Tiempo activo en la página (pestaña visible y con actividad reciente)
  function medirTiempo() {
    let activo = 0, ultimo = Date.now(), ultimaAccion = Date.now();
    const INACTIVO = 3 * 60 * 1000;
    ["scroll", "click", "keydown", "mousemove", "touchstart"].forEach((t) =>
      addEventListener(t, () => { ultimaAccion = Date.now(); }, { passive: true }));
    setInterval(() => {
      const ahora = Date.now();
      if (document.visibilityState === "visible" && ahora - ultimaAccion < INACTIVO) activo += ahora - ultimo;
      ultimo = ahora;
    }, 5000);
    let enviado = 0;
    const enviar = () => {
      const seg = Math.round((activo - enviado) / 1000);
      if (seg < 30 || !CFG.endpoint) return;
      enviado = activo;
      const id = LS.get("id", null);
      if (!id) return;
      const ev = { token: CFG.token, correo: id.correo, nombre: id.nombre, ts: new Date().toISOString(),
        pagina, capitulo: capituloPagina, tipo: "tiempo", valor: seg, detalle: document.title };
      try { navigator.sendBeacon(CFG.endpoint, new Blob([JSON.stringify(ev)], { type: "text/plain;charset=utf-8" })); } catch (e) { /* nada */ }
    };
    addEventListener("pagehide", enviar);
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") enviar(); });
  }

  // Descargas de PDF y aperturas de aplicaciones
  function rastrearEnlaces() {
    document.addEventListener("click", (e) => {
      const a = e.target.closest("a[href]");
      if (!a) return;
      const href = a.getAttribute("href");
      if (/\.pdf($|\?)/i.test(href)) {
        encolar({ tipo: "descarga", detalle: href.split("/").pop() });
        const p = LS.get("progreso", {}); const c = capituloPagina || "?";
        p[c] = Object.assign(p[c] || {}, { pdf: true }); LS.set("progreso", p);
      } else if (/edx-aplicaciones|aplicaciones\//.test(href)) {
        encolar({ tipo: "app", detalle: href });
      }
    });
  }

  /* ---------------- Cuestionario ---------------- */
  function barajar(a) {
    const r = a.slice();
    for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; }
    return r;
  }

  function opcionesDe(p) {
    if (p.tipo === "vf") {
      const v = String(p.respuesta).toLowerCase().startsWith("v");
      return [{ texto: "Verdadero", correcta: v }, { texto: "Falso", correcta: !v }];
    }
    return barajar(p.opciones || []);
  }

  function montarQuiz(cont) {
    const datos = JSON.parse(cont.querySelector("script").textContent);
    const clave = "quiz:" + cont.dataset.quiz;
    const cap = String(datos.capitulo || capituloPagina).padStart(2, "0");
    let inicio, aciertos, respondidas, total;

    function dibujar() {
      const preguntas = barajar(datos.preguntas || []);
      total = preguntas.length; aciertos = 0; respondidas = 0; inicio = Date.now();
      const previo = LS.get(clave, null);
      cont.innerHTML = "";
      const cab = el("div", { class: "quiz-cabecera" },
        "<strong>Autoevaluación</strong> · " + total + " preguntas" +
        (previo ? ' · <span class="quiz-previo">mejor resultado: ' + previo.mejor + "/" + previo.total + " (" + previo.intentos + (previo.intentos === 1 ? " intento" : " intentos") + ")</span>" : ""));
      cont.appendChild(cab);

      preguntas.forEach((p, i) => {
        const caja = el("div", { class: "quiz-pregunta" });
        caja.appendChild(el("div", { class: "quiz-enunciado" }, "<span class='quiz-num'>" + (i + 1) + "</span> " + p.enunciado));
        const lista = el("div", { class: "quiz-opciones" });
        const ops = opcionesDe(p);
        ops.forEach((o) => {
          const b = el("button", { type: "button", class: "quiz-opcion" }, o.texto);
          b.addEventListener("click", () => responder(caja, lista, ops, o, b, p));
          lista.appendChild(b);
        });
        caja.appendChild(lista);
        caja.appendChild(el("div", { class: "quiz-retro", hidden: "" }));
        cont.appendChild(caja);
      });
      cont.appendChild(el("div", { class: "quiz-final", hidden: "" }));
    }

    function responder(caja, lista, ops, o, boton, p) {
      if (caja.classList.contains("respondida")) return;
      caja.classList.add("respondida");
      const bien = !!o.correcta;
      if (bien) aciertos++;
      respondidas++;
      [...lista.children].forEach((b, k) => {
        b.disabled = true;
        if (ops[k].correcta) b.classList.add("correcta");
      });
      if (!bien) boton.classList.add("incorrecta");
      const retro = $(".quiz-retro", caja);
      retro.hidden = false;
      retro.innerHTML = "<p class='quiz-veredicto " + (bien ? "ok" : "no") + "'>" + (bien ? "Correcto." : "Incorrecto.") + "</p>" +
        (!bien && o.explicacion ? "<p class='quiz-distractor'>" + o.explicacion + "</p>" : "") +
        (p.explicacion ? "<p>" + p.explicacion + "</p>" : "") +
        (p.fuente ? "<p class='quiz-fuente'>" + p.fuente + "</p>" : "");
      if (respondidas === total) terminar();
    }

    function terminar() {
      const previo = LS.get(clave, { mejor: 0, intentos: 0 });
      const reg = { mejor: Math.max(previo.mejor || 0, aciertos), ultimo: aciertos, total, intentos: (previo.intentos || 0) + 1, fecha: new Date().toISOString() };
      LS.set(clave, reg);
      const prog = LS.get("progreso", {});
      prog[cap] = Object.assign(prog[cap] || {}, { titulo: datos.titulo, quiz: reg });
      LS.set("progreso", prog);
      encolar({ tipo: "cuestionario", capitulo: cap, detalle: datos.titulo, valor: aciertos, total,
        texto: "intento " + reg.intentos + " · " + Math.round((Date.now() - inicio) / 1000) + " s" });
      const fin = $(".quiz-final", cont);
      fin.hidden = false;
      fin.innerHTML = "<p><strong>Resultado: " + aciertos + " de " + total + "</strong>" +
        (reg.intentos > 1 ? " · mejor resultado: " + reg.mejor + "/" + total : "") + "</p>";
      const otra = el("button", { type: "button", class: "btn btn-outline-primary" }, "Reintentar (nuevo orden)");
      otra.addEventListener("click", () => { dibujar(); cont.scrollIntoView({ behavior: "smooth" }); });
      fin.appendChild(otra);
    }

    dibujar();
  }

  /* ---------------- Evaluación del capítulo ----------------
     {{< evaluacion capNN >}} lee evaluacion/capNN.yml (banco de preguntas).
     Cada intento sortea «por_intento» preguntas (10) del banco, prefiriendo
     las que no salieron en el intento anterior, y baraja las opciones.
     Tiempo límite «minutos» (30): el reloj sigue aunque se recargue la página
     y al llegar a cero la evaluación se entrega sola. Las respuestas se
     muestran al entregar. Entregarla (con al menos «nota_minima» aciertos,
     0 por defecto) abre el capítulo siguiente.
  ------------------------------------------------------------------ */
  const cuenta = (n, uno, varios) => n + " " + (n === 1 ? uno : varios);
  const mmss = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); };

  const esConsulta = (texto) => { const m = String(texto || "").match(/cap\d+/); return !!m && (CFG.consulta || []).includes(m[0]); };

  function evaluacionAprobada(nombre) {
    const r = LS.get("eval:" + nombre, null);
    return !!(r && r.aprobada);
  }

  function montarEvaluacion(cont) {
    const datos = JSON.parse(cont.querySelector("script").textContent);
    const nombre = cont.dataset.quiz;
    const banco = datos.preguntas || [];
    const N = Math.min(datos.por_intento || 10, banco.length);
    const MIN = datos.minutos || 30;
    // Nota de 0 a 5 (escala colombiana). nota_minima en la misma escala (3,5).
    // El filtro de Lua entrega los números del YAML como texto («3.5»).
    const num = (v, d) => { const x = parseFloat(String(v === undefined ? "" : v).replace(",", ".")); return isNaN(x) ? d : x; };
    const ESCALA = num(datos.escala, 5);
    const MINIMA = num(datos.nota_minima, 0);
    const nota = (ac, tot) => Math.round((tot ? ac / tot : 0) * ESCALA * 10) / 10;
    const fmt = (x) => x.toFixed(1).replace(".", ",");
    const cap = String(datos.capitulo || capituloPagina).padStart(2, "0");
    const kReg = "eval:" + nombre, kIntento = "eval-en-curso:" + nombre;
    const OPCIONAL = esConsulta(nombre);
    let reloj = null;

    function siguienteEnlace() {
      const ls = [...document.querySelectorAll("#quarto-sidebar a.sidebar-link[href]")];
      const i = ls.findIndex((a) => a.classList.contains("active"));
      for (let k = i + 1; k > 0 && k < ls.length; k++) if (/cap\d+/.test(ls[k].getAttribute("href"))) return ls[k];
      return null;
    }

    function portada() {
      clearInterval(reloj);
      const reg = LS.get(kReg, null);
      cont.innerHTML = "";
      const c = el("div", { class: "eval-portada" },
        "<p><strong>" + N + " preguntas</strong> de selección múltiple, sorteadas de un banco de " + banco.length +
        ". <strong>" + MIN + " minutos.</strong> Las respuestas correctas aparecen al entregar.</p>" +
        "<p>Cada intento trae preguntas distintas. El reloj sigue corriendo aunque cierre o recargue la página; al llegar a cero, la evaluación se entrega con lo que haya respondido.</p>" +
        (OPCIONAL ? "<p>Capítulo de consulta: la evaluación es <strong>opcional</strong> y no cierra ningún capítulo.</p>"
                  : "<p>Se califica de 0 a 5. Con una nota de <strong>" + fmt(MINIMA) + " o más</strong> se abre el capítulo siguiente. Puede repetirla las veces que necesite.</p>") +
        (reg ? "<p class='eval-historial'>" + cuenta(reg.intentos, "intento", "intentos") + " · última nota: " + fmt(nota(reg.ultimo, reg.total)) +
          " · mejor: " + fmt(nota(reg.mejor, reg.total)) + " / 5" + (reg.aprobada && !OPCIONAL ? " · <strong>siguiente capítulo abierto</strong>" : "") + "</p>" : ""));
      const b = el("button", { type: "button", class: "btn btn-primary" }, reg ? "Nuevo intento" : "Empezar la evaluación");
      b.addEventListener("click", empezar);
      c.appendChild(b);
      cont.appendChild(c);
    }

    function sortear() {
      const previas = new Set((LS.get(kReg, {}) || {}).ultimas || []);
      const nuevas = barajar(banco.filter((p) => !previas.has(p.id)));
      const repetidas = barajar(banco.filter((p) => previas.has(p.id)));
      const pool = nuevas.concat(repetidas);
      // Casos clínicos con datos: al menos CASOS por intento (si el banco los tiene), mezclados con el resto
      const CASOS = datos.casos_por_intento || 3;
      const casos = pool.filter((p) => p.caso).slice(0, CASOS);
      const resto = pool.filter((p) => !casos.includes(p));
      return barajar(casos.concat(resto.slice(0, N - casos.length))).map((p) => {
        const orden = barajar(p.opciones.map((_, k) => k));
        return { id: p.id, orden, elegida: null };
      });
    }

    function empezar() {
      const intento = { inicio: Date.now(), preguntas: sortear() };
      LS.set(kIntento, intento);
      encolar({ tipo: "evaluacion-inicio", capitulo: cap, detalle: datos.titulo });
      rendir(intento);
    }

    function rendir(intento) {
      const fin = intento.inicio + MIN * 60000;
      const porId = Object.fromEntries(banco.map((p) => [p.id, p]));
      cont.innerHTML = "";
      const barra = el("div", { class: "eval-barra" });
      const tiempo = el("span", { class: "eval-tiempo" });
      const avance = el("span", { class: "eval-avance" });
      barra.append(tiempo, avance);
      cont.appendChild(barra);
      const contar = () => {
        const n = intento.preguntas.filter((q) => q.elegida !== null).length;
        avance.textContent = n + " de " + intento.preguntas.length + " respondidas";
      };
      intento.preguntas.forEach((q, i) => {
        const p = porId[q.id];
        if (!p) return;
        const caja = el("div", { class: "quiz-pregunta" });
        caja.appendChild(el("div", { class: "quiz-enunciado" }, "<span class='quiz-num'>" + (i + 1) + "</span> " + p.enunciado));
        const lista = el("div", { class: "quiz-opciones" });
        q.orden.forEach((k) => {
          const b = el("button", { type: "button", class: "quiz-opcion" + (q.elegida === k ? " elegida" : "") }, p.opciones[k].texto);
          b.addEventListener("click", () => {
            q.elegida = k; LS.set(kIntento, intento);
            [...lista.children].forEach((x) => x.classList.remove("elegida"));
            b.classList.add("elegida"); contar();
          });
          lista.appendChild(b);
        });
        caja.appendChild(lista);
        cont.appendChild(caja);
      });
      const entregar = el("button", { type: "button", class: "btn btn-primary" }, "Entregar la evaluación");
      entregar.addEventListener("click", () => {
        const faltan = intento.preguntas.filter((q) => q.elegida === null).length;
        if (faltan && !confirm("Quedan " + cuenta(faltan, "pregunta", "preguntas") + " sin responder; cuentan como incorrectas. ¿Entregar de todos modos?")) return;
        calificar(intento, false);
      });
      cont.appendChild(el("div", { class: "eval-pie" })).appendChild(entregar);
      contar();
      const tic = () => {
        const resta = fin - Date.now();
        tiempo.textContent = "⏱ " + mmss(resta);
        tiempo.classList.toggle("poco", resta < 120000);
        if (resta <= 0) calificar(intento, true);
      };
      clearInterval(reloj); reloj = setInterval(tic, 1000); tic();
    }

    function calificar(intento, agotado) {
      clearInterval(reloj);
      LS.set(kIntento, null);
      const porId = Object.fromEntries(banco.map((p) => [p.id, p]));
      const items = intento.preguntas.filter((q) => porId[q.id]);
      let aciertos = 0;
      items.forEach((q) => { const p = porId[q.id]; if (q.elegida !== null && p.opciones[q.elegida].correcta) aciertos++; });
      const total = items.length;
      const seg = Math.round((Math.min(Date.now(), intento.inicio + MIN * 60000) - intento.inicio) / 1000);
      const previo = LS.get(kReg, { mejor: 0, intentos: 0, aprobada: false });
      const reg = { ultimo: aciertos, mejor: Math.max(previo.mejor || 0, aciertos), total, intentos: (previo.intentos || 0) + 1,
        aprobada: !!previo.aprobada || nota(aciertos, total) >= MINIMA, fecha: new Date().toISOString(), ultimas: items.map((q) => q.id) };
      LS.set(kReg, reg);
      if (reg.aprobada) {   // abre en el acto los capítulos del menú que dependían de esta evaluación
        document.querySelectorAll("#quarto-sidebar a.sidebar-link.cerrado").forEach((a) => { a.classList.remove("cerrado"); a.title = ""; });
        aplicarCandados();
      }
      const prog = LS.get("progreso", {});
      prog[cap] = Object.assign(prog[cap] || {}, { titulo: datos.titulo, evaluacion: { mejor: reg.mejor, total, intentos: reg.intentos, aprobada: reg.aprobada } });
      LS.set("progreso", prog);
      encolar({ tipo: "evaluacion", capitulo: cap, detalle: datos.titulo, valor: aciertos, total,
        texto: "nota " + fmt(nota(aciertos, total)) + " · intento " + reg.intentos + " · " + seg + " s" + (agotado ? " · tiempo agotado" : "") + " · " + reg.ultimas.join(" ") });

      cont.innerHTML = "";
      const res = el("div", { class: "eval-resultado" },
        (agotado ? "<p class='eval-agotado'>Se acabó el tiempo; la evaluación se entregó automáticamente.</p>" : "") +
        "<p class='eval-nota'>Nota: <strong>" + fmt(nota(aciertos, total)) + " / 5</strong> (" + aciertos + " de " + total + " correctas) · " + mmss(seg * 1000) + " min" +
        (reg.intentos > 1 ? " · mejor nota: " + fmt(nota(reg.mejor, total)) : "") + "</p>" +
        (OPCIONAL ? (reg.aprobada ? "<p>Aprobada.</p>" : "<p>Con " + fmt(MINIMA) + " o más queda aprobada. Es opcional: no cierra ningún capítulo.</p>")
                  : reg.aprobada ? "<p>Aprobada. El capítulo siguiente quedó abierto.</p>" : "<p>Se necesita una nota de " + fmt(MINIMA) + " para abrir el capítulo siguiente. Repase el capítulo y haga un nuevo intento: las preguntas cambian.</p>"));
      const acciones = el("div", { class: "eval-acciones" });
      const otra = el("button", { type: "button", class: "btn btn-outline-primary" }, "Nuevo intento (otras preguntas)");
      otra.addEventListener("click", () => { empezar(); cont.scrollIntoView({ behavior: "smooth" }); });
      acciones.appendChild(otra);
      const sig = siguienteEnlace();
      if (reg.aprobada && sig) acciones.appendChild(el("a", { class: "btn btn-primary", href: sig.getAttribute("href") }, "Ir a: " + sig.textContent.trim()));
      res.appendChild(acciones);
      cont.appendChild(res);

      items.forEach((q, i) => {
        const p = porId[q.id];
        const bien = q.elegida !== null && p.opciones[q.elegida].correcta;
        const caja = el("div", { class: "quiz-pregunta respondida" });
        caja.appendChild(el("div", { class: "quiz-enunciado" }, "<span class='quiz-num'>" + (i + 1) + "</span> " + p.enunciado));
        const lista = el("div", { class: "quiz-opciones" });
        q.orden.forEach((k) => {
          const o = p.opciones[k];
          const b = el("button", { type: "button", class: "quiz-opcion", disabled: "" }, o.texto);
          if (o.correcta) b.classList.add("correcta");
          if (k === q.elegida && !o.correcta) b.classList.add("incorrecta");
          lista.appendChild(b);
        });
        caja.appendChild(lista);
        const elegida = q.elegida !== null ? p.opciones[q.elegida] : null;
        caja.appendChild(el("div", { class: "quiz-retro" },
          "<p class='quiz-veredicto " + (bien ? "ok" : "no") + "'>" + (bien ? "Correcto." : q.elegida === null ? "Sin responder." : "Incorrecto.") + "</p>" +
          (elegida && !bien && elegida.explicacion ? "<p class='quiz-distractor'>" + elegida.explicacion + "</p>" : "") +
          (p.explicacion ? "<p>" + p.explicacion + "</p>" : "") +
          (p.fuente ? "<p class='quiz-fuente'>" + p.fuente + "</p>" : "")));
        cont.appendChild(caja);
      });
    }

    const enCurso = LS.get(kIntento, null);
    if (enCurso && enCurso.preguntas) {
      if (Date.now() >= enCurso.inicio + MIN * 60000) calificar(enCurso, true); else rendir(enCurso);
    } else portada();
  }

  /* ---------------- Avance obligatorio ----------------
     Orden del curso = orden del menú lateral. Una página de capítulo o de
     evaluación queda cerrada mientras alguna evaluación anterior en el menú
     no se haya entregado. Los correos de CFG.docentes ven todo abierto.
     Los capítulos de CFG.consulta están siempre abiertos y su evaluación no
     cierra nada.
  ------------------------------------------------------------------ */
  const MINIMA_CURSO = 3.5;
  const fmtNota = (x) => x.toFixed(1).replace(".", ",");
  if (/[?&]docente\b/.test(location.search)) {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", entrarComoDocente);
    else entrarComoDocente();
  }

  async function aplicarCandados() {
    const id = await identidad();
    const docentes = (CFG.docentes || []).map((c) => c.toLowerCase());
    if (id && docentes.includes(id.correo)) return;
    const ls = [...document.querySelectorAll("#quarto-sidebar a.sidebar-link[href]")];
    const pendientes = [];
    ls.forEach((a) => {
      const href = a.getAttribute("href");
      const m = href.match(/(cap\d+)-evaluacion/);
      if (esConsulta(href)) return;
      const cerrado = pendientes.length > 0 && /cap\d+/.test(href);
      if (cerrado) { a.classList.add("cerrado"); a.title = "Se abre al entregar la evaluación anterior"; }
      if (a.classList.contains("active") && cerrado) cerrarPagina(pendientes[0]);
      if (m && !evaluacionAprobada(m[1])) pendientes.push(a);
    });
  }

  function cerrarPagina(evalPendiente) {
    const main = $("main.content") || $("main");
    if (!main) return;
    [...main.children].forEach((n) => { if (!n.matches("header, #title-block-header")) n.hidden = true; });
    const toc = $("#quarto-margin-sidebar"); if (toc) toc.hidden = true;
    main.appendChild(el("div", { class: "eval-candado" },
      "<p><strong>Esta página se abre al aprobar la evaluación anterior (nota mínima " + fmtNota(MINIMA_CURSO) + " / 5).</strong></p>" +
      "<p><a class='btn btn-primary' href='" + evalPendiente.getAttribute("href") + "'>Ir a: " + evalPendiente.textContent.trim() + "</a></p>" +
      "<p class='acceso-docente'><a href='#' id='acceso-docente'>Acceso docente</a></p>"));
    const acc = $("#acceso-docente", main);
    if (acc) acc.addEventListener("click", (e) => { e.preventDefault(); entrarComoDocente(); });
  }

  async function entrarComoDocente() {
    LS.set("id", null); identidadPromesa = null;
    await pedirIdentidad();
    location.replace(location.pathname);
  }

  /* ---------------- Ejercicios de respuesta abierta ----------------
     En el .qmd:
       ::: {.ejercicio #c05-e01}
       Enunciado...
       ::: {.respuesta-modelo}
       Respuesta del docente (se muestra después de enviar)
       :::
       :::
  ------------------------------------------------------------------ */
  /* Ejercicio de selección múltiple (una o varias correctas). En el .qmd:
       ::: {.ejercicio #c05-e01}
       Enunciado...
       ::: {.opciones}
       - [x] opción correcta
       - [ ] opción incorrecta
       :::
       ::: {.respuesta-modelo}
       Explicación del docente (se muestra al comprobar)
       :::
       :::                                                              */
  function montarEjercicioOpciones(caja, bloque, modelo) {
    const id = caja.id || "ejercicio";
    const ops = [...bloque.querySelectorAll("li")].map(li => {
      const cb = li.querySelector("input[type=checkbox]");
      const correcta = !!(cb && cb.checked);
      if (cb) cb.remove();
      const lab = li.querySelector("label");
      return { html: (lab ? lab.innerHTML : li.innerHTML).trim(), correcta };
    });
    bloque.remove();
    const nCorrectas = ops.filter(o => o.correcta).length;
    const orden = barajar(ops.map((o, k) => k));
    const form = el("div", { class: "ej-form ej-multiple" });
    form.appendChild(el("p", { class: "ej-instruccion" }, "Marque <strong>todas</strong> las opciones correctas: puede ser una o varias."));
    const lista = el("div", { class: "quiz-opciones" });
    const botones = orden.map(k => {
      const b = el("button", { type: "button", class: "quiz-opcion", "data-k": String(k), "aria-pressed": "false" }, ops[k].html);
      b.addEventListener("click", () => {
        if (form.classList.contains("comprobado")) return;
        const on = !b.classList.contains("elegida");
        b.classList.toggle("elegida", on); b.setAttribute("aria-pressed", String(on));
      });
      lista.appendChild(b); return b;
    });
    form.appendChild(lista);
    const boton = el("button", { type: "button", class: "btn btn-primary" }, "Comprobar");
    const estado = el("span", { class: "ej-estado" });
    const pie = el("div", { class: "ej-pie" }); pie.append(boton, estado);
    form.appendChild(pie);
    const retro = el("div", { class: "quiz-retro", hidden: "" });
    form.appendChild(retro);
    if (modelo) caja.insertBefore(form, modelo); else caja.appendChild(form);

    function mostrar(elegidas, guardar) {
      form.classList.add("comprobado");
      let marcadasBien = 0, marcadasMal = 0;
      botones.forEach(b => {
        const k = +b.dataset.k, sel = elegidas.includes(k);
        b.disabled = true;
        b.classList.toggle("elegida", false);
        if (ops[k].correcta) { b.classList.add("correcta"); if (sel) marcadasBien++; else b.classList.add("omitida"); }
        else if (sel) { b.classList.add("incorrecta"); marcadasMal++; }
      });
      const bien = marcadasBien === nCorrectas && marcadasMal === 0;
      // Puntaje: correctas marcadas menos incorrectas marcadas, sobre el total de correctas (mínimo 0)
      const puntaje = Math.max(0, (marcadasBien - marcadasMal) / nCorrectas);
      const pct = Math.round(puntaje * 100);
      retro.hidden = false;
      retro.innerHTML = "<p class='quiz-veredicto " + (bien ? "ok" : "no") + "'>" +
        (bien ? "Correcto: 100 %." : "Puntaje: " + pct + " %. Marcó " + marcadasBien + " de " + nCorrectas + (nCorrectas === 1 ? " opción correcta" : " opciones correctas") +
          (marcadasMal ? " y " + marcadasMal + (marcadasMal === 1 ? " incorrecta, que resta" : " incorrectas, que restan") : "") + ".") + "</p>" +
        "<p class='quiz-fuente'>En verde, las correctas; con borde punteado, las correctas que no marcó; en rojo, las incorrectas que marcó.</p>";
      if (modelo) modelo.hidden = false;
      boton.textContent = "Intentar de nuevo";
      if (guardar) {
        const ant = LS.get("ej:" + id, null);
        // La nota cuenta el primer intento; los siguientes son práctica
        const primero = ant && typeof ant.primero === "number" ? ant.primero : puntaje;
        const reg = { elegidas, bien, puntaje, primero, fecha: new Date().toISOString() };
        LS.set("ej:" + id, reg);
        const prog = LS.get("progreso", {}); const c = capituloPagina || "?";
        const ej = (prog[c] && prog[c].ejercicios) || {}; ej[id] = reg.fecha;
        prog[c] = Object.assign(prog[c] || {}, { ejercicios: ej }); LS.set("progreso", prog);
        encolar({ tipo: "ejercicio", detalle: id, valor: Math.round(puntaje * 100) / 100, total: 1,
          texto: elegidas.map(k => ops[k].html.replace(/<[^>]+>/g, "")).join(" | ") });
        estado.textContent = "Respondido el " + new Date(reg.fecha).toLocaleString("es-CO");
        actualizarNotaEjercicios();
        if (modelo) modelo.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }
    }
    function reiniciar() {
      form.classList.remove("comprobado");
      botones.forEach(b => { b.disabled = false; b.classList.remove("correcta", "incorrecta", "omitida", "elegida"); b.setAttribute("aria-pressed", "false"); });
      retro.hidden = true; if (modelo) modelo.hidden = true; boton.textContent = "Comprobar";
    }
    boton.addEventListener("click", () => {
      if (form.classList.contains("comprobado")) { reiniciar(); return; }
      const elegidas = botones.filter(b => b.classList.contains("elegida")).map(b => +b.dataset.k);
      if (!elegidas.length) { estado.textContent = "Marque al menos una opción."; return; }
      mostrar(elegidas, true);
    });
    const previo = LS.get("ej:" + id, null);
    if (previo && Array.isArray(previo.elegidas)) {
      mostrar(previo.elegidas, false);
      estado.textContent = "Respondido el " + new Date(previo.fecha).toLocaleString("es-CO");
    }
  }

  /* Nota de los ejercicios del capítulo, de 0 a 5: promedio del primer intento de cada ejercicio */
  function actualizarNotaEjercicios() {
    const cajas = [...document.querySelectorAll(".ejercicio")].filter(c => c.querySelector(".ej-multiple"));
    if (!cajas.length) return;
    let caja = $(".ej-nota");
    if (!caja) {
      caja = el("div", { class: "ej-nota" });
      cajas[cajas.length - 1].after(caja);
    }
    const regs = cajas.map(c => LS.get("ej:" + c.id, null)).filter(x => x && typeof x.primero === "number");
    const n = cajas.length, hechos = regs.length;
    if (!hechos) { caja.innerHTML = "<strong>Nota de los ejercicios</strong> · responda los " + n + " ejercicios para obtenerla (0 a 5; cuenta el primer intento)."; return; }
    const prom = regs.reduce((a, x) => a + x.primero, 0) / n;
    const nota = (Math.round(prom * 50) / 10).toFixed(1).replace(".", ",");
    if (hechos < n) {
      caja.innerHTML = "<strong>Nota de los ejercicios</strong> · " + hechos + " de " + n + " respondidos. La nota se calcula al responderlos todos (los que falten cuentan 0).";
      return;
    }
    caja.innerHTML = "<strong>Nota de los ejercicios: " + nota + " / 5</strong> · promedio del primer intento de los " + n + " ejercicios.";
    const c = capituloPagina || "?"; const prog = LS.get("progreso", {});
    const ya = prog[c] && prog[c].notaEjercicios;
    if (ya !== nota) {
      prog[c] = Object.assign(prog[c] || {}, { notaEjercicios: nota }); LS.set("progreso", prog);
      encolar({ tipo: "ejercicios-nota", detalle: "nota de los ejercicios", valor: Math.round(prom * 50) / 10, total: 5 });
    }
  }

  function montarEjercicio(caja) {
    const id = caja.id || "ejercicio";
    const modelo = $(".respuesta-modelo", caja);
    if (modelo) modelo.hidden = true;
    const bloque = $(".opciones", caja);
    if (bloque) { montarEjercicioOpciones(caja, bloque, modelo); return; }
    const previo = LS.get("ej:" + id, null);
    const area = el("textarea", { rows: "6", placeholder: "Escriba aquí su respuesta…" });
    if (previo) area.value = previo.texto;
    const boton = el("button", { type: "button", class: "btn btn-primary" }, previo ? "Enviar de nuevo" : "Enviar respuesta");
    const estado = el("span", { class: "ej-estado" }, previo ? "Enviada el " + new Date(previo.fecha).toLocaleString("es-CO") : "");
    const pie = el("div", { class: "ej-pie" }); pie.append(boton, estado);
    const form = el("div", { class: "ej-form" }); form.append(area, pie);
    if (modelo) caja.insertBefore(form, modelo); else caja.appendChild(form);
    if (previo && modelo) modelo.hidden = false;
    boton.addEventListener("click", () => {
      const texto = area.value.trim();
      if (texto.length < 20) { estado.textContent = "Escriba una respuesta un poco más completa."; return; }
      const reg = { texto, fecha: new Date().toISOString() };
      LS.set("ej:" + id, reg);
      const prog = LS.get("progreso", {}); const c = capituloPagina || "?";
      const ej = (prog[c] && prog[c].ejercicios) || {}; ej[id] = reg.fecha;
      prog[c] = Object.assign(prog[c] || {}, { ejercicios: ej }); LS.set("progreso", prog);
      encolar({ tipo: "ejercicio", detalle: id, texto });
      estado.textContent = "Enviada el " + new Date(reg.fecha).toLocaleString("es-CO");
      boton.textContent = "Enviar de nuevo";
      if (modelo) { modelo.hidden = false; modelo.scrollIntoView({ behavior: "smooth", block: "nearest" }); }
    });
  }

  /* ---------------- Página «Mi progreso» ---------------- */
  async function montarProgreso(cont) {
    const prog = LS.get("progreso", {});
    const id = await identidad();
    let html = id ? "<p>Registrado como <strong>" + (id.nombre || id.correo) + "</strong> (" + id.correo + ").</p>" : "";
    const caps = Object.keys(prog).sort();
    if (!caps.length) { cont.innerHTML = html + "<p>Todavía no hay actividad registrada en este navegador.</p>"; return; }
    html += "<table class='table'><thead><tr><th>Capítulo</th><th>PDF</th><th>Autoevaluación</th><th>Evaluación (mejor nota)</th><th>Ejercicios</th></tr></thead><tbody>";
    caps.forEach((c) => {
      const p = prog[c]; const q = p.quiz;
      html += "<tr><td>" + c + (p.titulo ? " · " + p.titulo : "") + "</td><td>" + (p.pdf ? "✓" : "—") + "</td><td>" +
        (q ? q.mejor + "/" + q.total + " (" + q.intentos + " int.)" : "—") + "</td><td>" +
        (p.evaluacion ? (Math.round(p.evaluacion.mejor / p.evaluacion.total * 50) / 10).toFixed(1).replace(".", ",") + " / 5 (" + p.evaluacion.intentos + " int.)" + (p.evaluacion.aprobada ? " ✓" : "") : "—") + "</td><td>" +
        (p.notaEjercicios ? p.notaEjercicios + " / 5" : (p.ejercicios ? Object.keys(p.ejercicios).length + " resp." : "—")) + "</td></tr>";
    });
    cont.innerHTML = html + "</tbody></table><p class='text-muted small'>Este resumen se guarda en este navegador." + (CFG.endpoint ? " El docente ve su avance aunque cambie de dispositivo." : " Si cambia de computador o de navegador, el resumen empieza de nuevo.") + "</p>";
  }

  /* ---------------- Arranque ---------------- */
  function iniciar() {
    aplicarCandados();
    document.querySelectorAll(".quiz").forEach(montarQuiz);
    document.querySelectorAll(".evaluacion").forEach(montarEvaluacion);
    document.querySelectorAll(".ejercicio").forEach(montarEjercicio);
    actualizarNotaEjercicios();
    const pr = $("#mi-progreso"); if (pr) montarProgreso(pr);
    registrarVisita();
    medirTiempo();
    rastrearEnlaces();
    vaciarCola();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", iniciar); else iniciar();
})();
