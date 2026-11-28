import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { DEFAULT_OPPORTUNITY_CATEGORIES } from './default-taxonomy';

@Injectable()
export class CategoriesService {
  constructor(@InjectModel('Category') private cats: Model<any>) {}
  async ensureDefaults() {
    await this.cats.bulkWrite(
      DEFAULT_OPPORTUNITY_CATEGORIES.map((name) => ({
        updateOne: {
          filter: { name },
          update: { $set: { isActive: true }, $setOnInsert: { name } },
          upsert: true,
        },
      })),
      { ordered: false },
    );
  }

  async listActive() {
    await this.ensureDefaults();
    return this.cats
      .find({ name: { $in: DEFAULT_OPPORTUNITY_CATEGORIES }, isActive: true })
      .sort({ name: 1 })
      .lean();
  }

  async findActive(id: string): Promise<any> {
    await this.ensureDefaults();
    return (await this.cats
      .findOne({
        _id: id,
        name: { $in: DEFAULT_OPPORTUNITY_CATEGORIES },
        isActive: true,
      })
      .lean()) as any;
  }
}
