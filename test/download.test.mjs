import test from 'node:test';
import assert from 'node:assert/strict';
import { latestAndroidRelease, releasesPage, downloadUrl } from '../client/src/config/download.js';

test('only a complete stable first-party APK enables the exact latest URL', async t => {
  const asset = { name:'AquaChat.apk', state:'uploaded', size:2097152, browser_download_url:releasesPage+'/download/v1.2.0/AquaChat.apk' };
  const release = { tag_name:'v1.2.0', assets:[asset] };
  let response;
  t.mock.method(globalThis, 'fetch', async url => {
    assert.equal(url,'https://api.github.com/repos/MohitKumar-9090/Aqua-chat-app/releases/latest');
    return response;
  });
  for (const invalid of [{draft:true},{prerelease:true},{assets:[]},{assets:[{...asset,size:0}]},{assets:[{...asset,name:'Aquachat.apk'}]},{assets:[{...asset,browser_download_url:'https://untrusted.test'}]}]) {
    response = Response.json({...release,...invalid});
    assert.equal(await latestAndroidRelease(),null);
  }
  response = new Response(null, {status:404});
  assert.equal(await latestAndroidRelease(),null);
  response = new Response(null, {status:403});
  await assert.rejects(latestAndroidRelease);
  response = Response.json(release);
  assert.equal((await latestAndroidRelease()).size,'2.0 MiB');
  assert.equal(downloadUrl,'https://github.com/MohitKumar-9090/Aqua-chat-app/releases/latest/download/AquaChat.apk');
});
