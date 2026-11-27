export type NotificationType =
  | "payment_reminder"
  | "contribution_confirm"
  | "draw_announcement"
  | "group_invite"
  | "group_update"
  | "voice";

export interface AppNotification {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  date: string;
  read: boolean;
  arisanId?: string;
  actionLabel?: string;
  hasVoice?: boolean;
}
