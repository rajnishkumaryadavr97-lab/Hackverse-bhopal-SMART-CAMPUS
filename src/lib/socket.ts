import { io, type Socket } from 'socket.io-client';
import { getAuthToken } from './api';

let socket: Socket | null = null;

export function connectSocket(): Socket {
  const token = getAuthToken();
  if (socket && socket.connected) {
    return socket;
  }
  if (socket) {
    socket.disconnect();
  }
  socket = io({
    auth: { token: token || '' },
    transports: ['websocket', 'polling'],
  });
  return socket;
}

export function disconnectSocket(): void {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
}

export function getSocket(): Socket | null {
  return socket;
}
