const monthCutoff = (now: Date, months: number) => {
  const cutoff = new Date(now);
  cutoff.setMonth(cutoff.getMonth() - months);
  return cutoff;
};

type RetentionModels = {
  messages: any;
  conversations: any;
  assignments: any;
  reports: any;
  audits: any;
};

type RetentionMedia = {
  destroyImage(publicId: string): Promise<unknown>;
};

/**
 * Executes the retention policy in an explicit, auditable batch. Callers must
 * opt into destructive work with `execute`; dry runs only report candidates.
 */
export async function runRetention(
  models: RetentionModels,
  media: RetentionMedia,
  { now = new Date(), execute = false }: { now?: Date; execute?: boolean } = {},
) {
  const messageCutoff = monthCutoff(now, 12);
  const recordCutoff = monthCutoff(now, 24);
  const [messages, conversations, assignments, reports, audits] =
    await Promise.all([
      models.messages.find({ createdAt: { $lt: messageCutoff } }).lean(),
      models.conversations.countDocuments({ lastMessageAt: { $lt: messageCutoff } }),
      models.assignments.countDocuments({
        status: { $in: ['completed', 'cancelled'] },
        updatedAt: { $lt: recordCutoff },
        retentionHold: { $ne: true },
      }),
      models.reports.countDocuments({
        status: { $in: ['resolved', 'dismissed'] },
        updatedAt: { $lt: recordCutoff },
        retentionHold: { $ne: true },
      }),
      models.audits.countDocuments({ createdAt: { $lt: recordCutoff } }),
    ]);

  const summary = {
    mode: execute ? 'execute' : 'dry-run',
    cutoffs: { messages: messageCutoff, records: recordCutoff },
    candidates: {
      messages: messages.length,
      conversations,
      assignments,
      reports,
      auditEvents: audits,
    },
  };

  if (!execute) return summary;

  const messageIds = messages.map((message: any) => message._id);
  const mediaIds = messages.flatMap((message: any) =>
    (message.media ?? []).map((item: any) => item.publicId).filter(Boolean),
  );
  await Promise.all(mediaIds.map((id: string) => media.destroyImage(id)));
  if (messageIds.length)
    await models.messages.deleteMany({ _id: { $in: messageIds } });
  await Promise.all([
    models.conversations.deleteMany({ lastMessageAt: { $lt: messageCutoff } }),
    models.assignments.updateMany(
      {
        status: { $in: ['completed', 'cancelled'] },
        updatedAt: { $lt: recordCutoff },
        retentionHold: { $ne: true },
      },
      { $unset: { requester: 1, provider: 1, application: 1, opportunity: 1 } },
    ),
    models.reports.deleteMany({
      status: { $in: ['resolved', 'dismissed'] },
      updatedAt: { $lt: recordCutoff },
      retentionHold: { $ne: true },
    }),
    models.audits.deleteMany({ createdAt: { $lt: recordCutoff } }),
  ]);
  return summary;
}
