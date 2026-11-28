import { BadRequestException } from '@nestjs/common';
import { CategoriesService } from '../../src/modules/categories/categories.service';
import { DEFAULT_OPPORTUNITY_CATEGORIES } from '../../src/modules/categories/default-taxonomy';
import { OpportunitiesService } from '../../src/modules/opportunities/opportunities.service';

const futureSchedule = () => {
  const start = new Date(Date.now() + 864e5);
  return { start, end: new Date(start.getTime() + 3600_000) };
};

describe('built-in opportunity taxonomy', () => {
  it('upserts and returns the fixed categories when listing an empty taxonomy', async () => {
    const cats = {
      bulkWrite: jest.fn().mockResolvedValue(undefined),
      find: jest.fn().mockReturnValue({
        sort: jest.fn().mockReturnValue({ lean: jest.fn().mockResolvedValue([]) }),
      }),
    };
    const service = new CategoriesService(cats as any);

    await service.listActive();

    expect(cats.bulkWrite).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.objectContaining({
          updateOne: expect.objectContaining({
            filter: { name: 'Other' },
            upsert: true,
          }),
        }),
      ]),
      { ordered: false },
    );
    expect(cats.bulkWrite.mock.calls[0][0]).toHaveLength(
      DEFAULT_OPPORTUNITY_CATEGORIES.length,
    );
  });

  it('requires and title-cases a custom label for Other', async () => {
    const opps = { create: jest.fn().mockResolvedValue({ id: 'listing-1' }) };
    const profiles = {
      findOne: jest.fn().mockReturnValue({
        select: jest.fn().mockReturnValue({
          lean: jest.fn().mockResolvedValue({ intent: 'requester' }),
        }),
      }),
    };
    const categories = { findActive: jest.fn().mockResolvedValue({ name: 'Other' }) };
    const service = new OpportunitiesService(
      opps as any,
      {} as any,
      {} as any,
      profiles as any,
      {} as any,
      {} as any,
      {} as any,
      categories as any,
    );
    const listing = {
      title: 'Help With a Pet',
      description: 'Please help with feeding and walking a pet this weekend.',
      category: '507f1f77bcf86cd799439011',
      customCategory: 'pet care and walking',
      opportunityType: 'gig',
      location: { area: 'main campus' },
      schedule: futureSchedule(),
      compensationType: 'paid',
      compensationAmount: 500,
      compensationUnit: 'per_task',
      qualifications: [],
    };

    await service.create('requester-1', listing);
    expect(opps.create).toHaveBeenCalledWith(
      expect.objectContaining({ customCategory: 'Pet Care And Walking' }),
    );

    await expect(
      service.create('requester-1', { ...listing, customCategory: undefined }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects a custom label for a standard category', async () => {
    const service = new OpportunitiesService(
      {} as any,
      {} as any,
      {} as any,
      {} as any,
      {} as any,
      {} as any,
      {} as any,
      { findActive: jest.fn().mockResolvedValue({ name: 'Tutoring and Education' }) } as any,
    );

    expect(() =>
      (service as any).customCategoryFor('Tutoring and Education', 'Math Help'),
    ).toThrow(BadRequestException);
  });
});
