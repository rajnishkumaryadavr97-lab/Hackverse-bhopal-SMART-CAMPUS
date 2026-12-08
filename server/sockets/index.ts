import type { Server as HttpServer } from 'http';
import { Server as SocketIOServer } from 'socket.io';
import { verifyAuthToken } from '../middleware/auth.ts';

let ioInstance: SocketIOServer | null = null;

export function initSocketServer(httpServer: HttpServer): SocketIOServer {
  const io = new SocketIOServer(httpServer, {
    cors: {
      origin: true,
      credentials: true,
    },
  });

  io.on('connection', (socket) => {
    const token = typeof socket.handshake.auth?.token === 'string' ? socket.handshake.auth.token : '';
    const decoded = token ? verifyAuthToken(token) : null;
    if (decoded) {
      socket.join(`user:${decoded.userId}`);
      socket.join(`role:${decoded.role}`);
    }

    socket.on('join:module', (roomName: string) => {
      if (typeof roomName === 'string' && /^[a-zA-Z0-9:_-]{2,40}$/.test(roomName)) {
        socket.join(roomName);
      }
    });
  });

  ioInstance = io;
  return io;
}

export function emitGlobal(event: string, payload: unknown): void {
  ioInstance?.emit(event, payload);
}

export function emitToUser(userId: string, event: string, payload: unknown): void {
  ioInstance?.to(`user:${userId}`).emit(event, payload);
}

export function emitToRole(role: string, event: string, payload: unknown): void {
  ioInstance?.to(`role:${role}`).emit(event, payload);
}
