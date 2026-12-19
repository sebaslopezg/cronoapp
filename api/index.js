import { buildApp } from '../server/app.js';

const app = buildApp({ logger: false });

export default async function handler(req, res) {
  await app.ready();
  app.server.emit('request', req, res);
}
