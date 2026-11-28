import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import {
  assertCompensation,
  assertSchedule,
} from '../../common/utils/compensation';
import {
  normalizeUploadMimeType,
  sanitizeUploadFileName,
} from '../../common/utils/upload';
import { paginate } from '../../common/utils/zod';
import { NotificationsService } from '../notifications/notifications.service';
import { MediaService } from '../media/media.service';
import { CategoriesService } from '../categories/categories.service';
import { OTHER_CATEGORY_NAME } from '../categories/default-taxonomy';

const toTitleCase = (value: string) =>
  value
    .trim()
    .toLocaleLowerCase()
    .replace(/(^|[\s-])([\p{L}\p{N}])/gu, (_, prefix, letter) =>
      `${prefix}${letter.toLocaleUpperCase()}`,
    );

/** Business rules live here as plain methods, independent of HTTP (NFR-028). */
@Injectable()
export class OpportunitiesService {
  constructor(
    @InjectModel('Opportunity') private opps: Model<any>,
    @InjectModel('Category') private cats: Model<any>,
    @InjectModel('Application') private apps: Model<any>,
    @InjectModel('Profile') private profiles: Model<any>,
    @InjectModel('Report') private reports: Model<any>,
    private notifications: NotificationsService,
    private media: MediaService,
    private categories: CategoriesService,
  ) {}

  private assertRules(d: any) {
    assertSchedule(d.schedule);
    assertCompensation(d);
    if (d.opportunityType === 'volunteer' && d.compensationType !== 'unpaid')
      throw new BadRequestException('Volunteer listings must be unpaid');
    if (d.opportunityType !== 'volunteer' && d.compensationType === 'unpaid')
      throw new BadRequestException('Only volunteer listings can be unpaid');
  }
  private async categoryFor(id: string) {
    const category = await this.categories.findActive(id);
    if (!category)
      throw new BadRequestException('Unknown or inactive category');
    return category;
  }
  private customCategoryFor(categoryName: string, value?: string) {
    if (categoryName === OTHER_CATEGORY_NAME) {
      if (!value?.trim())
        throw new BadRequestException(
          'Specify a category when selecting Other',
        );
      return toTitleCase(value);
    }
    if (value?.trim())
      throw new BadRequestException(
        'A custom category is only allowed when selecting Other',
      );
    return undefined;
  }

  async create(userId: string, { publish, ...d }: any) {
    const profile: any = await this.profiles
      .findOne({ user: userId })
      .select('intent')
      .lean();
    if (profile?.intent === 'provider')
      throw new BadRequestException(
        'Side-hustler-only accounts cannot create listings',
      );
    this.assertRules(d);
    const category = await this.categoryFor(d.category);
    const customCategory = this.customCategoryFor(category.name, d.customCategory);
    return this.opps.create({
      ...d,
      customCategory,
      requester: userId,
      status: publish ? 'published' : 'draft',
    });
  }

  async list(q: any) {
    const f: any = {
      status: 'published',
      'schedule.end': { $gte: new Date() },
    };
    if (q.q) f.$text = { $search: q.q };
    if (q.category) f.category = q.category;
    if (q.type) f.opportunityType = q.type;
    if (q.area) f['location.area'] = q.area.toLowerCase();
    if (q.compensationType) f.compensationType = q.compensationType;
    if (q.from || q.to)
      f['schedule.start'] = {
        ...(q.from && { $gte: q.from }),
        ...(q.to && { $lte: q.to }),
      };
    const { skip, limit } = paginate(q);
    const [items, total] = await Promise.all([
      this.opps
        .find(f)
        .populate('category', 'name')
        .populate('requester', 'fullName avatarUrl')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      this.opps.countDocuments(f),
    ]);
    return { items, total, page: q.page, limit: q.limit };
  }

  async getOne(id: string, userId: string) {
    const o: any = await this.opps
      .findById(id)
      .populate('category', 'name')
      .populate('requester', 'fullName avatarUrl')
      .lean();
    const isOwner = o && o.requester._id.toString() === userId;
    const isSelectedProvider =
      o &&
      (await this.apps.exists({
        opportunity: o._id,
        provider: userId,
        status: 'selected',
      }));
    if (!o || (o.status !== 'published' && !isOwner && !isSelectedProvider))
      throw new NotFoundException('Opportunity not found');
    if (isOwner) {
      const selectionBlocked = await this.reports.exists({
        targetType: 'opportunity', targetId: o._id,
        status: { $in: ['open', 'under_review'] },
      });
      return { ...o, selectionBlocked: Boolean(selectionBlocked) };
    }
    return o;
  }
  mine(userId: string) {
    return this.opps.find({ requester: userId }).sort({ createdAt: -1 }).lean();
  }

