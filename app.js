import { PASOS, parsear, baseDe, extraer, proponer, adivinar, adivinarOpcion, rutaDeBusqueda, validar, exportar, clave } from "./nucleo.js";

const $ = (id) => document.getElementById(id);
function el(etiqueta, props = {}, ...hijos) {
  const { aria, ...resto } = props, e = Object.assign(document.createElement(etiqueta), resto);
  for (const [k, v] of Object.entries(aria || {})) e.setAttribute(k, v);
  e.append(...hijos.flat().filter((h) => h != null && h !== false));
  return e;
}
const NOMBRES = { lista: "Obras", capitulos: "Capítulos", paginas: "Imágenes", final: "Descargar" };
const PAGINA = { lista: "Carga la página donde salen todas las obras", capitulos: "Carga la página de una obra, la que lista sus capítulos", paginas: "Carga la página de un capítulo" };
const CAMPOS = {
  lista: [["elemento", "Cada obra"], ["titulo", "Título"], ["portada", "Portada"], ["enlace", "Enlace"], ["siguiente", "Botón de página siguiente (opcional)"]],
  capitulos: [["elemento", "Cada capítulo"], ["titulo", "Título"], ["enlace", "Enlace"], ["fecha", "Fecha (opcional)"]],
  paginas: [["imagen", "Imágenes del capítulo"]],
};
const OPCIONES = [["opciones.elemento", "Cada enlace del capítulo"], ["opciones.nombre", "Nombre de la versión"], ["opciones.enlace", "Dirección para leer"]];
// Qué es cada paso y cada campo: qué señalar, cómo reconocer que quedó bien y qué hacer si no.
const INTRO = {
  lista: ["Aquí le dices a Tomo qué obras hay en la web.", "Busca una página que las muestre todas, como «Catálogo», «Series» o «Biblioteca». Evita la portada si solo enseña novedades.", "Quedó bien si el número de abajo coincide con las obras que ves y el celular muestra cada título con su portada."],
  capitulos: ["Aquí le dices qué capítulos tiene una obra.", "Entra en una obra que tenga varios capítulos y carga esa página.", "Quedó bien si salen todos los capítulos, sin menús ni «Leer más» entre ellos, y el más reciente está arriba en el celular."],
  paginas: ["Aquí le dices qué imágenes forman un capítulo.", "Abre un capítulo y carga la página donde se lee. Si la web deja elegir, usa el modo «todas las páginas» o «cascada»: Tomo lee solo las imágenes de esa página.", "Quedó bien si el número coincide con las páginas del capítulo y en el celular no aparecen logos ni anuncios."],
};
const AYUDA = {
  "lista.elemento": ["Es el bloque que envuelve una obra completa: su portada, su título y su enlace.", "Haz clic en el título de una obra. Todas deben quedar rodeadas por una línea punteada, cada una en su propio recuadro.", "Si un recuadro abarca varias obras o deja fuera la portada, prueba las opciones que salen debajo."],
  "lista.titulo": ["El nombre de la obra.", "Haz clic en el nombre dentro de un recuadro.", "Vacío significa «todo el texto del bloque». Si el nombre sale mezclado con la fecha o el género, señala solo el nombre."],
  "lista.portada": ["La imagen de la obra. Es opcional.", "Haz clic en la portada. La regla termina en @src, @data-src o @style.", "Si sale gris o repetida, la web carga la imagen real después: cambia @src por @data-src."],
  "lista.enlace": ["La dirección de la página de la obra.", "Haz clic en el título o en el botón que la abre. La regla termina en @href.", "Debe llevar a la obra, no al último capítulo ni a una categoría."],
  "lista.siguiente": ["Algo que solo existe cuando hay más páginas de la lista.", "Haz clic en «Siguiente» o en la flecha. Usa también {pagina} en la ruta: /obras?p={pagina}.", "Déjalo vacío si todas las obras salen en una sola página. No señales un botón que también está en la última."],
  "capitulos.elemento": ["Es el bloque que envuelve un capítulo, con todos sus enlaces si tiene varios.", "Haz clic en el nombre de un capítulo, no en sus botones de leer.", "Si cada botón queda en su propio recuadro, elige debajo una opción más grande."],
  "capitulos.titulo": ["El nombre o número del capítulo.", "Haz clic en «Capítulo 1» o en el texto equivalente.", "Si incluye la fecha u otros datos, señala solo el nombre."],
  "capitulos.enlace": ["La dirección donde se lee el capítulo.", "Haz clic en el enlace que lo abre. La regla termina en @href.", "Si hay varios enlaces por capítulo, marca la casilla de abajo en lugar de usar este campo."],
  "capitulos.fecha": ["Cuándo se publicó. Es opcional.", "Haz clic en la fecha. Puede tener texto alrededor, como «Publicado en 2026-03-14».", "El formato debe coincidir: 2026-03-14 es yyyy-MM-dd y 14/03/2026 es dd/MM/yyyy. Fechas como «hace 2 días» no se pueden leer: déjalo vacío."],
  "capitulos.opciones.elemento": ["Cada uno de los enlaces para leer un mismo capítulo: versiones, idiomas, calidades o servidores.", "Busca un capítulo que tenga dos o más y haz clic en uno de ellos.", "Cada enlace debe quedar marcado por separado, no el grupo entero."],
  "capitulos.opciones.nombre": ["El texto que distingue esa versión, como «Color» o «Español». Tomo lo muestra junto al capítulo.", "Haz clic en ese texto.", "Vacío usa todo el texto del enlace. Si no hay texto, Tomo escribe «Opción 1», «Opción 2»…"],
  "capitulos.opciones.enlace": ["La dirección de esa versión.", "Haz clic en su botón o enlace. Si el propio bloque es el enlace, la regla es @href.", "Tomo descarta los enlaces que llevan a otra web."],
  "paginas.imagen": ["Todas las páginas del capítulo, en orden.", "Haz clic en cualquiera de ellas: deben marcarse todas.", "Si también se marca un logo o un anuncio, elige debajo una opción con menos imágenes. Si salen vacías, prueba @data-src."],
  detalle: ["Un dato de la página de la obra. Es opcional.", "Haz clic en él, en la parte de arriba de la página.", "Si lo dejas vacío, Tomo usa lo que ya sabe por la lista."],
};
const DETALLE = [["detalle.titulo", "Título de la obra"], ["detalle.autor", "Autor"], ["detalle.descripcion", "Descripción"], ["detalle.portada", "Portada"], ["detalle.generos", "Géneros"]];
const vacio = () => ({
  paso: "lista", campo: "elemento",
  plugin: { nombre: "", url: "", idioma: "es", lista: { ruta: "", elemento: "", titulo: "", portada: "", enlace: "", siguiente: "" }, busqueda: { ruta: "" }, detalle: { titulo: "", autor: "", descripcion: "", portada: "", generos: "" }, capitulos: { elemento: "", titulo: "", enlace: "", fecha: "", formatoFecha: "yyyy-MM-dd", recientesPrimero: true, opciones: { elemento: "", enlace: "", nombre: "" } }, paginas: { imagen: "" } },
  paginas: { lista: { dir: "", html: "" }, capitulos: { dir: "", html: "" }, paginas: { dir: "", html: "" } },
});
const LLAVE = "taller-tomo";
let S = vacio(), otros = [], movil = "lista", docs = {}, cargaMarco = 0;
try { const g = JSON.parse(localStorage.getItem(LLAVE)); if (g?.plugin?.lista && g.paginas?.lista) { S = g; S.plugin.capitulos.opciones ??= vacio().plugin.capitulos.opciones; } } catch {}
function guardar() {
  try { localStorage.setItem(LLAVE, JSON.stringify(S)); }
  catch { try { localStorage.setItem(LLAVE, JSON.stringify({ ...S, paginas: vacio().paginas })); } catch {} }
}
let reloj;
function avisar(t) { $("aviso").textContent = t; clearTimeout(reloj); reloj = setTimeout(() => { $("aviso").textContent = ""; }, 4000); }

