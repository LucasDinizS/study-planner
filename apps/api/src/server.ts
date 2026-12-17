import { fileURLToPath } from 'node:url';
import { createAccountService } from './accounts.ts';
import { createApp } from './app.ts';
import { connect } from './db/client.ts';

try {
  process.loadEnvFile(fileURLToPath(new URL('../.env', import.meta.url)));
} catch {
  // No .env file: defaults and the real environment apply.
}

const port = Number(process.env.PORT ?? 3333);
// Local only by default. Set HOST=0.0.0.0 when deploying.
const host = process.env.HOST ?? 'localhost';
const isProduction = process.env.NODE_ENV === 'production';
if (isProduction && !process.env.DATABASE_URL) {
  throw new Error('Set DATABASE_URL in production: the embedded database would be lost on every deploy');
}
const db = await connect({
  url: process.env.DATABASE_URL,
  dataDir: fileURLToPath(new URL('../.data', import.meta.url)),
});

const accounts = createAccountService(db);
const cleanUp = () => accounts.cleanUp().catch((error) => console.error('Cleanup failed', error));
void cleanUp();
setInterval(cleanUp, 86_400_000).unref();

const webRoot = isProduction ? fileURLToPath(new URL('../../web/dist', import.meta.url)) : undefined;
const server = createApp(db, { webRoot }).listen(port, host, () => console.log(`API listening on http://${host}:${port}`));

// Let requests in progress finish when the host replaces this instance.
process.once('SIGTERM', () => server.close(() => process.exit()));
