const express = require('express');
const { pool } = require('./db');
const { calcReadyHours, validate } = require('./rules');
const { log } = require('./log');
const m = require('./metrics');

const app = express();
app.disable('x-powered-by');
app.use((req, res, next) => {
  const elapsed = m.httpDuration.startTimer();
  res.once('finish', () => {
    const labels = {
      method: req.method,
      route: req.route?.path || 'unknown',
      status: String(res.statusCode),
    };
    m.httpRequests.inc(labels);
    elapsed(labels);
  });
  next();
});
app.use(express.json({ limit: '32kb' }));

app.get('/', (_req, res) => res.type('text/plain').send('Каблучок — ремонт обуви'));
app.get('/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok', db: 'up' });
  } catch {
    res.status(503).json({ status: 'error', db: 'down' });
  }
});
app.get('/metrics', async (_req, res) => {
  res.type(m.register.contentType).send(await m.register.metrics());
});
app.get('/api/shoe-repairs', async (_req, res) => {
  const { rows } = await pool.query('SELECT * FROM shoe_repairs ORDER BY id');
  res.json(rows);
});

function repairId(req, res, next) {
  const raw = req.params.id;
  const id = Number(raw);
  if (!/^\d+$/.test(raw) || !Number.isInteger(id) || id < 1 || id > 2147483647) {
    return res.status(400).json({ error: 'id должен быть положительным целым числом' });
  }
  res.locals.id = id;
  next();
}

app.get('/api/shoe-repairs/:id', repairId, async (_req, res) => {
  const { rows } = await pool.query('SELECT * FROM shoe_repairs WHERE id = $1', [res.locals.id]);
  if (!rows.length) return res.status(404).json({ error: 'запись не найдена' });
  res.json(rows[0]);
});
app.post('/api/shoe-repairs', async (req, res) => {
  const body = req.body || {};
  const errors = validate(body);
  if (errors.length) return res.status(400).json({ errors });
  const { client, item, pairs, urgency } = body;
  const { rows } = await pool.query(
    'INSERT INTO shoe_repairs (client, item, pairs, urgency, ready_hours) VALUES ($1, $2, $3, $4, $5) RETURNING *',
    [client.trim(), item.trim(), pairs, urgency, calcReadyHours(urgency)],
  );
  m.created.inc({ urgency });
  log('info', 'запись создана', { id: rows[0].id, urgency });
  res.status(201).json(rows[0]);
});
app.delete('/api/shoe-repairs/:id', repairId, async (_req, res) => {
  const { rowCount } = await pool.query('DELETE FROM shoe_repairs WHERE id = $1', [res.locals.id]);
  if (!rowCount) return res.status(404).json({ error: 'запись не найдена' });
  res.status(204).end();
});
app.use((_req, res) => res.status(404).json({ error: 'маршрут не найден' }));
app.use((err, _req, res, _next) => {
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'тело запроса должно содержать корректный JSON' });
  }
  if (err.type === 'entity.too.large') {
    return res.status(413).json({ error: 'тело запроса слишком большое' });
  }
  log('error', 'ошибка обработки запроса', { code: err.code || 'unclassified' });
  res.status(500).json({ error: 'внутренняя ошибка сервера' });
});
module.exports = app;
