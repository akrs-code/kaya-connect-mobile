import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { paginate } from '../../common/utils/zod';
import { AuditService } from '../audit/audit.service';
import { AuthService } from '../auth/auth.service';
import { NotificationsService } from '../notifications/notifications.service';

@Injectable()
export class AdminService {
  constructor(
    @InjectModel('Report') private reports: Model<any>,
    @InjectModel('Opportunity') private opps: Model<any>,
    @InjectModel('Application') private apps: Model<any>,
    @InjectModel('User') private users: Model<any>,
    @InjectModel('Review') private reviews: Model<any>,
    @InjectModel('Assignment') private assignments: Model<any>,
    @InjectModel('AuditEvent') private events: Model<any>,
    private audit: AuditService,
    private auth: AuthService,
    private notifications: NotificationsService,
    @InjectModel('Payment') private payments: Model<any>,
  ) {}

  async listReports(q: { status?: string; page: number; limit: number }) {
    const { skip, limit } = paginate(q);
    const reports = await this.reports
      .find(q.status ? { status: q.status } : {})
      .populate('reporter', 'fullName')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean();
    const idsByType = (type: string) =>
      reports
        .filter((r: any) => r.targetType === type)
        .map((r: any) => r.targetId);
    const [opportunities, users] = await Promise.all([
      this.opps
        .find({ _id: { $in: idsByType('opportunity') } })
        .select(
          'title description location compensationType compensationAmount compensationUnit status requester',
        )
        .lean(),
      this.users
        .find({ _id: { $in: idsByType('user') } })
        .select('fullName accountStatus')
        .lean(),
    ]);
    const byId = (rows: any[]) =>
      new Map(rows.map((row) => [row._id.toString(), row]));
    const opportunityById = byId(opportunities);
    const userById = byId(users);

    return reports.map((report: any) => {
      const targetId = report.targetId.toString();
      const target =
        report.targetType === 'opportunity'
          ? opportunityById.get(targetId)
          : userById.get(targetId);
      return { ...report, target };
    });
  }

  async workSummary() {
    const [openReports, reviewReports, pendingAppeals, visibleReviews] =
      await Promise.all([
        this.reports.countDocuments({ status: 'open' }),
        this.reports.countDocuments({ status: 'under_review' }),
        this.users.countDocuments({
          role: 'user',
          'accountAppeal.status': 'pending',
        }),
        this.reviews.countDocuments({ moderationStatus: 'visible' }),
      ]);
    return { openReports, reviewReports, pendingAppeals, visibleReviews };
  }

  async dashboard() {
    const now = new Date();
    const thirtyDaysAgo = new Date(now);
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const startOfWeek = (date: Date) => {
      const start = new Date(date);
      start.setHours(0, 0, 0, 0);
      start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
      return start;
    };
    const currentWeekStart = startOfWeek(now);
    const firstWeekStart = new Date(currentWeekStart);
    firstWeekStart.setDate(firstWeekStart.getDate() - 7 * 7);
    const nextWeekStart = new Date(currentWeekStart);
    nextWeekStart.setDate(nextWeekStart.getDate() + 7);
    const weekStarts = Array.from({ length: 8 }, (_, index) => {
      const week = new Date(firstWeekStart);
      week.setDate(week.getDate() + index * 7);
      return week;
    });

    const [
      completedLast30Days,
      completionRows,
      paymentRows,
      reportRows,
      openReports,
      reviewReports,
      pendingAppeals,
      paymentTotals,
    ] = await Promise.all([
      this.assignments.countDocuments({
        status: 'completed',
        requesterConfirmedCompleteAt: { $gte: thirtyDaysAgo, $lte: now },
      }),
      this.assignments
        .find({
          status: 'completed',
          requesterConfirmedCompleteAt: {
            $gte: firstWeekStart,
            $lt: nextWeekStart,
          },
        })
        .select('requesterConfirmedCompleteAt')
        .lean(),
      this.payments
        .find({
          status: 'mutually_acknowledged',
          providerConfirmedReceivedAt: {
            $gte: firstWeekStart,
            $lt: nextWeekStart,
          },
        })
        .select('agreedAmount providerConfirmedReceivedAt')
        .lean(),
      this.reports
        .find({ createdAt: { $gte: firstWeekStart, $lt: nextWeekStart } })
        .select('createdAt')
        .lean(),
      this.reports.countDocuments({ status: 'open' }),
      this.reports.countDocuments({ status: 'under_review' }),
      this.users.countDocuments({
        role: 'user',
        'accountAppeal.status': 'pending',
      }),
      this.payments.aggregate([
        {
          $match: {
            status: 'mutually_acknowledged',
            providerConfirmedReceivedAt: { $gte: thirtyDaysAgo, $lte: now },
          },
        },
        { $group: { _id: null, total: { $sum: '$agreedAmount' } } },
      ]),
    ]);

    const weeklyValues = (
      rows: any[],
      dateField: string,
      valueForRow: (row: any) => number,
    ) =>
      weekStarts.map((weekStart) => {
        const weekEnd = new Date(weekStart);
        weekEnd.setDate(weekEnd.getDate() + 7);
        return {
          weekStart: weekStart.toISOString(),
          value: rows
            .filter((row: any) => {
              const date = new Date(row[dateField]);
              return date >= weekStart && date < weekEnd;
            })
            .reduce((total, row) => total + valueForRow(row), 0),
        };
      });

    return {
      metrics: {
        completedLast30Days,
        acknowledgedPaymentTotal: paymentTotals[0]?.total ?? 0,
        needsAttention: openReports + reviewReports + pendingAppeals,
      },
      weeklySeries: {
        completed: weeklyValues(
          completionRows,
          'requesterConfirmedCompleteAt',
          () => 1,
        ),
        payments: weeklyValues(
          paymentRows,
          'providerConfirmedReceivedAt',
          (payment) => payment.agreedAmount,
        ),
        reports: weeklyValues(reportRows, 'createdAt', () => 1),
      },
    };
  }

