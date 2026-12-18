#!/bin/zsh
# Compila el sitio FUERA de Dropbox (Dropbox deja copias en conflicto dentro de _site).
# Salida: ~/Library/Caches/curso-rehab/src/_site
set -e
SRC="${0:A:h}/.."
BUILD="$HOME/Library/Caches/curso-rehab"
Q=$(command -v quarto || true)
for c in ~/Applications/quarto/bin/quarto /Applications/quarto/bin/quarto; do [[ -z "$Q" && -x $c ]] && Q=$c; done
[[ -n "$Q" ]] || { echo "No encuentro Quarto."; exit 1; }
python3 "$SRC/herramientas/curso.py"
mkdir -p "$BUILD"
rsync -a --delete --exclude _site --exclude .quarto --exclude .git --exclude libro "$SRC/" "$BUILD/src/"
cd "$BUILD/src"
"$Q" render
echo "Sitio en $BUILD/src/_site"