const docDe = (paso) => (docs[paso] ??= parsear(S.paginas[paso].html));
const dirDe = (paso) => S.paginas[paso].dir || S.plugin.url;
function resultado(paso) { return S.paginas[paso].html ? probar(paso, docDe(paso), dirDe(paso)) : null; }
function probar(paso, doc, dir) {
  try { return extraer(paso, { ...S.plugin, url: new URL(S.plugin.url).origin }, doc, dir); }
  catch (e) { return { items: [], fuera: 0, error: e.name === "SyntaxError" ? "Un selector no es válido." : "Escribe la dirección completa de la página." }; }
}
/** Objeto y clave donde vive un campo: «titulo», «detalle.autor» u «opciones.enlace». */
function lugar(campo) {
  const [a, b] = campo.split(".");
  return !b ? [S.plugin[S.paso], a] : a === "detalle" ? [S.plugin.detalle, b] : [S.plugin.capitulos.opciones, b];
}
const valor = (campo) => { const [o, k] = lugar(campo); return o[k] || ""; };
const poner = (campo, v) => { const [o, k] = lugar(campo); o[k] = v; };
let varios = null; // Casilla «varios enlaces»; null = según las reglas.
const conOpciones = () => varios ?? !!S.plugin.capitulos.opciones.elemento;

