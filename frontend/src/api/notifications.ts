import type {
  Notification,
  NotificationListResponse,
  NotificationType,
} from '../types';
import { apiFetch } from './client';

export function listNotifications(unreadOnly = false) {
  const params = new URLSearchParams();
  if (unreadOnly) {
    params.set('unreadOnly', 'true');
  }
  const query = params.toString();
  return apiFetch<NotificationListResponse>(
    `/notifications${query ? `?${query}` : ''}`,
  );
}

export function unreadCount() {
  return apiFetch<{ count: number }>('/notifications/unread-count');
}

export function markRead(id: string) {
  return apiFetch<Notification>(`/notifications/${id}/read`, {
    method: 'PATCH',
  });
}

export function markAllRead() {
  return apiFetch<{ updated: number }>('/notifications/read-all', {
    method: 'PATCH',
  });
}

export function createNotification(input: {
  userId: string;
  title: string;
  body: string;
  type?: NotificationType;
}) {
  return apiFetch<Notification>('/notifications', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}
