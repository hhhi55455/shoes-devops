#!/usr/bin/env bash
# Локальная диагностика Compose-стека: bash, curl и Node.js (уже нужен проекту).
set -u
APP=${APP_URL:-http://127.0.0.1:3000}
PROM=${PROM_URL:-http://127.0.0.1:9090}
GRAFANA=${GRAFANA_URL:-http://127.0.0.1:3001}
pass=0
fail=0
ok()    { printf '[OK] %s\n' "$*"; pass=$((pass + 1)); }
error() { printf '[FAIL] %s\n' "$*" >&2; fail=$((fail + 1)); }
fetch() { curl --fail --silent --show-error --max-time 5 "$1"; }
read_json() { node -e "const f=require('node:fs'); try { const data=JSON.parse(f.readFileSync(0,'utf8')); $1 } catch { process.exitCode=1; }"; }
if fetch "$APP/" >/dev/null; then ok 'приложение отвечает'; else error 'приложение не отвечает'; fi
if fetch "$APP/health" | read_json 'if (data.status !== "ok" || data.db !== "up") process.exitCode=1'; then
  ok 'база подключена'
else error 'база недоступна'; fi
if metrics=$(fetch "$APP/metrics") && grep -Eq '^# TYPE http_requests_total counter$' <<< "$metrics"; then
  ok 'метрики приложения отдаются'
else error 'нет метрики http_requests_total'; fi
if fetch "$APP/api/shoe-repairs" >/dev/null; then ok 'API ремонтов работает'; else error 'API ремонтов недоступен'; fi
if targets=$(fetch "$PROM/api/v1/targets" | read_json '
  const jobs = new Set(data.data.activeTargets.filter(t => t.health === "up").map(t => t.labels.job));
  if (data.status !== "success" || !["app","node","prometheus"].every(job => jobs.has(job))) process.exitCode=1;
  else console.log([...jobs].sort().join(", "));
'); then
  ok "Prometheus: цели UP ($targets)"
else error 'Prometheus: проверьте цели app, node, prometheus'; fi
if fetch "$GRAFANA/api/health" | read_json 'if(data.database !== "ok") process.exitCode=1'; then
  ok 'Grafana отвечает'
else error 'Grafana недоступна'; fi
if command -v docker >/dev/null 2>&1 && logs=$(docker compose logs --no-color app 2>/dev/null); then
  err_count=$(printf '%s\n' "$logs" | grep -Eic '"level"[[:space:]]*:[[:space:]]*"error"' || true)
  printf 'Строк с ошибками в логах app: %s\n' "$err_count"
else
  printf '%s\n' 'Логи Docker не читались (локальный CLI/проект не найден).'
fi
printf 'Итого: OK=%d, FAIL=%d\n' "$pass" "$fail"
test "$fail" -eq 0
