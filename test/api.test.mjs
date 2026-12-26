import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createApi } from '../server/api.js';
import { getFirebaseAdmin } from '../server/admin.js';

test('admin modules load without network access', async () => {
  const admin = await getFirebaseAdmin();
  assert.equal(typeof admin.auth().verifyIdToken, 'function');
  assert.equal(typeof admin.firestore.FieldValue.arrayUnion, 'function');
});

test('auth and media routes enforce identity and hide provider details', async t => {
  const recorded = [];
  const auth = {
    verifyIdToken: async token => {
      if (token !== 'session') throw Error('invalid');
      return { uid: 'a', email: 'a@example.test' };
    },
    getUser: async () => ({ email: 'a@example.test', displayName: '<img>' }),
    generateEmailVerificationLink: async (_, settings) => settings.url,
    generatePasswordResetLink: async email => {
      if (email === 'absent@example.test') throw Object.assign(Error(), { code: 'auth/user-not-found' });
      if (email === 'error@example.test') throw Error('sensitive details');
      return 'reset';
    }
  };
  const api = createApi({
    getAdmin: async () => ({ auth: () => auth }), config: { CLIENT_URL:'https://app.example.test' },
    emailService: { sendVerificationEmail: (...args) => recorded.push(args), sendPasswordResetEmail: () => {} },
    cloudinary: { uploader: { destroy: async id => ({result: id.endsWith('item') ? 'ok' : 'not found'}) } }
  });
  const server = api.listen(0, '127.0.0.1');
  t.after(() => server.close());
  await once(server, 'listening');
  const post = (path, body, token = 'session') => fetch('http://127.0.0.1:' + server.address().port + '/api/' + path, {
    method:'POST', headers:{'Content-Type':'application/json',Authorization:'Bearer ' + token},body:JSON.stringify(body)
  });
  const verify = 'auth/send-verification', reset = 'auth/send-password-reset', media = 'cloudinary/delete';
  assert.equal((await post(verify, {}, '')).status,401);
  assert.equal((await post(verify, {email:'b@example.test'})).status,403);
  assert.equal((await post(verify, {email:'a@example.test',redirectUrl:'https://untrusted.test'})).status,200);
  assert.deepEqual(recorded,[['a@example.test','https://app.example.test','&lt;img&gt;']]);
  assert.equal((await post(reset, {email:123})).status,400);
  assert.deepEqual(await (await post(reset,{email:'absent@example.test'})).json(),await (await post(reset,{email:'a@example.test'})).json());
  const failed = await post(reset, {email:'error@example.test'});
  assert.equal(failed.status,503);
  assert.doesNotMatch(await failed.text(),/sensitive/);
  assert.equal((await post(media, {publicId:'aquachat/uploads/b/item'})).status,403);
  assert.equal((await post(media, {publicId:'aquachat/uploads/a/item'})).status,200);
  assert.equal((await post(media, {publicId:'aquachat/uploads/a/..'})).status,403);
  assert.equal((await post(media, {publicId:'x'.repeat(9000)})).status,413);
  for (let i = 0; i < 5; i++) await post(reset,{email:'limit@example.test'});
  assert.equal((await post(reset,{email:'limit@example.test'})).status,429);
});
