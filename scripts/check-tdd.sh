#!/usr/bin/env bash
# Локальная воспроизводимая проверка теста этапа 11, без правок рабочего проекта.
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"
[[ -x node_modules/.bin/jest ]] || { echo 'Сначала выполните npm ci.'; exit 2; }
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
mkdir -p "$tmp/src" "$tmp/tests/unit"
cp package.json "$tmp/"
cp tests/unit/rules.test.js "$tmp/tests/unit/"
sed 's/, express: 1//' src/rules.js > "$tmp/src/rules.js"
ln -s "$ROOT/node_modules" "$tmp/node_modules"
echo '=== КРАСНЫЙ: предыдущее правило, тест express = 1 уже существует ==='
set +e
(cd "$tmp" && node_modules/.bin/jest --runInBand tests/unit/rules.test.js --testNamePattern='express') 2>&1
red=$?
set -e
if [[ "$red" -ne 1 ]]; then echo "Неожиданный код завершения: $red"; exit 1; fi
echo "Код завершения старой версии: $red (тест упал, как ожидалось)"
echo '=== ЗЕЛЁНЫЙ: текущее правило с express = 1 ==='
node_modules/.bin/jest --runInBand tests/unit/rules.test.js --testNamePattern='express'
