import { AdminService } from '../../src/modules/admin/admin.service';

const chain = (value: unknown) => ({
  select: jest.fn().mockReturnThis(),
  sort: jest.fn().mockReturnThis(),
  skip: jest.fn().mockReturnThis(),
  limit: jest.fn().mockReturnThis(),
  populate: jest.fn().mockReturnThis(),
  lean: jest.fn().mockResolvedValue(value),
});

describe('admin dashboard analytics', () => {
  it('returns weekly completions, confirmed payment totals, and recent confirmed payments', async () => {
    const reports = {
      countDocuments: jest
        .fn()
        .mockResolvedValueOnce(2)
        .mockResolvedValueOnce(3),
      find: jest.fn().mockReturnValue(chain([])),
    };
    const users = { countDocuments: jest.fn().mockResolvedValue(1) };
    const assignmentRows = [{ requesterConfirmedCompleteAt: new Date() }];
    const assignments = {
      countDocuments: jest.fn().mockResolvedValue(4),
      find: jest.fn().mockReturnValue(chain(assignmentRows)),
    };
    const paymentChain = chain([
      {
        _id: { toString: () => 'payment-1' },
        agreedAmount: 1250,
        providerConfirmedReceivedAt: new Date(),
        assignment: {
          _id: { toString: () => 'assignment-1' },
          opportunity: { title: 'Campus tutoring' },
          requester: { fullName: 'Rae Requester' },
          provider: { fullName: 'Pat Provider' },
        },
      },
    ]);
    const payments = {
      aggregate: jest.fn().mockResolvedValue([{ total: 1250 }]),
      countDocuments: jest.fn().mockResolvedValue(1),
      find: jest.fn().mockReturnValue(paymentChain),
    };
    const service = new AdminService(
      reports as any,
      {} as any,
      {} as any,
      users as any,
      {} as any,
      assignments as any,
      {} as any,
      {} as any,
      {} as any,
      {} as any,
      payments as any,
    );

    const result = await service.dashboard();

    expect(result.metrics).toEqual({
      completedLast30Days: 4,
      acknowledgedPaymentTotal: 1250,
      needsAttention: 6,
    });
    expect(result.weeklySeries.completed).toHaveLength(8);
    expect(
      result.weeklySeries.completed.reduce(
        (total, point) => total + point.value,
        0,
      ),
    ).toBe(1);
    const recent = await service.recentDashboardItems('payments');
    expect(recent.items).toEqual([
      expect.objectContaining({
        kind: 'payment',
        taskTitle: 'Campus tutoring',
        requesterName: 'Rae Requester',
        providerName: 'Pat Provider',
        amount: 1250,
      }),
    ]);
    expect(recent.total).toBe(1);
    await service.recentDashboardItems('payments', 2);
    expect(paymentChain.skip).toHaveBeenLastCalledWith(5);
    expect(payments.aggregate).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.objectContaining({
          $match: expect.objectContaining({ status: 'mutually_acknowledged' }),
        }),
      ]),
    );
  });
});