  private async ownOpen(id: string, userId: string) {
    const o = await this.opps.findOne({ _id: id, requester: userId });
    if (!o) throw new NotFoundException('Opportunity not found');
    if (!['draft', 'published'].includes(o.status))
      throw new ConflictException(
        `Listing is ${o.status} and can no longer be changed`,
      );
    return o;
  }
  async update(id: string, userId: string, d: any) {
    const o = await this.ownOpen(id, userId);
    const cur = o.toObject();
    this.assertRules({
      ...cur,
      ...d,
      schedule: { ...cur.schedule, ...d.schedule },
    });
    const category = await this.categoryFor(d.category ?? cur.category.toString());
    const customCategory = this.customCategoryFor(
      category.name,
      d.customCategory ?? cur.customCategory,
    );
    o.set({ ...d, customCategory });
    return o.save();
  }
  async publish(id: string, userId: string) {
    const o = await this.ownOpen(id, userId);
    this.assertRules(o.toObject());
    o.status = 'published';
    return o.save();
  }
  async addAttachment(id: string, userId: string, file?: Express.Multer.File) {
    if (!file) throw new BadRequestException('Choose a file to upload');
    if (!file.buffer?.length || file.size === 0) {
      throw new BadRequestException('Uploaded file is empty');
    }
    const opportunity = await this.ownOpen(id, userId);
    if (opportunity.attachments.length >= 5)
      throw new BadRequestException(
        'A listing can have up to five attachments',
      );
    const mimeType = normalizeUploadMimeType(file.mimetype);
    const fileName = sanitizeUploadFileName(file.originalname, mimeType);
    const uploaded = await this.media.uploadAttachment(
      file.buffer,
      mimeType,
      'opportunities',
    );
    opportunity.attachments.push({
      ...uploaded,
      fileName,
      mimeType,
      size: file.size ?? file.buffer.length,
    });
    try {
      await opportunity.save();
    } catch (error) {
      await this.media.destroyImage(
        uploaded.publicId,
        false,
        mimeType === 'application/pdf' ? 'raw' : 'image',
      );
      throw error;
    }
    return opportunity.attachments[opportunity.attachments.length - 1];
  }
  async addCloudinaryAttachment(
    id: string,
    userId: string,
    asset: {
      url: string;
      publicId: string;
      fileName: string;
      mimeType: 'image/jpeg' | 'image/png' | 'image/webp' | 'application/pdf';
      size: number;
    },
  ) {
    if (!asset.url.startsWith('https://res.cloudinary.com/'))
      throw new BadRequestException('Invalid Cloudinary image URL');
    const opportunity = await this.ownOpen(id, userId);
    if (opportunity.attachments.length >= 5)
      throw new BadRequestException(
        'A listing can have up to five attachments',
      );
    opportunity.attachments.push({
      ...asset,
      fileName: sanitizeUploadFileName(asset.fileName, asset.mimeType),
    });
    await opportunity.save();
    return opportunity.attachments[opportunity.attachments.length - 1];
  }
  async removeAttachment(id: string, userId: string, attachmentId: string) {
    const opportunity = await this.ownOpen(id, userId);
    const attachment = opportunity.attachments.id(attachmentId);
    if (!attachment) throw new NotFoundException('Attachment not found');
    opportunity.attachments.pull({ _id: attachmentId });
    await opportunity.save();
    if (attachment.publicId) {
      // Cloudinary auto can classify PDFs as images. Older API uploads used raw.
      const resourceType = /^https:\/\/res\.cloudinary\.com\/[^/]+\/(image|raw)\/upload\//.exec(
        attachment.url,
      )?.[1];
      await this.media.destroyImage(
        attachment.publicId,
        false,
        resourceType === 'image' || resourceType === 'raw'
          ? resourceType
          : attachment.mimeType === 'application/pdf' ? 'raw' : 'image',
      );
    }
    return opportunity;
  }
  async close(id: string, userId: string) {
    const o = await this.ownOpen(id, userId);
    o.status = 'closed';
    await o.save();
    const pending = await this.apps
      .find({ opportunity: id, status: 'submitted' })
      .select('provider');
    await this.apps.updateMany(
      { opportunity: id, status: 'submitted' },
      { status: 'declined', active: false },
    );
    pending.forEach((a) =>
      this.notifications.notify(
        a.provider,
        'listing.closed',
        `"${o.title}" was closed by the requester`,
        'opportunity',
        o.id,
      ),
    );
    return o;
  }
}
