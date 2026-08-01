export type NotificationType = 'info' | 'alert' | 'system';

export interface Notification {
  id: string;
  userId: string;
  title: string;
  body: string;
  type: NotificationType;
  data: Record<string, unknown> | null;
  readAt: string | null;
  createdAt: string;
}

export interface AuthUser {
  sub: string;
  email: string;
}

export interface NotificationListResponse {
  items: Notification[];
  total: number;
  page: number;
  limit: number;
}
