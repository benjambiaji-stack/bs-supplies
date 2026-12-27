import { io } from 'socket.io-client';
import { getAccessToken, refreshAccessToken, api } from './api';
import { getAllPending, removePending } from './offline-queue';

let socket = null;
let reconnecting = false;
let flushing = false;

async function flushQueue() {
  if (flushing) return;
  flushing = true;
  try {
    const pending = await getAllPending();
    for (const item of pending) {
      try {
        // Send via REST (works even if socket transport is awkward)
        if (item.channel && item.channel.startsWith('dm:')) {
          // DM: channel is "dm:<conversationId>"
          const convId = item.channel.slice(3);
          await api(`/chat/conversations/${convId}/messages`, {
            method: 'POST',
            body: JSON.stringify({ body: item.body }),
          });
        } else {
          await api('/chat/messages', {
            method: 'POST',
            body: JSON.stringify({ body: item.body, channel: item.channel || 'general' }),
          });
        }
        await removePending(item.id);
      } catch (err) {
        // If it's a 401, refresh and retry once; otherwise leave in queue
        if (err.status === 401) {
          try { await refreshAccessToken(); } catch { break; }
        }
      }
    }
  } finally {
    flushing = false;
  }
}

export function connectSocket() {
  if (socket?.connected) return socket;
  const token = getAccessToken();
  if (!token) return null;

  socket = io(window.location.origin, {
    path: '/socket.io',
    auth: { token },
    transports: ['polling'],
    reconnection: false,
  });

  socket.on('connect', () => {
    // Flush any queued messages as soon as we're back online
    flushQueue();
  });

  socket.on('connect_error', async (err) => {
    if (reconnecting) return;
    reconnecting = true;
    try {
      const newToken = await refreshAccessToken();
      if (newToken) {
        socket.auth = { token: newToken };
        socket.connect();
      }
    } catch {
      // Refresh failed — stay offline
    } finally {
      reconnecting = false;
    }
  });

  socket.on('disconnect', async () => {
    if (reconnecting) return;
    reconnecting = true;
    try {
      const newToken = await refreshAccessToken();
      if (newToken) {
        socket.auth = { token: newToken };
        socket.connect();
      }
    } catch {
      // Stay offline
    } finally {
      reconnecting = false;
    }
  });

  return socket;
}

export function getSocket() { return socket; }

export function disconnectSocket() {
  if (socket) { socket.disconnect(); socket = null; }
}
