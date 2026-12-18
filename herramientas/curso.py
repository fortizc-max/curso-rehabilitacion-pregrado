#!/usr/bin/env python3
"""Genera el menú (_quarto.yml), la tabla de capítulos de la portada y
assets/curso-js.html (cargador de curso.js que funciona con la ruta
/curso-rehabilitacion-pregrado/ de GitHub Pages) a partir de PLAN y
de los archivos que existen.

Un capítulo entra al menú cuando existe capitulos/capNN-<slug>.qmd; su
evaluación, cuando existe capitulos/capNN-evaluacion.qmd. Todos los capítulos
son obligatorios y se abren en orden: cada evaluación aprobada (3,5/5) abre
el siguiente.

Uso: python3 herramientas/curso.py
"""
import pathlib, re
R = pathlib.Path(__file__).resolve().parent.parent

# (bloque, [(NN, slug, título, autores del capítulo del libro)])
PLAN = [
  ("Rotación de adulto · 7.º semestre", [
    ("01", "funciones-estructuras", "Funciones y estructuras corporales: anatomía y examen físico", "Miguel Ángel Gutiérrez Ramírez"),
    ("02", "actividades", "Evaluación de actividades, participación y factores contextuales", "Juan Camilo Mendoza Pulido"),
    ("03", "epidemiologia", "Epidemiología aplicada a la Medicina Física y Rehabilitación", "Juan Camilo Ibarra Jurado"),
    ("04", "dolor", "Dolor", "Edicson Ruiz Ospina · Santiago Abril Lombana"),
    ("05", "lumbalgia", "Dolor cervical, dolor lumbar y radiculopatías", "Abel Hernández Arévalo · Juan Manuel Guevara Zarate"),
    ("06", "problemas-frecuentes", "Problemas frecuentes en consulta", "Liliana Elizabeth Rodríguez Zambrano · Juan Pablo Medina Ramírez"),
    ("07", "electrodiagnostico", "Electrodiagnóstico aplicado", "Fernando Ortiz Corredor · Catalina Pallejá López · Pastor Leonardo Jurado Escobar"),
    ("08", "lesiones-neurologicas", "Rehabilitación de lesiones neurológicas", "Sandra Milena Castellar Leones · Manuel Felipe Jaramillo López"),
    ("09", "ejercicio", "Prescripción de ejercicio y recuperación funcional", "Catalina Pallejá López · Nixon Calambas"),
    ("10", "adulto-mayor", "Rehabilitación del adulto mayor", "Juan Diego Monsalve Toro · Manuel Felipe Jaramillo López · Juan Camilo Ibarra Jurado"),
    ("11", "desacondicionamiento", "Desacondicionamiento por hospitalización", "Abel Hernández Arévalo"),
    ("12", "ayudas-movilidad", "Ayudas para la movilidad", "Miguel Ángel Gutiérrez Ramírez · Santiago Abril Lombana"),
  ]),
  ("Rotación pediátrica · 8.º semestre", [
    ("13", "habilitacion-infantil-1", "Habilitación infantil I: desarrollo, evaluación y tamizaje", "Doris Valencia Valencia"),
    ("14", "habilitacion-infantil-2", "Habilitación infantil II: patologías discapacitantes", "Doris Valencia Valencia"),
  ]),
]

TITULO = "Curso de Rehabilitación para el Médico General"

CABECERA = f"""project:
  type: website
  output-dir: _site
  render:
    - "*.qmd"
    - "capitulos/*.qmd"
  resources:
    - figuras/
    - assets/curso.js

lang: es

shortcodes:
  - filtros/quiz.lua

website:
  title: "{TITULO}"
  description: "Curso interactivo basado en el Manual de Rehabilitación para el Médico General · Universidad Nacional de Colombia"
  search: true
  page-navigation: true
  reader-mode: false
  sidebar:
    style: docked
    collapse-level: 2
    contents:
      - text: "Inicio"
        href: index.qmd
      - text: "Mi progreso"
        href: progreso.qmd
"""
PIE = """  page-footer:
    left: "Basado en el *Manual de Rehabilitación para el Médico General* (Ortiz Corredor F, Hernández Arévalo A, eds.; en proceso de publicación)"
    right: "Departamento de Medicina Física y Rehabilitación · Universidad Nacional de Colombia"

format:
  html:
    theme:
      light: [cosmo, assets/estilo.scss]
    css: assets/curso.css
    toc: true
    toc-title: "En esta página"
    number-sections: false
    lightbox: true
    include-in-header:
      - assets/config.html
    include-after-body:
      - assets/curso-js.html
"""


def main():
    y = [CABECERA]
    filas = []
    for bloque, caps in PLAN:
        items = []
        for nn, slug, nombre, autores in caps:
            pag = R / "capitulos" / f"cap{nn}-{slug}.qmd"
            ev = R / "capitulos" / f"cap{nn}-evaluacion.qmd"
            if pag.exists():
                items.append(f"capitulos/{pag.name}")
                if ev.exists():
                    items.append(f"capitulos/{ev.name}")
            enlace = f"[{nombre}](capitulos/{pag.name})" if pag.exists() else nombre
            filas.append(f"| {int(nn)} | {enlace} | {'**Disponible**' if pag.exists() else 'En preparación'} |")
        if items:
            y.append(f'      - section: "{bloque}"\n        contents:\n')
            y.extend(f"          - {it}\n" for it in items)
    y.append(PIE)
    (R / "_quarto.yml").write_text("".join(y))

    idx = R / "index.qmd"
    s = idx.read_text()
    tabla = "| Cap. | Capítulo | Estado |\n|:-:|---|---|\n" + "\n".join(filas)
    s = re.sub(r"<!-- TABLA -->.*?<!-- /TABLA -->", "<!-- TABLA -->\n" + tabla + "\n<!-- /TABLA -->", s, flags=re.S)
    idx.write_text(s)

    # Cargador: GitHub Pages sirve el sitio bajo /curso-rehabilitacion-pregrado/,
    # así que la ruta de curso.js se arma con el offset que Quarto pone en cada página.
    (R / "assets/curso-js.html").write_text(
        '<script>(function(){var o=document.querySelector(\'meta[name="quarto:offset"]\');'
        'var s=document.createElement("script");s.src=(o?o.content:"./")+"assets/curso.js";'
        'document.body.appendChild(s);})();</script>\n')
    print("Menú, portada y curso-js.html regenerados.")


if __name__ == "__main__":
    main()
