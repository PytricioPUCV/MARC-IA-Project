"""requirements-ci.txt debe ser requirements.txt sin las librerías pesadas."""

from pathlib import Path

BACKEND = Path(__file__).resolve().parents[1]
PESADAS = {"chromadb", "sentence-transformers"}


def dependencias(nombre):
    lineas = (BACKEND / nombre).read_text(encoding="utf-8").splitlines()
    limpias = (linea.split("#")[0].strip() for linea in lineas)
    return {linea for linea in limpias if linea}


def es_pesada(dependencia):
    return dependencia.split("==")[0] in PESADAS


def test_ci_solo_omite_las_librerias_pesadas():
    completas = dependencias("requirements.txt")
    esperadas = {d for d in completas if not es_pesada(d)}
    assert dependencias("requirements-ci.txt") == esperadas


def test_las_librerias_pesadas_tienen_version_fija():
    pesadas = {d for d in dependencias("requirements.txt") if es_pesada(d)}
    assert {d.split("==")[0] for d in pesadas} == PESADAS
    assert all("==" in d for d in pesadas)
