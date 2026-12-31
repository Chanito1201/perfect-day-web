// Catálogo, ficha de cada perfume y pedido.
const $ = (s, base = document) => base.querySelector(s);
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const dinero = (n) => `${CONFIG.moneda} ${n.toLocaleString("en-US")}`;
const buscar = (id) => PRODUCTOS.find((p) => p.id === id);
const enMarco = window !== window.top; // Dentro de otra página no se puede compartir el enlace.
const conMovimiento = () => !matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ---------- WhatsApp ---------- */
// Acepta el número escrito con espacios, guiones o "+". Con 8 dígitos agrega el código de Honduras.
const telefono = (() => {
  const n = CONFIG.whatsapp.replace(/\D/g, "");
  return n.length === 8 ? `504${n}` : n;
})();
const paginaDe = (p) => `${CONFIG.sitio}perfume/${p.id}/`; // Esta dirección muestra foto y precio en WhatsApp.
const enlaceWhatsapp = (texto) => `https://wa.me/${telefono}?text=${encodeURIComponent(texto)}`;

/* ---------- Pedido: se guarda en el navegador para no perderlo al recargar ---------- */
let pedido = {};
try { pedido = JSON.parse(localStorage.getItem("pedido")) || {}; } catch (e) {}
for (const id in pedido) if (!buscar(id)?.disponible || !(pedido[id] > 0)) delete pedido[id];

const unidades = () => Object.values(pedido).reduce((s, n) => s + n, 0);
const total = () => Object.entries(pedido).reduce((s, [id, n]) => s + buscar(id).precio * n, 0);

function cambiar(id, delta) {
  const antes = pedido[id] || 0;
  pedido[id] = antes + delta;
  if (pedido[id] <= 0) delete pedido[id];
  try { localStorage.setItem("pedido", JSON.stringify(pedido)); } catch (e) {}
  if (!antes) medirPerfumes("add_to_cart", [[buscar(id), 1]]);
  if (!antes) avisar(`${buscar(id).nombre} se agregó a tu pedido`);
  $("#despues").hidden = true;
  pintarPedido();
}

let relojAviso;
function avisar(texto) {
  const f = $("#flotante");
  // Un diálogo abierto tapa todo lo demás: el aviso tiene que ir dentro de él.
  (document.querySelector("dialog[open]") || document.body).append(f);
  f.textContent = texto;
  f.classList.add("visible");
  clearTimeout(relojAviso);
  relojAviso = setTimeout(() => f.classList.remove("visible"), 2200);
}

/* ---------- Piezas ---------- */
const foto = (p, extra = 'loading="lazy"') =>
  `<img src="${p.foto}" alt="${esc(`Perfume ${p.marca} ${p.nombre}`)}" width="800" height="800" ${extra}>`;

// Botón "Agregar" que se convierte en − 1 + cuando el perfume ya está en el pedido.
function control(p, texto = "Agregar") {
  if (!p.disponible) return `<a class="btn btn-borde" target="_blank" rel="noopener" data-whatsapp="Hola, Perfect Day. ¿Cuándo vuelve ${esc(`${p.marca} ${p.nombre}`)}?">Agotado · Preguntar</a>`;
  const n = pedido[p.id];
  if (!n) return `<button class="btn" data-mas="${p.id}" aria-label="Agregar ${esc(p.nombre)} al pedido">${texto}</button>`;
  return `<div class="cantidad" role="group" aria-label="Cantidad de ${esc(p.nombre)}">
    <button data-menos="${p.id}" aria-label="Quitar uno">−</button><b aria-live="polite">${n}</b>
    <button data-mas="${p.id}" aria-label="Agregar uno más">+</button></div>`;
}
const hueco = (p, texto) => `<div class="control" data-control="${p.id}" data-texto="${texto || "Agregar"}">${control(p, texto)}</div>`;

const tarjeta = (p) => `
  <article class="tarjeta" style="view-transition-name:p-${p.id}">
    <a class="tarjeta-enlace" href="#perfume-${p.id}">
      ${foto(p)}
      <span class="marca-perfume">${esc(p.marca)}</span>
      <h3>${esc(p.nombre)}</h3>
      <span class="familia">${esc(p.familia)} · ${p.ml}&nbsp;ml</span>
      <span class="precio">${dinero(p.precio)}</span>
    </a>
    ${hueco(p)}
  </article>`;

