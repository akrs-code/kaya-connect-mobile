import { registerSchema } from '../../src/modules/auth/auth.dto';

describe('registration privacy consent', () => {
  const registration = {
    fullName: 'Privacy Aware User',
    email: 'privacy@example.com',
    password: 'Password123',
    hasAcceptedPrivacyNotice: true as const,
    privacyNoticeVersion: '2026-11-29',
  };

  it('accepts a versioned privacy-notice consent record', () => {
    expect(registerSchema.parse(registration)).toMatchObject(registration);
  });

  it('rejects registration when privacy consent is absent', () => {
    expect(() =>
      registerSchema.parse({
        ...registration,
        hasAcceptedPrivacyNotice: false,
      }),
    ).toThrow('You must accept the Privacy Notice');
  });
});