// --- Pasos ---
function pintarPasos() {
  $("pasos").replaceChildren(...[...PASOS, "final"].map((p, i) => el("button", {
    type: "button", textContent: `${i + 1}. ${NOMBRES[p]}`, className: p !== "final" && resultado(p)?.items.length ? "ok" : "",
    aria: p === S.paso ? { "aria-current": "step" } : {}, onclick: () => ir(p),
  })));
}
function ir(p) { varios = null; S.paso = p; S.campo = p === "paginas" ? "imagen" : "elemento"; otros = []; if (p !== "final") movil = p; guardar(); pintar(); }

// --- Panel de reglas ---
function entrada(texto, v, alCambiar, props = {}) {
  return el("label", { className: "c" }, texto, el("input", { type: "text", value: v, spellcheck: false, oninput: (e) => { alCambiar(e.target.value); refrescar(); }, ...props }));
}
function regla([campo, texto]) {
  const id = `r-${campo.replace(".", "-")}`;
  return el("div", { className: "regla" + (S.campo === campo ? " activa" : "") },
    el("label", { htmlFor: id, textContent: texto }),
    el("input", { type: "text", id, value: valor(campo), spellcheck: false, autocapitalize: "off", oninput: (e) => { poner(campo, e.target.value); refrescar(); } }),
    el("button", { type: "button", textContent: "Señalar", aria: { "aria-pressed": S.campo === campo, "aria-label": `Señalar: ${texto}` }, disabled: !S.paginas[S.paso].html, onclick: () => { S.campo = campo; otros = []; pintarPanel(); ayuda(); } }),
    S.campo === campo && explicar(campo));
}
function explicar(campo) {
  const [que, como, ojo] = AYUDA[campo.startsWith("detalle.") ? "detalle" : `${S.paso}.${campo}`];
  return el("div", { className: "explica" }, el("p", { textContent: que }), el("p", {}, el("strong", { textContent: "Cómo: " }), como), el("p", {}, el("strong", { textContent: "Ojo: " }), ojo));
}
function cambiarDir(v) {
  const origen = (d) => { try { return new URL(d).origin; } catch { return ""; } };
  const antes = origen(S.paginas[S.paso].dir), ahora = origen(v.trim());
  S.paginas[S.paso].dir = v.trim();
  // Se puede empezar por cualquier paso: la primera dirección escrita define la web.
  if (ahora && (!S.plugin.url || (!S.paginas.lista.dir && S.plugin.url === antes))) S.plugin.url = ahora;
  try {
    const u = new URL(v.trim());
    if (S.paso === "lista") { S.plugin.url = u.origin; S.plugin.lista.ruta = u.pathname + u.search; const r = $("ruta"); if (r) r.value = S.plugin.lista.ruta; }
  } catch {}
}
function pintarPanel() {
  const p = S.paso, P = S.plugin, partes = [];
  if (p === "final") {
    partes.push(el("h2", { textContent: "Datos del plugin" }),
      entrada("Nombre", P.nombre, (v) => { P.nombre = v; }, { id: "nombre", placeholder: "El que verás en Explorar" }),
      entrada("Dirección de la web", P.url, (v) => { P.url = v; }, { type: "url", id: "web", placeholder: "https://…" }),
      entrada("Idioma", P.idioma, (v) => { P.idioma = v.trim(); }),
      ...panelBusqueda());
  } else {
    const [que, donde, bien] = INTRO[p];
    partes.push(el("h2", { textContent: NOMBRES[p] }), el("p", { textContent: que }), el("p", { className: "muestra", textContent: { lista: "Esta página es una muestra: las reglas leerán todo el catálogo, no solo estas obras.", capitulos: "Esta obra es una muestra: las reglas servirán para todas las obras de la web.", paginas: "Este capítulo es una muestra: las reglas servirán para todos los capítulos." }[p] }), el("p", {}, el("strong", { textContent: "Qué página usar: " }), donde), el("p", {}, el("strong", { textContent: "Cómo saber si quedó bien: " }), bien), entrada("Dirección de esta página", S.paginas[p].dir, cambiarDir, { id: "dir", type: "url", placeholder: "https://…" }));
    if (p === "lista") partes.push(entrada("Ruta de la lista", P.lista.ruta, (v) => { P.lista.ruta = v.trim(); }, { id: "ruta", placeholder: "/obras?p={pagina}" }), el("p", { className: "nota", textContent: "Si la lista tiene varias páginas, cambia el número por {pagina}." }));
    CAMPOS[p].forEach((c) => { if (p === "capitulos" && c[0] === "enlace" && conOpciones()) return; partes.push(regla(c)); if (c[0] === S.campo) partes.push(chips()); });
    if (p === "capitulos") {
      partes.push(el("label", { className: "ch" }, el("input", { type: "checkbox", id: "varios", checked: conOpciones(), onchange: (e) => {
        varios = e.target.checked;
        if (!varios) P.capitulos.opciones = vacio().plugin.capitulos.opciones;
        S.campo = varios ? "opciones.elemento" : "enlace"; otros = [];
        pintarPanel(); ayuda(); refrescar();
      } }), "Cada capítulo tiene varios enlaces para leer"));
      if (conOpciones()) OPCIONES.forEach((c) => partes.push(regla(c), c[0] === S.campo && chips()));
      partes.push(el("label", { className: "ch" }, el("input", { type: "checkbox", id: "recientes", checked: P.capitulos.recientesPrimero !== false, onchange: (e) => { P.capitulos.recientesPrimero = e.target.checked; refrescar(); } }), "La web muestra primero el más reciente"),
        entrada("Formato de la fecha", P.capitulos.formatoFecha || "", (v) => { P.capitulos.formatoFecha = v.trim(); }, { placeholder: "yyyy-MM-dd" }),
        el("details", { open: S.campo.startsWith("detalle.") || DETALLE.some(([c]) => valor(c)) }, el("summary", { textContent: "Ficha de la obra (opcional)" }), DETALLE.flatMap((c) => [regla(c), c[0] === S.campo && chips()])));
    }
    partes.push(el("div", { className: "res", id: "resumen", aria: { role: "status" } }), p !== "lista" && el("button", { type: "button", id: "probar-otra", textContent: p === "capitulos" ? "Probar con otra obra" : "Probar con otro capítulo", onclick: abrirOtra }), el("button", { type: "button", className: "fuerte", textContent: p === "paginas" ? "Revisar y descargar" : `Seguir con ${NOMBRES[PASOS[PASOS.indexOf(p) + 1]].toLowerCase()}`, onclick: () => ir([...PASOS, "final"][PASOS.indexOf(p) + 1]) }));
  }
  $("panel").replaceChildren(...partes.filter(Boolean));
  pintarResumen();
}
function chips() {
  if (otros.length < 2) return null;
  return el("div", { className: "chips", aria: { role: "group", "aria-label": "Otras opciones" } }, otros.slice(0, 6).map((o) => el("button", { type: "button", textContent: `${o.s} (${o.n})`, aria: { "aria-pressed": valor(S.campo) === o.s }, onclick: () => aplicar(S.campo, o.s) })));
}
function pintarResumen() {
  const c = $("resumen"); if (!c) return;
  const r = resultado(S.paso), n = r?.items.length, que = { lista: ["obra", "obras"], capitulos: ["capítulo", "capítulos"], paginas: ["imagen", "imágenes"] }[S.paso];
  const caps = r?.capitulos;
  let t = !r ? "Carga la página para empezar." : r.error || (n ? caps && caps < n ? `Encontró ${caps} ${que[caps === 1 ? 0 : 1]} con ${n} enlaces en total.` : `Encontró ${n} ${que[n === 1 ? 0 : 1]}.` : "Aún no encuentra nada: señala un elemento en la página.");
  if (r?.fuera) t += ` Descartó ${r.fuera} por llevar a otro dominio.`;
  if (r?.siguiente != null) t += r.siguiente ? " Hay página siguiente." : " No hay página siguiente.";
  c.textContent = t;
}