/* ---------- Portada ---------- */
// Los que tienen encendido "Mostrar en la portada"; si no hay, los primeros del catálogo.
const elegidos = PRODUCTOS.filter((p) => p.destacado);
const DESTACADOS = (elegidos.length ? elegidos : PRODUCTOS).slice(0, 3);
function pintarVitrina(p = DESTACADOS[0] || PRODUCTOS[0]) {
  const v = $("#vitrina");
  if (!v.innerHTML) {
    v.innerHTML = `<a class="vitrina-foto"></a><div class="vitrina-pie"><p id="vitrina-datos" aria-live="polite"></p>
      <div class="vitrina-opciones" role="group" aria-label="Perfumes destacados">${DESTACADOS.map((d) =>
        `<button data-vitrina="${d.id}" aria-label="${esc(`${d.marca} ${d.nombre}`)}"><img src="${d.foto}" alt="" width="60" height="60"></button>`).join("")}</div></div>`;
  }
  const enlace = $(".vitrina-foto", v);
  enlace.href = `#perfume-${p.id}`;
  enlace.innerHTML = foto(p, 'fetchpriority="high"');
  $("#vitrina-datos").innerHTML = `<b>${esc(p.marca)} ${esc(p.nombre)}</b><span class="precio">${dinero(p.precio)}</span>`;
  v.querySelectorAll("[data-vitrina]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.vitrina === p.id));
}

/* ---------- Catálogo ---------- */
let filtro = "Todos";
const paraFiltro = (f) => PRODUCTOS.filter((p) => f === "Todos" || p.para === f);

function pintarFiltros() {
  $("#filtros").innerHTML = ["Todos", "Dama", "Caballero", "Unisex"].map((f) =>
    `<button class="filtro" data-filtro="${f}" aria-pressed="${f === filtro}">${f} <span>${paraFiltro(f).length}</span></button>`).join("");
}
function pintarCatalogo() {
  const orden = $("#orden").value;
  const lista = paraFiltro(filtro);
  if (orden) lista.sort((a, b) => (orden === "menor" ? a.precio - b.precio : b.precio - a.precio));
  $("#catalogo").innerHTML = lista.map(tarjeta).join("");
  prepararEnlaces();
}
function cambiarCatalogo() {
  if (document.startViewTransition && conMovimiento()) document.startViewTransition(pintarCatalogo);
  else pintarCatalogo();
}

/* ---------- Ficha del perfume ---------- */
function pintarPerfume(p) {
  const n = p.notas;
  const parecidos = PRODUCTOS
    .filter((o) => o.id !== p.id && o.disponible && (o.para === p.para || o.para === "Unisex" || p.para === "Unisex"))
    .map((o) => [o, o.aromas.filter((a) => p.aromas.includes(a)).length])
    .filter(([, c]) => c).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([o]) => o);
  $("#capa-perfume").innerHTML = `
    <button class="cerrar cerrar-flotante" data-cerrar aria-label="Cerrar">×</button>
    <div class="ficha">
      <div class="ficha-foto">${foto(p, "")}</div>
      <div class="ficha-datos">
        <span class="marca-perfume">${esc(p.marca)}</span>
        <h2 id="perfume-titulo" tabindex="-1">${esc(p.nombre)}</h2>
        <p class="familia">${p.para} · ${esc(p.tipo)} · ${p.ml} ml</p>
        <p class="precio precio-grande">${dinero(p.precio)}</p>
        <p>${esc(p.descripcion)}</p>
        ${n ? `<dl class="notas">
          <div><dt>Al ponértelo</dt><dd>${esc(n.salida)}</dd></div>
          <div><dt>Después</dt><dd>${esc(n.corazon)}</dd></div>
          <div><dt>Lo que queda</dt><dd>${esc(n.fondo)}</dd></div></dl>` : ""}
        ${hueco(p, "Agregar a mi pedido")}
        <p class="entrega"><b>Envío ${dinero(CONFIG.envio)}.</b> Comayagua: el mismo día si confirmas tu pedido antes de las 4:00&nbsp;p.&nbsp;m. Otras ciudades: de 1 a 3 días hábiles.</p>
        <div class="ficha-acciones">
          <a class="btn btn-borde" target="_blank" rel="noopener" data-whatsapp="Hola, Perfect Day. Tengo una pregunta sobre ${esc(`${p.marca} ${p.nombre} ${p.ml} ml`)}.&#10;${paginaDe(p)}">Preguntar por WhatsApp</a>
          ${enMarco ? "" : `<button class="btn-texto" data-compartir="${p.id}">Compartir este perfume</button>`}
        </div>
      </div>
    </div>
    ${parecidos.length ? `<div class="parecidos"><h3>También te puede gustar</h3><div>${parecidos.map(fila).join("")}</div></div>` : ""}`;
  prepararEnlaces();
}
const fila = (p, detalle = "") => `
  <a class="fila" href="#perfume-${p.id}">${foto(p)}<span><small>${esc(p.marca)}</small><b>${esc(p.nombre)}</b>
    <small>${esc(typeof detalle === "string" && detalle ? detalle : p.familia)}</small><span class="precio">${dinero(p.precio)}</span></span></a>`;

