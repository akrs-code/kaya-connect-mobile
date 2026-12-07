import { z } from 'zod';
import { DAYS } from '../../common/constants/statuses';
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
export const updateMeSchema = z.object({
  fullName: z.string().trim().min(2).max(100),
});
export const profileSchema = z
  .object({
    intent: z.enum(['provider', 'requester', 'both']),
    biography: z.string().trim().max(500),
    skills: z.array(z.string().trim().toLowerCase().min(1).max(40)).max(30),
    experience: z
      .array(
        z.object({
          title: z.string().trim().max(100),
          description: z.string().trim().max(500).optional(),
          years: z.number().min(0).max(60).optional(),
        }),
      )
      .max(20),
    availability: z
      .array(z.object({ day: z.enum(DAYS), from: time, to: time }))
      .max(14),
    availabilityFlexible: z.boolean(),
    serviceArea: z.array(z.string().trim().min(2).max(100)).max(10),
    visibility: z
      .object({
        experience: z.boolean(),
        availability: z.boolean(),
        portfolio: z.boolean(),
      })
      .partial(),
  })
  .partial();
export const portfolioSchema = z.object({
  title: z.string().trim().min(1).max(100),
  description: z.string().trim().max(300).optional(),
});
export const portfolioLinkSchema = z.object({
  title: z.string().trim().min(1).max(100),
  description: z.string().trim().max(300).optional(),
  linkUrl: z.string().url().refine((value) => value.startsWith('https://'), {
    message: 'Portfolio links must use HTTPS',
  }),
});
export const cloudinaryAssetSchema = z.object({
  url: z.string().url().max(500),
  publicId: z.string().trim().min(1).max(300),
  size: z
    .number()
    .int()
    .min(0)
    .max(100 * 1024 * 1024),
});
export const cloudinaryPortfolioSchema = cloudinaryAssetSchema.extend({
  title: z.string().trim().min(1).max(100),
  description: z.string().trim().max(300).optional(),
});
export const accountAppealSchema = z.object({
  reason: z.string().trim().min(5).max(500),
});
export const pushTokenSchema = z.object({
  token: z.string().trim().min(10).max(300),
  platform: z.enum(['ios', 'android', 'web']),
});
