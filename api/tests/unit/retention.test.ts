import { runRetention } from '../../src/scripts/retention';

describe('retention job', () => {
  const createModels = () => ({
    messages: {
      find: jest.fn().mockReturnValue({
        lean: jest.fn().mockResolvedValue([
          { _id: 'message-1', media: [{ publicId: 'expired-image' }] },
        ]),
      }),
      deleteMany: jest.fn().mockResolvedValue({}),
    },
    conversations: {
      countDocuments: jest.fn().mockResolvedValue(1),
      deleteMany: jest.fn().mockResolvedValue({}),
    },
    assignments: {
      countDocuments: jest.fn().mockResolvedValue(2),
      updateMany: jest.fn().mockResolvedValue({}),
    },
    reports: {
      countDocuments: jest.fn().mockResolvedValue(3),
      deleteMany: jest.fn().mockResolvedValue({}),
    },
    audits: {
      countDocuments: jest.fn().mockResolvedValue(4),
      deleteMany: jest.fn().mockResolvedValue({}),
    },
  });

  it('reports retention candidates without changing data in dry-run mode', async () => {
    const models = createModels();
    const summary = await runRetention(models, { destroyImage: jest.fn() }, {
      now: new Date('2026-11-29T00:00:00.000Z'),
    });
    expect(summary).toMatchObject({
      mode: 'dry-run',
      candidates: { messages: 1, conversations: 1, assignments: 2, reports: 3, auditEvents: 4 },
    });
    expect(models.messages.deleteMany).not.toHaveBeenCalled();
    expect(models.assignments.updateMany).not.toHaveBeenCalled();
  });

  it('purges or anonymizes eligible records only when execution is explicit', async () => {
    const models = createModels();
    const media = { destroyImage: jest.fn().mockResolvedValue(undefined) };
    await runRetention(models, media, { execute: true });
    expect(media.destroyImage).toHaveBeenCalledWith('expired-image');
    expect(models.messages.deleteMany).toHaveBeenCalled();
    expect(models.assignments.updateMany).toHaveBeenCalled();
    expect(models.reports.deleteMany).toHaveBeenCalled();
  });
});
