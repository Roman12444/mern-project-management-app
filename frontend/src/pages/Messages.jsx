import React, { useState, useEffect, useRef, useCallback } from 'react';
import { io } from 'socket.io-client';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import Avatar from '../components/Avatar';
import { Users } from 'lucide-react';
import '../components/Layout.css';
import './Messages.css';

// Direct socket URL — bypasses the CRA proxy (which only handles HTTP).
// Override REACT_APP_SOCKET_URL in .env for production.
const SOCKET_URL = process.env.REACT_APP_SOCKET_URL || 'http://localhost:5000';

export default function Messages() {
  const { user } = useAuth();

  // ── Conversation list state ─────────────────────────────────────────────
  const [conversations, setConversations]   = useState([]);
  const [loadingConvs, setLoadingConvs]     = useState(true);
  const [convError, setConvError]           = useState('');

  // ── Active conversation + messages ─────────────────────────────────────
  const [activeId, setActiveId]             = useState(null);
  const [messages, setMessages]             = useState([]);
  const [loadingMsgs, setLoadingMsgs]       = useState(false);
  const [msgError, setMsgError]             = useState('');

  // ── Send message ────────────────────────────────────────────────────────
  const [input, setInput]                   = useState('');
  const [sending, setSending]               = useState(false);

  // ── New conversation form ───────────────────────────────────────────────
  const [showNewConv, setShowNewConv]       = useState(false);
  const [newEmail, setNewEmail]             = useState('');
  const [newConvLoading, setNewConvLoading] = useState(false);
  const [newConvError, setNewConvError]     = useState('');

  // ── Refs ────────────────────────────────────────────────────────────────
  // Ref so the socket event handler always sees the current activeId
  // without needing to be re-registered on every state change.
  const activeIdRef = useRef(null);
  const socketRef   = useRef(null);
  const bottomRef   = useRef(null); // auto-scroll anchor

  // Keep activeIdRef in sync
  useEffect(() => { activeIdRef.current = activeId; }, [activeId]);

  // ── Socket: initialise once on mount, tear down on unmount ─────────────
  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) return;

    const socket = io(SOCKET_URL, {
      auth:       { token },
      transports: ['websocket'],
    });
    socketRef.current = socket;

    socket.on('connect_error', err =>
      console.warn('Socket connect error:', err.message)
    );

    // new_message is emitted by the backend to every participant's room
    socket.on('new_message', ({ conversationId, message, lastMessage, lastMessageAt }) => {
      const convId = conversationId.toString();

      // Update thread preview + unread counter; re-sort by recency
      setConversations(prev =>
        [...prev]
          .map(c =>
            c._id.toString() !== convId
              ? c
              : {
                  ...c,
                  lastMessage,
                  lastMessageAt,
                  // If this conversation is open the user already sees it → 0 unread
                  unreadCount:
                    convId === activeIdRef.current ? 0 : (c.unreadCount || 0) + 1,
                }
          )
          .sort((a, b) => new Date(b.lastMessageAt) - new Date(a.lastMessageAt))
      );

      // Append message only when the conversation is open.
      // Deduplicate: the sender already added it from the POST response;
      // the socket echo would be a duplicate for them.
      if (convId === activeIdRef.current) {
        setMessages(prev =>
          prev.some(m => m._id.toString() === message._id.toString())
            ? prev
            : [...prev, message]
        );
      }
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, []); // run once — socket lifecycle matches component lifecycle

  // ── Fetch conversation list on mount ───────────────────────────────────
  useEffect(() => {
    axios.get('/api/messages/conversations')
      .then(res => setConversations(res.data))
      .catch(() => setConvError('Failed to load conversations'))
      .finally(() => setLoadingConvs(false));
  }, []);

  // ── Fetch messages when active conversation changes ─────────────────────
  useEffect(() => {
    if (!activeId) return;

    setLoadingMsgs(true);
    setMessages([]);
    setMsgError('');

    axios.get(`/api/messages/conversations/${activeId}`)
      .then(res => {
        setMessages(res.data.messages);
        // Clear unread badge for this thread
        setConversations(prev =>
          prev.map(c => c._id === activeId ? { ...c, unreadCount: 0 } : c)
        );
      })
      .catch(() => setMsgError('Failed to load messages'))
      .finally(() => setLoadingMsgs(false));
  }, [activeId]);

  // ── Auto-scroll to bottom on new messages ──────────────────────────────
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // ── Open a conversation ─────────────────────────────────────────────────
  const openConversation = useCallback((id) => {
    if (id === activeId) return;
    setActiveId(id);
    setInput('');
  }, [activeId]);

  // ── Send a message ──────────────────────────────────────────────────────
  const sendMessage = async (e) => {
    e.preventDefault();
    if (!input.trim() || sending || !activeId) return;

    setSending(true);
    try {
      const res = await axios.post(
        `/api/messages/conversations/${activeId}/messages`,
        { text: input.trim() }
      );
      // Add from POST response, deduplicating against the socket echo.
      // The socket event often arrives before the HTTP response (WebSocket is faster),
      // so by the time we get here the message may already be in state.
      setMessages(prev =>
        prev.some(m => m._id.toString() === res.data._id.toString())
          ? prev
          : [...prev, res.data]
      );
      setInput('');
    } catch (err) {
      setMsgError(err.response?.data?.message || 'Failed to send message');
    } finally {
      setSending(false);
    }
  };

  // ── Start a new conversation ────────────────────────────────────────────
  const startConversation = async (e) => {
    e.preventDefault();
    if (!newEmail.trim()) return;

    setNewConvError('');
    setNewConvLoading(true);
    try {
      const res = await axios.post('/api/messages/conversations', {
        recipientEmail: newEmail.trim(),
      });
      const conv = res.data;
      // Add to list if not already present (idempotent — backend returns existing)
      setConversations(prev =>
        prev.some(c => c._id === conv._id) ? prev : [conv, ...prev]
      );
      setActiveId(conv._id);
      setShowNewConv(false);
      setNewEmail('');
    } catch (err) {
      setNewConvError(err.response?.data?.message || 'Could not start conversation');
    } finally {
      setNewConvLoading(false);
    }
  };

  const activeConv = conversations.find(c => c._id === activeId);

  // ── Render ──────────────────────────────────────────────────────────────
  return (
    <div className="msgs-layout">

      {/* ── Thread list sidebar ── */}
      <aside className="msgs-sidebar">
        <div className="msgs-sidebar-header">
          <h2>Messages</h2>
          <button
            className="msgs-new-btn"
            onClick={() => { setShowNewConv(s => !s); setNewConvError(''); setNewEmail(''); }}
            title="New conversation"
          >
            +
          </button>
        </div>

        {/* New-conversation form */}
        {showNewConv && (
          <form className="msgs-new-form" onSubmit={startConversation}>
            <input
              autoFocus
              placeholder="Enter user email…"
              value={newEmail}
              onChange={e => setNewEmail(e.target.value)}
              className="msgs-new-input"
            />
            {newConvError && <p className="msgs-new-error">{newConvError}</p>}
            <button type="submit" className="btn btn-primary msgs-new-submit" disabled={newConvLoading}>
              {newConvLoading ? 'Finding…' : 'Start Chat'}
            </button>
          </form>
        )}

        {/* Error / loading / empty states */}
        {convError && <p className="msgs-side-error">{convError}</p>}

        {loadingConvs && !convError && (
          <p className="msgs-side-info">Loading conversations…</p>
        )}

        {!loadingConvs && !convError && conversations.length === 0 && (
          <p className="msgs-side-info">
            No conversations yet. Press <strong>+</strong> to start one.
          </p>
        )}

        {conversations.map(conv => {
          const threadName = conv.isGroup
            ? conv.name
            : conv.participant?.name ?? '?';
          const threadAvatar = conv.isGroup
            ? null
            : conv.participant;
          const threadSub = conv.isGroup
            ? `${conv.participants?.length ?? 0} members`
            : null;

          return (
            <button
              key={conv._id}
              className={`msgs-thread${conv._id === activeId ? ' msgs-thread--active' : ''}`}
              onClick={() => openConversation(conv._id)}
            >
              {conv.isGroup ? (
                <div className="msgs-thread-avatar msgs-thread-avatar--group">
                  <Users size={16} />
                </div>
              ) : (
                <Avatar
                  avatar={threadAvatar?.avatar}
                  name={threadAvatar?.name}
                  size={36}
                  className="msgs-thread-avatar"
                  imgClassName="msgs-thread-avatar-img"
                />
              )}
              <div className="msgs-thread-info">
                <div className="msgs-thread-name">{threadName}</div>
                {threadSub && <div className="msgs-thread-sub">{threadSub}</div>}
                <div className="msgs-thread-preview">
                  {conv.lastMessage || 'No messages yet'}
                </div>
              </div>
              <div className="msgs-thread-meta">
                <span className="msgs-thread-time">
                  {conv.lastMessageAt
                    ? new Date(conv.lastMessageAt).toLocaleDateString()
                    : ''}
                </span>
                {conv.unreadCount > 0 && (
                  <span className="msgs-unread">{conv.unreadCount}</span>
                )}
              </div>
            </button>
          );
        })}
      </aside>

      {/* ── Chat area ── */}
      <div className="msgs-chat">
        {!activeId ? (
          <div className="msgs-chat-empty">
            <p>Select a conversation or start a new one.</p>
          </div>
        ) : (
          <>
            <div className="msgs-chat-header">
              {activeConv?.isGroup ? (
                <div className="msgs-thread-avatar msgs-thread-avatar--group">
                  <Users size={18} />
                </div>
              ) : (
                <Avatar
                  avatar={activeConv?.participant?.avatar}
                  name={activeConv?.participant?.name}
                  size={36}
                  className="msgs-thread-avatar"
                  imgClassName="msgs-thread-avatar-img"
                />
              )}
              <div>
                <div className="msgs-chat-name">
                  {activeConv?.isGroup ? activeConv.name : activeConv?.participant?.name}
                </div>
                <div className="msgs-chat-status">
                  {activeConv?.isGroup
                    ? `${activeConv.participants?.length ?? 0} members${activeConv.linkedProject ? ` · ${activeConv.linkedProject.name}` : ''}`
                    : activeConv?.participant?.email}
                </div>
              </div>
            </div>

            <div className="msgs-chat-body">
              {loadingMsgs && <p className="msgs-chat-info">Loading messages…</p>}
              {msgError    && <p className="msgs-chat-error">{msgError}</p>}

              {!loadingMsgs && messages.length === 0 && !msgError && (
                <p className="msgs-chat-info">No messages yet. Say hello!</p>
              )}

              {messages.map(msg => {
                const mine = msg.sender._id?.toString() === user?.id ||
                             msg.sender?._id === user?.id;
                return (
                  <div
                    key={msg._id}
                    className={`msgs-bubble-row${mine ? ' msgs-bubble-row--mine' : ''}`}
                  >
                    <div className={`msgs-bubble${mine ? ' msgs-bubble--mine' : ''}`}>
                      {activeConv?.isGroup && !mine && (
                        <div className="msgs-bubble-sender">{msg.sender?.name}</div>
                      )}
                      {msg.text}
                    </div>
                  </div>
                );
              })}
              <div ref={bottomRef} />
            </div>

            <form className="msgs-input-row" onSubmit={sendMessage}>
              <input
                placeholder="Type a message…"
                value={input}
                onChange={e => setInput(e.target.value)}
                className="msgs-input"
                disabled={sending}
              />
              <button type="submit" className="btn btn-primary" disabled={sending || !input.trim()}>
                {sending ? '…' : 'Send'}
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
