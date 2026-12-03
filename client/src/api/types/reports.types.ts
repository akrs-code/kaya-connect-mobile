/**
 * @file reports.types.ts
 * @description Safety infraction reports and moderation compliance DTOs.
 */

export type ReportTargetType = "opportunity" | "user";
export type ReportCategory =
  "inappropriate" | "fraud" | "harassment" | "spam" | "other";
export type ReportStatus = "open" | "under_review" | "resolved" | "dismissed";

export interface CreateReportDto {
  targetType: ReportTargetType;
  targetId: string;
  category: ReportCategory;
  description: string;
}

export interface ResolveReportDto {
  status: "under_review" | "resolved" | "dismissed";
  note: string;
}

export interface Report {
  _id: string;
  reporter: string | { _id: string; fullName: string };
  targetType: ReportTargetType;
  targetId: string;
  target?: any;
  category: ReportCategory;
  description: string;
  status: ReportStatus;
  note?: string;
  reviewNote?: string;
  resolutionNote?: string;
  createdAt: string;
  updatedAt?: string;
}

export type ReportDecision =
  "dismiss" | "resolve" | "remove_listing" | "suspend_user";
export interface ReportDetail {
  report: Report;
  relatedReports: Pick<Report, "_id" | "category" | "status" | "createdAt">[];
  recentActions: Pick<AuditEvent, "_id" | "eventType" | "createdAt">[];
}
export interface AdminWorkSummary {
  openReports: number;
  reviewReports: number;
  pendingAppeals: number;
  visibleReviews: number;
}

export interface AdminDashboard {
  metrics: {
    completedLast30Days: number;
    acknowledgedPaymentTotal: number;
    needsAttention: number;
  };
  weeklySeries: {
    completed: { weekStart: string; value: number }[];
    payments: { weekStart: string; value: number }[];
    reports: { weekStart: string; value: number }[];
  };
}

export type AdminRecentType = "payments" | "completed" | "reports" | "appeals";
interface AdminRecentBase {
  id: string;
  route?: string;
}
export interface AdminRecentPaymentItem extends AdminRecentBase {
  kind: "payment";
  confirmedAt: string;
  taskTitle: string;
  requesterName: string;
  providerName: string;
  amount: number;
  paymentStatus: string;
}
export interface AdminRecentCompletedItem extends AdminRecentBase {
  kind: "completed";
  verifiedAt: string;
  taskTitle: string;
  providerName: string;
  requesterName: string;
  reportedAt?: string | null;
  completionStatus: string;
}
export interface AdminRecentReportItem extends AdminRecentBase {
  kind: "report";
  raisedAt: string;
  category: string;
  subject: string;
  reporterName: string;
  reportStatus: string;
}
export interface AdminRecentAppealItem extends AdminRecentBase {
  kind: "appeal";
  submittedAt: string;
  accountHolderName: string;
  accountStatus: string;
  appealReason: string;
  appealStatus: string;
}
export type AdminRecentItem =
  | AdminRecentPaymentItem
  | AdminRecentCompletedItem
  | AdminRecentReportItem
  | AdminRecentAppealItem;
export interface AdminRecentPage {
  items: AdminRecentItem[];
  total: number;
}

export interface AdminAssignmentDetail {
  id: string;
  opportunityTitle: string;
  requesterName: string;
  providerName: string;
  status: string;
  agreedDetails?: {
    description?: string;
    compensationType?: "paid" | "unpaid";
    compensationAmount?: number;
    compensationUnit?: "per_task" | "per_hour";
  };
  requesterConfirmedCompleteAt?: string | null;
  providerReportedCompleteAt?: string | null;
  payment: {
    amount: number;
    status: "requester_declared_paid" | "mutually_acknowledged";
    confirmedAt?: string | null;
  } | null;
}

export interface AuditEvent {
  _id: string;
  actor: string | { _id: string; fullName: string };
  eventType: string;
  targetType: string;
  targetId: string;
  metadata?: Record<string, unknown>;
  createdAt: string;
}

export interface AuditEventPage {
  items: AuditEvent[];
  total: number;
}
