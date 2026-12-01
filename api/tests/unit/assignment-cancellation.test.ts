import { AssignmentsService } from '../../src/modules/assignments/assignments.service';
import { cancelSchema } from '../../src/modules/assignments/assignments.dto';

describe('assignment cancellation', () => {
  it('requires a meaningful reason at the API boundary', () => {
    expect(cancelSchema.safeParse({}).success).toBe(false);
    expect(cancelSchema.safeParse({ reason: '  ' }).success).toBe(false);
    expect(
      cancelSchema.safeParse({ reason: 'Schedule conflict' }).success,
    ).toBe(true);
  });

  it('rejects cancellation after mutual payment acknowledgment', async () => {
    const paymentModel = { exists: jest.fn().mockResolvedValue(true) };
    const service = new AssignmentsService(
      {} as any,
      {} as any,
      {} as any,
      {} as any,
      paymentModel as any,
      {} as any,
      {} as any,
    );
    await expect(
      service.cancel('assignment', 'user', 'Schedule conflict'),
    ).rejects.toThrow(
      'cannot be cancelled after both parties acknowledge payment',
    );
  });

  it('locks the assignment with a conditional database update', async () => {
    const updateOne = jest.fn().mockResolvedValue({ modifiedCount: 0 });
    const service = new AssignmentsService(
      { updateOne } as any,
      {} as any,
      {} as any,
      {} as any,
      {} as any,
      {} as any,
      {} as any,
    );
    await expect(service.lockAfterPayment('assignment')).rejects.toThrow(
      'no longer available for payment acknowledgment',
    );
    expect(updateOne.mock.calls[0][0]).toMatchObject({
      paymentLocked: { $ne: true },
    });
  });

  it('loads workspace details after each population completes', async () => {
    const assignment = {
      populate: jest.fn().mockResolvedValue(undefined),
      toObject: jest.fn().mockReturnValue({ _id: 'assignment-id' }),
    };
    const conversationModel = {
      findOne: jest.fn().mockReturnValue({
        select: jest.fn().mockReturnValue({
          lean: jest.fn().mockResolvedValue({ _id: 'conversation-id' }),
        }),
      }),
    };
    const service = new AssignmentsService(
      {} as any,
      {} as any,
      {} as any,
      conversationModel as any,
      {} as any,
      {} as any,
      {} as any,
    );
    jest.spyOn(service, 'load').mockResolvedValue(assignment as any);

    await expect(service.getOne('assignment-id', 'user-id')).resolves.toEqual({
      _id: 'assignment-id',
      conversationId: 'conversation-id',
    });
    expect(assignment.populate).toHaveBeenNthCalledWith(
      1,
      'opportunity',
      'title',
    );
    expect(assignment.populate).toHaveBeenNthCalledWith(
      2,
      'requester provider',
      'fullName avatarUrl',
    );
  });
});
