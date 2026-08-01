import {
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { useCallback, useState, type FormEvent } from 'react';
import * as notificationsApi from '../api/notifications';
import { notificationKeys } from '../api/queryKeys';
import { useAuth } from '../auth/AuthContext';
import { useNotificationsSocket } from '../hooks/useNotificationsSocket';
import type {
  Notification,
  NotificationListResponse,
  NotificationType,
} from '../types';

export function InboxPage() {
  const { token, user, logout } = useAuth();
  const queryClient = useQueryClient();
  const [pulse, setPulse] = useState(false);
  const [title, setTitle] = useState('Hello from Pulse');
  const [body, setBody] = useState('This is a live test notification.');
  const [type, setType] = useState<NotificationType>('info');

  const listQuery = useQuery({
    queryKey: notificationKeys.list(),
    queryFn: () => notificationsApi.listNotifications(),
  });

  const unreadQuery = useQuery({
    queryKey: notificationKeys.unread(),
    queryFn: () => notificationsApi.unreadCount(),
  });

  const markReadMutation = useMutation({
    mutationFn: (id: string) => notificationsApi.markRead(id),
    onSuccess: (updated) => {
      queryClient.setQueryData<NotificationListResponse>(
        notificationKeys.list(),
        (prev) =>
          prev
            ? {
                ...prev,
                items: prev.items.map((n) =>
                  n.id === updated.id ? updated : n,
                ),
              }
            : prev,
      );
      void queryClient.invalidateQueries({
        queryKey: notificationKeys.unread(),
      });
    },
  });

  const markAllMutation = useMutation({
    mutationFn: () => notificationsApi.markAllRead(),
    onSuccess: () => {
      queryClient.setQueryData<NotificationListResponse>(
        notificationKeys.list(),
        (prev) =>
          prev
            ? {
                ...prev,
                items: prev.items.map((n) =>
                  n.readAt ? n : { ...n, readAt: new Date().toISOString() },
                ),
              }
            : prev,
      );
      queryClient.setQueryData(notificationKeys.unread(), { count: 0 });
    },
  });

  const createMutation = useMutation({
    mutationFn: (input: {
      userId: string;
      title: string;
      body: string;
      type: NotificationType;
    }) => notificationsApi.createNotification(input),
  });

  const onLiveNotification = useCallback(
    (notification: Notification) => {
      queryClient.setQueryData<NotificationListResponse>(
        notificationKeys.list(),
        (prev) => {
          if (!prev) {
            return {
              items: [notification],
              total: 1,
              page: 1,
              limit: 20,
            };
          }
          if (prev.items.some((n) => n.id === notification.id)) {
            return prev;
          }
          return {
            ...prev,
            items: [notification, ...prev.items],
            total: prev.total + 1,
          };
        },
      );

      if (!notification.readAt) {
        queryClient.setQueryData<{ count: number }>(
          notificationKeys.unread(),
          (prev) => ({ count: (prev?.count ?? 0) + 1 }),
        );
        setPulse(true);
        window.setTimeout(() => setPulse(false), 900);
      }
    },
    [queryClient],
  );

  const { connected } = useNotificationsSocket(token, onLiveNotification);

  const items = listQuery.data?.items ?? [];
  const unread = unreadQuery.data?.count ?? 0;
  const loading = listQuery.isPending || unreadQuery.isPending;
  const error =
    listQuery.error?.message ||
    unreadQuery.error?.message ||
    createMutation.error?.message ||
    null;

  function handleCreate(event: FormEvent) {
    event.preventDefault();
    if (!user) return;
    createMutation.mutate({
      userId: user.sub,
      title,
      body,
      type,
    });
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-brand">
          <span className="brand">Pulse</span>
          <span className={`socket-pill ${connected ? 'on' : 'off'}`}>
            <span className="dot" />
            {connected ? 'Live' : 'Offline'}
          </span>
        </div>
        <div className="topbar-meta">
          <span className="email">{user?.email}</span>
          <button type="button" className="btn ghost" onClick={logout}>
            Sign out
          </button>
        </div>
      </header>

      <main className="inbox-layout">
        <section className="inbox-panel">
          <div className="panel-head">
            <h1>
              Inbox
              <span className={`badge ${pulse ? 'pulse' : ''}`}>{unread}</span>
            </h1>
            <button
              type="button"
              className="btn ghost"
              onClick={() => markAllMutation.mutate()}
              disabled={unread === 0 || markAllMutation.isPending}
            >
              Mark all read
            </button>
          </div>

          {error ? <p className="error">{error}</p> : null}
          {loading ? <p className="muted">Loading…</p> : null}

          {!loading && items.length === 0 ? (
            <p className="empty">No notifications yet. Send one below.</p>
          ) : null}

          <ul className="notif-list">
            {items.map((n) => (
              <li
                key={n.id}
                className={`notif-item enter ${n.readAt ? 'read' : 'unread'}`}
              >
                <div className="notif-meta">
                  <span className={`type-chip type-${n.type}`}>{n.type}</span>
                  <time dateTime={n.createdAt}>
                    {new Date(n.createdAt).toLocaleString()}
                  </time>
                </div>
                <h2>{n.title}</h2>
                <p>{n.body}</p>
                {!n.readAt ? (
                  <button
                    type="button"
                    className="btn small"
                    onClick={() => markReadMutation.mutate(n.id)}
                    disabled={markReadMutation.isPending}
                  >
                    Mark read
                  </button>
                ) : null}
              </li>
            ))}
          </ul>
        </section>

        <aside className="compose-panel">
          <h2>Send test</h2>
          <p className="lede">
            Creates a notification for you and pushes it over the socket.
          </p>
          <form className="stack" onSubmit={handleCreate}>
            <label>
              Title
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
              />
            </label>
            <label>
              Body
              <textarea
                rows={4}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                required
              />
            </label>
            <label>
              Type
              <select
                value={type}
                onChange={(e) => setType(e.target.value as NotificationType)}
              >
                <option value="info">info</option>
                <option value="alert">alert</option>
                <option value="system">system</option>
              </select>
            </label>
            <button
              type="submit"
              className="btn primary"
              disabled={createMutation.isPending}
            >
              {createMutation.isPending ? 'Sending…' : 'Send to me'}
            </button>
          </form>
        </aside>
      </main>
    </div>
  );
}
