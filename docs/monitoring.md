# Проверка мониторинга на своём компьютере

Нужны Docker с Compose, bash, curl и Node.js. В локальном файле `.env`
(пример в `.env.example`) задай `DB_PASSWORD` и `GRAFANA_PASSWORD`.
Пароли не коммить. Порты веб-интерфейсов доступны только с этого компьютера.

```bash
docker compose config --quiet
docker compose up -d --build
docker compose ps
docker compose exec app whoami
curl -fsS http://127.0.0.1:3000/health
bash scripts/check.sh
```

Первый опрос Prometheus может занять до 15 секунд. Открой:

- приложение: http://127.0.0.1:3000/
- цели Prometheus: http://127.0.0.1:9090/targets
- алерты Prometheus: http://127.0.0.1:9090/alerts
- дашборд Grafana: http://127.0.0.1:3001/d/shoes (пользователь `admin`; пароль из `.env`).

Сгенерируй несколько запросов и создай тестовую заявку для бизнес-метрики.
Том Grafana хранит настройки входа; изменение пароля в переменной после
первого запуска не меняет уже сохранённый пароль автоматически.
Порт node-exporter 9100 открыт только внутри Compose. Его исходная
конфигурация соответствует стенду; на Docker Desktop это Linux-среда
контейнеров, а не метрики macOS/Windows напрямую.

Только в своём учебном стенде проверь алерт:

```bash
docker compose stop app
# Через 1,5–2 минуты AppDown должен перейти в Firing.
curl -fsS http://127.0.0.1:9090/api/v1/alerts
docker compose start app
bash scripts/check.sh
```

Для проверки сохранения заявки используй `docker compose down` и снова
`docker compose up -d`; флаг `-v` здесь не нужен: он удаляет тома.
Имитацию состояния алертов можно повторить без Docker и без остановки
сервиса: `cd monitoring && promtool test rules alerts.test.yml`.

Фактические проверки этой подготовки перечислены в
[evidence/monitoring-local.txt](evidence/monitoring-local.txt). Локальный
Docker Engine не запускался; для защиты сделай свои скриншоты
после указанного прогона.
