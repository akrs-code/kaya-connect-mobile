import { z } from 'zod';
import { pageQuery } from '../../common/utils/zod';
export const reportsQuery = pageQuery.extend({
  status: z.enum(['open', 'under_review', 'resolved', 'dismissed']).optional(),
});
export const resolveSchema = z.object({
  status: z.enum(['under_review', 'resolved', 'dismissed']),
  note: z.string().trim().min(5).max(300),
});
export const reportDecisionSchema = z
  .object({
    action: z.enum(['dismiss', 'resolve', 'remove_listing', 'suspend_user']),
    note: z.string().trim().min(5).max(300),
    publicReason: z.string().trim().min(5).max(300).optional(),
  })
  .superRefine((value, ctx) => {
    if (
      ['remove_listing', 'suspend_user'].includes(value.action) &&
      !value.publicReason
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['publicReason'],
        message: 'A reason for the affected member is required',
      });
    }
  });
export const moderationReasonSchema = z.object({
  reason: z.string().trim().min(5).max(300),
});
export const adminAssignmentsQuery = pageQuery.extend({
  status: z
    .enum([
      'awaiting_agreement',
      'agreed',
      'in_progress',
      'completion_pending',
      'completed',
      'cancelled',
    ])
    .optional(),
});
export const adminOpportunitiesQuery = pageQuery.extend({
  status: z
    .enum(['draft', 'published', 'assigned', 'closed', 'cancelled', 'removed'])
    .optional(),
});
export const adminReviewsQuery = pageQuery.extend({
  moderationStatus: z.enum(['visible', 'hidden']).optional(),
});
export const appealDecisionSchema = z.object({
  decision: z.enum(['reinstate', 'uphold']),
  note: z.string().trim().min(5).max(300),
});

export const auditEventsQuery = pageQuery.extend({
  eventType: z.string().trim().min(1).max(80).optional(),
  search: z.string().trim().min(1).max(100).optional(),
  days: z.coerce.number().int().min(1).max(365).optional(),
});
export const dashboardRecentQuery = z.object({
  type: z.enum(['payments', 'completed', 'reports', 'appeals']),
  page: z.coerce.number().int().min(1).default(1),
});
export { pageQuery };
