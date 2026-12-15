'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync, existsSync } = require('node:fs');
const { join } = require('node:path');
const vm = require('node:vm');
const { webcrypto } = require('node:crypto');
const root = join(__dirname, '..');
const app = readFileSync(join(root, 'web/app.js'), 'utf8');

// Load the production data model and crypto helpers without booting the browser UI.
function journalContext() {
  const model = app.slice(app.indexOf('const moods='), app.indexOf('function toast(msg)'));
  const crypto = app.slice(app.indexOf('function sanitizeEntries('), app.indexOf('function persist('));
  const context = vm.createContext({
    crypto: webcrypto, TextEncoder, TextDecoder, btoa, atob,
    Uint8Array, console,
  });
  vm.runInContext(model + crypto, context);
  return context;
}
test('model validates dates, handles Unicode and rejects duplicate entries', () => {
  const c = journalContext();
  const result = vm.runInContext(`(() => {
    const e = emptyEntry('2026-12-15');
    e.title = 'मेरी डायरी';
    e.body = 'A quiet day';
    e.tags = ['daily', 'daily'];
    return JSON.stringify({
      leap: validDate('2024-02-29'), invalid: validDate('2023-02-29'),
      words: wordCount(e.body), entries: sanitizeEntries([e]),
    });
  })()`, c);
  const data = JSON.parse(result);
  assert.equal(data.leap, true);
  assert.equal(data.invalid, false);
  assert.equal(data.words, 3);
  assert.equal(data.entries[0].title, 'मेरी डायरी');
  assert.deepEqual(data.entries[0].tags, ['daily']);
  assert.throws(() => vm.runInContext('const e = emptyEntry(); sanitizeEntries([e,e]);', c), /duplicate/i);
});
test('AES-GCM encrypts and decrypts; wrong passwords and tampering reject', async () => {
  const c = journalContext();
  const result = await vm.runInContext(`(async () => {
    const entry = emptyEntry('2026-12-15');
    entry.body = 'Private memory';
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const key = await derive('test-password-only', salt);
    const record = await encrypt(JSON.stringify([entry]), key, b64(salt));
    return JSON.stringify({ record, roundTrip: (await decrypt(record,'test-password-only')).entries });
  })()`, c);
  const data = JSON.parse(result);
  assert.equal(data.record.encrypted, true);
  assert.ok(!JSON.stringify(data.record).includes('Private memory'));
  assert.equal(data.roundTrip[0].body, 'Private memory');
  c.record = data.record;
  await assert.rejects(vm.runInContext("decrypt(record, 'incorrect-password')", c));
  const bytes = Buffer.from(data.record.data, 'base64');
  bytes[0] ^= 1;
  c.record = { ...data.record, data: bytes.toString('base64') };
  await assert.rejects(vm.runInContext("decrypt(record, 'test-password-only')", c));
});
test('all referenced offline assets are present', () => {
  const web = join(root, 'web');
  const manifest = JSON.parse(readFileSync(join(web, 'manifest.webmanifest'), 'utf8'));
  for (const icon of manifest.icons) assert.ok(existsSync(join(web, icon.src)), icon.src);
  const worker = readFileSync(join(web, 'sw.js'), 'utf8');
  const list = worker.match(/const ASSETS=(\[[^;]+\])/)[1];
  const assets = vm.runInNewContext(list);
  for (const asset of assets) assert.ok(existsSync(join(web, asset)), asset);
  assert.ok(readFileSync(join(web, 'index.html'), 'utf8').includes('app.js'));
});
