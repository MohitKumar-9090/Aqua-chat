import { memo, useState, useRef } from 'react';
import { Check, CheckCheck, FileText, Loader2 } from 'lucide-react';
import { formatTime } from '../../utils/chat.js';
import { highlightText } from '../../utils/highlightText.jsx';
import { formatFileSize } from '../../utils/messageMedia.js';
import { optimizeCloudinaryUrl } from '../../services/cloudinary.js';

function LazyImage({ src, alt, className }) {
  const [loaded, setLoaded] = useState(false);
  return (
    <div className="relative">
      {!loaded && <div className={`${className} animate-pulse bg-aqua-100/80`} />}
      <img
        src={src}
        alt={alt}
        loading="lazy"
        decoding="async"
        onLoad={() => setLoaded(true)}
        className={`${className} ${loaded ? 'opacity-100' : 'absolute inset-0 h-0 w-0 opacity-0'}`}
      />
    </div>
  );
}

function MediaContent({ message }) {
  if (message.deletedForEveryone || !/^https:\/\//i.test(message.mediaUrl || '')) return null;

  if (message.type === 'image' && message.mediaUrl) {
    const optimizedSrc = optimizeCloudinaryUrl(message.mediaUrl, { width: 640, quality: 'auto', format: 'auto' });
    return <LazyImage src={optimizedSrc} alt="" className="mb-2 max-h-72 w-full rounded-2xl object-cover" />;
  }
  if (message.type === 'video' && message.mediaUrl) {
    const optimizedSrc = optimizeCloudinaryUrl(message.mediaUrl, { quality: 'auto', format: 'auto' });
    return <video src={optimizedSrc} controls preload="metadata" playsInline className="mb-2 max-h-72 w-full rounded-2xl bg-black/10" />;
  }
  if ((message.type === 'voice' || message.type === 'audio') && message.mediaUrl) {
    return <audio src={message.mediaUrl} controls preload="metadata" className="mb-2 w-full min-w-[200px] max-w-sm" />;
  }
  if (message.type === 'file' && message.mediaUrl) {
    return (
      <a
        href={message.mediaUrl}
        target="_blank"
        rel="noreferrer"
        className="mb-2 flex items-center gap-3 rounded-2xl border border-white/20 bg-black/5 px-3 py-2.5 text-sm font-semibold"
      >
        <FileText size={20} className="shrink-0" />
        <span className="min-w-0 truncate">{message.fileName || 'Download file'}</span>
        {message.fileSize ? <span className="shrink-0 text-xs opacity-80">{formatFileSize(message.fileSize)}</span> : null}
      </a>
    );
  }
  return null;
}

function MessageBubble({
  message,
  mine,
  searchQuery = '',
  showSender,
  selected,
  selectionMode,
  onToggleSelect,
  onOpenActions,
  onLongPress
}) {
  const deleted = message.deletedForEveryone;
  const longPressTimer = useRef(null);

  const formatCallDuration = (ms) => {
    const totalSeconds = Math.floor(ms / 1000);
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  };

  const startPress = (event) => {
    if (selectionMode || !event.touches?.length) return;
    const point = event.touches[0];
    longPressTimer.current = window.setTimeout(() => {
      onLongPress(message, { x: point.clientX, y: point.clientY });
    }, 420);
  };

  const endPress = () => {
    if (longPressTimer.current) clearTimeout(longPressTimer.current);
  };

  const handleClick = () => {
    if (selectionMode) onToggleSelect(message._id);
  };

  const handleContext = (event) => {
    event.preventDefault();
    if (selectionMode) return;
    onOpenActions(message, { x: event.clientX, y: event.clientY });
  };

  return (
    <div
      className={`flex animate-floatIn ${mine ? 'justify-end' : 'justify-start'}`}
      onClick={handleClick}
      onContextMenu={handleContext}
      onTouchStart={startPress}
      onTouchEnd={endPress}
      onTouchCancel={endPress}
    >
      {selectionMode && (
        <div className={`mr-2 flex items-center ${mine ? 'order-first' : ''}`}>
          <span className={`flex h-5 w-5 items-center justify-center rounded-full border-2 ${selected ? 'border-cyan-500 bg-cyan-500' : 'border-slate-300 bg-white'}`}>
            {selected ? <span className="h-2 w-2 rounded-full bg-white" /> : null}
          </span>
        </div>
      )}
      <div
        className={`message-bubble ${mine ? 'message-bubble-outgoing' : 'message-bubble-incoming'} max-w-[88%] sm:max-w-[85%] rounded-2xl px-4 py-2.5 shadow-soft sm:px-5 sm:py-3 ${
          mine
            ? `rounded-br-md bg-gradient-to-br from-cyan-500 to-aqua-400 text-white ${selected ? 'ring-2 ring-cyan-200' : ''}`
            : `rounded-bl-md border border-aqua-100/60 bg-white text-slate-800 ${selected ? 'ring-2 ring-cyan-300' : ''}`
        } ${message.pending ? 'opacity-80' : ''}`}
      >
        {showSender && !mine && <p className="mb-1.5 text-xs font-black text-cyan-600">{message.sender?.displayName}</p>}

        {message.replyTo && !deleted && (
          <div className={`message-reply-preview mb-2 rounded-xl border-l-4 px-2.5 py-1.5 text-xs ${mine ? 'border-cyan-100/80 bg-white/15' : 'border-cyan-400 bg-aqua-50/80'}`}>
            <p className="font-bold opacity-90">Reply</p>
            <p className="truncate opacity-80">{message.replyTo.body || message.replyTo.type}</p>
          </div>
        )}

        {deleted ? (
          <p className={`text-sm italic ${mine ? 'text-cyan-50/90' : 'text-slate-500'}`}>This message was deleted</p>
        ) : message.type === 'call' ? (
          <div className="call-message-card mb-2 rounded-2xl border border-cyan-100/80 bg-aqua-50/90 px-4 py-3 text-sm font-semibold text-slate-700">
            <p>{message.body || `${message.callType === 'video' ? 'Video call' : 'Voice call'} ${message.callStatus || (message.duration ? 'Completed' : 'Missed')}`}</p>
            {message.duration ? <p className="mt-1 text-xs text-slate-500">Duration: {formatCallDuration(message.duration)}</p> : null}
          </div>
        ) : (
          <>
            <MediaContent message={message} />
            {message.body && (
              <p className="whitespace-pre-wrap break-words text-sm leading-6">{highlightText(message.body, searchQuery)}</p>
            )}
          </>
        )}

        <div className={`message-meta mt-2 flex items-center justify-end gap-1.5 text-xs ${mine ? 'text-cyan-50' : 'text-slate-400'}`}>
          {message.pending && <Loader2 size={12} className="animate-spin" />}
          {message.status === 'failed' && <span className="font-semibold text-rose-300">Failed</span>}
          {!deleted && Object.keys(message.reactions ?? {}).length > 0 && <span className="rounded-full bg-white px-2 text-slate-800">{[...new Set(Object.values(message.reactions))].join(' ')} {Object.keys(message.reactions).length}</span>}
          {!deleted && message.editedAt && 'Edited · '}{formatTime(message.createdAt)}
          {mine && !message.pending && message.status !== 'failed' && (
            (() => {
              const isSeen = Array.isArray(message.seenBy) && message.seenBy.some(id => id !== message.senderId);
              const isDelivered = Array.isArray(message.deliveredTo) && message.deliveredTo.some(id => id !== message.senderId);
              if (isSeen) {
                return <CheckCheck size={13} className="text-emerald-300" />;
              }
              if (isDelivered) {
                return <CheckCheck size={13} className="text-cyan-100" />;
              }
              return <Check size={13} className="text-cyan-200" />;
            })()
          )}
        </div>
      </div>
    </div>
  );
}

export default memo(MessageBubble);
