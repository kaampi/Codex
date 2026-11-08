import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { openCore, createCoreServer } from './core.mjs';
import { createPairing } from './pairing.mjs';

test('pairing requires approval, private proof, expiry and single-use claim', () => {
  let now = 0, issued = 0;
  const pairing = createPairing({ provision: app => { issued++; return app; }, recordAdminAction() {} }, () => now);
  const attempt = pairing.begin('sandbox');
  assert.equal(issued, 0);
  assert.equal(pairing.claim(attempt.id, attempt.secret).state, 'pending');
  assert.equal(JSON.stringify(pairing.list()).includes(attempt.secret), false);
  assert.throws(() => pairing.claim(attempt.id, '0'.repeat(64)));
  pairing.decide(attempt.id, true);
  assert.equal(issued, 0);
  assert.equal(pairing.claim(attempt.id, attempt.secret).token, 'sandbox');
  assert.equal(issued, 1);
  assert.throws(() => pairing.claim(attempt.id, attempt.secret));
  const denied = pairing.begin('comic'); pairing.decide(denied.id, false);
  assert.equal(pairing.claim(denied.id, denied.secret).state, 'denied');
  assert.equal(issued, 1);
  const expired = pairing.begin('storybook'); now += 300001;
  assert.throws(() => pairing.decide(expired.id, true));
  assert.throws(() => pairing.begin('admin'));
});

test('Audiobook pairing requires local admin approval and preserves existing app keys', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'kaampi-pair-'));
  const path = join(dir, 'core.db');
  const legacy = new DatabaseSync(path);
  legacy.exec("CREATE TABLE app_keys (key_hash TEXT PRIMARY KEY, app TEXT NOT NULL CHECK(app IN ('storybook','sandbox','comic')))");
  const app = 'a'.repeat(64);
  legacy.prepare('INSERT INTO app_keys VALUES (?, ?)').run(createHash('sha256').update(app).digest('hex'), 'sandbox');
  legacy.close();
  const core = openCore(path);
  const admin = core.provisionAdmin();
  const server = createCoreServer(core);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  const post = (path, body, headers={}) => fetch(base+path,{method:'POST',headers:{'content-type':'application/json; charset=utf-8',...headers},body:JSON.stringify(body)});
  try {
    assert.equal(core.authenticate(app), 'sandbox');
    assert.equal((await post('/v1/pairing',{app:'audiobook'},{origin:'https://example.com'})).status,403);
    assert.equal((await post('/v1/pairing',{app:'audiobook'},{'content-type':'text/plain'})).status,405);
    const attempt = await (await post('/v1/pairing',{app:'audiobook'})).json();
    assert.equal(attempt.appName, 'kaampi Audiobook');
    assert.equal((await post('/admin/api/pairing',{id:attempt.id,approved:true},{authorization:`Bearer ${app}`})).status,401);
    assert.equal((await post('/admin/api/pairing',{id:attempt.id,approved:true},{authorization:`Bearer ${admin}`})).status,200);
    const claimed = await (await post(`/v1/pairing/${attempt.id}/claim`,{secret:attempt.secret})).json();
    assert.equal(claimed.state,'connected');
    assert.equal(core.authenticate(claimed.token),'audiobook');
    assert.equal((await post(`/v1/pairing/${attempt.id}/claim`,{secret:attempt.secret})).status,404);
    const reopened = openCore(path);
    try {
      assert.equal(reopened.authenticate(app), 'sandbox');
      assert.equal(reopened.authenticate(claimed.token), 'audiobook');
    } finally { reopened.close(); }
  } finally { await new Promise(resolve=>server.close(resolve));core.close();rmSync(dir,{recursive:true,force:true}); }
});