  async recentDashboardItems(
    type: 'payments' | 'completed' | 'reports' | 'appeals',
    page = 1,
  ) {
    const limit = 5;
    const skip = (page - 1) * limit;
    if (type === 'payments') {
      const filter = {
        status: 'mutually_acknowledged',
        providerConfirmedReceivedAt: { $ne: null },
      };
      const [payments, total] = await Promise.all([
        this.payments
          .find(filter)
          .sort({ providerConfirmedReceivedAt: -1 })
          .skip(skip)
          .limit(limit)
          .populate({
            path: 'assignment',
            select: 'opportunity requester provider',
            populate: [
              { path: 'opportunity', select: 'title' },
              { path: 'requester', select: 'fullName' },
              { path: 'provider', select: 'fullName' },
            ],
          })
          .lean(),
        this.payments.countDocuments(filter),
      ]);
      return {
        total,
        items: payments.map((payment: any) => ({
          id: payment._id.toString(),
          kind: 'payment',
          confirmedAt: payment.providerConfirmedReceivedAt,
          taskTitle:
            payment.assignment?.opportunity?.title ?? 'Untitled opportunity',
          requesterName:
            payment.assignment?.requester?.fullName ?? 'Unknown requester',
          providerName:
            payment.assignment?.provider?.fullName ?? 'Unknown provider',
          amount: payment.agreedAmount,
          paymentStatus: 'Confirmed',
          route: payment.assignment?._id
            ? `/admin/assignments/${payment.assignment._id}`
            : undefined,
        })),
      };
    }

    if (type === 'completed') {
      const filter = {
        status: 'completed',
        requesterConfirmedCompleteAt: { $ne: null },
      };
      const [assignments, total] = await Promise.all([
        this.assignments
          .find(filter)
          .sort({ requesterConfirmedCompleteAt: -1 })
          .skip(skip)
          .limit(limit)
          .populate('opportunity', 'title')
          .populate('requester provider', 'fullName')
          .lean(),
        this.assignments.countDocuments(filter),
      ]);
      return {
        total,
        items: assignments.map((assignment: any) => ({
          id: assignment._id.toString(),
          kind: 'completed',
          verifiedAt: assignment.requesterConfirmedCompleteAt,
          taskTitle: assignment.opportunity?.title ?? 'Untitled opportunity',
          requesterName: assignment.requester?.fullName ?? 'Unknown requester',
          providerName: assignment.provider?.fullName ?? 'Unknown provider',
          reportedAt: assignment.providerReportedCompleteAt,
          completionStatus: 'Completed',
          route: `/admin/assignments/${assignment._id}`,
        })),
      };
    }

    if (type === 'reports') {
      const filter = { status: { $in: ['open', 'under_review'] } };
      const [reports, total] = await Promise.all([
        this.reports
          .find(filter)
          .select('targetType targetId category status reporter createdAt')
          .populate('reporter', 'fullName')
          .sort({ createdAt: -1 })
          .skip(skip)
          .limit(limit)
          .lean(),
        this.reports.countDocuments(filter),
      ]);
      const reportTargetIds = {
        opportunity: reports
          .filter((report: any) => report.targetType === 'opportunity')
          .map((report: any) => report.targetId),
        user: reports
          .filter((report: any) => report.targetType === 'user')
          .map((report: any) => report.targetId),
      };
      const [opportunityTargets, userTargets] = await Promise.all([
        this.opps
          .find({ _id: { $in: reportTargetIds.opportunity } })
          .select('title')
          .lean(),
        this.users
          .find({ _id: { $in: reportTargetIds.user } })
          .select('fullName')
          .lean(),
      ]);
      const targetNameById = new Map(
        [...opportunityTargets, ...userTargets].map((target: any) => [
          target._id.toString(),
          target.title ?? target.fullName,
        ]),
      );
      return {
        total,
        items: reports.map((report: any) => ({
          id: report._id.toString(),
          kind: 'report',
          raisedAt: report.createdAt,
          category: report.category.replace(/\b\w/g, (letter: string) =>
            letter.toUpperCase(),
          ),
          subject:
            targetNameById.get(report.targetId.toString()) ??
            'Unavailable target',
          reporterName: report.reporter?.fullName ?? 'Unknown reporter',
          reportStatus: report.status === 'under_review' ? 'In review' : 'Open',
          route: `/admin/reports/${report._id}`,
        })),
      };
    }

    const filter = { role: 'user', 'accountAppeal.status': 'pending' };
    const [appeals, total] = await Promise.all([
      this.users
        .find(filter)
        .select(
          'fullName accountStatus accountAppeal.reason accountAppeal.submittedAt',
        )
        .sort({ 'accountAppeal.submittedAt': -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      this.users.countDocuments(filter),
    ]);
    return {
      total,
      items: appeals.map((appeal: any) => ({
        id: appeal._id.toString(),
        kind: 'appeal',
        submittedAt: appeal.accountAppeal?.submittedAt,
        accountHolderName: appeal.fullName,
        accountStatus: appeal.accountStatus,
        appealReason: appeal.accountAppeal?.reason ?? 'No reason supplied',
        appealStatus: 'Pending',
        route: `/admin/users/${appeal._id}`,
      })),
    };
  }

  async getReportDetail(id: string) {
    const report = await this.reports
      .findById(id)
      .populate('reporter', 'fullName')
      .lean();
    if (!report || Array.isArray(report))
      throw new NotFoundException('Report not found');
    const target =
      report.targetType === 'opportunity'
        ? await this.opps
            .findById(report.targetId)
            .select(
              'title description location compensationType compensationAmount compensationUnit status requester createdAt',
            )
            .populate('requester', 'fullName')
            .lean()
        : await this.users
            .findById(report.targetId)
            .select('fullName accountStatus createdAt')
            .lean();
    const relatedReports = await this.reports
      .find({
        targetType: report.targetType,
        targetId: report.targetId,
        _id: { $ne: id },
      })
      .select('category status createdAt')
      .sort({ createdAt: -1 })
      .limit(5)
      .lean();
    const recentActions = await this.events
      .find({ targetType: report.targetType, targetId: report.targetId })
      .select('eventType createdAt')
      .sort({ createdAt: -1 })
      .limit(5)
      .lean();
    return { report: { ...report, target }, relatedReports, recentActions };
  }

  async decideReport(
    id: string,
    adminId: string,
    decision: {
      action: 'dismiss' | 'resolve' | 'remove_listing' | 'suspend_user';
      note: string;
      publicReason?: string;
    },
  ) {
    const session = await this.reports.db.startSession();
    let reporter: any;
    let targetId: any;
    let targetOwner: any;
    let targetTitle = '';
    try {
      await session.withTransaction(async () => {
        const report = await this.reports.findOneAndUpdate(
          { _id: id, status: 'under_review' },
          {
            status: decision.action === 'dismiss' ? 'dismissed' : 'resolved',
            resolvedBy: adminId,
            resolutionNote: decision.note,
          },
          { new: true, session },
        );
        if (!report)
          throw new ConflictException('Report is no longer under review');
        if (
          decision.action === 'remove_listing' &&
          report.targetType !== 'opportunity'
        )
          throw new ConflictException('This report does not target a listing');
        if (decision.action === 'suspend_user' && report.targetType !== 'user')
          throw new ConflictException('This report does not target an account');
        reporter = report.reporter;
        targetId = report.targetId;
        if (decision.action === 'remove_listing') {
          const listing = await this.opps.findOneAndUpdate(
            { _id: report.targetId, status: { $ne: 'removed' } },
            { status: 'removed' },
            { new: true, session },
          );
          if (!listing)
            throw new ConflictException(
              'Listing is no longer eligible for removal',
            );
          targetOwner = listing.requester;
          targetTitle = listing.title;
          await this.apps.updateMany(
            { opportunity: report.targetId, status: 'submitted' },
            { status: 'declined', active: false },
            { session },
          );
        }
        if (decision.action === 'suspend_user') {
          const user = await this.users.findOneAndUpdate(
            { _id: report.targetId, role: 'user', accountStatus: 'active' },
            { accountStatus: 'suspended' },
            { new: true, session },
          );
          if (!user)
            throw new ConflictException(
              'Account is no longer eligible for suspension',
            );
          targetOwner = user._id;
        }
        await this.audit.log(
          adminId,
          decision.action === 'dismiss'
            ? 'report.dismissed'
            : 'report.resolved',
          'report',
          id,
          {
            reason: decision.note,
            action: decision.action,
            targetType: report.targetType,
            targetId: String(report.targetId),
          },
          session,
        );
        if (decision.action === 'remove_listing') {
          await this.audit.log(
            adminId,
            'opportunity.removed',
            'opportunity',
            String(report.targetId),
            {
              reason: decision.note,
              reportId: id,
            },
            session,
          );
        }
        if (decision.action === 'suspend_user') {
          await this.audit.log(
            adminId,
            'user.suspended',
            'user',
            String(report.targetId),
            {
              reason: decision.note,
              reportId: id,
            },
            session,
          );
        }
      });
    } finally {
      await session.endSession();
    }
    if (decision.action === 'remove_listing') {
      this.notifications.notify(
        targetOwner,
        'moderation.removed',
        `Your listing "${targetTitle}" was removed: ${decision.publicReason}`,
        'opportunity',
        String(targetId),
      );
    }
    if (decision.action === 'suspend_user') {
      await this.auth.revokeAll(String(targetId));
      this.notifications.notify(
        targetOwner,
        'user.suspended',
        `Your account has been suspended: ${decision.publicReason}`,
        'user',
        String(targetId),
      );
    }
    this.notifications.notify(
      reporter,
      'report.updated',
      decision.action === 'dismiss'
        ? 'Your report was reviewed and closed.'
        : 'Your report was reviewed and resolved.',
      'report',
      id,
    );
    return this.getReportDetail(id);
  }

  async resolveReport(
    id: string,
    adminId: string,
    d: { status: 'under_review' | 'resolved' | 'dismissed'; note: string },
  ) {
    const from = d.status === 'under_review' ? 'open' : 'under_review';
    const fields =
      d.status === 'under_review'
        ? { reviewedBy: adminId, reviewNote: d.note }
        : { resolvedBy: adminId, resolutionNote: d.note };
    const current = await this.reports.findOneAndUpdate(
      { _id: id, status: from },
      { status: d.status, ...fields },
      { new: true },
    );
    if (!current)
      throw new ConflictException(
        'Report not found or is not in a state for this action',
      );
    await this.audit.log(adminId, `report.${d.status}`, 'report', id, {
      reason: d.note,
    });
    this.notifications.notify(
      current.reporter,
      `report.${d.status}`,
      `Your report is ${d.status.replace('_', ' ')}.`,
      'report',
      id,
    );
    return current;
  }

  async getUserModerationDetails(id: string) {
    const user = await this.users
      .findOne({ _id: id, role: 'user' })
      .select('fullName accountStatus accountAppeal createdAt')
      .lean();
    if (!user || Array.isArray(user))
      throw new NotFoundException('User not found');

    const [
      submittedReports,
      reportsAboutUser,
      opportunities,
      assignments,
      reviews,
    ] = await Promise.all([
      this.reports
        .find({ reporter: id })
        .select('targetType targetId category description status createdAt')
        .sort({ createdAt: -1 })
        .lean(),
      this.reports
        .find({ targetType: 'user', targetId: id })
        .populate('reporter', 'fullName')
        .sort({ createdAt: -1 })
        .lean(),
      this.opps
        .find({ requester: id })
        .select(
          'title description location compensationType compensationAmount compensationUnit status createdAt',
        )
        .sort({ createdAt: -1 })
        .lean(),
      this.assignments
        .find({ $or: [{ requester: id }, { provider: id }] })
        .select('opportunity requester provider status updatedAt')
        .populate('opportunity', 'title')
        .populate('requester', 'fullName')
        .populate('provider', 'fullName')
        .sort({ updatedAt: -1 })
        .lean(),
      this.reviews
        .find({ $or: [{ reviewer: id }, { reviewee: id }] })
        .select('reviewer reviewee rating comment moderationStatus createdAt')
        .populate('reviewer', 'fullName')
        .populate('reviewee', 'fullName')
        .sort({ createdAt: -1 })
        .lean(),
    ]);

    return {
      user: {
        id: user._id.toString(),
        fullName: user.fullName,
        accountStatus: user.accountStatus,
        accountAppeal: user.accountAppeal,
        createdAt: user.createdAt,
      },
      submittedReports,
      reportsAboutUser,
      opportunities,
      assignments,
      reviews,
    };
  }

  async listOpportunities(q: { status?: string; page: number; limit: number }) {
    const { skip, limit } = paginate(q);
    return this.opps
      .find(q.status ? { status: q.status } : {})
      .select(
        'requester title description location compensationType compensationAmount compensationUnit status createdAt',
      )
      .populate('requester', 'fullName')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean();
  }

  async listAssignments(q: { status?: string; page: number; limit: number }) {
    const { skip, limit } = paginate(q);
    return this.assignments
      .find(q.status ? { status: q.status } : {})
      .select('opportunity requester provider status updatedAt')
      .populate('opportunity', 'title')
      .populate('requester', 'fullName')
      .populate('provider', 'fullName')
      .sort({ updatedAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean();
  }

  async getAssignmentDetail(id: string) {
    const assignment = await this.assignments
      .findById(id)
      .select(
        'opportunity requester provider status agreedDetails requesterConfirmedCompleteAt providerReportedCompleteAt createdAt',
      )
      .populate('opportunity', 'title')
      .populate('requester provider', 'fullName')
      .lean();
    if (!assignment || Array.isArray(assignment))
      throw new NotFoundException('Assignment not found');
    const payment: any = await this.payments
      .findOne({ assignment: id })
      .select('agreedAmount status providerConfirmedReceivedAt')
      .lean();
    return {
      id: assignment._id.toString(),
      opportunityTitle: assignment.opportunity?.title ?? 'Untitled opportunity',
      requesterName: assignment.requester?.fullName ?? 'Unknown requester',
      providerName: assignment.provider?.fullName ?? 'Unknown provider',
      status: assignment.status,
      agreedDetails: assignment.agreedDetails,
      requesterConfirmedCompleteAt: assignment.requesterConfirmedCompleteAt,
      providerReportedCompleteAt: assignment.providerReportedCompleteAt,
      payment: payment
        ? {
            amount: payment.agreedAmount,
            status: payment.status,
            confirmedAt: payment.providerConfirmedReceivedAt,
          }
        : null,
    };
  }

  async listReviews(q: {
    moderationStatus?: string;
    page: number;
    limit: number;
  }) {
    const { skip, limit } = paginate(q);
    return this.reviews
      .find(q.moderationStatus ? { moderationStatus: q.moderationStatus } : {})
      .select('reviewer reviewee rating comment moderationStatus createdAt')
      .populate('reviewer', 'fullName')
      .populate('reviewee', 'fullName')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean();
  }

  async removeOpportunity(id: string, adminId: string, reason: string) {
    const o = await this.opps.findOneAndUpdate(
      { _id: id, status: { $ne: 'removed' } },
      { status: 'removed' },
      { new: true },
    );
    if (!o) throw new NotFoundException('Opportunity not found');
    await this.apps.updateMany(
      { opportunity: id, status: 'submitted' },
      { status: 'declined', active: false },
    );
    await this.audit.log(adminId, 'opportunity.removed', 'opportunity', id, {
      reason,
    });
    this.notifications.notify(
      o.requester,
      'moderation.removed',
      `Your listing "${o.title}" was removed: ${reason}`,
      'opportunity',
      id,
    );
    return o;
  }

  async setAccountStatus(
    id: string,
    adminId: string,
    status: 'active' | 'suspended' | 'deactivated',
    reason: string,
  ) {
    const filter: Record<string, unknown> = {
      _id: id,
      role: 'user',
      accountStatus:
        status === 'active'
          ? { $in: ['suspended', 'deactivated'] }
          : { $ne: status },
    };
    const u = await this.users.findOneAndUpdate(
      filter,
      { accountStatus: status },
      { new: true },
    );
    if (!u)
      throw new ConflictException(
        'User not found or account is not eligible for this action',
      );
    if (status === 'deactivated') await this.auth.revokeAll(id);
    const event =
      status === 'active'
        ? 'user.reactivated'
        : status === 'suspended'
          ? 'user.suspended'
          : 'user.deactivated';
    await this.audit.log(adminId, event, 'user', id, { reason });
    this.notifications.notify(
      id,
      event,
      status === 'active'
        ? `Your account has been reactivated: ${reason}`
        : `Your account has been ${status}: ${reason}`,
      'user',
      id,
    );
    return { id: u.id, fullName: u.fullName, accountStatus: u.accountStatus };
  }

  async hideReview(id: string, adminId: string, reason: string) {
    const r = await this.reviews.findOneAndUpdate(
      { _id: id, moderationStatus: 'visible' },
      { moderationStatus: 'hidden' },
      { new: true },
    );
    if (!r) throw new NotFoundException('Visible review not found');
    await this.audit.log(adminId, 'review.hidden', 'review', id, { reason });
    this.notifications.notify(
      r.reviewee,
      'review.hidden',
      `A review on your profile was hidden: ${reason}`,
      'review',
      id,
    );
    return r;
  }

  async listAppeals(q: { page: number; limit: number }) {
    const { skip, limit } = paginate(q);
    return this.users
      .find({ role: 'user', 'accountAppeal.status': 'pending' })
      .select('fullName accountStatus accountAppeal')
      .sort({ 'accountAppeal.submittedAt': 1 })
      .skip(skip)
      .limit(limit)
      .lean();
  }

  async decideAppeal(
    id: string,
    adminId: string,
    d: { decision: 'reinstate' | 'uphold'; note: string },
  ) {
    const appealStatus = d.decision === 'reinstate' ? 'reinstated' : 'upheld';
    const accountStatus = d.decision === 'reinstate' ? 'active' : undefined;
    const user = await this.users.findOneAndUpdate(
      { _id: id, role: 'user', 'accountAppeal.status': 'pending' },
      {
        $set: {
          'accountAppeal.status': appealStatus,
          'accountAppeal.reviewedBy': adminId,
          'accountAppeal.reviewedAt': new Date(),
          'accountAppeal.decisionNote': d.note,
          ...(accountStatus && { accountStatus }),
        },
      },
      { new: true },
    );
    if (!user) throw new ConflictException('No pending appeal for this user');
    const event = `account_appeal.${d.decision}`;
    await this.audit.log(adminId, event, 'user', id, { reason: d.note });
    this.notifications.notify(
      id,
      event,
      d.decision === 'reinstate'
        ? `Your account appeal was accepted and your account was reactivated: ${d.note}`
        : `Your account appeal was reviewed: ${d.note}`,
      'user',
      id,
    );
    return {
      id: user.id,
      accountStatus: user.accountStatus,
      appealStatus: user.accountAppeal.status,
    };
  }

  async auditEvents(q: {
    page: number;
    limit: number;
    eventType?: string;
    search?: string;
    days?: number;
  }) {
    const { skip, limit } = paginate(q);
    const filter: Record<string, unknown> = {};
    if (q.eventType) filter.eventType = q.eventType;
    if (q.days) {
      filter.createdAt = {
        $gte: new Date(Date.now() - q.days * 24 * 60 * 60 * 1000),
      };
    }
    if (q.search) {
      const escaped = q.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      filter.$or = [
        { eventType: { $regex: escaped, $options: 'i' } },
        { targetType: { $regex: escaped, $options: 'i' } },
      ];
    }
    const [items, total] = await Promise.all([
      this.events
        .find(filter)
        .populate('actor', 'fullName')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      this.events.countDocuments(filter),
    ]);
    return { items, total };
  }
}
