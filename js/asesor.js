// "Ayúdame a elegir": tres preguntas y hasta tres recomendaciones del catálogo.
const PREGUNTAS = [
  { clave: "para", titulo: "¿Para quién es?", opciones: [
    ["Dama", "Para ella"], ["Caballero", "Para él"], ["Unisex", "Para compartir"]] },
  { clave: "aroma", titulo: "¿Cómo te gustaría que huela?", opciones: [
    ["fresco", "Fresco y ligero", "Cítricos, menta, agua"], ["floral", "Floral y elegante", "Jazmín, rosa, iris"],
    ["dulce", "Dulce", "Vainilla, frutas, praliné"], ["calido", "Cálido e intenso", "Maderas, ámbar, cuero"]] },
  { clave: "tope", titulo: "¿Cuánto quieres gastar?", opciones: [
    ["1500", "Hasta L 1,500"], ["3000", "Hasta L 3,000"], ["Infinity", "Sin límite"]] },
];
let respuestas = {};

function recomendar({ para, aroma, tope }) {
  return PRODUCTOS
    .filter((p) => p.disponible && p.precio <= Number(tope) && (p.para === para || p.para === "Unisex"))
    // Primero el aroma pedido (vale más si es el principal), luego para quién es.
    .map((p) => ({ p, coincide: p.aromas.includes(aroma), puntos: (p.aromas[0] === aroma ? 3 : p.aromas.includes(aroma) ? 2 : 0) + (p.para === para ? 1 : 0) }))
    .sort((a, b) => b.puntos - a.puntos)
    .slice(0, 3);
}

function pintarAsesor() {
  const paso = PREGUNTAS.findIndex((q) => !(q.clave in respuestas));
  const capa = $("#capa-elegir");
  const cabeza = (titulo) => `<div class="capa-cabeza"><h2 id="elegir-titulo" tabindex="-1">${titulo}</h2>
    <button class="cerrar" data-cerrar aria-label="Cerrar">×</button></div>`;

  if (paso >= 0) {
    const q = PREGUNTAS[paso];
    capa.innerHTML = `<p class="avance">Pregunta ${paso + 1} de ${PREGUNTAS.length}</p>${cabeza(q.titulo)}
      <div class="respuestas">${q.opciones.map(([v, t, d]) =>
        `<button data-respuesta="${v}"><b>${t}</b>${d ? `<small>${d}</small>` : ""}</button>`).join("")}</div>
      ${paso ? '<button class="btn-texto" data-volver>Volver a la pregunta anterior</button>' : ""}`;
  } else {
    const lista = recomendar(respuestas);
    const exactos = lista.some((r) => r.coincide);
    capa.innerHTML = `${cabeza(lista.length ? "Te recomendamos estos" : "No encontramos uno así")}
      <p>${!lista.length ? "Prueba con otro presupuesto, o escríbenos y te ayudamos." : exactos
        ? "Toca uno para ver a qué huele." : "No tenemos justo ese aroma con ese presupuesto, pero esto es lo más cercano."}</p>
      <div class="resultados">${lista.map(({ p }) => fila(p, `${p.familia} · ${p.para}`)).join("")}</div>
      <div class="ficha-acciones">
        <button class="btn btn-borde" data-reiniciar>Empezar de nuevo</button>
        <a class="btn-texto" data-whatsapp="Hola, Perfect Day. ¿Me ayudas a elegir un perfume?">Prefiero que me ayuden por WhatsApp</a>
      </div>`;
    prepararEnlaces();
  }
}

// Al volver desde un perfume recomendado se conservan los resultados.
function iniciarAsesor() {
  if (profundidad <= 1 && !PREGUNTAS.every((q) => q.clave in respuestas)) respuestas = {};
  pintarAsesor();
}

$("#capa-elegir").addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  if (b.dataset.respuesta) respuestas[PREGUNTAS.find((q) => !(q.clave in respuestas)).clave] = b.dataset.respuesta;
  else if ("volver" in b.dataset) delete respuestas[PREGUNTAS.filter((q) => q.clave in respuestas).pop().clave];
  else if ("reiniciar" in b.dataset) respuestas = {};
  else return;
  pintarAsesor();
  $("#elegir-titulo").focus();
});
