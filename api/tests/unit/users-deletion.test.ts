import { UsersService } from '../../src/modules/users/users.service';

describe('account deletion', () => {
  it('anonymizes the user, erases profile media, and revokes sessions', async () => {
    const users = {
      findById: jest.fn().mockReturnValue({
        select: jest.fn().mockResolvedValue({ avatarPublicId: 'avatar-id' }),
      }),
      updateOne: jest.fn().mockResolvedValue({}),
    };
    const profiles = {
      findOne: jest.fn().mockResolvedValue({
        portfolio: [{ publicId: 'portfolio-id' }],
      }),
      deleteOne: jest.fn().mockResolvedValue({}),
    };
    const refreshTokens = { deleteMany: jest.fn().mockResolvedValue({}) };
    const media = { destroyImage: jest.fn().mockResolvedValue(undefined) };
    const audit = { log: jest.fn().mockResolvedValue(undefined) };
    const service = new UsersService(
      users as any,
      profiles as any,
      {} as any,
      refreshTokens as any,
      media as any,
      {} as any,
      audit as any,
    );

    await service.deleteMyAccount('507f1f77bcf86cd799439011');

    expect(media.destroyImage).toHaveBeenCalledWith('avatar-id');
    expect(media.destroyImage).toHaveBeenCalledWith('portfolio-id');
    expect(profiles.deleteOne).toHaveBeenCalledWith({
      user: '507f1f77bcf86cd799439011',
    });
    expect(refreshTokens.deleteMany).toHaveBeenCalledWith({
      user: '507f1f77bcf86cd799439011',
    });
    expect(users.updateOne).toHaveBeenCalledWith(
      { _id: '507f1f77bcf86cd799439011' },
      expect.objectContaining({
        $set: expect.objectContaining({
          fullName: 'Deleted account',
          accountStatus: 'deactivated',
        }),
      }),
    );
    expect(audit.log).toHaveBeenCalledWith(
      '507f1f77bcf86cd799439011',
      'account.deleted',
      'user',
      '507f1f77bcf86cd799439011',
      { erasedMediaCount: 2 },
    );
  });
});
