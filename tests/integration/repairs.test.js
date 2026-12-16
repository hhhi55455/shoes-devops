const request = require('supertest');
const app = require('../../src/app');
const { pool, init } = require('../../src/db');

beforeAll(async () => { await init(); });
afterAll(async () => { await pool.end(); });

test('проверяет ответ / и реальное соединение с PostgreSQL', async () => {
  await request(app).get('/').expect(200).expect(/Каблучок/);
  const health = await request(app).get('/health').expect(200);
  expect(health.body).toEqual({ status: 'ok', db: 'up' });
});

test('создаёт, читает, перечисляет и удаляет заявки с реальной БД', async () => {
  const values = [['standard', 72], ['urgent', 24], ['express', 1]];
  const created = [];
  try {
    for (const [urgency, hours] of values) {
      const row = await request(app).post('/api/shoe-repairs').send({
        client: 'Анна', item: 'Набойки', pairs: 2, urgency,
      }).expect(201);
      created.push(row.body.id);
      expect(row.body).toMatchObject({ urgency, ready_hours: hours, pairs: 2 });
      const read = await request(app).get('/api/shoe-repairs/' + row.body.id).expect(200);
      expect(read.body.id).toBe(row.body.id);
    }
    const list = await request(app).get('/api/shoe-repairs').expect(200);
    expect(list.body.map((row) => row.id)).toEqual(expect.arrayContaining(created));
    const metrics = await request(app).get('/metrics').expect(200);
    expect(metrics.text).toMatch(/shoe_repairs_created_total\{urgency="express"\}\s+1/);
    expect(metrics.text).toMatch(/http_request_duration_seconds_bucket/);
  } finally {
    for (const id of created) await request(app).delete('/api/shoe-repairs/' + id).expect(204);
  }
  await request(app).get('/api/shoe-repairs/' + created[0]).expect(404);
  await request(app).delete('/api/shoe-repairs/' + created[0]).expect(404);
});
test('возвращает 400 для неверных данных и id', async () => {
  await request(app).post('/api/shoe-repairs').send({ pairs: -2 }).expect(400);
  await request(app).get('/api/shoe-repairs/oops').expect(400);
});
