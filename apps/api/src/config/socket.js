import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import env from './env.js';
import { withTenantContext } from './tenant-db.js';

let io = null;

export function initSocket(httpServer) {
  io = new Server(httpServer, {
    cors: {
      origin: env.CORS_ORIGINS,
      credentials: true,
    },
  });

  // Auth middleware — same JWT as REST
  io.use((socket, next) => {
    const token = socket.handshake.auth?.token;
    if (!token) return next(new Error('missing_token'));
    try {
      const decoded = jwt.verify(token, env.JWT_SECRET);
      socket.data.user = decoded;
      next();
    } catch {
      next(new Error('invalid_token'));
    }
  });

  io.on('connection', (socket) => {
    const { userId, tenantId, role } = socket.data.user;
    // Join a tenant-wide room + per-user room
    socket.join(`tenant:${tenantId}`);
    socket.join(`user:${userId}`);

    socket.on('chat:join', (channel) => {
      if (typeof channel === 'string' && channel.length <= 100) {
        socket.join(`channel:${tenantId}:${channel}`);
      }
    });

    socket.on('chat:leave', (channel) => {
      if (typeof channel === 'string') socket.leave(`channel:${tenantId}:${channel}`);
    });

    socket.on('disconnect', () => {});
  });

  return io;
}

export function emitToChannel(tenantId, channel, event, payload) {
  if (!io) return;
  io.to(`channel:${tenantId}:${channel}`).emit(event, payload);
}

export function emitToUser(tenantId, userId, event, payload) {
  if (!io) return;
  io.to(`user:${userId}`).emit(event, payload);
}



