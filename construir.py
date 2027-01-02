"""Arma la tienda con las fichas de catalogo/.

Cloudflare lo corre solo cada vez que se guarda algo en el panel:
  pip install pillow && python3 construir.py   ->  js/productos.js  y  publico/ (lo que se publica)

Cada perfume tiene su página, publico/perfume/<id>/, con la foto y el precio que muestra
WhatsApp al compartir el enlace. Al abrirla, lleva a la ficha del perfume en la tienda.

Si una ficha tiene un error, se detiene y la tienda se queda como estaba.
"""
import json
import re
import shutil
import sys
from html import escape
from pathlib import Path

from PIL import Image

RAIZ = Path(__file__).resolve().parent
PUBLICO = RAIZ / "publico"
PARA = ("Dama", "Caballero", "Unisex")
AROMAS = {"fresco", "dulce", "floral", "calido"}


def leer(ruta):
    """Devuelve el perfume listo para la web y la lista de errores de su ficha."""
    try:
        f = json.loads(ruta.read_text(encoding="utf-8"))
    except ValueError as e:
        return None, [f"el archivo está dañado ({e})"]
    errores = [f"falta «{c}»" for c in ("marca", "nombre", "tipo", "familia", "descripcion", "sku") if not str(f.get(c) or "").strip()]
    for campo in ("precio", "ml"):
        v = f.get(campo)
        if isinstance(v, bool) or not isinstance(v, (int, float)) or v <= 0:
            errores.append(f"«{campo}» debe ser un número mayor que cero")
    if f.get("para") not in PARA:
        errores.append("«para» debe ser Dama, Caballero o Unisex")
    aromas = f.get("aromas") or []
    if not aromas or not set(aromas) <= AROMAS:
        errores.append("elige al menos un aroma de la lista")
    foto = str(f.get("foto") or "").lstrip("/")
    if not foto.startswith("assets/img/") or not (RAIZ / foto).is_file():
        errores.append("falta la foto")
    if errores:
        return None, errores
    notas = {k: str(v).strip() for k, v in (f.get("notas") or {}).items() if str(v or "").strip()}
    return {
        "id": ruta.stem, "sku": str(f["sku"]).strip(),
        **{c: str(f[c]).strip() for c in ("marca", "nombre", "tipo")}, "ml": f["ml"],
        "para": f["para"], "familia": str(f["familia"]).strip(), "aromas": aromas,
        "descripcion": str(f["descripcion"]).strip(),
        "notas": notas if len(notas) == 3 else None,  # La web muestra las tres o ninguna.
        "precio": f["precio"], "disponible": f.get("disponible") is not False,
        "destacado": f.get("destacado") is True, "foto": foto,
        "_visible": f.get("visible") is not False, "_orden": f.get("orden") or 9999,
    }, []


def pagina(p, sitio, robots):
    """Página mínima de un perfume: WhatsApp lee sus datos y a la persona la lleva a la tienda."""
    titulo = escape(f"{p['marca']} {p['nombre']} {p['ml']} ml")
    estado = "" if p["disponible"] else "Agotado por ahora. "
    detalle = escape(f"{estado}L {p['precio']:,} · {p['familia']}. {p['descripcion']}")
    return f"""<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>{titulo} · Perfect Day</title>
  <meta name="description" content="{detalle}">
  {robots}
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="Perfect Day">
  <meta property="og:title" content="{titulo}">
  <meta property="og:description" content="{detalle}">
  <meta property="og:url" content="{sitio}perfume/{p['id']}/">
  <meta property="og:image" content="{sitio}assets/compartir/{p['id']}.jpg">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <script>location.replace("../../#perfume-{p['id']}")</script>
  <link rel="stylesheet" href="../../css/styles.css">
</head>
<body>
  <main class="bloque texto">
    <h1>{titulo}</h1>
    <p>{detalle}</p>
    <a class="btn" href="../../#perfume-{p['id']}">Ver en la tienda</a>
  </main>
</body>
</html>
"""


def imagen(p, destino):
    """Imagen de 1200x630 con el perfume dentro del arco de la marca, en menos de 300 KB."""
    base = Image.open(RAIZ / "assets" / "compartir-base.png").convert("RGB")
    foto = Image.open(RAIZ / p["foto"]).convert("RGBA")
    foto.thumbnail((416, 416), Image.LANCZOS)
    base.paste(foto, (600 - foto.width // 2, 562 - foto.height), foto)
    base.save(destino, quality=86, optimize=True)


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    productos, fallas = [], []
    for ruta in sorted((RAIZ / "catalogo").glob("*.json")):
        p, errores = leer(ruta)
        fallas += [f"{ruta.name}: {e}" for e in errores]
        if p:
            productos.append(p)
    visibles = sorted((p for p in productos if p["_visible"]), key=lambda p: (p["_orden"], p["marca"], p["nombre"]))
    if not fallas and not visibles:
        fallas.append("no hay ningún perfume visible")
    if fallas:
        sys.exit("No armé la tienda. Corrige esto en el panel:\n  - " + "\n  - ".join(fallas))

    limpios = [{k: v for k, v in p.items() if not k.startswith("_")} for p in visibles]
    (RAIZ / "js" / "productos.js").write_text(
        "// Archivo generado por construir.py con las fichas de catalogo/. No lo edites a mano.\n"
        f"const PRODUCTOS = {json.dumps(limpios, ensure_ascii=False, indent=2)};\n", encoding="utf-8", newline="\n")

    if PUBLICO.exists():
        shutil.rmtree(PUBLICO)
    PUBLICO.mkdir()
    shutil.copy2(RAIZ / "index.html", PUBLICO)
    for carpeta in ("css", "js", "assets"):
        shutil.copytree(RAIZ / carpeta, PUBLICO / carpeta, ignore=shutil.ignore_patterns("*.txt"))
    for texto in ("envios-y-cambios.html", "privacidad.html"):
        shutil.copy2(RAIZ / texto, PUBLICO)
    (PUBLICO / "assets" / "compartir-base.png").unlink()

    # WhatsApp necesita direcciones completas.
    sitio = re.search(r'sitio:\s*"([^"]+/)"', (RAIZ / "js" / "config.js").read_text(encoding="utf-8")).group(1)
    dominio = sitio.split("/")[2]
    if not dominio.endswith(".github.io"):  # Así GitHub Pages sabe que la tienda vive en su dominio propio.
        (PUBLICO / "CNAME").write_text(dominio + "\n", encoding="utf-8", newline="\n")
    inicio = (RAIZ / "index.html").read_text(encoding="utf-8")
    inicio = inicio.replace('property="og:url" content="./"', f'property="og:url" content="{sitio}"')
    inicio = inicio.replace('content="assets/compartir.jpg"', f'content="{sitio}assets/compartir.jpg"')
    (PUBLICO / "index.html").write_text(inicio, encoding="utf-8", newline="\n")
    robots = '<meta name="robots" content="noindex">' if 'content="noindex"' in inicio else ""
    (PUBLICO / "assets" / "compartir").mkdir()
    for p in limpios:
        carpeta = PUBLICO / "perfume" / p["id"]
        carpeta.mkdir(parents=True)
        (carpeta / "index.html").write_text(pagina(p, sitio, robots), encoding="utf-8", newline="\n")
        imagen(p, PUBLICO / "assets" / "compartir" / f"{p['id']}.jpg")
    print(f"Listo: {len(limpios)} perfumes en la tienda, {len(productos) - len(limpios)} ocultos.")


if __name__ == "__main__":
    main()