async function compartir(p) {
  const url = paginaDe(p);
  try {
    if (navigator.share) return await navigator.share({ title: `${p.marca} ${p.nombre} · Perfect Day`, url });
    await navigator.clipboard.writeText(url);
    avisar("Enlace copiado");
  } catch (e) {
    if (e.name !== "AbortError") avisar("No se pudo copiar el enlace");
  }
}

/* ---------- Pedido ---------- */
function pintarPedido() {
  const n = unidades();
  $("#contador").textContent = n;
  $("#pedido-vacio").hidden = n > 0;
  $("#pedido-lleno").hidden = !n;
  $("#barra-pedido").hidden = !n;
  document.body.classList.toggle("con-pedido", n > 0);
  $("#barra-pedido").innerHTML = `<span>Ver mi pedido (${n})</span><b>${dinero(total())}</b>`;
  $("#subtotal").textContent = dinero(total());
  $("#envio").textContent = dinero(CONFIG.envio);
  $("#total").textContent = dinero(total() + CONFIG.envio);

  // Al cambiar una cantidad se redibujan los botones; se devuelve el foco al mismo.
  const activo = document.activeElement?.closest?.("[data-mas],[data-menos]");
  const capa = activo?.closest("dialog, main");
  const clave = activo && (activo.dataset.mas ? ["mas", activo.dataset.mas] : ["menos", activo.dataset.menos]);

  $("#lineas").innerHTML = Object.entries(pedido).map(([id]) => {
    const p = buscar(id);
    return `<li>${foto(p)}<div><small>${esc(p.marca)}</small><b>${esc(p.nombre)}</b><small>${p.ml} ml</small>
      <span class="precio">${dinero(p.precio * pedido[id])}</span></div>${control(p)}</li>`;
  }).join("");
  document.querySelectorAll("[data-control]").forEach((c) => { c.innerHTML = control(buscar(c.dataset.control), c.dataset.texto); });
  prepararEnlaces();
  if (clave) (($(`[data-${clave[0]}="${clave[1]}"]`, capa) || $(`[data-mas="${clave[1]}"]`, capa)) || $("#pedido-titulo")).focus();
  pintarMensaje();
}

function mensaje() {
  const d = new FormData($("#formulario"));
  const dato = (k) => (d.get(k) || "").trim();
  const lineas = Object.entries(pedido).map(([id, n]) => {
    const p = buscar(id);
    return `• ${n} × ${p.marca} ${p.nombre} ${p.ml} ml\n   SKU ${p.sku} · ${dinero(p.precio * n)}\n   ${paginaDe(p)}`;
  });
  const regalo = d.get("esRegalo") ? `Es un regalo${dato("regalo") ? `. Tarjeta: ${dato("regalo")}` : ""}` : "";
  return ["Hola, Perfect Day. Quiero este pedido:", "", ...lineas, "",
    `Perfumes: ${dinero(total())}`, `Envío: ${dinero(CONFIG.envio)}`, `*Total: ${dinero(total() + CONFIG.envio)}*`, "",
    `Nombre: ${dato("nombre")}`, `Zona: ${dato("zona")}`, `Pago: ${dato("pago")}`, ...(regalo ? [regalo] : [])].join("\n");
}
function pintarMensaje() {
  $("#campo-regalo").hidden = !$("[name=esRegalo]").checked;
  $("#globo").textContent = mensaje().replace(/\*/g, "");
}

$("#formulario").addEventListener("input", () => {
  const d = new FormData($("#formulario"));
  try { localStorage.setItem("cliente", JSON.stringify({ nombre: d.get("nombre"), zona: d.get("zona") })); } catch (e) {}
  $("#despues").hidden = true; // El enlace ya preparado quedaría con datos viejos.
  pintarMensaje();
});
$("#formulario").addEventListener("submit", (e) => {
  e.preventDefault();
  if (!telefono) {
    $("#previa").open = true;
    $("#aviso").textContent = "Falta poner el número en js/config.js. Arriba puedes ver cómo quedaría el mensaje.";
    $("#aviso").hidden = false;
    return;
  }
  // Un enlace real se abre mejor que window.open en iPhone y dentro de otras apps.
  $("#abrir-whatsapp").href = enlaceWhatsapp(mensaje());
  $("#abrir-whatsapp").click();
  medirPerfumes("begin_checkout", Object.entries(pedido).map(([id, n]) => [buscar(id), n]));
  $("#despues").hidden = false;
  $("#despues").scrollIntoView({ block: "nearest" });
});

