import { io } from 'socket.io-client';
import { getAccessToken, refreshAccessToken } from './api';

let socket = null;
let reconnecting = false;

export function connectSocket() {
  if (socket?.connected) return socket;
  const token = getAccessToken();
  if (!token) return null;

  socket = io(window.location.origin, {
    path: '/socket.io',
    auth: { token },
    // Try WebSocket first (instant delivery), fall back to polling if blocked.
    // WebSocket sends headers once; polling sends them on every packet.
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionAttempts: 10,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 5000,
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

  return socket;
}

export function getSocket() { return socket; }

export function disconnectSocket() {
  if (socket) { socket.disconnect(); socket = null; }
}
