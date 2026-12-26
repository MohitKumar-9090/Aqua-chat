const repo = 'MohitKumar-9090/Aqua-chat-app';
export const releasesPage = 'https://github.com/' + repo + '/releases';
export const downloadUrl = releasesPage + '/latest/download/AquaChat.apk';

export async function latestAndroidRelease(signal) {
  const response = await fetch('https://api.github.com/repos/' + repo + '/releases/latest', {
    signal, credentials: 'omit', cache: 'no-store', headers: { Accept: 'application/vnd.github+json' }
  });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error('Unable to check GitHub Releases.');
  const release = await response.json();
  const tag = release.tag_name;
  if (release.prerelease || release.draft || !/^v\d+\.\d+\.\d+$/.test(tag)) return null;
  const asset = release.assets?.find(a => a.name === 'AquaChat.apk' && a.state === 'uploaded' &&
    Number.isSafeInteger(a.size) && a.size > 0 &&
    a.browser_download_url === releasesPage + '/download/' + tag + '/AquaChat.apk');
  if (!asset) return null;
  return { version: tag, size: (asset.size / 1048576).toFixed(1) + ' MiB',
    notes: releasesPage + '/tag/' + tag, checksum: /^sha256:[\da-f]{64}$/.test(asset.digest) ? asset.digest.slice(7) : null };
}
