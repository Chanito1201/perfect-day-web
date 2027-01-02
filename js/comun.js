// Lo que usan todas las páginas: el número, los enlaces de WhatsApp y los datos guardados en el navegador.
// Acepta el número escrito con espacios, guiones o "+". Con 8 dígitos agrega el código de Honduras.
const telefono = (() => {
  const n = CONFIG.whatsapp.replace(/\D/g, "");
  return n.length === 8 ? `504${n}` : n;
})();
const enlaceWhatsapp = (texto) => `https://wa.me/${telefono}?text=${encodeURIComponent(texto)}`;

// Los bloqueadores de anuncios pueden frenar medir.js: sin esto, no se podría agregar nada al pedido.
window.medir = window.medirPerfumes = () => {};

function prepararEnlaces() {
  document.querySelectorAll("[data-whatsapp]").forEach((a) => {
    if (telefono) { a.href = enlaceWhatsapp(a.dataset.whatsapp); a.target = "_blank"; a.rel = "noopener"; }
    else a.hidden = true;
  });
}
prepararEnlaces();
document.querySelectorAll("[data-numero]").forEach((e) => { e.textContent = CONFIG.whatsapp; });

// "Borrar lo guardado en este dispositivo", en la página de privacidad.
document.querySelector("[data-olvidar]")?.addEventListener("click", () => {
  try { ["pedido", "cliente"].forEach((k) => localStorage.removeItem(k)); } catch (e) {}
  document.querySelector("[data-olvidado]").textContent = "Listo. Borramos tu pedido, tu nombre y tu zona de este dispositivo.";
});
