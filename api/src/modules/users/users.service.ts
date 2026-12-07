import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { randomBytes } from 'crypto';
import { AuditService } from '../audit/audit.service';
import { MediaService } from '../media/media.service';
import { ReviewsService } from '../reviews/reviews.service';
import { AssignmentsService } from '../assignments/assignments.service';

const isMsuEmail = (email?: string) =>
  Boolean(email?.endsWith('@s.msumain.edu.ph'));

@Injectable()
export class UsersService {
  constructor(
    @InjectModel('User') private users: Model<any>,
    @InjectModel('Profile') private profiles: Model<any>,
    @InjectModel('Opportunity') private opportunities: Model<any>,
    @InjectModel('RefreshToken') private refreshTokens: Model<any>,
    private media: MediaService,
    private reviews: ReviewsService,
    private audit: AuditService,
    @Optional() private assignments?: AssignmentsService,
  ) {}

  async getMe(id: string) {
    const [user, profile] = await Promise.all([
      this.users.findById(id),
      this.profiles.findOne({ user: id }),
    ]);
    return {
      id: user.id,
      fullName: user.fullName,
      email: user.email,
      role: user.role,
      avatarUrl: user.avatarUrl,
      isMsuVerified: Boolean(user.isMsuVerified) || isMsuEmail(user.email),
      accountStatus: user.accountStatus,
      accountAppeal: user.accountAppeal
        ? { status: user.accountAppeal.status }
        : undefined,
      profile,
    };
  }
  async submitAccountAppeal(id: string, reason: string) {
    const user = await this.users.findOne({
      _id: id,
      role: 'user',
      accountStatus: 'suspended',
    });
    if (!user) throw new NotFoundException('Restricted user account not found');
    if (user.accountAppeal?.status === 'pending')
      throw new ConflictException('An account appeal is already pending');
    user.accountAppeal = { status: 'pending', reason, submittedAt: new Date() };
    await user.save();
    return {
      status: user.accountAppeal.status,
      submittedAt: user.accountAppeal.submittedAt,
    };
  }
  async registerPushToken(id: string, body: { token: string; platform: string }) {
    await this.users.updateOne({ _id: id }, { $pull: { pushTokens: { token: body.token } } });
    await this.users.updateOne(
      { _id: id },
      { $push: { pushTokens: { ...body, updatedAt: new Date() } } },
    );
    return { ok: true };
  }
  async removePushToken(id: string, token: string) {
    await this.users.updateOne({ _id: id }, { $pull: { pushTokens: { token } } });
    return { ok: true };
  }
  updateMe(id: string, d: { fullName: string }) {
    return this.users.findByIdAndUpdate(
      id,
      { fullName: d.fullName },
      { new: true, runValidators: true },
    );
  }

  /**
   * Removes immediately erasable account data while retaining the user id as an
   * anonymized reference for transaction and audit records. Related records are
   * retained or anonymized by the approved retention job.
   */
  async deleteMyAccount(id: string) {
    const [user, profile] = await Promise.all([
      this.users.findById(id).select('+passwordHash'),
      this.profiles.findOne({ user: id }),
    ]);
    if (!user) throw new NotFoundException('User not found');

    const mediaIds = [
      user.avatarPublicId,
      ...(profile?.portfolio ?? []).map((item: any) => item.publicId),
    ].filter(Boolean);

    await Promise.all(
      mediaIds.map((publicId) => this.media.destroyImage(publicId)),
    );
    await Promise.all([
      this.profiles.deleteOne({ user: id }),
      this.refreshTokens.deleteMany({ user: id }),
      this.users.updateOne(
        { _id: id },
        {
          $set: {
            fullName: 'Deleted account',
            email: `deleted-${id}@deleted.invalid`,
            passwordHash: randomBytes(32).toString('hex'),
            accountStatus: 'deactivated',
            savedOpportunities: [],
          },
          $unset: {
            avatarUrl: 1,
            avatarPublicId: 1,
            accountAppeal: 1,
          },
        },
      ),
    ]);
    await this.audit.log(id, 'account.deleted', 'user', id, {
      erasedMediaCount: mediaIds.length,
    });
  }
  upsertProfile(id: string, d: object) {
    return this.profiles.findOneAndUpdate(
      { user: id },
      { $set: d },
      { new: true, upsert: true, runValidators: true },
    );
  }

  async listSavedOpportunities(userId: string) {
    const user = await this.users
      .findById(userId)
      .select('savedOpportunities')
      .lean();
    const ids = (user as any)?.savedOpportunities ?? [];
    if (!ids.length) return [];
    return this.opportunities
      .find({
        _id: { $in: ids },
        status: 'published',
        'schedule.end': { $gte: new Date() },
      })
      .populate('category', 'name')
      .populate('requester', 'fullName avatarUrl')
      .sort({ createdAt: -1 })
      .lean();
  }

  async saveOpportunity(userId: string, opportunityId: string) {
    const exists = await this.opportunities.exists({
      _id: opportunityId,
      status: 'published',
      'schedule.end': { $gte: new Date() },
    });
    if (!exists) throw new NotFoundException('Opportunity not found');
    await this.users.updateOne(
      { _id: userId },
      { $addToSet: { savedOpportunities: opportunityId } },
    );
    return { saved: true };
  }

  async removeSavedOpportunity(userId: string, opportunityId: string) {
    await this.users.updateOne(
      { _id: userId },
      { $pull: { savedOpportunities: opportunityId } },
    );
  }

