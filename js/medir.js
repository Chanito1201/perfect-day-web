// Google Analytics. Solo funciona en la tienda publicada y si hay un código "G-..." en js/config.js.
// Nunca envía el nombre, el teléfono ni lo que escribe el cliente.
const midiendo = /^G-/.test(CONFIG.analytics || "") && location.href.startsWith(CONFIG.sitio);
window.dataLayer = window.dataLayer || [];
function gtag() { dataLayer.push(arguments); }
const medir = (evento, datos) => { if (midiendo) gtag("event", evento, datos); };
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
  document.querySelectorAll("[data-privacidad]").forEach((e) => { e.hidden = false; });
}
