import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { MediaService } from '../media/media.service';
import { NotificationsService } from '../notifications/notifications.service';
import { ConversationEventsService } from './conversation-events.service';

@Injectable()
export class ConversationsService {
  constructor(
    @InjectModel('Conversation') private convs: Model<any>,
    @InjectModel('Message') private msgs: Model<any>,
    @InjectModel('Application') private apps: Model<any>,
    @InjectModel('User') private users: Model<any>,
    @InjectModel('Notification') private notes: Model<any>,
    private media: MediaService,
    private notifications: NotificationsService,
    private events: ConversationEventsService,
  ) {}

  async startDirect(uid: string, recipientId: string) {
    if (uid === recipientId)
      throw new BadRequestException('You cannot message yourself');
    const recipient = await this.users.exists({
      _id: recipientId,
      accountStatus: 'active',
    });
    if (!recipient) throw new NotFoundException('Member not found');
    const directKey = [uid, recipientId].sort().join(':');
    try {
      return await this.convs.findOneAndUpdate(
        { directKey },
        { $setOnInsert: { directKey, participants: [uid, recipientId] } },
        { upsert: true, new: true },
      );
    } catch (error: any) {
      if (error?.code === 11000) return this.convs.findOne({ directKey });
      throw error;
    }
  }

  private async load(id: string, uid: string) {
    const c = await this.convs.findOne({ _id: id, participants: uid });
    if (!c) throw new NotFoundException('Conversation not found'); // outsiders cannot tell it exists
    return c;
  }
  async listMine(uid: string) {
    const conversations = await this.convs
      .find({ participants: uid })
      .populate('participants', 'fullName avatarUrl')
      .sort({ lastMessageAt: -1, updatedAt: -1 })
      .lean();
    return Promise.all(
      conversations.map(async (conversation: any) => {
        const latest: any = await this.msgs
          .findOne({
            conversation: conversation._id,
            moderationStatus: 'visible',
          })
          .sort({ createdAt: -1 })
          .select('text')
          .lean();
        const unreadCount = await this.notes.countDocuments({
          user: uid,
          type: 'message.new',
          refType: 'conversation',
          refId: conversation._id,
          read: false,
        });
        return {
          ...conversation,
          lastMessageText: latest?.text ?? '',
          unreadCount,
        };
      }),
    );
  }

  async markRead(id: string, uid: string) {
    await this.load(id, uid);
    await this.notes.updateMany(
      {
        user: uid,
        type: 'message.new',
        refType: 'conversation',
        refId: id,
        read: false,
      },
      { $set: { read: true } },
    );
    return { ok: true };
  }

  async messages(
    id: string,
    uid: string,
    q: { before?: string; limit: number },
  ) {
    await this.load(id, uid);
    const f: any = { conversation: id, moderationStatus: 'visible' };
    if (q.before) f._id = { $lt: q.before };
    const rows = await this.msgs
      .find(f)
      .sort({ _id: -1 })
      .limit(q.limit)
      .lean();
    return rows.map((m: any) => ({
      ...m,
      media: m.media.map((x: any) => ({
        url: x.url ?? this.media.signedUrl(x.publicId),
      })),
    })); // short-lived signed URLs
  }

  async send(
    id: string,
    uid: string,
    text: string | undefined,
    file?: Express.Multer.File,
  ) {
    const c = await this.load(id, uid);
    if (c.application) {
      const app = await this.apps.findById(c.application).select('status');
      if (!app || !['submitted', 'selected'].includes(app.status))
        throw new ForbiddenException('This conversation is closed');
    }
    if (!text && !file)
      throw new BadRequestException('Message cannot be empty');
    if (file && (!file.buffer?.length || file.size === 0)) {
      throw new BadRequestException('Uploaded image is empty');
    }
    const media = file
      ? [
          {
            publicId: (
              await this.media.uploadImage(file.buffer, 'messages', true)
            ).publicId,
          },
        ]
      : [];
    let m: any;
    try {
      m = await this.msgs.create({
        conversation: id,
        sender: uid,
        text: text ?? '',
        media,
      });
    } catch (error) {
      if (media[0]?.publicId) {
        await this.media.destroyImage(media[0].publicId, true, 'image');
      }
      throw error;
    }
    await this.convs.updateOne({ _id: id }, { lastMessageAt: new Date() });
    this.notifications.notify(
      c.participants.find((p: any) => p.toString() !== uid),
      'message.new',
      'New message',
      'conversation',
      id,
    );
    this.events.publish(
      c.participants.map((participant: any) => participant.toString()),
      id,
    );
    return {
      ...m.toObject(),
      media: m.media.map((item: { publicId: string; url?: string }) => ({
        url: item.url ?? this.media.signedUrl(item.publicId),
      })),
    };
  }

  async sendCloudinary(
    id: string,
    uid: string,
    data: { text?: string; publicId: string; url: string },
  ) {
    const c = await this.load(id, uid);
    if (c.application) {
      const app = await this.apps.findById(c.application).select('status');
      if (!app || !['submitted', 'selected'].includes(app.status))
        throw new ForbiddenException('This conversation is closed');
    }
    if (!data.text?.trim() && !data.publicId)
      throw new BadRequestException('Message cannot be empty');
    const m: any = await this.msgs.create({
      conversation: id,
      sender: uid,
      text: data.text?.trim() ?? '',
      media: [{ publicId: data.publicId, url: data.url }],
    });
    await this.convs.updateOne({ _id: id }, { lastMessageAt: new Date() });
    this.notifications.notify(
      c.participants.find((p: any) => p.toString() !== uid),
      'message.new',
      'New message',
      'conversation',
      id,
    );
    this.events.publish(
      c.participants.map((participant: any) => participant.toString()),
      id,
    );
    return {
      ...m.toObject(),
      media: [{ url: data.url }],
    };
  }
}
