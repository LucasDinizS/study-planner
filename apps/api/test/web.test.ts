import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import request from 'supertest';
import { afterAll, expect, it } from 'vitest';
import { createApp } from '../src/app.ts';
import { connect } from '../src/db/client.ts';

const webRoot = mkdtempSync(join(tmpdir(), 'web-'));
mkdirSync(join(webRoot, 'assets'));
writeFileSync(join(webRoot, 'index.html'), '<title>App</title>');
writeFileSync(join(webRoot, 'assets/app.js'), '');
afterAll(() => rmSync(webRoot, { recursive: true }));

it('serves the web app on every page, without hiding missing files or API routes', async () => {
  const app = createApp(await connect({}), { webRoot });
  for (const path of ['/', '/new', '/plans/123']) {
    const { text } = await request(app).get(path).expect(200);
    expect(text).toContain('App');
  }
  await request(app).get('/assets/app.js').expect(200).expect('Cache-Control', /immutable/);
  await request(app).get('/assets/old.js').expect(404);
  await request(app).get('/api/nope').expect(404).expect('Content-Type', /json/);
});
