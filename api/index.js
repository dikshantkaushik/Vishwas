import app, { ensureDB } from '../server/src/server.js';

export default async function handler(req, res) {
  await ensureDB();
  return app(req, res);
}
