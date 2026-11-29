import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';

@Injectable()
export class NotificationsService {
  constructor(
    @InjectModel('Notification') private notes: Model<any>,
    @InjectModel('User') private users: Model<any>,
  ) {}
  /** Fire-and-forget: a failed notification must never break the main flow. */
  notify(
    user: unknown,
    type: string,
    message: string,
    refType?: string,
    refId?: unknown,
  ) {
    return this.notes
      .create({ user, type, message, refType, refId })
      .then(() => this.sendPush(user, message, { type, refType, refId }))
      .catch(() => undefined);
  }
  private async sendPush(userId: unknown, body: string, data: Record<string, unknown>) {
    try {
      const user: any = await this.users.findById(userId).select('pushTokens').lean();
      const tokens = [...new Set((user?.pushTokens ?? []).map((item: any) => item.token))]
        .filter((token: string) => token.startsWith('ExponentPushToken[') || token.startsWith('ExpoPushToken['));
      if (!tokens.length) return;
      await fetch('https://exp.host/--/api/v2/push/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(tokens.map((to: string) => ({ to, title: 'KayaConnect', body, data }))),
      });
    } catch {
      // The persisted activity item remains available if push delivery fails.
    }
  }
  async notifyAdmins(
    type: string,
    message: string,
    refType?: string,
    refId?: unknown,
  ) {
    try {
      const admins = await this.users
        .find({ role: 'admin', accountStatus: 'active' })
        .select('_id')
        .lean();
      await Promise.all(
        admins.map((admin: any) =>
          this.notify(admin._id, type, message, refType, refId),
        ),
      );
    } catch {
      // Notification delivery must not interrupt the transaction.
    }
  }
  notifyParticipants(
    users: unknown[],
    type: string,
    message: string,
    refType?: string,
    refId?: unknown,
  ) {
    for (const user of users) this.notify(user, type, message, refType, refId);
    this.notifyAdmins(type, message, refType, refId);
  }
  listMine(userId: string) {
    return this.notes
      .find({ user: userId })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();
  }
  markRead(id: string, userId: string) {
    return this.notes.findOneAndUpdate(
      { _id: id, user: userId },
      { read: true },
      { new: true },
    );
  }
}
