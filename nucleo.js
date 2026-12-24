// Lee HTML con las reglas de un plugin, igual que PluginParser.kt en Tomo, y propone selectores.
export const PASOS = ["lista", "capitulos", "paginas"];
export const parsear = (html) => new DOMParser().parseFromString(html || "", "text/html");
export const baseDe = (doc, dir) => { const b = doc.querySelector("base[href]")?.getAttribute("href"); try { return new URL(b || dir, dir).href; } catch { return dir; } };

function absoluta(valor, base) {
  try { const u = new URL(valor.trim(), base); return /^https?:$/.test(u.protocol) ? u.href : null; } catch { return null; }
}
const partir = (regla) => { const i = regla.lastIndexOf("@"); return i < 0 ? [regla.trim(), null] : [regla.slice(0, i).trim(), regla.slice(i + 1).trim()]; };

export function leer(el, regla, base) {
  const [sel, atr] = partir(regla || "");
  return (sel ? [...el.querySelectorAll(sel)] : [el]).map((e) => {
    if (!atr) return e.textContent.replace(/\s+/g, " ").trim();
    const v = e.getAttribute(atr) || "";
    if (atr === "style") { const m = /url\(\s*['"]?([^'")]+)/.exec(v); return m && absoluta(m[1], base); }
    return ["href", "src", "data-src"].includes(atr) ? v.trim() && absoluta(v, base) : v.trim();
  }).filter(Boolean);
}

/** Un grupo por capítulo, con todos sus enlaces; Tomo muestra cada uno como una versión. */
function capitulosDe(doc, r, base, url) {
  const host = new URL(url).host, o = r.opciones?.elemento ? r.opciones : null, vistos = new Set();
  let fuera = 0;
  const grupos = [];
  if (r.elemento && (o ? o.enlace : r.enlace)) for (const e of doc.querySelectorAll(r.elemento)) {
    const titulo = leer(e, r.titulo, base)[0];
    if (!titulo) continue;
    const extra = r.fecha ? leer(e, r.fecha, base)[0] : undefined;
    const enlaces = o ? [...e.querySelectorAll(o.elemento)].map((x, i) => ({ enlace: leer(x, o.enlace, base)[0], version: leer(x, o.nombre, base)[0] || `Opción ${i + 1}` })) : [{ enlace: leer(e, r.enlace, base)[0] }];
    const g = enlaces.filter(({ enlace }) => {
      if (!enlace) return false;
      const u = new URL(enlace);
      if (u.host !== host) { fuera++; return false; }
      if (vistos.has(u.pathname + u.search)) return false;
      return vistos.add(u.pathname + u.search);
    }).map((x) => ({ titulo, extra, ...x }));
    if (g.length) grupos.push(g);
  }
  if (r.recientesPrimero === false) grupos.reverse();
  return { items: grupos.flat(), capitulos: grupos.length, fuera };
}

function filas(doc, r, extra, base, url) {
  const host = new URL(url).host, vistos = new Set();
  let fuera = 0;
  const items = [];
  if (r.elemento && r.enlace) for (const e of doc.querySelectorAll(r.elemento)) {
    const enlace = leer(e, r.enlace, base)[0], titulo = leer(e, r.titulo, base)[0];
    if (!enlace || !titulo) continue;
    if (new URL(enlace).host !== host) { fuera++; continue; }
    const clave = new URL(enlace).pathname + new URL(enlace).search;
    if (vistos.has(clave)) continue;
    vistos.add(clave);
    items.push({ titulo, enlace, extra: extra ? leer(e, extra, base)[0] : undefined });
  }
  return { items, fuera };
}

export function extraer(paso, plugin, doc, dir) {
  const base = baseDe(doc, dir), r = plugin[paso];
  if (paso === "paginas") return { items: r.imagen ? [...new Set(leer(doc.documentElement, r.imagen, base))] : [], fuera: 0 };
  const res = paso === "lista" ? filas(doc, r, r.portada, base, plugin.url) : capitulosDe(doc, r, base, plugin.url);
  if (paso === "lista") res.siguiente = r.siguiente ? !!doc.querySelector(r.siguiente) : null;
  else {
    res.detalle = Object.fromEntries(Object.entries(plugin.detalle || {}).filter(([, v]) => v)
      .map(([k, v]) => [k, k === "generos" ? leer(doc.documentElement, v, base).join(", ") : leer(doc.documentElement, v, base)[0]]));
  }
  return res;
}

// --- Propuesta de selectores ---
const clases = (e) => [...e.classList].filter((c) => /^[A-Za-z][\w-]*$/.test(c) && !/\d{3,}|^(css|sc|jsx)-|(?=.*\d)(?=.*[a-z])^[a-z0-9]{5,8}$/i.test(c));
const nombre = (e) => e.localName;
const contar = (raiz, s) => { try { return raiz.querySelectorAll(s).length; } catch { return 0; } };
const firmas = (e) => [...clases(e).map((c) => `${nombre(e)}.${c}`), nombre(e)];

/** Selector corto que, dentro de [raiz], encuentra [e] en primer lugar. */
function corto(e, raiz) {
  const propios = [...(e.id && /^[A-Za-z][\w-]*$/.test(e.id) && raiz.nodeType === 9 ? [`#${e.id}`] : []), ...firmas(e).reverse()];
  const sirve = (s) => raiz.querySelector(s) === e;
  const mejor = (l) => l.filter(sirve).sort((a, b) => contar(raiz, a) - contar(raiz, b))[0];
  const directo = mejor(propios);
  if (directo) return directo;
  for (let p = e.parentElement; p && p !== raiz && p.localName !== "body"; p = p.parentElement) {
    const s = mejor(firmas(p).flatMap((a) => propios.map((b) => `${a} ${b}`)));
    if (s) return s;
  }
  return firmas(e)[0];
}

/** Bloques que se repiten alrededor de [e], del más pequeño al más grande. */
export function bloques(e, doc) {
  const res = [];
  let lista = false;
  for (let x = e; x && x !== doc && x.localName !== "body" && x.localName !== "html"; x = x.parentElement) {
    if (!x.matches("a[href]") && !x.querySelector("a[href]")) continue;
    let s = firmas(x).sort((a, b) => contar(doc, b) - contar(doc, a)).find((f) => f.includes(".") && contar(doc, f) > 1);
    if (!s) {
      const p = x.parentElement, firma = p && (p.id && /^[A-Za-z][\w-]*$/.test(p.id) ? `#${p.id}` : clases(p)[0] && `.${clases(p)[0]}`);
      if (firma) s = `${firma} > ${nombre(x)}`;
    }
    const n = s ? contar(doc, s) : 0;
    // Si ya abarca varios de los bloques pequeños con enlaces distintos, es la lista y no un elemento.
    if (res.length) {
      const dentro = [...x.querySelectorAll(res[0].s)].map((b) => (b.matches("a[href]") ? b : b.querySelector("a[href]"))?.getAttribute("href"));
      if (new Set(dentro).size > 1) lista = true;
    }
    if (n > 1 && !res.some((r) => r.s === s)) res.push({ s, n, lista });
  }
  return res;
}
export function mejorBloque(lista) {
  // El más grande que se repite tanto como el más pequeño: envuelve la obra entera.
  const n = lista[0]?.n;
  return lista.filter((b) => !b.lista && b.n >= n * 0.9).at(-1)?.s;
}

const atrImagen = (i) => (i.getAttribute("data-src") ? "data-src" : "src");
/** Regla para el campo a partir del elemento pulsado, o null con el motivo. */
export function proponer(paso, campo, e, doc, plugin) {
  if (campo === "elemento") { const b = bloques(e, doc), s = mejorBloque(b); return s ? { regla: s, otros: b } : { error: "Eso no se repite en la página. Pulsa el título o la portada de una obra o capítulo." }; }
  if (paso === "paginas") {
    const img = e.matches("img") ? e : e.querySelector("img");
    if (!img) return { error: "Pulsa una de las imágenes del capítulo." };
    const op = [];
    for (let p = img.parentElement; p && p.localName !== "body"; p = p.parentElement) {
      const f = p.id && /^[A-Za-z][\w-]*$/.test(p.id) ? `#${p.id}` : clases(p)[0] && `.${clases(p)[0]}`;
      if (f) op.push({ s: `${f} img`, n: contar(doc, `${f} img`) });
    }
    clases(img).forEach((c) => op.unshift({ s: `img.${c}`, n: contar(doc, `img.${c}`) }));
    const s = (op.find((o) => o.n > 1) || op[0])?.s || "img", at = atrImagen(img);
    return { regla: `${s}@${at}`, otros: op.filter((o, i) => op.findIndex((x) => x.s === o.s) === i).map((o) => ({ s: `${o.s}@${at}`, n: o.n })) };
  }
  let raiz = doc;
  if (campo.startsWith("opciones.")) {
    const r = plugin.capitulos, cap = r.elemento && e.closest(r.elemento);
    if (!cap) return { error: "Pulsa dentro de uno de los capítulos marcados." };
    if (campo === "opciones.elemento") {
      const b = bloques(e, cap), s = mejorBloque(b);
      return s ? { regla: s, otros: b } : { error: "Busca un capítulo que tenga varios enlaces y pulsa uno de ellos." };
    }
    raiz = r.opciones?.elemento && e.closest(r.opciones.elemento);
    if (!raiz) return { error: "Primero señala cada enlace del capítulo." };
  }
  const detalle = campo.startsWith("detalle.");
  if (raiz === doc && !detalle && campo !== "siguiente") {
    const sel = plugin[paso].elemento;
    if (!sel) return { error: "Primero señala el bloque completo." };
    raiz = e.closest(sel);
    if (!raiz) return { error: "Pulsa dentro de uno de los bloques marcados." };
  }
  const tipo = campo.split(".").at(-1);
  const ruta = (x) => (x === raiz ? "" : corto(x, raiz));
  if (tipo === "enlace" || tipo === "siguiente") {
    const a = e.closest("a[href]") || e.querySelector("a[href]");
    if (!a || (raiz !== doc && !raiz.contains(a))) return { error: "Ahí no hay un enlace." };
    if (tipo === "siguiente") return { regla: a.getAttribute("rel") === "next" ? "a[rel=next]" : corto(a, doc) };
    return { regla: `${ruta(a)}@href` };
  }
  if (tipo === "portada") {
    const img = e.matches("img") ? e : e.querySelector("img");
    if (img) return { regla: `${ruta(img)}@${atrImagen(img)}` };
    const fondo = e.closest("[style*='url(']");
    if (fondo && (raiz === doc || raiz.contains(fondo))) return { regla: `${ruta(fondo)}@style` };
    return { error: "Ahí no hay una imagen." };
  }
  if (!e.textContent.trim()) return { error: "Ahí no hay texto." };
  return { regla: ruta(e) };
}

/** Nombre y dirección de cada opción, según el primer capítulo que tenga varias. */
export function adivinarOpcion(selCap, selOp, doc) {
  const o = [...doc.querySelectorAll(selCap)].map((c) => c.querySelector(selOp)).find(Boolean);
  if (!o) return {};
  const a = o.matches("a[href]") ? o : o.querySelector("a[href]");
  const n = o === a ? o : [...o.querySelectorAll("[class*=nombre],[class*=name],span,b,strong,a")].find((x) => x.textContent.trim()) || o;
  return { enlace: a ? `${a === o ? "" : corto(a, o)}@href` : "", nombre: n === o ? "" : corto(n, o) };
}
/** Bloque de enlaces repetido dentro de un capítulo, si lo hay. */
function buscarOpciones(sel, doc) {
  for (const c of doc.querySelectorAll(sel)) {
    const as = [...c.querySelectorAll("a[href]")];
    if (new Set(as.map((a) => a.getAttribute("href"))).size < 2) continue;
    const s = mejorBloque(bloques(as.at(-1), c));
    if (s) return { elemento: s, ...adivinarOpcion(sel, s, doc) };
  }
  return null;
}

/** Rellena título, portada, enlace y fecha según el primer bloque. */
export function adivinar(paso, sel, doc) {
  const b = doc.querySelector(sel), r = {};
  if (!b) return r;
  const a = b.matches("a[href]") ? b : b.querySelector("a[href]");
  const t = [...b.querySelectorAll("h1,h2,h3,h4,h5,h6,[class*=tit],[class*=nombre],[class*=name],figcaption a,a")].find((x) => x.textContent.trim());
  if (a) r.enlace = `${a === b ? "" : corto(a, b)}@href`;
  r.titulo = t ? corto(t, b) : "";
  if (paso === "lista") {
    const i = b.querySelector("img"), f = b.matches("[style*='url(']") ? b : b.querySelector("[style*='url(']");
    r.portada = i ? `${corto(i, b)}@${atrImagen(i)}` : f ? `${f === b ? "" : corto(f, b)}@style` : "";
  } else {
    const f = b.querySelector("time,[class*=date],[class*=fecha]");
    r.fecha = f ? corto(f, b) : "";
    r.opciones = buscarOpciones(sel, doc) || { elemento: "", enlace: "", nombre: "" };
    if (r.opciones.elemento) r.enlace = "";
    // Orden de la web, según el último número de los títulos («Capítulo 12»).
    const todos = [...doc.querySelectorAll(sel)], num = (x) => Number(leer(x, r.titulo, "https://x/")[0]?.match(/\d+(?:\.\d+)?/g)?.at(-1) ?? NaN);
    const uno = num(todos[0]), ultimo = num(todos.at(-1));
    if (uno !== ultimo && !Number.isNaN(uno + ultimo)) r.recientesPrimero = uno > ultimo;
  }
  return r;
}

// --- Búsqueda ---
/** Convierte la dirección de unos resultados en ruta: la palabra pasa a {texto} y el número de página a {pagina}. */
export function rutaDeBusqueda(dir, palabra, url) {
  let u; try { u = new URL(dir.trim()); } catch { return { error: "Pega la dirección completa, empezando por https://." }; }
  const plano = (t) => { try { t = decodeURIComponent(t.replace(/\+/g, " ")); } catch {} return t.trim().toLowerCase(); };
  const buscada = plano(encodeURIComponent(palabra));
  if (!buscada) return { error: "Escribe la palabra que buscaste." };
  try { if (new URL(url).host !== u.host) return { error: "Esa dirección es de otra web." }; } catch {}
  const esPagina = /^(page|pagina|página|pag|paged|p|pg)$/i;
  const partes = u.pathname.split("/");
  const camino = partes.map((x, i) => (x && plano(x) === buscada ? "{texto}" : /^\d+$/.test(x) && esPagina.test(plano(partes[i - 1] || "")) ? "{pagina}" : x)).join("/");
  const consulta = u.search.slice(1).split("&").filter(Boolean).map((x) => {
    const i = x.indexOf("="), k = i < 0 ? x : x.slice(0, i), v = i < 0 ? "" : x.slice(i + 1);
    if (v && plano(v) === buscada) return `${k}={texto}`;
    return /^\d+$/.test(v) && esPagina.test(plano(k)) ? `${k}={pagina}` : x;
  }).join("&");
  const ruta = camino + (consulta && `?${consulta}`);
  return ruta.includes("{texto}") ? { ruta } : { error: `No veo «${palabra.trim()}» en esa dirección. Si no cambia al buscar, Tomo no puede usar ese buscador: deja la búsqueda vacía.` };
}

// --- Validar y exportar ---
export const clave = (n) => (n || "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "");
export function validar(p) {
  const f = [], req = (v, t) => { if (!v?.trim()) f.push(t); };
  if (!clave(p.nombre)) f.push("Ponle un nombre.");
  let u; try { u = new URL(p.url); } catch {}
  if (!u || !/^https?:$/.test(u.protocol)) f.push("La dirección de la web debe empezar por https://.");
  if (!p.lista.ruta?.startsWith("/")) f.push("La ruta de la lista debe empezar por /.");
  if (p.busqueda?.ruta && !(p.busqueda.ruta.startsWith("/") && p.busqueda.ruta.includes("{texto}"))) f.push("La ruta de búsqueda no sirve: créala con la dirección de unos resultados, o déjala vacía.");
  req(p.lista.elemento, "Falta señalar cada obra."); req(p.lista.enlace, "Falta el enlace de cada obra.");
  req(p.capitulos.elemento, "Falta señalar cada capítulo."); const o = p.capitulos.opciones;
  req(o?.elemento ? o.enlace : p.capitulos.enlace, "Falta el enlace de cada capítulo.");
  req(p.paginas.imagen, "Faltan las imágenes del capítulo.");
  const reglas = [...Object.entries(p.lista).filter(([k]) => k !== "ruta"), ...Object.entries(p.capitulos).filter(([k]) => !["formatoFecha", "recientesPrimero", "opciones"].includes(k)), ...Object.entries(o || {}), ...Object.entries(p.paginas), ...Object.entries(p.detalle || {})];
  for (const [, v] of reglas) { const s = partir(v || "")[0]; if (s) try { document.createDocumentFragment().querySelector(s); } catch { f.push(`El selector «${s}» no es válido.`); } }
  return f;
}
export function exportar(p) {
  const limpio = (o) => Object.fromEntries(Object.entries(o || {}).filter(([k, v]) => v !== "" && v != null || k === "titulo" && o.elemento));
  const r = { nombre: p.nombre.trim(), url: new URL(p.url).origin, idioma: p.idioma || "es", lista: limpio(p.lista) };
  if (p.busqueda?.ruta) r.busqueda = { ruta: p.busqueda.ruta };
  const d = limpio(p.detalle);
  if (Object.keys(d).length) r.detalle = d;
  const capitulos = limpio({ ...p.capitulos, opciones: null }), o = p.capitulos.opciones;
  if (o?.elemento) { delete capitulos.enlace; capitulos.opciones = { elemento: o.elemento, enlace: o.enlace, nombre: o.nombre || "" }; }
  return { ...r, capitulos, paginas: { imagen: p.paginas.imagen } };
}
