// =====================================================
// Teacher UPC - diseño visual conectado al servidor (app.py)
// Los datos (docentes, opiniones, usuarios, IA) vienen de la API de Flask.
// =====================================================

document.addEventListener("DOMContentLoaded", function () {
  const $ = (id) => document.getElementById(id);

  let usuario = null;
  let modoAuth = "login"; // "login" | "registro"
  let docenteAbierto = null;
  let ultimaBusqueda = "";
  let docentesCargados = [];
  let puntajeElegido = 0;

  // ========================================
  // 1. UTILIDADES
  // ========================================

  async function api(url, opciones = {}) {
    const config = { method: opciones.method || "GET", headers: {} };
    if (opciones.body !== undefined) {
      config.headers["Content-Type"] = "application/json";
      config.body = JSON.stringify(opciones.body);
    }
    const resp = await fetch(url, config);
    let datos = {};
    try { datos = await resp.json(); } catch (e) { /* respuesta sin cuerpo */ }
    if (resp.status === 401 && usuario) establecerUsuario(null); // la sesión expiró
    if (!resp.ok) throw new Error(datos.error || "Ocurrió un error. Inténtalo de nuevo.");
    return datos;
  }

  // Todo texto que viene del usuario se inserta con textContent (nunca como HTML).
  function el(etiqueta, clase, texto) {
    const nodo = document.createElement(etiqueta);
    if (clase) nodo.className = clase;
    if (texto !== undefined) nodo.textContent = texto;
    return nodo;
  }

  function icono(clases) {
    return el("i", clases);
  }

  function toast(mensaje, tipo) {
    const t = el("div", "toast " + (tipo || ""), mensaje);
    $("toasts").append(t);
    setTimeout(() => t.remove(), 3500);
  }

  // Avatar con iniciales si un docente no tiene foto.
  function avatar(nombre) {
    const iniciales = nombre.split(/\s+/).filter(Boolean).slice(0, 2)
      .map((p) => p[0].toUpperCase()).join("");
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200">` +
      `<rect width="200" height="200" fill="#ffd9a8"/>` +
      `<text x="50%" y="54%" font-family="Arial,sans-serif" font-size="80" font-weight="bold" fill="#f47708" ` +
      `text-anchor="middle" dominant-baseline="middle">${iniciales}</text></svg>`;
    return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
  }

  function ponerFoto(img, docente) {
    const respaldo = avatar(docente.nombre);
    img.onerror = function () { img.onerror = null; img.src = respaldo; };
    img.src = docente.foto || respaldo;
    img.alt = "Foto de " + docente.nombre;
  }

    // ★★★★★★★★☆☆ para un valor de 0 a 10
  function estrellas(valor, maximo = 10) {
    const caja = el("span", "estrellas-fila");
    const llenas = Math.round(valor);
    caja.setAttribute("aria-label", Number(valor).toFixed(1) + " de " + maximo);
    for (let i = 1; i <= maximo; i++) caja.append(el("span", i <= llenas ? "" : "vacia", "★"));
    return caja;
  }

  const textoOpiniones = (n) => n + (n === 1 ? " comentario" : " comentarios");

  function mostrarMensaje(iconoClases, titulo, descripcion, boton) {
    const caja = el("div", "empty-results");
    caja.append(icono(iconoClases), el("h3", "", titulo));
    if (descripcion) caja.append(el("p", "", descripcion));
    if (boton) caja.append(boton);
    caja.append(el("div", "orange-line"));
    $("results").replaceChildren(caja);
  }

  function mensajeInicial() {
    if (usuario) {
      mostrarMensaje("fa-solid fa-magnifying-glass", "Realiza una búsqueda para ver los resultados");
    } else {
      const b = el("button", "btn-naranja", "Iniciar sesión");
      b.addEventListener("click", () => abrirAuth("login"));
      mostrarMensaje("fa-solid fa-lock", "Inicia sesión para buscar profesores",
        "Crea tu cuenta gratis para ver calificaciones, opiniones y preguntarle a la IA.", b);
    }
  }

  // ========================================
  // 2. CONTADORES DEL ENCABEZADO
  // ========================================

  async function cargarEstadisticas() {
    try {
      const e = await api("/api/estadisticas");
      $("totalProfesores").textContent = e.docentes;
      $("totalComentarios").textContent = e.opiniones;
    } catch (err) { /* las cifras son decorativas */ }
  }

  // ========================================
  // 3. SESIÓN (iniciar, registrarse, cerrar)
  // ========================================

  function establecerUsuario(u) {
    usuario = u;
    const nombreCorto = u ? u.nombre.split(" ")[0] : "";
    $("saludoUsuario").hidden = !u;
    $("saludoUsuario").textContent = u ? "Hola, " + nombreCorto : "";
    $("btnAbrirLogin").hidden = !!u;
    $("btnAbrirRegistro").hidden = !!u;
    $("btnLogout").hidden = !u;
    $("textoHero").textContent = u
      ? "Bienvenido(a), " + nombreCorto + ". Busca a tus docentes, lee lo que opinan otros alumnos y comparte tu experiencia."
      : "Consulta opiniones, experiencias y calificaciones de otros estudiantes de la UPC.";
    if (!u) {
      docentesCargados = [];
      $("filtros").hidden = true;
      $("contadorResultados").textContent = "";
      $("chatIA").replaceChildren();
      cerrarPerfil();
    }
    mensajeInicial();
    cargarEstadisticas();
  }

  function abrirAuth(modo) {
    modoAuth = modo;
    const registro = modo === "registro";
    $("tituloAuth").textContent = registro ? "Crear cuenta" : "Iniciar sesión";
    $("campoNombre").hidden = !registro;
    $("authNombre").required = registro;
    $("authClave").autocomplete = registro ? "new-password" : "current-password";
    $("btnEnviarAuth").textContent = registro ? "Registrarme" : "Entrar";
    $("textoCambiar").textContent = registro ? "¿Ya tienes cuenta?" : "¿No tienes cuenta?";
    $("linkCambiarAuth").textContent = registro ? "Iniciar sesión" : "Crear cuenta";
    $("errorAuth").hidden = true;
    $("modalAuth").classList.add("active");
    (registro ? $("authNombre") : $("authCorreo")).focus();
  }

  function cerrarAuth() {
    $("modalAuth").classList.remove("active");
    $("formAuth").reset();
  }

  $("btnAbrirLogin").addEventListener("click", () => abrirAuth("login"));
  $("btnAbrirRegistro").addEventListener("click", () => abrirAuth("registro"));
  $("cerrarAuth").addEventListener("click", cerrarAuth);
  $("linkCambiarAuth").addEventListener("click", (e) => {
    e.preventDefault();
    abrirAuth(modoAuth === "login" ? "registro" : "login");
  });

  $("formAuth").addEventListener("submit", async (e) => {
    e.preventDefault();
    const boton = $("btnEnviarAuth");
    boton.disabled = true;
    $("errorAuth").hidden = true;
    try {
      const cuerpo = { correo: $("authCorreo").value, clave: $("authClave").value };
      if (modoAuth === "registro") cuerpo.nombre = $("authNombre").value;
      const datos = await api(modoAuth === "registro" ? "/api/registro" : "/api/login",
        { method: "POST", body: cuerpo });
      const eraRegistro = modoAuth === "registro";
      cerrarAuth();
      establecerUsuario(datos.usuario);
      toast(eraRegistro ? "¡Cuenta creada! Bienvenido(a)." : "Sesión iniciada.", "exito");
      // Si había escrito algo en el buscador antes de entrar, se busca eso.
      const pendiente = $("searchInput").value.trim();
      cargarDocentes(pendiente);
    } catch (err) {
      $("errorAuth").textContent = err.message;
      $("errorAuth").hidden = false;
    } finally {
      boton.disabled = false;
    }
  });

  $("btnLogout").addEventListener("click", async () => {
    try { await api("/api/logout", { method: "POST" }); } catch (e) { /* ignorar */ }
    establecerUsuario(null);
    toast("Sesión cerrada.");
  });

  // ========================================
  // 4. TARJETAS DE PROFESORES
  // ========================================

  function tarjetaProfesor(d) {
    const tarjeta = el("article", "professor-card");

    const img = el("img", "professor-image");
    img.loading = "lazy";
    ponerFoto(img, d);

    const info = el("div", "professor-info");

    const detalles = el("div", "professor-details");
    if (d.total_opiniones > 0) {
      const nota = el("span", "professor-rating");
      nota.append("★ " + Number(d.puntaje).toFixed(1));
      detalles.append(nota);
    } else {
      detalles.append(el("span", "professor-rating sin-nota", "Sin calificar"));
    }
    detalles.append(el("span", "professor-comments", "(" + d.total_opiniones + ")"));

    const boton = el("button", "profile-button", "Ver perfil");
    boton.dataset.id = d.id;

    info.append(
      el("h3", "", d.nombre),
      el("p", "professor-courses", d.cursos.join(" · ")),
      detalles,
      boton
    );
    tarjeta.append(img, info);
    return tarjeta;
  }

  function pintarResultados(docentes) {
    if (docentes.length === 0) {
      mostrarMensaje("fa-solid fa-user-slash", "No encontramos profesores",
        ultimaBusqueda ? "Intenta buscar otro nombre o curso." : "No hay docentes para mostrar.");
      return;
    }
    const grid = el("div", "professors-grid");
    grid.append(...docentes.map(tarjetaProfesor));
    $("results").replaceChildren(grid);
  }

  // ========================================
  // 5. BUSCADOR, FILTROS Y ORDEN
  // ========================================

  function reconstruirFiltroCursos() {
    const select = $("filtroCurso");
    const previo = select.value;
    const cursos = [...new Set(docentesCargados.flatMap((d) => d.cursos))]
      .sort((a, b) => a.localeCompare(b, "es"));
    select.replaceChildren(new Option("Todos", ""), ...cursos.map((c) => new Option(c, c)));
    select.value = cursos.includes(previo) ? previo : "";
  }

  function aplicarVista() {
    let lista = [...docentesCargados];
    const curso = $("filtroCurso").value;
    if (curso) lista = lista.filter((d) => d.cursos.includes(curso));

    const orden = $("ordenResultados").value;
    if (orden === "az") lista.sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
    else if (orden === "opiniones") lista.sort((a, b) => b.total_opiniones - a.total_opiniones);
    else lista.sort((a, b) =>
      (b.total_opiniones > 0) - (a.total_opiniones > 0) ||
      b.puntaje - a.puntaje || b.total_opiniones - a.total_opiniones);

    $("contadorResultados").textContent =
      docentesCargados.length ? `(${lista.length} ${lista.length === 1 ? "docente" : "docentes"})` : "";
    pintarResultados(lista);
  }

  async function cargarDocentes(texto) {
    if (!usuario) { abrirAuth("login"); return; }
    ultimaBusqueda = texto;
    const grid = el("div", "professors-grid");
    grid.append(...Array.from({ length: 4 }, () => el("div", "esqueleto")));
    $("results").replaceChildren(grid);
    try {
      const url = texto ? "/api/docentes?q=" + encodeURIComponent(texto) : "/api/docentes";
      docentesCargados = (await api(url)).docentes;
      $("filtros").hidden = docentesCargados.length === 0;
      reconstruirFiltroCursos();
      aplicarVista();
    } catch (err) {
      mostrarMensaje("fa-solid fa-triangle-exclamation", "No se pudo cargar", err.message);
    }
  }

  function buscar() {
    const texto = $("searchInput").value.trim();
    if (!usuario) { abrirAuth("login"); return; }
    if (texto === "") {
      toast("Escribe el nombre de un profesor o curso.");
      return;
    }
    cargarDocentes(texto);
  }

  function mostrarTodos() {
    $("searchInput").value = "";
    cargarDocentes("");
  }

  $("searchButton").addEventListener("click", buscar);
  $("btnTodos").addEventListener("click", mostrarTodos);
  $("searchInput").addEventListener("keydown", (e) => { if (e.key === "Enter") buscar(); });
  $("filtroCurso").addEventListener("change", aplicarVista);
  $("ordenResultados").addEventListener("change", aplicarVista);

  // ========================================
  // 6. VENTANA DE PERFIL DEL PROFESOR
  // ========================================

  const PUNTAJE_MAXIMO = 10;
  const selectorEtiquetas = $("selectorEtiquetas");
  const MAX_ETIQUETAS = Number(selectorEtiquetas.dataset.max) || 3;

  function textoNivel(valor) {
    if (valor >= 10) return "Excelente";
    if (valor >= 9) return "Muy bueno";
    if (valor >= 7) return "Bueno";
    if (valor >= 5) return "Regular";
    if (valor >= 3) return "Malo";
    return "Muy malo";
  }

  // Silueta genérica de usuario (las opiniones no muestran nombres).
  function avatarUsuario() {
    const caja = el("div", "avatar-opinion");
    caja.setAttribute("aria-hidden", "true");
    caja.innerHTML =
      '<svg viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg">' +
      '<rect width="40" height="40" fill="#ffe3c7"/>' +
      '<circle cx="20" cy="15.5" r="7" fill="#f4a259"/>' +
      '<path d="M6 38c1.5-8 7.2-12 14-12s12.5 4 14 12z" fill="#f4a259"/></svg>';
    return caja;
  }

  function pastilla(texto, tipoNegativo, veces) {
    const p = el("span", "pastilla" + (tipoNegativo ? " negativa" : ""), texto);
    if (veces) p.append(el("small", "", "×" + veces));
    return p;
  }

  const ETIQUETAS_NEGATIVAS = new Set(
    [...selectorEtiquetas.querySelectorAll(".etiqueta-negativa")].map((b) => b.dataset.etiqueta));

  // ---------- formulario ----------
  function pintarEstrellasSelector(valor, clase) {
    $("estrellas").querySelectorAll("button").forEach((b) => {
      b.classList.toggle(clase, Number(b.dataset.valor) <= valor);
    });
  }

  function elegirPuntaje(valor) {
    puntajeElegido = valor;
    pintarEstrellasSelector(valor, "activa");
    $("estrellas").querySelectorAll("button").forEach((b) =>
      b.setAttribute("aria-checked", Number(b.dataset.valor) === valor ? "true" : "false"));
    const texto = $("textoPuntaje");
    texto.classList.toggle("elegido", valor > 0);
    texto.textContent = valor > 0
      ? `${valor} / ${PUNTAJE_MAXIMO} · ${textoNivel(valor)}`
      : `Elige de 1 a ${PUNTAJE_MAXIMO} estrellas`;
  }

  $("estrellas").addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (b) elegirPuntaje(Number(b.dataset.valor));
  });
  $("estrellas").addEventListener("mouseover", (e) => {
    const b = e.target.closest("button");
    if (b) pintarEstrellasSelector(Number(b.dataset.valor), "previa");
  });
  $("estrellas").addEventListener("mouseleave", () => pintarEstrellasSelector(0, "previa"));

  function etiquetasElegidas() {
    return [...selectorEtiquetas.querySelectorAll('.etiqueta[aria-pressed="true"]')]
      .map((b) => b.dataset.etiqueta);
  }

  function actualizarEtiquetas() {
    const n = etiquetasElegidas().length;
    $("contadorEtiquetas").textContent = `${n}/${MAX_ETIQUETAS}`;
    selectorEtiquetas.querySelectorAll(".etiqueta").forEach((b) => {
      b.disabled = n >= MAX_ETIQUETAS && b.getAttribute("aria-pressed") !== "true";
    });
  }

  selectorEtiquetas.addEventListener("click", (e) => {
    const b = e.target.closest(".etiqueta");
    if (!b || b.disabled) return;
    b.setAttribute("aria-pressed", b.getAttribute("aria-pressed") === "true" ? "false" : "true");
    actualizarEtiquetas();
  });

  $("textoOpinion").addEventListener("input", () => {
    $("contadorCaracteres").textContent = $("textoOpinion").value.length;
  });

  function limpiarFormulario() {
    $("formOpinion").reset();
    elegirPuntaje(0);
    $("contadorCaracteres").textContent = "0";
    selectorEtiquetas.querySelectorAll(".etiqueta").forEach((b) => b.setAttribute("aria-pressed", "false"));
    actualizarEtiquetas();
    $("errorOpinion").hidden = true;
  }

  function mostrarFormulario(mostrar) {
    $("formOpinion").hidden = !mostrar;
    $("btnAbrirOpinion").hidden = mostrar;
    if (mostrar) {
      $("formOpinion").scrollIntoView({ behavior: "smooth", block: "start" });
      $("cursoOpinion").focus({ preventScroll: true });
    } else {
      limpiarFormulario();
    }
  }

  $("btnAbrirOpinion").addEventListener("click", () => mostrarFormulario(true));
  $("btnCancelarOpinion").addEventListener("click", () => mostrarFormulario(false));

  // ---------- perfil ----------
  function cerrarPerfil() {
    $("profileModal").classList.remove("active");
    docenteAbierto = null;
    mostrarFormulario(false);
  }

  function pintarPerfil(d) {
    ponerFoto($("fotoPerfil"), d);
    $("nombrePerfil").textContent = d.nombre;
    $("nombreFormulario").textContent = d.nombre.split(" ").slice(0, 2).join(" ");
    $("cursoPerfil").textContent = "Curso: " + d.cursos.join(", ");

    const nota = $("notaPerfil");
    nota.replaceChildren();
    nota.classList.toggle("sin-nota", d.total_opiniones === 0);
    if (d.total_opiniones > 0) {
      nota.append(estrellas(d.puntaje), el("strong", "", Number(d.puntaje).toFixed(1) + " / " + PUNTAJE_MAXIMO));
    } else {
      nota.textContent = "Sin calificaciones todavía";
    }
    $("cantidadComentarios").textContent = textoOpiniones(d.total_opiniones);

    // Cursos del docente como sugerencia (el alumno igual puede escribir otro)
    $("listaCursosDocente").replaceChildren(...d.cursos.map((c) => new Option(c, c)));

    // Frases más elegidas
    const top = d.etiquetas_top || [];
    $("etiquetasTop").hidden = top.length === 0;
    $("etiquetasTopLista").replaceChildren(...top.map((e) =>
      pastilla(e.texto, ETIQUETAS_NEGATIVAS.has(e.texto), e.veces)));

    // Gráfico de barras de puntajes (10 a 1)
    const total = d.total_opiniones || 1;
    const niveles = Object.keys(d.distribucion).map(Number).sort((a, b) => b - a);
    $("distribucion").replaceChildren(...niveles.map((n) => {
      const cantidad = d.distribucion[String(n)] || 0;
      const fila = el("div", "fila-barra");
      const fondo = el("div", "barra-fondo");
      const relleno = el("div", "barra-relleno");
      relleno.style.width = Math.round((cantidad / total) * 100) + "%";
      fondo.append(relleno);
      fila.append(el("span", "", n + " ★"), fondo, el("span", "", String(cantidad)));
      return fila;
    }));
    $("distribucion").hidden = d.total_opiniones === 0;

    // Opiniones: sin nombre, con avatar, estrellas, curso y frases elegidas
    $("totalOpinionesLista").textContent = d.opiniones.length ? `(${d.opiniones.length})` : "";
    const lista = $("listaComentarios");
    if (d.opiniones.length === 0) {
      lista.replaceChildren(el("p", "no-opinions", "Aún no hay opiniones. ¡Sé el primero en opinar!"));
      return;
    }
    lista.replaceChildren(...d.opiniones.map((op) => {
      const caja = el("article", "opinion-card");
      const cuerpo = el("div", "cuerpo-opinion");
      const cabecera = el("div", "opinion-header");
      cabecera.append(estrellas(op.puntaje), el("span", "nota-opinion", op.puntaje + "/" + PUNTAJE_MAXIMO));
      if (op.curso) {
        const curso = el("span", "curso-opinion");
        curso.append(icono("fa-solid fa-book"), " " + op.curso);
        cabecera.append(curso);
      }
      cuerpo.append(cabecera, el("p", "", op.comentario));
      if (op.etiquetas && op.etiquetas.length) {
        const frases = el("div", "lista-etiquetas");
        frases.append(...op.etiquetas.map((t) => pastilla(t, ETIQUETAS_NEGATIVAS.has(t))));
        cuerpo.append(frases);
      }
      caja.append(avatarUsuario(), cuerpo);
      return caja;
    }));
  }

  async function abrirPerfil(id) {
    try {
      const d = await api("/api/docentes/" + encodeURIComponent(id));
      const mismoDocente = docenteAbierto === d.id;
      docenteAbierto = d.id;
      pintarPerfil(d);
      if (!mismoDocente) mostrarFormulario(false);
      $("profileModal").classList.add("active");
    } catch (err) {
      toast(err.message, "error");
    }
  }

  $("results").addEventListener("click", (e) => {
    const boton = e.target.closest(".profile-button");
    if (boton) abrirPerfil(boton.dataset.id);
  });
  $("cerrarPerfil").addEventListener("click", cerrarPerfil);

  // ========================================
  // 7. TÉRMINOS Y CIERRE DE VENTANAS
  // ========================================

  const abrirTerminos = (e) => { e.preventDefault(); $("modalTerminos").classList.add("active"); };
  $("abrirTerminos").addEventListener("click", abrirTerminos);
  document.querySelectorAll(".ver-normas").forEach((a) => a.addEventListener("click", abrirTerminos));
  $("cerrarTerminos").addEventListener("click", () => $("modalTerminos").classList.remove("active"));

  // Cerrar con clic en el fondo oscuro o con Escape (primero la ventana de arriba)
  const cierres = {
    modalTerminos: () => $("modalTerminos").classList.remove("active"),
    modalAuth: cerrarAuth,
    profileModal: cerrarPerfil,
  };
  for (const id in cierres) {
    $(id).addEventListener("click", (e) => { if (e.target === $(id)) cierres[id](); });
  }
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    const abierta = Object.keys(cierres).find((id) => $(id).classList.contains("active"));
    if (abierta) cierres[abierta]();
  });

  // ========================================
  // 8. PUBLICAR OPINIÓN
  // ========================================

  function errorFormulario(mensaje, campo) {
    $("errorOpinion").textContent = mensaje;
    $("errorOpinion").hidden = false;
    if (campo) campo.focus();
  }

  $("formOpinion").addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!docenteAbierto) return;
    const curso = $("cursoOpinion").value.trim();
    const comentario = $("textoOpinion").value.trim();
    if (!curso) return errorFormulario("Escribe el curso que llevaste con este docente.", $("cursoOpinion"));
    if (!puntajeElegido) return errorFormulario(`Elige un puntaje de 1 a ${PUNTAJE_MAXIMO} estrellas.`);
    if (!comentario) return errorFormulario("Escribe tu opinión.", $("textoOpinion"));

    const boton = $("btnPublicar");
    boton.disabled = true;
    boton.lastChild.textContent = " Publicando...";
    $("errorOpinion").hidden = true;
    try {
      await api("/api/docentes/" + encodeURIComponent(docenteAbierto) + "/opiniones", {
        method: "POST",
        body: { curso, comentario, puntaje: puntajeElegido, etiquetas: etiquetasElegidas() },
      });
      mostrarFormulario(false);
      await abrirPerfil(docenteAbierto);
      toast("¡Opinión publicada!", "exito");
      cargarDocentes(ultimaBusqueda); // refresca la tarjeta con el nuevo puntaje
      cargarEstadisticas();
    } catch (err) {
      errorFormulario(err.message);
    } finally {
      boton.disabled = false;
      boton.lastChild.textContent = " Publicar opinión";
    }
  });

  // ========================================
  // 9. ASISTENTE IA
  // ========================================

  async function preguntarIA(pregunta) {
    if (!usuario) { abrirAuth("login"); return; }
    const chat = $("chatIA");
    chat.append(el("div", "burbuja yo", pregunta));
    const pensando = el("div", "burbuja ia pensando", "Aria está escribiendo...");
    chat.append(pensando);
    chat.scrollTop = chat.scrollHeight;
    $("aiInput").value = "";
    $("aiButton").disabled = true;
    try {
      const datos = await api("/api/ia", { method: "POST", body: { pregunta } });
      pensando.className = "burbuja ia";
      pensando.textContent = datos.respuesta;
    } catch (err) {
      pensando.className = "burbuja ia";
      pensando.textContent = err.message;
    } finally {
      $("aiButton").disabled = false;
      chat.scrollTop = chat.scrollHeight;
    }
  }

  $("formIA").addEventListener("submit", (e) => {
    e.preventDefault();
    const pregunta = $("aiInput").value.trim();
    if (pregunta) preguntarIA(pregunta);
  });
  $("reiniciarIA").addEventListener("click", async () => {
    $("chatIA").replaceChildren();
    $("aiInput").value = "";
    try { await api("/api/ia/reiniciar", { method: "POST", body: {} }); } catch (e) { /* sin sesión: nada que borrar */ }
    toast("Empezaste una conversación nueva con Aria.");
  });
  document.querySelectorAll(".chip").forEach((c) =>
    c.addEventListener("click", () => preguntarIA(c.dataset.pregunta)));

  // ========================================
  // 10. INICIAR PÁGINA
  // ========================================

  api("/api/sesion").then((d) => {
    establecerUsuario(d.usuario);
    if (d.usuario) mostrarTodos();
  }).catch(() => establecerUsuario(null));
});