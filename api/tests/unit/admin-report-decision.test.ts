import { ConflictException } from '@nestjs/common';
import { AdminService } from '../../src/modules/admin/admin.service';

function setup(report: any) {
  const session = {
    withTransaction: jest.fn(async (run: () => Promise<void>) => run()),
    endSession: jest.fn(),
  };
  const reports = {
    db: { startSession: jest.fn().mockResolvedValue(session) },
    findOneAndUpdate: jest.fn().mockResolvedValue(report),
  };
  const opps = {
    findOneAndUpdate: jest
      .fn()
      .mockResolvedValue({ requester: 'owner', title: 'Tutoring' }),
  };
  const apps = { updateMany: jest.fn().mockResolvedValue({}) };
  const users = {
    findOneAndUpdate: jest.fn().mockResolvedValue({ _id: 'target' }),
  };
  const audit = { log: jest.fn().mockResolvedValue({}) };
  const auth = { revokeAll: jest.fn().mockResolvedValue(undefined) };
  const notifications = { notify: jest.fn() };
  const service = new AdminService(
    reports as any,
    opps as any,
    apps as any,
    users as any,
    {} as any,
    {} as any,
    {} as any,
    audit as any,
    auth as any,
    notifications as any,
    {} as any,
  );
  jest.spyOn(service, 'getReportDetail').mockResolvedValue({
    report: { status: 'resolved' },
    relatedReports: [],
    recentActions: [],
  } as any);
  return {
    service,
    session,
    reports,
    opps,
    apps,
    users,
    audit,
    auth,
    notifications,
  };
}

describe('connected admin report decisions', () => {
  it('removes a listing and records the report decision in the same transaction', async () => {
    const context = setup({
      reporter: 'reporter',
      targetId: 'listing',
      targetType: 'opportunity',
    });
    await context.service.decideReport('report', 'admin', {
      action: 'remove_listing',
      note: 'Verified violation',
      publicReason: 'Listing violates policy',
    });
    expect(context.reports.findOneAndUpdate).toHaveBeenCalledWith(
      { _id: 'report', status: 'under_review' },
      expect.objectContaining({ status: 'resolved' }),
      expect.objectContaining({ session: context.session }),
    );
    expect(context.opps.findOneAndUpdate).toHaveBeenCalledWith(
      expect.anything(),
      expect.anything(),
      expect.objectContaining({ session: context.session }),
    );
    expect(context.apps.updateMany).toHaveBeenCalledWith(
      expect.anything(),
      expect.anything(),
      { session: context.session },
    );
    expect(context.audit.log).toHaveBeenCalledTimes(2);
    expect(context.audit.log.mock.calls[0][5]).toBe(context.session);
    expect(context.notifications.notify).toHaveBeenCalledWith(
      'reporter',
      'report.updated',
      'Your report was reviewed and resolved.',
      'report',
      'report',
    );
    expect(context.notifications.notify).toHaveBeenCalledWith(
      'owner',
      'moderation.removed',
      expect.stringContaining('Listing violates policy'),
      'opportunity',
      'listing',
    );
  });

  it('rejects a case that another admin already closed', async () => {
    const context = setup(null);
    await expect(
      context.service.decideReport('report', 'admin', {
        action: 'resolve',
        note: 'Already reviewed',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(context.audit.log).not.toHaveBeenCalled();
    expect(context.notifications.notify).not.toHaveBeenCalled();
  });
});
