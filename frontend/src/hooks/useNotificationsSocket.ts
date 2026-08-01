import { useEffect, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import type { Notification } from '../types';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

export function useNotificationsSocket(
  token: string | null,
  onNotification: (notification: Notification) => void,
) {
  const [connected, setConnected] = useState(false);
  const onNotificationRef = useRef(onNotification);
  onNotificationRef.current = onNotification;

  useEffect(() => {
    if (!token) {
      setConnected(false);
      return;
    }

    const socket: Socket = io(`${API_URL}/notifications`, {
      auth: { token },
      transports: ['websocket', 'polling'],
    });

    socket.on('connect', () => setConnected(true));
    socket.on('disconnect', () => setConnected(false));
    socket.on('connect_error', () => setConnected(false));
    socket.on('notification', (payload: Notification) => {
      onNotificationRef.current(payload);
    });

    return () => {
      socket.removeAllListeners();
      socket.disconnect();
      setConnected(false);
    };
  }, [token]);

  return { connected };
}
