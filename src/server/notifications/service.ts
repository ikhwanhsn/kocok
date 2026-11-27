import type { NotificationType } from "@prisma/client";
import { prisma } from "@/server/db/prisma";

export async function createNotification(input: {
  userId: string;
  groupId?: string | null;
  title: string;
  message: string;
  type: NotificationType;
  hasVoice?: boolean;
  voiceUrl?: string | null;
  actionUrl?: string;
}) {
  return prisma.notification.create({
    data: {
      userId: input.userId,
      groupId: input.groupId ?? null,
      title: input.title,
      message: input.message,
      type: input.type,
      hasVoice: input.hasVoice ?? false,
      voiceUrl: input.voiceUrl ?? null,
      actionUrl: input.actionUrl,
    },
  });
}

export interface NotificationProvider {
  send(input: {
    userId: string;
    title: string;
    message: string;
  }): Promise<void>;
}

/** In-app only for Devnet. Email/push/TTS can implement this later. */
export class InAppNotificationProvider implements NotificationProvider {
  async send() {
    // Persistence handled by createNotification
  }
}

export class EmailNotificationProvider implements NotificationProvider {
  async send() {
    // Intentionally no-op until SMTP credentials are configured
  }
}

export class PushNotificationProvider implements NotificationProvider {
  async send() {
    // Intentionally no-op until push credentials are configured
  }
}

export class IndonesianTtsAnnouncementProvider implements NotificationProvider {
  async send() {
    // Voice clips are generated via src/server/voice/elevenlabs.ts on payout / reminders.
  }
}
