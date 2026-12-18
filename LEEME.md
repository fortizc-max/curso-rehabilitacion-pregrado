# Curso de Rehabilitación para el Médico General

Versión breve e interactiva del *Manual de Rehabilitación para el Médico General*
(Ortiz Corredor F, Hernández Arévalo A, eds.; en proceso de publicación).
Quarto → GitHub Pages. Un capítulo del curso por capítulo del libro, en orden.

- `capitulos/capNN-<slug>.qmd`: resumen (3–5 páginas) + caso clínico + `{{< quiz capNN >}}`.
- `capitulos/capNN-evaluacion.qmd`: `{{< evaluacion capNN >}}`.
- `quiz/capNN.yml`: preguntas de práctica (no cuentan).
- `evaluacion/capNN.yml`: banco de 30, solo tipo `unica`; 10 por intento, 15 min,
  nota 0–5 y `nota_minima: 3.5` para abrir el capítulo siguiente.
- `herramientas/curso.py`: regenera menú, portada y cargador de `assets/curso.js`
  (los slugs y autores están en `PLAN`).
- `herramientas/compilar.sh`: compila FUERA de Dropbox (~/Library/Caches/curso-rehab).
- `libro`: enlace al manual (solo lectura). El curso solo lleva contenido del libro.
- Bitácora opcional: `bitacora/Code.gs` + endpoint/token en `assets/config.html`.

Validar los YAML con `ruby -ryaml` (los valores con «: » van entre comillas).
El candado vive en el navegador (localStorage, prefijo `rehab:`): es formativo.
