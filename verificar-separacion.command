#!/usr/bin/env bash
cd "$(dirname "$0")" || exit 1
if ! command -v node >/dev/null || ! command -v npm >/dev/null; then
  printf '%s\n' 'Instala Node.js 24 LTS y abre este archivo de nuevo.'
  read -r -p 'Pulsa Intro para cerrar.'
  exit 1
fi
if [[ ! -f node_modules/vitest/vitest.mjs ]]; then
  npm ci || exit 1
fi
npm run asistente:reservadas
