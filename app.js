import { PASOS, parsear, baseDe, extraer, proponer, adivinar, validar, exportar, clave } from "./nucleo.js";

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
const DETALLE = [["detalle.titulo", "Título de la obra"], ["detalle.autor", "Autor"], ["detalle.descripcion", "Descripción"], ["detalle.portada", "Portada"], ["detalle.generos", "Géneros"]];
const vacio = () => ({
  paso: "lista", campo: "elemento",
  plugin: { nombre: "", url: "", idioma: "es", lista: { ruta: "", elemento: "", titulo: "", portada: "", enlace: "", siguiente: "" }, busqueda: { ruta: "" }, detalle: { titulo: "", autor: "", descripcion: "", portada: "", generos: "" }, capitulos: { elemento: "", titulo: "", enlace: "", fecha: "", formatoFecha: "yyyy-MM-dd", recientesPrimero: true }, paginas: { imagen: "" } },
  paginas: { lista: { dir: "", html: "" }, capitulos: { dir: "", html: "" }, paginas: { dir: "", html: "" } },
});
const LLAVE = "taller-tomo";
let S = vacio(), otros = [], movil = "lista", docs = {}, cargaMarco = 0;
try { const g = JSON.parse(localStorage.getItem(LLAVE)); if (g?.plugin?.lista && g.paginas?.lista) S = g; } catch {}
function guardar() {
  try { localStorage.setItem(LLAVE, JSON.stringify(S)); }
  catch { try { localStorage.setItem(LLAVE, JSON.stringify({ ...S, paginas: vacio().paginas })); } catch {} }
}
let reloj;
function avisar(t) { $("aviso").textContent = t; clearTimeout(reloj); reloj = setTimeout(() => { $("aviso").textContent = ""; }, 4000); }

const docDe = (paso) => (docs[paso] ??= parsear(S.paginas[paso].html));
const dirDe = (paso) => S.paginas[paso].dir || S.plugin.url;
function resultado(paso) {
  if (!S.paginas[paso].html) return null;
  try { return extraer(paso, { ...S.plugin, url: new URL(S.plugin.url).origin }, docDe(paso), dirDe(paso)); }
  catch (e) { return { items: [], fuera: 0, error: e.name === "SyntaxError" ? "Un selector no es válido." : "Escribe la dirección completa de la página." }; }
}
const valor = (campo, paso = S.paso) => (campo.startsWith("detalle.") ? S.plugin.detalle[campo.slice(8)] : S.plugin[paso][campo]) || "";
function poner(campo, v) { if (campo.startsWith("detalle.")) S.plugin.detalle[campo.slice(8)] = v; else S.plugin[S.paso][campo] = v; }

// --- Pasos ---
function pintarPasos() {
  $("pasos").replaceChildren(...[...PASOS, "final"].map((p, i) => el("button", {
    type: "button", textContent: `${i + 1}. ${NOMBRES[p]}`, className: p !== "final" && resultado(p)?.items.length ? "ok" : "",
    aria: p === S.paso ? { "aria-current": "step" } : {}, onclick: () => ir(p),
  })));
}
function ir(p) { S.paso = p; S.campo = p === "paginas" ? "imagen" : "elemento"; otros = []; if (p !== "final") movil = p; guardar(); pintar(); }

