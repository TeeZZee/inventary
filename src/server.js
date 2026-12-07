const { config, validateConfig } = require('./config');
const db = require('./db');
const app = require('./app');

validateConfig();
const server = app.listen(config.port, config.host, () => console.log(`Инвентарь · HTTP :${config.port}`));

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => server.close(async () => {
    await db.$disconnect();
    process.exit(0);
  }));
}
