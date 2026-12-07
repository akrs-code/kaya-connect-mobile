import { UnauthorizedException } from '@nestjs/common';
import { AuthService } from '../../src/modules/auth/auth.service';

const tokenRecord = {
  user: 'user-1',
  expiresAt: new Date(Date.now() + 60_000),
};

describe('authentication session rules', () => {
  it('rolls back registration when profile creation fails', async () => {
    const session = {
      withTransaction: jest.fn(async (work) => work()),
      endSession: jest.fn(),
    };
    const users = {
      db: { startSession: jest.fn().mockResolvedValue(session) },
      exists: jest.fn().mockReturnValue({ session: jest.fn().mockResolvedValue(null) }),
      create: jest.fn().mockResolvedValue([
        { id: 'user-1', fullName: 'MSU Student', email: 'student@s.msumain.edu.ph', role: 'user', isMsuVerified: true },
      ]),
    };
    const profiles = { create: jest.fn().mockRejectedValue(new Error('profile write failed')) };
    const service = new AuthService(
      { signAsync: jest.fn().mockResolvedValue('access-token') } as any,
      users as any,
      profiles as any,
      { create: jest.fn() } as any,
    );

    await expect(
      service.register({
        fullName: 'MSU Student',
        email: 'student@s.msumain.edu.ph',
        password: 'Password123',
        hasAcceptedPrivacyNotice: true,
        privacyNoticeVersion: '2026-12-03',
      }),
    ).rejects.toThrow('profile write failed');
    expect(session.endSession).toHaveBeenCalledTimes(1);
  });

  it('marks only institutional addresses as MSU verified', async () => {
    const session = {
      withTransaction: jest.fn(async (work) => work()),
      endSession: jest.fn(),
    };
    const users = {
      db: { startSession: jest.fn().mockResolvedValue(session) },
      exists: jest.fn().mockReturnValue({ session: jest.fn().mockResolvedValue(null) }),
      create: jest.fn().mockResolvedValue([
        { id: 'user-1', fullName: 'MSU Student', email: 'student@s.msumain.edu.ph', role: 'user', isMsuVerified: true },
      ]),
    };
    const service = new AuthService(
      { signAsync: jest.fn().mockResolvedValue('access-token') } as any,
      users as any,
      { create: jest.fn() } as any,
      { create: jest.fn() } as any,
    );

    const result = await service.register({
      fullName: 'MSU Student',
      email: 'student@s.msumain.edu.ph',
      password: 'Password123',
      hasAcceptedPrivacyNotice: true,
      privacyNoticeVersion: '2026-12-03',
    });

    expect(users.create.mock.calls[0][0][0]).toMatchObject({
      isMsuVerified: true,
    });
    expect(result.user.isMsuVerified).toBe(true);
  });

  it('rotates a valid refresh token and rejects reuse', async () => {
    const jwt = { signAsync: jest.fn().mockResolvedValue('access-token') };
    const users = {
      findById: jest.fn().mockResolvedValue({
        id: 'user-1',
        role: 'user',
        accountStatus: 'active',
      }),
    };
    const tokens = {
      findOneAndDelete: jest
        .fn()
        .mockResolvedValueOnce(tokenRecord)
        .mockResolvedValueOnce(null),
      create: jest.fn(),
    };
    const service = new AuthService(
      jwt as any,
      users as any,
      {} as any,
      tokens as any,
    );
    await expect(service.refresh('refresh-token')).resolves.toMatchObject({
      accessToken: 'access-token',
    });
    await expect(service.refresh('refresh-token')).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('refreshes a suspended account for read-only access', async () => {
    const service = new AuthService(
      { signAsync: jest.fn() } as any,
      {
        findById: jest.fn().mockResolvedValue({ accountStatus: 'suspended' }),
      } as any,
      {} as any,
      {
        findOneAndDelete: jest.fn().mockResolvedValue(tokenRecord),
        create: jest.fn(),
      } as any,
    );
    await expect(service.refresh('refresh-token')).resolves.toMatchObject({
      refreshToken: expect.any(String),
    });
  });
});