// --- Panel de reglas ---
function entrada(texto, v, alCambiar, props = {}) {
  return el("label", { className: "c" }, texto, el("input", { type: "text", value: v, spellcheck: false, oninput: (e) => { alCambiar(e.target.value); refrescar(); }, ...props }));
}
function regla([campo, texto]) {
  const id = `r-${campo.replace(".", "-")}`;
  return el("div", { className: "regla" + (S.campo === campo ? " activa" : "") },
    el("label", { htmlFor: id, textContent: texto }),
    el("input", { type: "text", id, value: valor(campo), spellcheck: false, autocapitalize: "off", oninput: (e) => { poner(campo, e.target.value); refrescar(); } }),
    el("button", { type: "button", textContent: "Señalar", aria: { "aria-pressed": S.campo === campo, "aria-label": `Señalar: ${texto}` }, disabled: !S.paginas[S.paso].html, onclick: () => { S.campo = campo; otros = []; pintarPanel(); ayuda(); } }));
}
function cambiarDir(v) {
  S.paginas[S.paso].dir = v.trim();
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
      entrada("Dirección de la web", P.url, (v) => { P.url = v; }, { type: "url", placeholder: "https://…" }),
      entrada("Idioma", P.idioma, (v) => { P.idioma = v.trim(); }),
      entrada("Búsqueda (opcional)", P.busqueda.ruta, (v) => { P.busqueda.ruta = v.trim(); }, { placeholder: "/buscar?q={texto}" }),
      el("p", { className: "nota", textContent: "Sin búsqueda, Tomo filtra la lista por título." }));
  } else {
    partes.push(el("h2", { textContent: NOMBRES[p] }), entrada("Dirección de esta página", S.paginas[p].dir, cambiarDir, { id: "dir", type: "url", placeholder: "https://…" }));
    if (p === "lista") partes.push(entrada("Ruta de la lista", P.lista.ruta, (v) => { P.lista.ruta = v.trim(); }, { id: "ruta", placeholder: "/obras?p={pagina}" }), el("p", { className: "nota", textContent: "Si la lista tiene varias páginas, cambia el número por {pagina}." }));
    CAMPOS[p].forEach((c, i) => { partes.push(regla(c)); if (c[0] === S.campo) partes.push(chips()); });
    if (p === "capitulos") {
      partes.push(el("label", { className: "ch" }, el("input", { type: "checkbox", id: "recientes", checked: P.capitulos.recientesPrimero !== false, onchange: (e) => { P.capitulos.recientesPrimero = e.target.checked; refrescar(); } }), "La web muestra primero el más reciente"),
        entrada("Formato de la fecha", P.capitulos.formatoFecha || "", (v) => { P.capitulos.formatoFecha = v.trim(); }, { placeholder: "yyyy-MM-dd" }),
        el("details", { open: S.campo.startsWith("detalle.") || DETALLE.some(([c]) => valor(c)) }, el("summary", { textContent: "Ficha de la obra (opcional)" }), DETALLE.flatMap((c) => [regla(c), c[0] === S.campo && chips()])));
    }
    partes.push(el("div", { className: "res", id: "resumen", aria: { role: "status" } }), el("button", { type: "button", className: "fuerte", textContent: p === "paginas" ? "Revisar y descargar" : `Seguir con ${NOMBRES[PASOS[PASOS.indexOf(p) + 1]].toLowerCase()}`, onclick: () => ir([...PASOS, "final"][PASOS.indexOf(p) + 1]) }));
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
  let t = !r ? "Carga la página para empezar." : r.error || (n ? `Encontró ${n} ${que[n === 1 ? 0 : 1]}.` : "Aún no encuentra nada: señala un elemento en la página.");
  if (r?.fuera) t += ` Descartó ${r.fuera} por llevar a otro dominio.`;
  if (r?.siguiente != null) t += r.siguiente ? " Hay página siguiente." : " No hay página siguiente.";
  c.textContent = t;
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
function prepararMarco(d) {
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
  if (!v || S.campo === "elemento") return;
  if (S.campo.startsWith("detalle.") || S.campo === "siguiente" || S.paso === "paginas" || !bloque) poner1("campo", d, v);
  else try { d.querySelectorAll(bloque).forEach((b) => b.querySelector(v)?.setAttribute("data-tomo", "campo")); } catch {}
}
function ayuda() {
  const t = [...(CAMPOS[S.paso] || []), ...DETALLE].find(([c]) => c === S.campo)?.[1];
  $("ayuda").textContent = S.campo === "elemento" ? "Haz clic en el título de cualquiera de ellos" : `Haz clic en: ${t?.replace(" (opcional)", "")}`;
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
  if (faltan.length) caja.append(el("div", { className: "res" }, el("ul", {}, faltan.map((t) => el("li", { textContent: t })))));
  else {
    const json = JSON.stringify(exportar(S.plugin), null, 2);
    if (vacios.length) caja.append(el("p", { className: "res", textContent: `Ojo: no encuentra nada en ${vacios.map((v) => NOMBRES[v].toLowerCase()).join(" ni en ")}.` }));
    caja.append(el("div", { className: "fila" },
      el("button", { type: "button", id: "descargar", className: "fuerte", textContent: "Descargar plugin", onclick: () => { const a = el("a", { href: URL.createObjectURL(new Blob([json], { type: "application/json" })), download: `${clave(S.plugin.nombre)}.json` }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); } }),
      el("button", { type: "button", textContent: "Copiar", onclick: async () => { try { await navigator.clipboard.writeText(json); avisar("Copiado. Pégalo en Tomo."); } catch { avisar("No se pudo copiar: selecciona el texto."); } } })),
      el("p", { textContent: "En Tomo: Más → Ajustes → Explorar → Plugins → Importar, y elige el archivo descargado. Si lo copiaste, usa Agregar y pégalo. Después toca Probar." }), el("pre", { id: "json", tabIndex: 0, textContent: json }));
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
  else if (movil === "capitulos") c = [volver("lista", "Obras"), el("h3", { textContent: r?.detalle?.titulo || "Una obra" }), ...["autor", "generos", "descripcion"].map((k) => r?.detalle?.[k] && nada(r.detalle[k])), ...(r?.items.length ? r.items.slice(0, 100).map((o) => el("button", { type: "button", className: "cap", onclick: () => { movil = "paginas"; pintarMovil(); } }, o.titulo, o.extra && el("small", { textContent: o.extra }))) : [nada("Aquí saldrán los capítulos.")])];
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
    n.plugin = { ...n.plugin, nombre: "Faro de Papel", url: u.origin, lista: { ruta: u.pathname, elemento: "article.obra", titulo: "h3", portada: "img@src", enlace: "a@href", siguiente: "" }, detalle: { ...n.plugin.detalle, titulo: "h1", descripcion: ".resumen" }, capitulos: { ...n.plugin.capitulos, elemento: "li.cap", titulo: "a", enlace: "a@href", fecha: "time", recientesPrimero: false }, paginas: { imagen: ".lector img@src" } };
    S = n; docs = {}; ir("lista");
  } catch { avisar("No se pudo cargar el ejemplo."); }
};
pintar();
