import { lazy, Suspense, useState } from 'react';
import { Download } from 'lucide-react';
const Prompt = lazy(() => import('./InstallAppPrompt.jsx'));

export default function DownloadButton({ compact = false }) {
  const [open, setOpen] = useState(false);
  return <>
    <button type="button" title="Download Aqua Chat App" aria-label="Download Aqua Chat App"
      aria-haspopup="dialog" onClick={() => setOpen(true)}
      className={compact ? 'rounded-2xl bg-cyan-700 p-2.5 text-white hover:bg-cyan-800' :
        'mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-cyan-50 py-3 text-sm font-bold text-cyan-800 hover:bg-cyan-100'}>
      <Download size={18}/>{!compact && 'Download Aqua Chat App'}
    </button>
    {open && <Suspense fallback={<span role="status">Loading…</span>}><Prompt onClose={() => setOpen(false)}/></Suspense>}
  </>;
}
