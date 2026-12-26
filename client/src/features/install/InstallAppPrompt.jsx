import { useEffect, useRef, useState } from 'react';
import { Download, ExternalLink, RefreshCw, X } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { downloadUrl, latestAndroidRelease, releasesPage } from '../../config/download.js';

export default function InstallAppPrompt({ onClose }) {
  const dialog = useRef(null);
  const [request, refresh] = useState(0);
  const [result, setResult] = useState({});
  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    const timeout = setTimeout(() => controller.abort(), 10000);
    setResult({});
    latestAndroidRelease(controller.signal).then(release => {
      if (active) setResult(release ? { release } : { error: 'No stable Android download is available yet.' });
    }).catch(() => {
      if (active) setResult({ error: 'Couldn’t reach GitHub. Check your connection and try again.' });
    }).finally(() => clearTimeout(timeout));
    return () => { active = false; clearTimeout(timeout); controller.abort(); };
  }, [request]);
  const { release, error } = result;
  return (
    <dialog ref={dialog} aria-labelledby="android-title" onCancel={onClose}
      onClick={event => { if (event.target === dialog.current) onClose(); }}
      className="m-auto max-h-[92dvh] w-[min(94vw,28rem)] overflow-y-auto rounded-3xl bg-white text-slate-800 shadow-2xl backdrop:bg-slate-950/50 backdrop:backdrop-blur-sm">
      <div className="p-6">
        <div className="flex items-center gap-3">
          <img src="/icon-192.png" alt="" width="52" height="52" className="rounded-2xl" />
          <div className="flex-1"><h2 id="android-title" className="text-xl font-black text-cyan-950">Aqua Chat</h2>
            <p className="text-sm text-slate-600">Android 7.0 and newer</p></div>
          <button type="button" onClick={onClose} aria-label="Close download" className="rounded-full p-3 hover:bg-slate-100"><X size={20}/></button>
        </div>
        {release ? <>
          <div className="my-5 flex items-center gap-4 rounded-2xl bg-cyan-50 p-3">
            <QRCodeSVG value={downloadUrl} size={112} marginSize={4} title="Scan to download the Android APK" className="shrink-0"/>
            <div className="text-sm"><strong>{release.version} · {release.size}</strong>
              <p className="my-1">Scan with your Android camera to download.</p>
              <a className="font-bold text-cyan-800 underline" href={release.notes} target="_blank" rel="noreferrer">Release notes</a>
            </div>
          </div>
          <a href={downloadUrl} className="flex items-center justify-center gap-2 rounded-2xl bg-cyan-700 p-3 font-bold text-white hover:bg-cyan-800"><Download size={18}/>Download AquaChat.apk</a>
          <ol className="my-4 list-decimal space-y-1 pl-5 text-sm">
            <li>Open AquaChat.apk from Downloads.</li>
            <li>If prompted, allow this browser to install apps.</li>
            <li>Tap Install, then turn that permission off again.</li>
          </ol>
          {release.checksum && <details className="mb-3 text-xs"><summary>SHA-256 checksum</summary><code className="break-all">{release.checksum}</code></details>}
          <p className="text-sm text-slate-600">If the download fails, try the release page.</p>
        </> : <div className="my-5 rounded-2xl bg-cyan-50 p-4 text-sm" role="status">
          <p>{error || 'Checking for a stable Android release…'}</p>
          {error && <button type="button" onClick={() => refresh(n => n + 1)} className="mt-3 flex items-center gap-2 font-bold text-cyan-800"><RefreshCw size={15}/>Try again</button>}
        </div>}
        <a href={releasesPage} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1 text-sm font-bold text-cyan-800 underline">GitHub Releases <ExternalLink size={14}/></a>
      </div>
    </dialog>
  );
}
