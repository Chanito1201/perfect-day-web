// Google Analytics y píxel de Meta. Cada uno funciona solo en la tienda publicada y si tiene su código en js/config.js.
// Nunca envía el nombre, el teléfono ni lo que escribe el cliente.
const publicada = location.href.startsWith(CONFIG.sitio);
const midiendo = /^G-/.test(CONFIG.analytics || "") && publicada;
const conPixel = /^\d{10,20}$/.test(CONFIG.pixel || "") && publicada;
window.dataLayer = window.dataLayer || [];
function gtag() { dataLayer.push(arguments); }
// La compra se cierra por WhatsApp: aquí se mide el interés y el pedido enviado, nunca una "compra".
const EN_META = { view_item: "ViewContent", add_to_cart: "AddToCart", begin_checkout: "InitiateCheckout", preguntar_whatsapp: "Contact", buscar_perfume: "Contact" };
const medir = (evento, datos) => {
  if (midiendo) gtag("event", evento, datos);
  if (conPixel && EN_META[evento]) fbq("track", EN_META[evento], datos ? {
    currency: datos.currency, value: datos.value, content_type: "product",
    content_ids: datos.items.map((i) => i.item_id), contents: datos.items.map((i) => ({ id: i.item_id, quantity: i.quantity })),
  } : {});
};
const medirPerfumes = (evento, lista) => medir(evento, {
  currency: "HNL",
  value: lista.reduce((s, [p, n]) => s + p.precio * n, 0),
  items: lista.map(([p, n]) => ({ item_id: p.sku, item_name: `${p.marca} ${p.nombre}`, item_category: p.para, price: p.precio, quantity: n })),
});

if (midiendo) {
  gtag("consent", "default", { ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied", analytics_storage: "granted" });
  gtag("js", new Date());
  gtag("config", CONFIG.analytics);
  const s = document.createElement("script");
  s.async = true;
  s.src = `https://www.googletagmanager.com/gtag/js?id=${CONFIG.analytics}`;
  document.head.append(s);
}
if (conPixel) {
  const f = window.fbq = function () { f.callMethod ? f.callMethod(...arguments) : f.queue.push(arguments); };
  Object.assign(f, { push: f, loaded: true, version: "2.0", queue: [], disablePushState: true }); // Abrir un perfume no cuenta como otra visita.
  window._fbq = f;
  fbq("set", "autoConfig", false, CONFIG.pixel); // Sin esto, Meta también leería los botones y datos de la página.
  fbq("init", CONFIG.pixel);
  fbq("track", "PageView");
  const s = document.createElement("script");
  s.async = true;
  s.src = "https://connect.facebook.net/es_LA/fbevents.js";
  document.head.append(s);
}
document.querySelectorAll("[data-privacidad]").forEach((e) => { e.hidden = !{ google: midiendo, meta: conPixel, "": midiendo || conPixel }[e.dataset.privacidad]; });
