import {
  appealDecisionSchema,
  moderationReasonSchema,
  resolveSchema,
  reportDecisionSchema,
} from '../../src/modules/admin/admin.dto';

describe('admin moderation request validation', () => {
  it('requires a reason for moderation actions', () => {
    expect(moderationReasonSchema.safeParse({}).success).toBe(false);
    expect(
      moderationReasonSchema.safeParse({ reason: 'Reviewed report' }).success,
    ).toBe(true);
  });

  it('requires report notes and accepts the review workflow statuses', () => {
    expect(resolveSchema.safeParse({ status: 'under_review' }).success).toBe(
      false,
    );
    expect(
      resolveSchema.safeParse({
        status: 'under_review',
        note: 'Investigating submitted evidence',
      }).success,
    ).toBe(true);
    expect(
      resolveSchema.safeParse({
        status: 'resolved',
        note: 'Violation was confirmed',
      }).success,
    ).toBe(true);
  });

  it('validates appeal decisions and their reasons', () => {
    expect(
      appealDecisionSchema.safeParse({
        decision: 'reinstate',
        note: 'Appeal accepted after review',
      }).success,
    ).toBe(true);
    expect(
      appealDecisionSchema.safeParse({ decision: 'reinstate' }).success,
    ).toBe(false);
  });

  it('requires a member-facing reason for sanctions', () => {
    expect(
      reportDecisionSchema.safeParse({
        action: 'remove_listing',
        note: 'Verified violation',
      }).success,
    ).toBe(false);
    expect(
      reportDecisionSchema.safeParse({
        action: 'suspend_user',
        note: 'Verified violation',
        publicReason: 'This account violated the policy',
      }).success,
    ).toBe(true);
    expect(
      reportDecisionSchema.safeParse({
        action: 'dismiss',
        note: 'No violation found',
      }).success,
    ).toBe(true);
  });
});
