import { Copy, CornerUpLeft, Trash2, X } from 'lucide-react';

export default function MessageActionsMenu({
  message,
  mine,
  position,
  onClose,
  onReply, onEdit, onReact, onStar,
  onCopy,
  onDeleteForMe,
  onDeleteForEveryone
}) {
  if (!message) return null;

  const text = message.deletedForEveryone
    ? ''
    : message.body || (message.type === 'image' ? 'Photo' : message.type === 'video' ? 'Video' : message.fileName || '');

  return (
    <>
      <button type="button" className="fixed inset-0 z-50 bg-black/20" onClick={onClose} aria-label="Close menu" />
      <div
        className="fixed z-[60] min-w-[200px] animate-pop overflow-hidden rounded-2xl border border-aqua-100 bg-white py-1 shadow-soft-xl"
        style={{ top: Math.max(4, Math.min(position.top, window.innerHeight - 380)), left: Math.max(4, Math.min(position.left, window.innerWidth - 248)), maxHeight: "95dvh", overflowY: "auto" }}
        role="menu"
      >
        {!message.deletedForEveryone && !message.pending && <div className="flex gap-1 px-2 py-1">
          {['❤️','👍','😂','😮','😢','🙏'].map(emoji => <button key={emoji} type="button" role="menuitem"
            className="rounded-full p-1 text-xl hover:bg-cyan-50" onClick={() => { onReact(emoji); onClose(); }}>{emoji}</button>)}
        </div>}
        {!message.deletedForEveryone && !message.pending && <button type="button" role="menuitem" className="w-full px-4 py-2 text-left text-sm font-bold text-cyan-800 hover:bg-cyan-50" onClick={() => { onStar(); onClose(); }}>Toggle star</button>}
        {mine && message.type === 'text' && !message.pending && !message.deletedForEveryone &&
          <button type="button" role="menuitem" className="w-full px-4 py-3 text-left text-sm font-bold text-cyan-800 hover:bg-cyan-50" onClick={() => { onEdit(); onClose(); }}>Edit message</button>}

        {text && (
          <button type="button" role="menuitem" onClick={() => { onCopy(text); onClose(); }} className="flex w-full items-center gap-3 px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-aqua-50">
            <Copy size={16} />
            Copy
          </button>
        )}
        {!message.deletedForEveryone && (
          <button type="button" role="menuitem" onClick={() => { onReply(message); onClose(); }} className="flex w-full items-center gap-3 px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-aqua-50">
            <CornerUpLeft size={16} />
            Reply
          </button>
        )}
        <button type="button" role="menuitem" onClick={() => { onDeleteForMe(message); onClose(); }} className="flex w-full items-center gap-3 px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-aqua-50">
          <Trash2 size={16} />
          Delete for me
        </button>
        {mine && !message.deletedForEveryone && (
          <button type="button" role="menuitem" onClick={() => { onDeleteForEveryone(message); onClose(); }} className="flex w-full items-center gap-3 px-4 py-3 text-sm font-semibold text-rose-600 hover:bg-rose-50">
            <Trash2 size={16} />
            Delete for everyone
          </button>
        )}
        <button type="button" role="menuitem" onClick={onClose} className="flex w-full items-center gap-3 border-t border-aqua-50 px-4 py-3 text-sm font-semibold text-slate-500 hover:bg-aqua-50">
          <X size={16} />
          Cancel
        </button>
      </div>
    </>
  );
}
