// Google Analytics y píxel de Meta. Cada uno funciona solo en la tienda publicada, si tiene su código en js/config.js
// y mientras la persona no diga que no (en privacidad.html, o en el aviso si pedirPermiso está encendido). Nunca envía el nombre, el teléfono ni lo que escribe el cliente.
const publicada = location.href.startsWith(CONFIG.sitio);
const hayGoogle = /^G-/.test(CONFIG.analytics || "");
const hayMeta = /^\d{10,20}$/.test(CONFIG.pixel || "");
window.dataLayer = window.dataLayer || [];
function gtag() { dataLayer.push(arguments); }

/* ---------- Permiso ---------- */
// Se guarda "no" o "si:google+meta". Si después se agrega un servicio, se vuelve a preguntar a quien dijo que sí.
const SERVICIOS = [hayGoogle && "google", hayMeta && "meta"].filter(Boolean).join("+");
const leerPermiso = () => {
  try {
    const v = localStorage.getItem("permiso");
    return v === "no" ? false : v === `si:${SERVICIOS}` ? true : null;
  } catch (e) { return null; }
};
let permiso = publicada && SERVICIOS ? leerPermiso() ?? (CONFIG.pedirPermiso ? null : true) : false;
const pendientes = []; // Lo que pasa antes de responder. Si dice que no, se descarta.

/* ---------- Eventos ---------- */
// La compra se cierra por WhatsApp: aquí se mide el interés y el pedido enviado, nunca una "compra".
const EN_META = { view_item: "ViewContent", add_to_cart: "AddToCart", begin_checkout: "InitiateCheckout", preguntar_whatsapp: "Contact", buscar_perfume: "Contact" };
window.medir = (evento, datos) => {
  if (permiso === null) pendientes.push([evento, datos]);
  if (!permiso) return;
  if (hayGoogle) gtag("event", evento, datos);
  if (hayMeta && EN_META[evento]) fbq("track", EN_META[evento], datos ? {
    currency: datos.currency, value: datos.value, content_type: "product",
    content_ids: datos.items.map((i) => i.item_id), contents: datos.items.map((i) => ({ id: i.item_id, quantity: i.quantity })),
  } : {});
};
window.medirPerfumes = (evento, lista) => medir(evento, {
  currency: "HNL",
  value: lista.reduce((s, [p, n]) => s + p.precio * n, 0),
  items: lista.map(([p, n]) => ({ item_id: p.sku, item_name: `${p.marca} ${p.nombre}`, item_category: p.para, price: p.precio, quantity: n })),
});
// El enlace del pedido lleva el nombre y la zona. Google registra solo los enlaces que se tocan: aquí se le oculta ese toque.
addEventListener("click", (e) => { if (e.target.closest?.("[data-privado]")) e.stopPropagation(); }, true);

function encender() {
  const cargar = (src) => document.head.append(Object.assign(document.createElement("script"), { async: true, src }));
  if (hayGoogle) {
    gtag("consent", "default", { ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied", analytics_storage: "granted" });
    gtag("js", new Date());
    gtag("config", CONFIG.analytics);
    cargar(`https://www.googletagmanager.com/gtag/js?id=${CONFIG.analytics}`);
  }
  if (hayMeta) {
    const f = window.fbq = function () { f.callMethod ? f.callMethod(...arguments) : f.queue.push(arguments); };
    Object.assign(f, { push: f, loaded: true, version: "2.0", queue: [], disablePushState: true }); // Abrir un perfume no cuenta como otra visita.
    window._fbq = f;
    fbq("set", "autoConfig", false, CONFIG.pixel); // Sin esto, Meta también leería los botones y datos de la página.
    fbq("init", CONFIG.pixel);
    fbq("track", "PageView");
    cargar("https://connect.facebook.net/es_LA/fbevents.js");
  }
}

/* ---------- Pregunta y cambio de opinión ---------- */
function responder(si) {
  const antes = permiso;
  permiso = si;
  try { localStorage.setItem("permiso", si ? `si:${SERVICIOS}` : "no"); } catch (e) {}
  document.querySelector(".permiso")?.remove();
  if (si && !antes && publicada) {
    encender();
    pendientes.splice(0).forEach((p) => medir(...p));
  }
  if (!si) {
    pendientes.length = 0;
    document.cookie.split("; ").map((c) => c.split("=")[0]).filter((c) => /^_(ga|fb)/.test(c)).forEach((c) => {
      for (const donde of ["", `; domain=.${location.hostname}`]) document.cookie = `${c}=; max-age=0; path=/${donde}`;
    });
    if (antes) return location.reload(); // La única forma segura de detener lo que ya estaba encendido.
  }
  mostrarEstado();
}
const mostrarEstado = () => document.querySelectorAll("[data-estado-permiso]").forEach((e) => {
  e.textContent = permiso ? "Ahora mismo: contamos tu visita." : permiso === null ? "Ahora mismo: todavía no has respondido, así que no medimos nada." : "Ahora mismo: no contamos tu visita.";
});
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-permiso]");
  if (b) responder(b.dataset.permiso === "si");
});

if (permiso) encender();
if (permiso === null && window === window.top) {
  const caja = document.createElement("section");
  caja.className = "permiso";
  caja.setAttribute("aria-label", "Permiso para contar tu visita");
  caja.innerHTML = `<p><b>¿Nos dejas contar tu visita?</b> ${hayMeta
    ? "Usamos cookies de Google y Meta para saber qué perfumes se ven más y si nuestros anuncios funcionan."
    : "Usamos cookies de Google para saber qué perfumes se ven más."} No incluyen tu nombre ni lo que escribes. <a href="privacidad.html#cookies">Más detalles</a></p>
    <div><button class="btn btn-borde" data-permiso="no">No, gracias</button><button class="btn" data-permiso="si">Aceptar</button></div>`;
  document.querySelector("header").before(caja);
}
mostrarEstado();
document.querySelectorAll("[data-privacidad]").forEach((e) => { e.hidden = !{ google: hayGoogle, meta: hayMeta }[e.dataset.privacidad]; });
