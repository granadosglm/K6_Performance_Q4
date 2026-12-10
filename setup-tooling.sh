#!/usr/bin/env bash
# Instala lint, formato y pre-commit en este proyecto. Es idempotente: se puede repetir.
# Uso (desde la raíz del proyecto, donde está package.json):  bash setup-tooling.sh
set -euo pipefail
cd "$(dirname "$0")"

command -v node >/dev/null || { echo "Falta Node.js. Instala Node 22 LTS o superior y vuelve a correr este script."; exit 1; }
# lint-staged 17 pide Node >= 22.22.1 (eslint 10 pide >= 20.19). Se exige lo más estricto.
node -e 'const [a,b,c]=process.versions.node.split(".").map(Number); process.exit(a>22||(a===22&&(b>22||(b===22&&c>=1)))?0:1)' \
  || { echo "Se requiere Node >= 22.22.1 y tienes $(node -v). Actualiza (nvm install 22) y vuelve a correr este script."; exit 1; }

[ -f package.json ] || npm init -y >/dev/null

TOP="$(git rev-parse --show-toplevel 2>/dev/null || true)"
if [ -z "$TOP" ]; then
  echo "Aviso: este directorio no es un repo git. Husky no activará el hook hasta que hagas 'git init' y 'npm install'."
elif [ "$TOP" != "$(pwd -P)" ]; then
  echo "Aviso: la raíz del repo es $TOP y no este directorio."
  echo "       Husky se activa solo si package.json está en la raíz del repo; si no, ver la sección de monorepo en la documentación de Husky."
fi

npm pkg set \
  scripts.lint="eslint ." \
  scripts.lint:fix="eslint . --fix" \
  scripts.format="prettier --write ." \
  scripts.format:check="prettier --check ." \
  scripts.check="npm run lint && npm run format:check" \
  scripts.prepare="husky"

npm install --save-dev eslint @eslint/js eslint-config-prettier prettier husky lint-staged

# 'npm install <paquetes>' no ejecuta el script prepare; se activa Husky explícitamente.
# (A quien clone el repo y corra 'npm install' sin argumentos, prepare se lo activa solo.)
npx --no-install husky

grep -qxF 'node_modules/' .gitignore 2>/dev/null || echo 'node_modules/' >> .gitignore
chmod +x .husky/pre-commit

echo
echo "Listo. Verifica con:  npm run check"
echo "El hook pre-commit corre lint-staged sobre los archivos en stage en cada commit."
