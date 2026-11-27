import { UsersService } from '../../src/modules/users/users.service';

describe('public profile privacy', () => {
  it('hides optional profile sections when visibility is disabled', async () => {
    const users = {
      findOne: jest.fn().mockReturnValue({
        select: jest.fn().mockResolvedValue({
          fullName: 'Amina',
          avatarUrl: 'avatar',
          createdAt: new Date(),
        }),
      }),
    };
    const profiles = {
      findOne: jest.fn().mockReturnValue({
        lean: jest.fn().mockResolvedValue({
          biography: 'Bio',
          skills: ['tutoring'],
          serviceArea: ['campus'],
          experience: [{ title: 'Tutor' }],
          availability: [{ day: 'mon' }],
          portfolio: [{ title: 'Work', imageUrl: 'image' }],
          visibility: {
            experience: false,
            availability: false,
            portfolio: false,
          },
        }),
      }),
    };
    const service = new UsersService(
      users as any,
      profiles as any,
      {} as any,
      {} as any,
      {} as any,
      { summary: jest.fn().mockResolvedValue({}) } as any,
      { log: jest.fn() } as any,
    );
    const profile = await service.getPublicProfile('user-1');
    expect(profile).toMatchObject({ fullName: 'Amina', biography: 'Bio' });
    expect(profile).not.toHaveProperty('experience');
    expect(profile).not.toHaveProperty('availability');
    expect(profile).not.toHaveProperty('portfolio');
    expect(profile).not.toHaveProperty('email');
  });
});
