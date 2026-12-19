#!/bin/zsh
# Compila el curso y publica _site en la rama gh-pages (GitHub Pages).
set -e
CURSO="${0:A:h:h}"
zsh "$CURSO/herramientas/compilar.sh"
D=~/Library/Caches/curso-rehab/publicar
mkdir -p "$D"
rsync -a --delete --exclude .git ~/Library/Caches/curso-rehab/src/_site/ "$D/"
touch "$D/.nojekyll"
cd "$D"
[ -d .git ] || git init -q -b gh-pages
git config user.email fortizc@unal.edu.co; git config user.name fortizc-max
git add -A
git commit -q -m "Sitio compilado desde $(git -C "$CURSO" rev-parse --short HEAD)" || echo "Sin cambios en el sitio"
git push -q -f https://github.com/fortizc-max/curso-rehabilitacion-pregrado.git gh-pages
echo "Publicado: https://fortizc-max.github.io/curso-rehabilitacion-pregrado/"
