'use strict';
const test = require('node:test');
const assert = require('node:assert');
const MockKv = require('./mockKv');
const KvClient = require('../server/db/KvClient');
const RemoteStorage = require('../server/db/RemoteStorage');
const BlobStore = require('../server/db/BlobStore');
const Vault = require('../server/security/Vault');
const Collection = require('../server/db/Collection');

const mock = new MockKv('t');
let kv;

test.before(async () => { kv = new KvClient(await mock.start(), 't'); });
test.after(async () => { await mock.stop(); });

test('gravacao com CAS recusa ponteiro desactualizado', async () => {
  const store = new RemoteStorage(kv, new Vault(Buffer.alloc(32, 7)), 'teste');
  const first = await store.save('c', [{ id: '1', v: 'a' }], '');
  assert.ok(first.ok);
  const stale = await store.save('c', [{ id: '1', v: 'b' }], '');
  assert.strictEqual(stale.ok, false);
  const loaded = await store.load('c', first.pointer);
  assert.deepStrictEqual(loaded.docs, [{ id: '1', v: 'a' }]);
});

test('ficheiros grandes sao divididos em blocos e recuperados', async () => {
  const blobs = BlobStore.create({ serverless: true, dataDir: '/tmp' }, kv, 'uploads');
  const data = Buffer.alloc(1_000_000, 9);
  await blobs.put('grande.bin', data);
  assert.ok(await blobs.has('grande.bin'));
  assert.ok((await blobs.get('grande.bin')).equals(data));
  await blobs.delete('grande.bin');
  assert.strictEqual(await blobs.has('grande.bin'), false);
});
