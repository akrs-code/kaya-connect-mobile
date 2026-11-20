import { BadRequestException, ConflictException } from '@nestjs/common';
import { OpportunitiesService } from '../../src/modules/opportunities/opportunities.service';

const file = (overrides: Partial<Express.Multer.File> = {}) =>
  ({
    buffer: Buffer.from('%PDF-1.7'),
    mimetype: 'application/pdf',
    originalname: 'brief.pdf',
    size: 1024,
    ...overrides,
  }) as Express.Multer.File;

const createService = (opportunity: any) => {
  const opps = { findOne: jest.fn().mockResolvedValue(opportunity) };
  const media = {
    uploadAttachment: jest.fn().mockResolvedValue({
      url: 'https://cdn.example/brief.pdf',
      publicId: 'brief',
    }),
    destroyImage: jest.fn().mockResolvedValue(undefined),
  };
  return {
    service: new OpportunitiesService(
      opps as any,
      {} as any,
      {} as any,
      {} as any,
      {} as any,
      {} as any,
      media as any,
      {} as any,
    ),
    media,
  };
};

describe('opportunity attachments', () => {
  it('rejects a missing upload before modifying the listing', async () => {
    const { service } = createService({
      status: 'draft',
      requester: 'owner',
      attachments: [],
      save: jest.fn(),
    });
    await expect(
      service.addAttachment('listing', 'owner'),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('stores safe attachment metadata for the listing owner', async () => {
    const opportunity = {
      status: 'draft',
      requester: 'owner',
      attachments: [],
      save: jest.fn(),
    };
    const { service, media } = createService(opportunity);
    const attachment = await service.addAttachment('listing', 'owner', file());
    expect(media.uploadAttachment).toHaveBeenCalledWith(
      file().buffer,
      'application/pdf',
      'opportunities',
    );
    expect(attachment).toMatchObject({
      fileName: 'brief.pdf',
      mimeType: 'application/pdf',
      size: 1024,
    });
    expect(opportunity.save).toHaveBeenCalled();
  });

  it('rejects the sixth attachment', async () => {
    const { service } = createService({
      status: 'published',
      requester: 'owner',
      attachments: Array.from({ length: 5 }),
      save: jest.fn(),
    });
    await expect(
      service.addAttachment('listing', 'owner', file()),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it.each(['image', 'raw'])('deletes a PDF from Cloudinary as %s', async (resourceType) => {
    const { service, media } = createService({
      status: 'draft',
      requester: 'owner',
      attachments: {
        id: jest.fn().mockReturnValue({
          url: `https://res.cloudinary.com/demo/${resourceType}/upload/brief.pdf`,
          publicId: 'brief',
          mimeType: 'application/pdf',
        }),
        pull: jest.fn(),
      },
      save: jest.fn(),
    });

    await service.removeAttachment('listing', 'owner', 'attachment');
    expect(media.destroyImage).toHaveBeenCalledWith('brief', false, resourceType);
  });

  it('does not allow attachment changes to closed listings', async () => {
    const { service } = createService({
      status: 'closed',
      requester: 'owner',
      attachments: [],
      save: jest.fn(),
    });
    await expect(
      service.addAttachment('listing', 'owner', file()),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('rejects empty 0-byte uploads and cleans up Cloudinary if persistence fails', async () => {
    const failingOpp = {
      status: 'draft',
      requester: 'owner',
      attachments: [],
      save: jest.fn().mockRejectedValue(new Error('DB write failure')),
    };
    const { service, media } = createService(failingOpp);

    await expect(
      service.addAttachment(
        'listing',
        'owner',
        file({ buffer: Buffer.alloc(0), size: 0 }),
      ),
    ).rejects.toBeInstanceOf(BadRequestException);

    await expect(
      service.addAttachment('listing', 'owner', file()),
    ).rejects.toThrow('DB write failure');
    expect(media.destroyImage).toHaveBeenCalledWith('brief', false, 'raw');
  });
});
