# Архитектура «Каблучка»

```mermaid
flowchart LR
    Client["Клиент / curl"] -->|"HTTP :3000"| App["Node.js 20 + Express"]
    App -->|"SQL через pg"| DB["PostgreSQL 16"]
    DB --> Volume[("Том postgres_data")]
    App -->|"JSON в stdout"| Logs["Логи Compose"]
    Prom["Prometheus :9090"] -->|"scrape /metrics каждые 15 с"| App
    Prom -->|"scrape /metrics :9100"| Node["Node Exporter"]
    Grafana["Grafana :3001"] -->|"PromQL"| Prom
    Engineer["Инженер"] --> Grafana
```

```mermaid
flowchart LR
    Feature["feature/*"] -->|"PR, линт, тесты"| Develop["develop"]
    Develop -->|"через релизную ветку и PR"| Main["main"]
    Main -->|"GitHub Actions"| GHCR["GHCR: sha-* и latest"]
    GHCR -->|"pull и compose up"| Ansible["Ansible: /opt/shoes"]
```

| Сервис | Что проверяет |
| --- | --- |
| app | HTTP, входные данные, правило готовности 72/24/1 и вызовы базы |
| db | Сохранение заявок; данные не теряются при пересоздании контейнера, если сохранён том |
| prometheus | Состояние целей, бизнес-счётчик, задержку HTTP, правила алертов |
| node-exporter | Метрики Linux-хоста или Linux-среды Docker Desktop |
| grafana | Наглядные панели на данных Prometheus |

Приложение создаёт таблицу `shoe_repairs` при старте и начинает слушать HTTP только после успешного подключения. Запросы к PostgreSQL параметризованы. Персональные поля заявки не включаются в логи или метки Prometheus. В HTTP-метрики добавляются шаблоны маршрутов, а не идентификаторы отдельных ресурсов. Последние создавали бы всё новые наборы меток.
