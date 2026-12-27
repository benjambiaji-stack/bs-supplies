import { io } from 'socket.io-client';
import { getAccessToken } from './api';

let socket = null;

export function connectSocket() {
  if (socket?.connected) return socket;
  const token = getAccessToken();
  if (!token) return null;
  socket = io(window.location.origin, {
    path: '/socket.io',
    auth: { token },
    transports: ['polling'],  // websocket upgrade blocked by Cloudflare on Render — polling works
    reconnection: true,
    reconnectionAttempts: 10,
    reconnectionDelay: 2000,
  });
  return socket;
}

export function getSocket() { return socket; }

export function disconnectSocket() {
  if (socket) { socket.disconnect(); socket = null; }
}
