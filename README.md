# Каблучок — ремонт обуви

**Студент:** Маркулов Ислам Рамазанович, 3Р1.24.

Индивидуальный DevOps-проект: сервис обувной мастерской сохраняет заявки в PostgreSQL, рассчитывает срок готовности и отдаёт метрики. Имя рабочего проекта и предполагаемого репозитория: `shoes-devops`.

| Поле | Смысл |
| --- | --- |
| `client` | имя клиента |
| `item` | работа |
| `pairs` | число пар, положительное целое |
| `urgency` | `standard` — 72 ч; `urgent` — 24 ч; `express` — 1 ч |
| `ready_hours` | вычисляет сервер, клиент не задаёт |

## Локальный стенд

Нужны Node.js 20+, Docker с Compose v2 и curl. В Linux/macOS копируйте настройки через `cp .env.example .env && chmod 600 .env`; в PowerShell можно использовать `Copy-Item .env.example .env`. Заполните в `.env` собственные длинные пароли DB_PASSWORD и GRAFANA_PASSWORD и, если нужна публикация, имя DOCKERHUB_USER. В репозитории сохраняется только образец без паролей. Не включайте сервер в публичную сеть: приложение учебное, без пользовательской авторизации.

```sh
docker compose config --quiet
docker compose up -d --build
docker compose ps
bash scripts/check.sh
```

- API / health / metrics: http://localhost:3000
- Prometheus: http://localhost:9090
- Grafana: http://localhost:3001, пользователь `admin`, пароль из `.env`
- PostgreSQL работает в сети Compose; том переживает `docker compose down`

| Метод | Путь | Результат |
| --- | --- | --- |
| GET | `/` | Название приложения |
| GET | `/health` | 200 и состояние БД, при отказе 503 |
| GET | `/metrics` | Формат Prometheus |
| GET | `/api/shoe-repairs` | Список заявок |
| GET | `/api/shoe-repairs/:id` | Одна заявка или 404 |
| POST | `/api/shoe-repairs` | 201 либо 400 со списком ошибок |
| DELETE | `/api/shoe-repairs/:id` | 204 либо 404 |

Пример запроса в Bash:

```sh
curl -fsS -X POST http://localhost:3000/api/shoe-repairs \
  -H 'Content-Type: application/json' \
  --data '{"client":"Анна","item":"Замена набоек","pairs":2,"urgency":"express"}'
```

В ответе `"ready_hours":1`. При проверке мониторинга сделайте несколько запросов до открытия дашборда, обновите Prometheus Targets после 15–30 секунд. Для локальной проверки алерта остановите `docker compose stop app`, дождитесь срабатывания и верните `docker compose start app`. Не используйте `down -v`, если не хотите удалить данные.

## Проверки кода

```sh
npm ci
npm run lint
npm test
bash scripts/check-tdd.sh
```

Интеграционные тесты запускайте против отдельной тестовой PostgreSQL, указывая `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`. После настройки выполните `npm run test:integration`. Не направляйте их в чужую или производственную базу.

- В [docs/evidence/local-tdd.txt](docs/evidence/local-tdd.txt) настоящий локальный прогон: тест `express → 1` сначала падает при прежнем правиле, затем проходит в текущем коде. Скрипт строит старую версию во временной папке и не редактирует рабочие файлы. Этот лог **не** заменяет красный и зелёный статус на GitHub.
- В [docs/evidence/local-postgresql.txt](docs/evidence/local-postgresql.txt) проверка на реальной PostgreSQL из локального окружения. Это не снимок Docker Compose или CI.
- Подробности стенда: [docs/architecture.md](docs/architecture.md).

## Git-flow, Docker Hub, GitHub Actions

При выполнении этапов используйте свою историю, не сливайте финальный код одним коммитом вместо этапов. Рабочие ветки `feature/structure`, `feature/app`, `feature/tests`, `feature/docker`, `feature/compose`, `feature/pipeline` и `feature/express-level` сливаются через PR в `develop`. Для express сначала добавьте тест с ожиданием 1, дождитесь красной проверки, затем исправьте правило и дождитесь зелёной.

В настройках GitHub потребуйте PR и успешные `lint` и `test` для `main` и `develop`; проверьте, что обход защиты отключён. Выпуск: ветка `release/1.0.0`, PR в `main`, аннотированный тег `v1.0.0` на итоговом коммите, обратное слияние в `develop` через PR. CI публикует образ GHCR только при успешном push/слиянии в `main`: `ghcr.io/<владелец>/shoes-devops:sha-<хеш>` и `:latest`.

Если нужен отдельный этап Docker Hub, войдите на своём компьютере через `docker login`, затем замените LOGIN:

```sh
docker build -t LOGIN/shoes-api:1.0 .
docker tag LOGIN/shoes-api:1.0 LOGIN/shoes-api:latest
docker push LOGIN/shoes-api:1.0
docker push LOGIN/shoes-api:latest
```

Публикация выполняется только владельцем по его решению: этот архив не подтверждает наличие репозитория, историю PR, публикацию или внешний CI.

## Развёртывание Ansible

Плейбук рассчитан на Linux или macOS с доступным Docker Compose. В WSL выполняйте его из Linux-среды. Если пакет GHCR приватный, обеспечьте авторизованный доступ к образу локально до запуска. В каталоге `ansible` создайте зашифрованный `secrets.yml` командой `ansible-vault create secrets.yml`. Поля: `ghcr_user`, `db_password`, `grafana_password`; формат в `secrets.example.yml`. Пароли не короче 20 символов из букв, цифр, подчёркиваний и дефисов.

```sh
cd ansible
ansible-inventory -i inventory.ini --graph
ansible-playbook -i inventory.ini deploy.yml --check -K --ask-vault-pass
ansible-playbook -i inventory.ini deploy.yml -K --ask-vault-pass
ansible-playbook -i inventory.ini deploy.yml -K --ask-vault-pass
```

Плейбук копирует файлы, создаёт `.env` с правами 600, подтягивает образ и проверяет `/health`. По умолчанию системные пакеты не устанавливаются. На Ubuntu можно отдельно разрешить установку Compose опцией `-e install_docker_if_missing=true`. Перед применением освободите порты, остановив свой локальный стенд разработки.

## Что приложить к портфолио

Сделайте собственные скриншоты после реального запуска и подпишите этапы: ветки и репозиторий; дерево и права `.env` (без значений); ответы API; тесты; Docker и контейнеры; Prometheus Targets и правило; Grafana с данными; проверочный скрипт; теги и CI; публичные/разрешённые ссылки; два прогона Ansible. Не подменяйте их изображениями из методички.
