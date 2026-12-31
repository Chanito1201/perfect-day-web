"""Arma la tienda con las fichas de catalogo/.

Cloudflare lo corre solo cada vez que se guarda algo en el panel:
  python3 construir.py   ->  js/productos.js  y  publico/ (lo que se publica)

Si una ficha tiene un error, se detiene y la tienda se queda como estaba.
"""
import json
import shutil
import sys
from pathlib import Path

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
    print(f"Listo: {len(limpios)} perfumes en la tienda, {len(productos) - len(limpios)} ocultos.")


if __name__ == "__main__":
    main()
