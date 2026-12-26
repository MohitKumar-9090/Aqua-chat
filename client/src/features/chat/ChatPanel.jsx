import { useCallback, useMemo, useState } from 'react';
import { directPeer } from '../../utils/chat.js';
import { downloadChatExport } from '../../utils/chatExport.js';
import { success as toastSuccess, error as toastError } from '../../utils/toast.js';
import { api, canContactUser } from '../../api.js';
import ChatHeader from './ChatHeader.jsx';
import ChatSelectionBar from './ChatSelectionBar.jsx';
import Composer from './Composer.jsx';
import MessageActionsMenu from './MessageActionsMenu.jsx';
import MessageList from './MessageList.jsx';

export default function ChatPanel({
  chat,
  me,
  messages,
  sendEpoch = 0,
  statuses = [],
  typing,
  blockState,
  isMobile,
  onBack,
  onAudio,
  onVideo,
  onSend,
  onUpload,
  onDeleteForMe,
  onDeleteForEveryone,
  onBulkDeleteForMe,
  onDeleteGroup,
  onOpenGroupInfo,
  onOpenUserInfo
}) {
  const meId = me._id || me.uid;
  const peer = useMemo(() => directPeer(chat, me), [chat, me]);
  const contactAllowed = chat.type !== 'direct' || canContactUser(blockState, peer?._id);
  const isBlocked = Boolean(peer?._id && blockState?.blocked?.has(peer._id));

  const [stars, setStars] = useState(null);
  const starred = stars?.chatId === chat._id ? stars.rows : null;
  const [editing, setEditing] = useState(null);
  const [replyTo, setReplyTo] = useState(null);
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState(() => new Set());
  const [actionMenu, setActionMenu] = useState(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const selectedMessages = useMemo(
    () => messages.filter((message) => selectedIds.has(message._id)),
    [messages, selectedIds]
  );

  const clearSelection = useCallback(() => {
    setSelectionMode(false);
    setSelectedIds(new Set());
  }, []);

  const toggleSelect = useCallback((messageId) => {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (next.has(messageId)) next.delete(messageId);
      else next.add(messageId);
      return next;
    });
  }, []);

  const copyText = async (text) => {
    try {
      await navigator.clipboard.writeText(text);
      toastSuccess('Copied to clipboard');
    } catch {
      toastError('Could not copy message');
    }
  };

  const handleCopySelected = async () => {
    const lines = selectedMessages
      .filter((m) => !m.deletedForEveryone)
      .map((m) => m.body || m.fileName || `[${m.type}]`)
      .filter(Boolean);
    if (!lines.length) return;
    await copyText(lines.join('\n'));
    clearSelection();
  };

  const handleDeleteSelected = async () => {
    try {
      await onBulkDeleteForMe(chat._id, [...selectedIds]);
      toastSuccess('Messages deleted');
      clearSelection();
    } catch (err) {
      toastError(err.message || 'Could not delete messages');
    }
  };

  const handleDeleteForMe = async (message) => {
    try {
      await onDeleteForMe(chat._id, message._id);
      toastSuccess('Message deleted for you');
    } catch (err) {
      toastError(err.message || 'Could not delete message');
    }
  };

  const handleDeleteForEveryone = async (message) => {
    try {
      await onDeleteForEveryone(chat._id, message._id);
      toastSuccess('Message deleted for everyone');
    } catch (err) {
      toastError(err.message || 'Could not delete message');
    }
  };

  const handleToggleBlock = async () => {
    if (!peer?._id) return;
    try {
      if (isBlocked) {
        await api.unblockUser(peer._id);
        toastSuccess('User unblocked');
      } else {
        await api.blockUser(peer._id);
        toastSuccess('User blocked');
      }
    } catch (err) {
      toastError(err.message || 'Could not update block status.');
    }
  };

  const handleDownload = async (format) => {
    try {
      const { messages: history } = await api.exportChatHistory(chat._id);
      const exportChat = {
        _id: chat._id,
        type: chat.type,
        name: chat.name,
        participants: chat.participants
      };
      downloadChatExport(exportChat, history, me, format);
      toastSuccess('Chat downloaded');
    } catch (err) {
      toastError(err.message || 'Could not download chat.');
    }
  };

  const actionMessage = actionMenu?.message;
  const actionMine = actionMessage && (actionMessage.senderId === meId || actionMessage.sender?._id === meId);
  const showTyping = contactAllowed ? typing : null;

  return (
    <>
      {selectionMode ? (
        <ChatSelectionBar
          count={selectedIds.size}
          onCopy={handleCopySelected}
          onDelete={handleDeleteSelected}
          onClear={clearSelection}
        />
      ) : (
        <ChatHeader
          chat={chat}
          me={me}
          typing={showTyping}
          statuses={statuses}
          searchOpen={searchOpen}
          searchQuery={searchQuery}
          onSearchOpen={() => setSearchOpen(true)}
          onSearchQueryChange={setSearchQuery}
          onSearchClose={() => {
            setStars(null);
            setSearchOpen(false);
            setSearchQuery('');
          }}
          onBack={onBack}
          onAudio={onAudio}
          onVideo={onVideo}
          callsEnabled={contactAllowed}
          isBlocked={isBlocked}
          onToggleBlock={handleToggleBlock}
          onDownloadTxt={() => handleDownload('txt')}
          onDownloadJson={() => handleDownload('json')}
          onDeleteGroup={onDeleteGroup}
          onOpenGroupInfo={onOpenGroupInfo}
          onOpenUserInfo={onOpenUserInfo}
        />
      )}

      {searchOpen && <div className="flex items-center gap-2 bg-white px-3 py-2 text-sm text-cyan-800"><button className="rounded-full bg-cyan-50 px-3 py-2 font-bold" onClick={async () => {
        if (starred) { setStars(null); return; }
        try { setStars({ chatId:chat._id, rows:await api.starred(chat._id) }); } catch { toastError('Could not load starred messages.'); }
      }}>{starred ? 'Show all' : '★ Starred messages'}</button>{starred && <span>{starred.length} starred</span>}</div>}
      <MessageList
        messages={searchOpen && starred ? starred : messages}
        me={me}
        chat={chat}
        sendEpoch={sendEpoch}
        searchQuery={searchOpen ? searchQuery : ''}
        selectionMode={selectionMode}
        selectedIds={selectedIds}
        onToggleSelect={toggleSelect}
        onEnterSelectionMode={(messageId) => {
          setSelectionMode(true);
          setSelectedIds(new Set([messageId]));
        }}
        onOpenActions={(message, position) => setActionMenu({ message, position })}
      />

      {!contactAllowed && chat.type === 'direct' && (
        <p className="border-t border-rose-100 bg-rose-50 px-4 py-2 text-center text-xs font-semibold text-rose-700">
          {isBlocked ? 'You blocked this user. Unblock to message or call.' : 'You cannot message or call this user.'}
        </p>
      )}

      <Composer
        chat={chat}
        replyTo={replyTo}
        onClearReply={() => setReplyTo(null)}
        disabled={!contactAllowed}
        onSend={(payload) => {
          onSend({ ...payload, replyTo: replyTo ? {
            messageId: replyTo._id,
            body: replyTo.body || replyTo.fileName || replyTo.type,
            senderId: replyTo.senderId,
            type: replyTo.type,
            mediaUrl: replyTo.mediaUrl || ''
          } : null });
          setReplyTo(null);
        }}
        onUpload={onUpload}
        isMobile={isMobile}
      />

      {editing?.chatId === chat._id && <div className="fixed inset-0 z-[80] grid place-items-center bg-slate-950/40 p-4">
        <form role="dialog" aria-label="Edit message" className="w-full max-w-md rounded-3xl bg-white p-5 text-slate-800"
          onKeyDown={e => { if (e.key === 'Escape') setEditing(null); }}
          onSubmit={async e => {
            e.preventDefault();
            const value = e.currentTarget.elements.body.value.trim();
            if (!value) return;
            try { await api.editText(chat._id, editing.message, value); setEditing(null); }
            catch { toastError('Could not edit. Check your connection and reopen the message.'); }
          }}>
          <label className="font-bold">Edit message<textarea name="body" required autoFocus maxLength={4096} defaultValue={editing.message.body} className="my-3 w-full rounded-xl border p-3 font-normal"/></label>
          <div className="flex justify-end gap-4"><button type="button" onClick={() => setEditing(null)}>Cancel</button><button className="rounded-xl bg-cyan-700 px-4 py-2 text-white">Save</button></div>
        </form>
      </div>}

      {actionMenu && (
        <MessageActionsMenu
          message={actionMenu.message}
          mine={actionMine}
          position={actionMenu.position}
          onClose={() => setActionMenu(null)}
          onStar={async () => {
            try {
              const added = await api.toggleStar(chat._id, actionMessage._id);
              if (!added && starred) setStars({chatId:chat._id,rows:starred.filter(m => m._id !== actionMessage._id)});
              toastSuccess(added ? 'Message starred' : 'Star removed');
            } catch { toastError('Could not update star.'); }
          }}
          onReact={emoji => api.react(chat._id, actionMessage._id, emoji).catch(() => toastError('Could not update reaction.'))}
          onEdit={() => setEditing({ chatId: chat._id, message: actionMessage })}
          onReply={setReplyTo}
          onCopy={copyText}
          onDeleteForMe={handleDeleteForMe}
          onDeleteForEveryone={handleDeleteForEveryone}
        />
      )}
    </>
  );
}