  async uploadAvatar(userId: string, file?: Express.Multer.File) {
    if (!file) throw new BadRequestException('Image is required');
    if (!file.buffer?.length || file.size === 0) {
      throw new BadRequestException('Uploaded image is empty');
    }
    const user = await this.users.findById(userId);
    if (!user) throw new NotFoundException('User not found');
    const image = await this.media.uploadImage(file.buffer, 'avatars');
    const previousPublicId = user.avatarPublicId;
    user.avatarUrl = image.url;
    user.avatarPublicId = image.publicId;
    try {
      await user.save();
    } catch (error) {
      await this.media.destroyImage(image.publicId);
      throw error;
    }
    if (previousPublicId && previousPublicId !== image.publicId) {
      await this.media.destroyImage(previousPublicId);
    }
    return { avatarUrl: user.avatarUrl };
  }

  async saveCloudinaryAvatar(
    userId: string,
    asset: { url: string; publicId: string },
  ) {
    if (!asset.url.startsWith('https://res.cloudinary.com/'))
      throw new BadRequestException('Invalid Cloudinary image URL');
    const user = await this.users.findById(userId);
    if (!user) throw new NotFoundException('User not found');
    const previousPublicId = user.avatarPublicId;
    user.avatarUrl = asset.url;
    user.avatarPublicId = asset.publicId;
    await user.save();
    if (previousPublicId && previousPublicId !== asset.publicId)
      await this.media.destroyImage(previousPublicId);
    return { avatarUrl: user.avatarUrl };
  }

  async getPublicProfile(id: string) {
    const user = await this.users
      .findOne({ _id: id, accountStatus: 'active' })
      .select('fullName createdAt avatarUrl isMsuVerified');
    const p: any = await this.profiles.findOne({ user: id }).lean();
    if (!user || !p) throw new NotFoundException('User not found');
    const completedWorkCount = this.assignments
      ? await this.assignments.completedProviderCount(id)
      : { count: 0 };
    return {
      id,
      fullName: user.fullName,
      avatarUrl: user.avatarUrl,
      isMsuVerified: Boolean(user.isMsuVerified) || isMsuEmail(user.email),
      memberSince: user.createdAt,
      completedWorkCount: completedWorkCount.count,
      biography: p.biography,
      skills: p.skills,
      serviceArea: p.serviceArea,
      ...(p.visibility?.experience && { experience: p.experience }),
      ...(p.visibility?.availability && { availability: p.availability }),
      ...(p.visibility?.portfolio && {
        portfolio: p.portfolio?.map(({ title, description, imageUrl, linkUrl }) => ({
          title,
          description,
          imageUrl,
          linkUrl,
        })),
      }),
      reviewSummary: await this.reviews.summary(id), // email and credentials are never exposed
    };
  }

  async addPortfolio(
    userId: string,
    d: { title: string; description?: string },
    file?: Express.Multer.File,
  ) {
    if (!file) throw new BadRequestException('Image is required');
    if (!file.buffer?.length || file.size === 0) {
      throw new BadRequestException('Uploaded image is empty');
    }
    const p = await this.profiles.findOne({ user: userId });
    if (!p) throw new NotFoundException('Profile not found');
    if (p.portfolio.length >= 10)
      throw new ConflictException('Portfolio is limited to 10 items');
    const img = await this.media.uploadImage(file.buffer, 'portfolio');
    p.portfolio.push({ ...d, imageUrl: img.url, publicId: img.publicId });
    try {
      await p.save();
    } catch (error) {
      await this.media.destroyImage(img.publicId);
      throw error;
    }
    return p.portfolio[p.portfolio.length - 1];
  }

  async saveCloudinaryPortfolio(
    userId: string,
    asset: {
      url: string;
      publicId: string;
      title: string;
      description?: string;
    },
  ) {
    if (!asset.url.startsWith('https://res.cloudinary.com/'))
      throw new BadRequestException('Invalid Cloudinary image URL');
    const p = await this.profiles.findOne({ user: userId });
    if (!p) throw new NotFoundException('Profile not found');
    if (p.portfolio.length >= 10)
      throw new ConflictException('Portfolio is limited to 10 items');
    p.portfolio.push({
      title: asset.title,
      description: asset.description,
      imageUrl: asset.url,
      publicId: asset.publicId,
    });
    await p.save();
    return p.portfolio[p.portfolio.length - 1];
  }

  async addPortfolioLink(
    userId: string,
    item: { title: string; description?: string; linkUrl: string },
  ) {
    const p = await this.profiles.findOne({ user: userId });
    if (!p) throw new NotFoundException('Profile not found');
    if (p.portfolio.length >= 10)
      throw new ConflictException('Portfolio is limited to 10 items');
    if (!item.linkUrl.startsWith('https://'))
      throw new BadRequestException('Portfolio links must use HTTPS');
    p.portfolio.push({
      title: item.title,
      description: item.description,
      linkUrl: item.linkUrl,
    });
    await p.save();
    return p.portfolio[p.portfolio.length - 1];
  }

  async removePortfolio(userId: string, itemId: string) {
    const p = await this.profiles.findOne({
      user: userId,
      'portfolio._id': new Types.ObjectId(itemId),
    });
    if (!p) throw new NotFoundException('Portfolio item not found');
    const item = p.portfolio.find((i: any) => i._id.toString() === itemId);
    await this.profiles.updateOne(
      { user: userId },
      { $pull: { portfolio: { _id: new Types.ObjectId(itemId) } } },
    );
    if (item?.publicId) await this.media.destroyImage(item.publicId);
  }
}
