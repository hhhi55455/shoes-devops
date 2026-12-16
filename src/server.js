const app = require('./app');
const { init, pool } = require('./db');
const { log } = require('./log');

const port = Number(process.env.PORT || 3000);
init().then(() => {
  const server = app.listen(port, '0.0.0.0', () => log('info', 'сервер запущен', { port }));
  function stop() {
    server.close(async () => { await pool.end(); process.exitCode = 0; });
  }
  process.once('SIGINT', stop);
  process.once('SIGTERM', stop);
}).catch((err) => {
  log('error', 'нет подключения к базе', { code: err.code || 'unclassified' });
  process.exitCode = 1;
});