// --- Probar las mismas reglas con otra página ---
const mia = (d) => { try { return new URL(d).origin === location.origin; } catch { return false; } };
function abrirOtra() {
  const obra = S.paso === "capitulos", hallados = resultado(obra ? "lista" : "capitulos")?.items || [];
  const usada = S.paginas[S.paso].dir;
  $("otra-titulo").textContent = obra ? "Probar con otra obra" : "Probar con otro capítulo";
  $("otra-lista").replaceChildren(el("option", { value: "", textContent: hallados.length ? "Elegir…" : "Carga antes el paso anterior o escribe la dirección" }),
    ...hallados.filter((o) => o.enlace !== usada).slice(0, 200).map((o) => el("option", { value: o.enlace, textContent: [o.titulo, o.version].filter(Boolean).join(" · ") })));
  $("otra-dir").value = ""; $("otra-html").value = ""; $("otra-res").hidden = true;
  cambiarOtra(); $("otra").showModal();
}
function cambiarOtra() {
  const d = $("otra-dir").value.trim(), a = $("otra-abrir");
  // El ejemplo está en esta misma web y se puede leer sin pegar nada.
  $("otra-pegar").hidden = mia(d); $("otra-res").hidden = true;
  if (/^https?:\/\//.test(d)) a.href = d; else a.removeAttribute("href");
}
async function probarOtra() {
  const dir = $("otra-dir").value.trim(), decir = (...h) => { $("otra-res").replaceChildren(...h); $("otra-res").hidden = false; };
  if (!/^https?:\/\/[^/]/.test(dir)) return decir("Escribe la dirección completa de la página.");
  let html = $("otra-html").value;
  if (mia(dir)) try { const r = await fetch(dir); if (!r.ok) throw 0; html = await r.text(); } catch { return decir("No se pudo cargar esa página."); }
  if (!/<[a-z]/i.test(html)) return decir("Pega el código fuente de esa página.");
  const r = probar(S.paso, parsear(html), dir), n = r.capitulos ?? r.items.length, que = S.paso === "capitulos" ? ["capítulo", "capítulos"] : ["imagen", "imágenes"];
  if (r.error) return decir(r.error);
  if (!n) return decir("Aquí las reglas no encuentran nada. Compara esta página con tu muestra: quizá señalaste algo que solo existe en ella.");
  decir(el("strong", { textContent: `Funciona: encontró ${n} ${que[n === 1 ? 0 : 1]}.` }),
    S.paso === "capitulos" ? el("ul", {}, r.items.slice(0, 5).map((o) => el("li", { textContent: [o.titulo, o.version].filter(Boolean).join(" · ") }))) : "");
}

// --- Búsqueda ---
function panelBusqueda() {
  const B = S.plugin.busqueda, estado = el("p", { className: "nota", id: "busca-estado", aria: { role: "status" } });
  const contar = () => { estado.textContent = B.ruta ? B.ruta.includes("{pagina}") ? "Tomo usará el buscador de la web y pedirá más páginas de resultados." : "Tomo usará el buscador de la web." : "Vacío: Tomo buscará por título en la lista que ya lee."; };
  const ruta = el("input", { type: "text", id: "busca-ruta", value: B.ruta, spellcheck: false, autocapitalize: "off", oninput: (e) => { B.ruta = e.target.value.trim(); contar(); refrescar(); } });
  const dir = el("input", { type: "url", id: "busca-dir", placeholder: "https://ejemplo.com/buscar?q=faro" }), palabra = el("input", { type: "text", id: "busca-palabra", placeholder: "faro" });
  const crear = () => {
    if (!dir.value.trim() || !palabra.value.trim()) return;
    const r = rutaDeBusqueda(dir.value, palabra.value, S.plugin.url);
    if (r.error) { estado.textContent = r.error; return; }
    B.ruta = ruta.value = r.ruta; contar(); refrescar();
  };
  dir.oninput = palabra.oninput = crear;
  contar();
  return [el("h2", { textContent: "Búsqueda (opcional)" }),
    el("ol", { className: "pasos-busca" }, ["Abre la web y busca una palabra, por ejemplo «faro».", "Copia la dirección de la página de resultados. Si hay varias páginas, entra en la 2 y copia esa.", "Pégala aquí y escribe la palabra que buscaste."].map((t) => el("li", { textContent: t }))),
    el("label", { className: "c" }, "Dirección de los resultados", dir),
    el("label", { className: "c" }, "Palabra que buscaste", palabra),
    el("label", { className: "c" }, "Ruta de búsqueda (se crea sola)", ruta), estado];
}
/** Paso y campo donde se corrige cada aviso. */
function arreglar(t) {
  const [paso, id] = /imágenes/.test(t) ? ["paginas", "r-imagen"] : /capítulo/.test(t) ? ["capitulos", "r-elemento"] : /ruta de la lista/.test(t) ? ["lista", "ruta"] : /obra/.test(t) ? ["lista", "r-elemento"] : /búsqueda/.test(t) ? ["final", "busca-dir"] : /nombre/.test(t) ? ["final", "nombre"] : /dirección de la web/.test(t) ? ["final", "web"] : [];
  return paso && el("button", { type: "button", textContent: "Ir al campo", aria: { "aria-label": `Ir al campo: ${t}` }, onclick: () => { if (S.paso !== paso) ir(paso); $(id)?.focus(); } });
}

// --- Página cargada ---
function segura(paso) {
  const d = parsear(S.paginas[paso].html), base = baseDe(d, dirDe(paso) || "https://sin-direccion.invalid/");
  d.querySelectorAll("script,iframe,frame,object,embed,base,meta[http-equiv],link:not([rel~=stylesheet])").forEach((x) => x.remove());
  d.querySelectorAll("*").forEach((x) => { for (const a of [...x.attributes]) if (/^on/i.test(a.name)) x.removeAttribute(a.name); });
  d.querySelectorAll("img[data-src]").forEach((i) => { i.src = i.getAttribute("data-src"); });
  d.head.prepend(
    el("meta", { httpEquiv: "Content-Security-Policy", content: "default-src 'none'; img-src http: https: data:; style-src http: https: 'unsafe-inline'; font-src http: https: data:" }),
    el("meta", { name: "referrer", content: "no-referrer" }), el("base", { href: base }));
  d.head.append(el("style", { textContent: "[data-tomo=bloque]{outline:2px dashed #0f8f88!important;outline-offset:2px}[data-tomo=campo]{outline:3px solid #ff6b4a!important;outline-offset:1px}[data-tomo-sobre]{outline:3px solid #ffb300!important;cursor:crosshair!important}*{cursor:crosshair!important}" }));
  return "<!doctype html>" + d.documentElement.outerHTML;
}
function pintarPagina() {
  const f = S.paso === "final";
  $("pagina").querySelector(".final")?.remove();
  const hay = !f && !!S.paginas[S.paso].html;
  $("cargar").hidden = f || hay; $("vista").hidden = !hay;
  if (f) return pintarFinal();
  if (!hay) { $("cargar-titulo").textContent = PAGINA[S.paso]; $("html").value = ""; return; }
  const turno = ++cargaMarco, marco = $("marco");
  const anterior = marco.contentDocument;
  marco.srcdoc = segura(S.paso);
  // Sin esperar a «load»: las imágenes y estilos de la web original pueden tardar o no llegar.
  const espera = setInterval(() => {
    const d = marco.contentDocument;
    if (turno !== cargaMarco) return clearInterval(espera);
    if (!d?.body || d === anterior || d.URL !== "about:srcdoc" || d.readyState === "loading") return;
    clearInterval(espera);
    prepararMarco(d);
  }, 50);
  ayuda();
}
/** Muestra las imágenes que la web deja ocultas hasta que su JavaScript, que aquí no corre, las carga. */
function destapar(d) {
  const v = d.defaultView; if (!v) return;
  const fijar = (x, k, val) => x.style.setProperty(k, val, "important");
  for (const img of d.querySelectorAll("img")) {
    if (v.getComputedStyle(img).display === "none") fijar(img, "display", "block");
    for (let x = img, i = 0; x && x !== d.body && i < 4; x = x.parentElement, i++) {
      const c = v.getComputedStyle(x);
      if (Number(c.opacity) < 0.1) { fijar(x, "transition", "none"); fijar(x, "animation", "none"); fijar(x, "opacity", "1"); }
      if (x === img && c.visibility === "hidden") fijar(x, "visibility", "visible");
    }
  }
}
function prepararMarco(d) {
  // Los estilos de la web pueden llegar tarde: se repite cuando terminan de cargar.
  if (S.paso === "paginas") { destapar(d); d.addEventListener("load", (e) => { if (e.target.localName === "link") destapar(d); }, true); d.defaultView.addEventListener("load", () => destapar(d)); }
  let sobre;
  d.addEventListener("mouseover", (e) => { sobre?.removeAttribute("data-tomo-sobre"); sobre = e.target; sobre.setAttribute("data-tomo-sobre", ""); });
  d.addEventListener("submit", (e) => e.preventDefault(), true);
  d.addEventListener("click", (e) => {
    e.preventDefault(); e.stopPropagation();
    const r = proponer(S.paso, S.campo, e.target, d, S.plugin);
    if (r.error) return avisar(r.error);
    otros = r.otros || [];
    aplicar(S.campo, r.regla, d);
  }, true);
  marcar();
}
function aplicar(campo, r, d = $("marco").contentDocument) {
  poner(campo, r);
  if (campo === "opciones.elemento") Object.assign(S.plugin.capitulos.opciones, adivinarOpcion(S.plugin.capitulos.elemento, r, d));
  if (campo === "elemento") varios = null;
  if (campo === "elemento") for (const [k, v] of Object.entries(adivinar(S.paso, r, d))) S.plugin[S.paso][k] = v;
  if (S.paso !== "paginas") movil = S.paso;
  pintarPanel(); refrescar();
}
function marcar() {
  const d = $("marco").contentDocument; if (!d?.body || S.paso === "final") return;
  d.querySelectorAll("[data-tomo]").forEach((x) => x.removeAttribute("data-tomo"));
  const poner1 = (n, raiz, s) => { try { raiz.querySelectorAll(s).forEach((x) => x.setAttribute("data-tomo", n)); } catch {} };
  const sel = (v) => v.replace(/@[^@]*$/, "").trim(), bloque = S.plugin[S.paso].elemento;
  if (bloque) poner1("bloque", d, bloque);
  const v = sel(valor(S.campo));
  if (S.campo.startsWith("opciones.") && bloque) {
    const op = S.plugin.capitulos.opciones.elemento;
    if (op) try { d.querySelectorAll(bloque).forEach((b) => b.querySelectorAll(op).forEach((o) => (v && S.campo !== "opciones.elemento" ? o.querySelector(v) || o : o).setAttribute("data-tomo", "campo"))); } catch {}
    return;
  }
  if (!v || S.campo === "elemento") return;
  if (S.campo.startsWith("detalle.") || S.campo === "siguiente" || S.paso === "paginas" || !bloque) poner1("campo", d, v);
  else try { d.querySelectorAll(bloque).forEach((b) => b.querySelector(v)?.setAttribute("data-tomo", "campo")); } catch {}
}
function ayuda() {
  const t = [...(CAMPOS[S.paso] || []), ...OPCIONES, ...DETALLE].find(([c]) => c === S.campo)?.[1];
  $("ayuda").textContent = S.campo === "elemento" ? S.paso === "lista" ? "Haz clic en el título de cualquier obra" : "Haz clic en el nombre de cualquier capítulo" : `Haz clic en: ${t?.replace(" (opcional)", "")}`;
  marcar();
}
function usar(html) {
  if (!/<[a-z]/i.test(html)) return avisar("Eso no parece el código de una página.");
  S.paginas[S.paso].html = html; delete docs[S.paso];
  guardar(); pintar();
  if (!S.paginas[S.paso].dir) avisar("Escribe también la dirección de esta página para resolver sus enlaces.");
}

// --- Final ---
function pintarFinal() {
  const faltan = validar(S.plugin), vacios = PASOS.filter((p) => { const r = resultado(p); return r && !r.items.length; });
  const caja = el("div", { className: "final" }, el("h2", { textContent: faltan.length ? "Falta poco" : "Tu plugin está listo" }));
  if (faltan.length) caja.append(el("div", { className: "res" }, el("ul", {}, faltan.map((t) => el("li", {}, t, " ", arreglar(t))))));
  else {
    const json = JSON.stringify(exportar(S.plugin), null, 2);
    if (vacios.length) caja.append(el("p", { className: "res", textContent: `Ojo: no encuentra nada en ${vacios.map((v) => NOMBRES[v].toLowerCase()).join(" ni en ")}.` }));
    caja.append(el("div", { className: "fila" },
      el("button", { type: "button", id: "descargar", className: "fuerte", textContent: "Descargar plugin", onclick: () => { const a = el("a", { href: URL.createObjectURL(new Blob([json], { type: "application/json" })), download: `${clave(S.plugin.nombre)}.json` }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); } }),
      el("button", { type: "button", textContent: "Copiar", onclick: async () => { try { await navigator.clipboard.writeText(json); avisar("Copiado. Pégalo en Tomo."); } catch { avisar("No se pudo copiar: selecciona el texto."); } } })),
      el("p", { textContent: "Antes de descargarlo, revisa en el celular simulado una obra, sus capítulos y sus páginas. Si puedes, carga en los pasos 2 y 3 otra obra distinta: si también funciona, las reglas son buenas." }), el("p", {}, "¿Aún no tienes la app? ", el("a", { href: "tomo.html", textContent: "Descarga Tomo" }), "."), el("p", { textContent: "En Tomo: Explorar → Plugins → Importar, y elige el archivo descargado. Si lo copiaste, usa Pegar reglas. Después toca Probar." }), el("pre", { id: "json", tabIndex: 0, textContent: json }));
  }
  $("pagina").append(caja);
}

// --- Celular ---
function imagen(src, clase) { const i = el("img", { src, alt: "", loading: "lazy", referrerPolicy: "no-referrer", className: clase || "" }); i.onerror = () => { if (clase) i.style.minHeight = "160px"; else i.remove(); }; return i; }
function pintarMovil() {
  const r = resultado(movil), volver = (a, t) => el("button", { type: "button", className: "volver", textContent: `‹ ${t}`, onclick: () => { movil = a; pintarMovil(); } });
  const nada = (t) => el("p", { className: "nota", textContent: t });
  let c;
  if (movil === "lista") c = [el("h3", { textContent: S.plugin.nombre || "Tu plugin" }), r?.items.length ? el("div", { className: "rejilla" }, r.items.slice(0, 60).map((o) => el("button", { type: "button", className: "obra", onclick: () => { movil = "capitulos"; pintarMovil(); } }, el("div", { className: "tapa" }, o.extra && imagen(o.extra)), o.titulo))) : nada("Aquí saldrán las obras.")];
  else if (movil === "capitulos") c = [volver("lista", "Obras"), el("h3", { textContent: r?.detalle?.titulo || "Una obra" }), r && nada("Muestra: en Tomo, cada obra abre sus propios capítulos."), ...["autor", "generos", "descripcion"].map((k) => r?.detalle?.[k] && nada(r.detalle[k])), ...(r?.items.length ? r.items.slice(0, 100).map((o) => el("button", { type: "button", className: "cap", onclick: () => { movil = "paginas"; pintarMovil(); } }, o.titulo, (o.extra || o.version) && el("small", { textContent: [o.extra, o.version].filter(Boolean).join(" · ") }))) : [nada("Aquí saldrán los capítulos.")])];
  else c = [volver("capitulos", "Capítulos"), ...(r?.items.length ? r.items.slice(0, 40).map((s) => imagen(s, "hoja")) : [nada("Aquí saldrán las páginas del capítulo.")])];
  $("movil").replaceChildren(...c.filter(Boolean));
}

function refrescar() { guardar(); pintarPasos(); pintarResumen(); pintarMovil(); if (S.paso === "final") { $("pagina").querySelector(".final")?.remove(); pintarFinal(); } else marcar(); }
function pintar() { pintarPasos(); pintarPanel(); pintarPagina(); pintarMovil(); }

// --- Acciones generales ---
const hayAlgo = () => PASOS.some((p) => S.paginas[p].html) || S.plugin.nombre || S.plugin.lista.elemento;
const seguro = () => !hayAlgo() || confirm("Se reemplazará lo que tienes ahora. ¿Continuar?");
$("usar").onclick = () => usar($("html").value);
$("html").addEventListener("paste", () => setTimeout(() => { if ($("html").value.length > 200) usar($("html").value); }));
$("archivo-html").onchange = async (e) => { const f = e.target.files[0]; e.target.value = ""; if (f) usar(await f.text()); };
$("cargar").ondragover = (e) => { e.preventDefault(); $("cargar").classList.add("encima"); };
$("cargar").ondragleave = () => $("cargar").classList.remove("encima");
$("cargar").ondrop = async (e) => { $("cargar").classList.remove("encima"); const f = e.dataTransfer.files[0]; if (f) { e.preventDefault(); usar(await f.text()); } };
$("cambiar").onclick = () => { S.paginas[S.paso].html = ""; delete docs[S.paso]; guardar(); pintar(); };
$("otra-lista").onchange = (e) => { $("otra-dir").value = e.target.value; $("otra-html").value = ""; cambiarOtra(); };
$("otra-dir").oninput = cambiarOtra;
$("otra-probar").onclick = probarOtra;
$("otra-cerrar").onclick = () => $("otra").close();
$("nuevo").onclick = () => { if (!seguro()) return; S = vacio(); docs = {}; ir("lista"); };
$("abrir").onclick = () => $("archivo-plugin").click();
$("archivo-plugin").onchange = async (e) => {
  const f = e.target.files[0]; e.target.value = ""; if (!f) return;
  try {
    let j = JSON.parse(await f.text());
    if (Array.isArray(j)) { if (j.length !== 1) return avisar("Ese archivo trae varios plugins. En Tomo, exporta solo el que quieres editar."); j = j[0]; }
    if (!j.lista || !j.capitulos || !j.paginas) throw 0;
    if (!seguro()) return;
    const n = vacio();
    for (const [k, v] of Object.entries(j)) if (k in n.plugin) n.plugin[k] = v && typeof v === "object" ? { ...n.plugin[k], ...v } : v;
    n.plugin.capitulos.opciones = { ...vacio().plugin.capitulos.opciones, ...j.capitulos.opciones };
    S = n; docs = {}; ir("lista"); avisar("Plugin abierto. Carga sus páginas para probarlo.");
  } catch { avisar("Ese archivo no es un plugin de Tomo."); }
};
$("ejemplo").onclick = async () => {
  if (!seguro()) return;
  try {
    const dir = (f) => new URL(`ejemplo/${f}`, location.href).href, n = vacio();
    const archivos = { lista: "obras.html", capitulos: "faro.html", paginas: "faro-1.html" };
    for (const p of PASOS) { const r = await fetch(dir(archivos[p])); if (!r.ok) throw 0; n.paginas[p] = { dir: dir(archivos[p]), html: await r.text() }; }
    const u = new URL(dir("obras.html"));
    n.plugin = { ...n.plugin, nombre: "Faro de Papel", url: u.origin, lista: { ruta: u.pathname, elemento: "article.obra", titulo: "h3", portada: "img@src", enlace: "a@href", siguiente: "" }, detalle: { ...n.plugin.detalle, titulo: "h1", descripcion: ".resumen" }, capitulos: { ...n.plugin.capitulos, elemento: "li.cap", titulo: "span.nombre", fecha: "time", recientesPrimero: false, opciones: { elemento: "a.opcion", enlace: "@href", nombre: "" } }, paginas: { imagen: ".lector img@src" } };
    S = n; docs = {}; ir("lista");
  } catch { avisar("No se pudo cargar el ejemplo."); }
};
// En iPhone y iPad el APK no sirve.
if (/iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)) $("apk").hidden = true;
pintar();