/* ---------- Buscar un perfume que no está en el catálogo ---------- */
$("#buscar").hidden = !telefono;
$("#formulario-buscar").addEventListener("submit", (e) => {
  e.preventDefault();
  const d = new FormData(e.target);
  const dato = (k) => d.get(k).trim();
  const enlace = $("#abrir-buscar");
  enlace.href = enlaceWhatsapp(["Hola, Perfect Day. Busco un perfume que no vi en la página:", "",
    `*${dato("buscado")}*`, ...(dato("detalles") ? [`Detalles: ${dato("detalles")}`] : []), "", `Nombre: ${dato("quien")}`].join("\n"));
  enlace.click();
  medir("buscar_perfume");
  enlace.hidden = false;
});
$("#formulario-buscar").addEventListener("input", () => { $("#abrir-buscar").hidden = true; });

/* ---------- Capas: cada una tiene su dirección (#pedido, #elegir, #perfume-eros) ----------
   Así el botón "atrás" del celular las cierra y cada perfume se puede compartir. */
function capaDe(hash) {
  if (hash === "#pedido") return { capa: $("#capa-pedido"), pintar: pintarPedido };
  if (hash === "#elegir") return { capa: $("#capa-elegir"), pintar: () => iniciarAsesor() };
  const p = hash.startsWith("#perfume-") && buscar(hash.slice(9));
  return p ? { capa: $("#capa-perfume"), pintar: () => { pintarPerfume(p); medirPerfumes("view_item", [[p, 1]]); } } : null;
}
let profundidad = 0; // Cuántas capas se abrieron seguidas.
function sincronizar() {
  const destino = capaDe(location.hash);
  document.querySelectorAll("dialog[open]").forEach((d) => { if (d !== destino?.capa) d.close(); });
  if (!destino) { profundidad = 0; document.body.append($("#flotante")); return; }
  if (!history.state?.capa) history.replaceState({ capa: profundidad + 1 }, "");
  profundidad = history.state.capa;
  document.body.append($("#flotante")); // La ficha se redibuja entera; el aviso no debe perderse.
  destino.pintar();
  if (!destino.capa.open) destino.capa.showModal();
  destino.capa.scrollTop = 0;
  $("h2", destino.capa)?.focus({ preventScroll: true });
}
const cerrarCapa = () => history.go(-profundidad);

addEventListener("hashchange", sincronizar);
document.querySelectorAll("dialog").forEach((d) => {
  d.addEventListener("cancel", (e) => { e.preventDefault(); cerrarCapa(); });
  d.addEventListener("click", (e) => { if (e.target === d) cerrarCapa(); }); // Toque fuera de la capa.
});

/* ---------- Eventos ---------- */
function prepararEnlaces() {
  document.querySelectorAll("[data-whatsapp]").forEach((a) => {
    if (telefono) { a.href = enlaceWhatsapp(a.dataset.whatsapp); a.target = "_blank"; a.rel = "noopener"; }
    else a.hidden = true;
  });
}
document.addEventListener("click", (e) => {
  if (e.target.closest("[data-whatsapp]")) medir("preguntar_whatsapp");
  const b = e.target.closest("button");
  if (!b) return;
  const d = b.dataset;
  if (d.mas) cambiar(d.mas, 1);
  if (d.menos) cambiar(d.menos, -1);
  if (d.vitrina) pintarVitrina(buscar(d.vitrina));
  if (d.compartir) compartir(buscar(d.compartir));
  if ("cerrar" in d) cerrarCapa();
  if ("copiar" in d) navigator.clipboard.writeText(mensaje()).then(() => avisar("Mensaje copiado"), () => { $("#previa").open = true; avisar("Copia el texto de la vista previa"); });
  if ("vaciar" in d) { pedido = {}; try { localStorage.removeItem("pedido"); } catch (err) {} $("#despues").hidden = true; pintarPedido(); }
  if (d.filtro) {
    filtro = d.filtro;
    document.querySelectorAll(".filtro").forEach((f) => f.setAttribute("aria-pressed", f === b));
    cambiarCatalogo();
  }
});
$("#orden").addEventListener("change", cambiarCatalogo);

/* ---------- Inicio ---------- */
try {
  const c = JSON.parse(localStorage.getItem("cliente")) || {};
  $("[name=nombre]").value = $("[name=quien]").value = c.nombre || "";
  $("[name=zona]").value = c.zona || "";
} catch (e) {}
pintarVitrina();
pintarFiltros();
pintarCatalogo();
pintarPedido();
addEventListener("DOMContentLoaded", () => {
  // Si alguien llega con el enlace de un perfume, "cerrar" debe dejarlo en la tienda.
  const hash = location.hash;
  if (capaDe(hash) && !history.state?.capa) {
    history.replaceState(null, "", location.href.split("#")[0]);
    history.pushState({ capa: 1 }, "", hash);
  }
  sincronizar();
});
