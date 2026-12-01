/**
 * @file assignments/[id]/index.tsx
 * @description Screen 6.2 — Assignment Status & Tracking Workspace.
 *
 * Why: Serves as the central operational cockpit for an active task assignment.
 * It visualizes the 4-phase contract lifecycle (Agreed -> In Progress -> Under Review -> Completed),
 * exposes role-gated state transitions (Start Work, Report Completion, Confirm Completion, Raise Concern),
 * renders counterpart details, and displays the chronological audit log of all contract events.
 */

import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import React, { useCallback, useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { assignmentsService } from "@/api/services/assignments.service";
import { paymentsService } from "@/api/services/payments.service";
import { reviewsService } from "@/api/services/reviews.service";
import {
  AgreementEvent,
  Assignment,
  AssignmentStatus,
  Payment,
} from "@/api/types";
import {
  AppShell,
  BottomSheet,
  Button,
  Card,
  ConfirmSheet,
  EmptyState,
  Icon,
  InlineBanner,
  LoadingState,
  Textarea,
} from "@/components/ui";
import { BorderRadius, Spacing, ThemeColors } from "@/constants/theme";
import { useAuth } from "@/context/auth-context";
import { useTheme } from "@/hooks/use-theme";

function formatDateTime(dateStr?: string | null): string {
  if (!dateStr) return "—";
  return new Date(dateStr).toLocaleString([], {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function getEntityId(ref: any): string {
  if (!ref) return "";
  if (typeof ref === "string") return ref;
  return ref._id || ref.id || "";
}

function getEntityName(ref: any, fallback: string): string {
  if (!ref) return fallback;
  if (typeof ref === "object" && ref.fullName) return ref.fullName;
  return fallback;
}

interface StepperProps {
  status: AssignmentStatus;
  colors: ThemeColors;
}

function LifecycleStepper({ status, colors }: StepperProps) {
  const isAgreed = [
    "agreed",
    "in_progress",
    "completion_pending",
    "completed",
  ].includes(status);
  const isInProgress = [
    "in_progress",
    "completion_pending",
    "completed",
  ].includes(status);
  const isReview = ["completion_pending", "completed"].includes(status);
  const isCompleted = status === "completed";

  const steps = [
    { label: "Agreed", done: isAgreed, active: status === "agreed" },
    {
      label: "In Progress",
      done: isInProgress,
      active: status === "in_progress",
    },
    {
      label: "Under Review",
      done: isReview,
      active: status === "completion_pending",
    },
    { label: "Completed", done: isCompleted, active: status === "completed" },
  ];

  return (
    <Card style={styles.stepperContainer}>
      <View style={styles.stepperTrack}>
        <View style={[styles.trackLine, { backgroundColor: colors.border }]} />
      </View>
      <View style={styles.stepsRow}>
        {steps.map((step, idx) => {
          let badgeBg: string = colors.surfaceSecondary;
          let badgeBorder: string = colors.outlineVariant;
          let textColor: string = colors.outline;

          if (step.done) {
            badgeBg = colors.volunteerBg;
            badgeBorder = colors.volunteerText;
            textColor = colors.volunteerText;
          } else if (step.active) {
            badgeBg = colors.primaryContainer;
            badgeBorder = colors.primary;
            textColor = colors.primary;
          }

          return (
            <View key={idx} style={styles.stepItem}>
              <View
                style={[
                  styles.stepBadge,
                  {
                    backgroundColor: badgeBg,
                    borderColor: badgeBorder,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.stepBadgeText,
                    {
                      color: step.done
                        ? colors.volunteerText
                        : step.active
                          ? colors.onPrimary
                          : colors.outline,
                    },
                  ]}
                >
                  {step.done ? "✓" : idx + 1}
                </Text>
              </View>
              <Text
                style={[
                  styles.stepLabel,
                  {
                    color: step.active ? colors.primary : textColor,
                    fontWeight: step.active ? "700" : "500",
                  },
                ]}
                numberOfLines={2}
              >
                {step.label}
              </Text>
            </View>
          );
        })}
      </View>
    </Card>
  );
}

/**
 * Operational cockpit for a single task assignment covering agreement review,
 * lifecycle transitions, payment status, cancellations, and audit log.
 */
export default function AssignmentWorkspaceScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const colors = useTheme();
  const { user } = useAuth();
  const router = useRouter();

  const [assignment, setAssignment] = useState<Assignment | null>(null);
  const [events, setEvents] = useState<AgreementEvent[]>([]);
  const [payment, setPayment] = useState<Payment | null>(null);
  const [hasSubmittedReview, setHasSubmittedReview] = useState(false);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    tone: "success" | "error";
    message: string;
  } | null>(null);
  const [confirmAction, setConfirmAction] = useState<
    "report_completion" | "confirm_completion" | null
  >(null);
  const [confirmError, setConfirmError] = useState("");
  const [cancelVisible, setCancelVisible] = useState(false);
  const [cancellationReason, setCancellationReason] = useState("");
  const [concernVisible, setConcernVisible] = useState(false);
  const [concernReason, setConcernReason] = useState("");

  const closeCancellationModal = () => {
    if (actionLoading) return;
    setCancelVisible(false);
    setCancellationReason("");
  };

  const closeConcernModal = () => {
    if (actionLoading) return;
    setConcernVisible(false);
    setConcernReason("");
  };

  const loadData = useCallback(async () => {
    if (!id) return;
    try {
      setLoading(true);
      setError(null);
      const [assnData, histData] = await Promise.all([
        assignmentsService.getOne(id),
        assignmentsService.agreementHistory(id).catch(() => []),
      ]);
      setAssignment(assnData);
      setEvents(histData);
      if (assnData.status === "completed") {
        setHasSubmittedReview(
          Boolean(
            await reviewsService.mineForAssignment(id).catch(() => null),
          ),
        );
      } else {
        setHasSubmittedReview(false);
      }
      if (assnData.agreedDetails?.compensationType === "paid") {
        setPayment(await paymentsService.get(id).catch(() => null));
      } else {
        setPayment(null);
      }
    } catch (e: any) {
      setError(e?.message ?? "Failed to load task tracking workspace");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData]),
  );

  const currentUserId = user?.id ?? "";
  const isRequester = assignment
    ? getEntityId(assignment.requester) === currentUserId
    : false;
  const isProvider = assignment
    ? getEntityId(assignment.provider) === currentUserId
    : false;

  const handleStartWork = async () => {
    if (!id || actionLoading) return;
    try {
      setActionLoading(true);
      setFeedback(null);
      const updated = await assignmentsService.startWork(id);
      setAssignment(updated);
      setFeedback({
        tone: "success",
        message: "Task is now officially in progress.",
      });
    } catch (err: any) {
      setFeedback({
        tone: "error",
        message: err?.message ?? "Could not start work.",
      });
    } finally {
      setActionLoading(false);
    }
  };

  const handleReportCompletion = () => {
    if (!id || actionLoading) return;
    setConfirmError("");
    setConfirmAction("report_completion");
  };

  const handleConfirmCompletion = () => {
    if (!id || actionLoading) return;
    setConfirmError("");
    setConfirmAction("confirm_completion");
  };

  const runConfirmedCompletionAction = async () => {
    if (!id || !confirmAction || actionLoading) return;
    try {
      setActionLoading(true);
      setConfirmError("");
      if (confirmAction === "report_completion") {
        const updated = await assignmentsService.reportCompletion(id);
        setAssignment(updated);
        setConfirmAction(null);
        setFeedback({
          tone: "success",
          message:
            "Completion reported. The requester has been notified to review the completed task.",
        });
      } else {
        const updated = await assignmentsService.confirmCompletion(id);
        setAssignment(updated);
        setConfirmAction(null);
        setFeedback({
          tone: "success",
          message: "Assignment successfully completed and archived.",
        });
      }
    } catch (err: any) {
      setConfirmError(
        err?.message ?? "Could not update assignment completion status.",
      );
    } finally {
      setActionLoading(false);
    }
  };

  const submitConcern = async () => {
    if (!id || actionLoading || concernReason.trim().length < 10) return;
    try {
      setActionLoading(true);
      const updated = await assignmentsService.raiseConcern(id, concernReason);
      setAssignment(updated);
      setConcernVisible(false);
      setConcernReason("");
      setFeedback({
        tone: "success",
        message:
          "Concern recorded. The provider can review your requested changes before reporting completion again.",
      });
    } catch (err: any) {
      setFeedback({
        tone: "error",
        message: err?.message ?? "Could not report concern.",
      });
    } finally {
      setActionLoading(false);
    }
  };

  const handleCancelAssignment = async () => {
    if (!id || actionLoading || cancellationReason.trim().length < 3) return;
    try {
      setActionLoading(true);
      const updated = await assignmentsService.cancel(id, cancellationReason);
      setAssignment(updated);
      setCancelVisible(false);
      setCancellationReason("");
      setFeedback({
        tone: "success",
        message: "Assignment cancelled.",
      });
    } catch (err: any) {
      setFeedback({
        tone: "error",
        message: err?.message ?? "Could not cancel assignment.",
      });
      loadData();
    } finally {
      setActionLoading(false);
    }
  };

  const oppTitle = assignment
    ? typeof assignment.opportunity === "object" && assignment.opportunity
      ? (assignment.opportunity.title ?? "Task Assignment")
      : "Task Assignment"
    : "Task Assignment";

  const details = assignment?.agreedDetails;
  const isPaid = details?.compensationType === "paid";
  const needsPayment = isPaid && payment?.status !== "mutually_acknowledged";
  const compText = isPaid
    ? `₱${Number(details?.compensationAmount ?? 0).toLocaleString()} PHP`
    : "Volunteer";

  const requesterDisplay = isRequester
    ? `${user?.fullName ?? "You"} (You)`
    : getEntityName(assignment?.requester, "Requester");

  const providerDisplay = isProvider
    ? `${user?.fullName ?? "You"} (You)`
    : getEntityName(assignment?.provider, "Provider");

  return (
    <AppShell
      bottomEdge
      header={{
        title: "Task tracking",
        showBack: true,
        onBack: () =>
          router.canGoBack() ? router.back() : router.replace("/assignments"),
      }}
    >
      {loading ? (
        <LoadingState label="Loading assignment…" mode="screen" />
      ) : error || !assignment ? (
        <View style={styles.stateWrap}>
          <EmptyState
            icon="error"
            title="Unable to load task"
            description={error ?? "Assignment not found"}
            action="Retry"
            onAction={loadData}
          />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.scroll}
          showsVerticalScrollIndicator={false}
        >
          {feedback ? (
            <InlineBanner tone={feedback.tone} message={feedback.message} />
          ) : null}
          <LifecycleStepper status={assignment.status} colors={colors} />

          <Card style={styles.card}>
            <View style={styles.badgeRow}>
              <View
                style={[
                  styles.badge,
                  {
                    backgroundColor: isPaid
                      ? colors.paidBg
                      : colors.volunteerBg,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.badgeText,
                    { color: isPaid ? colors.paidText : colors.volunteerText },
                  ]}
                >
                  {isPaid ? "Paid Task" : "Volunteer Task"}
                </Text>
              </View>
              <Text style={[styles.compAmount, { color: colors.primary }]}>
                {compText}
              </Text>
            </View>

            <Text style={[styles.taskTitle, { color: colors.onSurface }]}>
              {oppTitle}
            </Text>

            {details?.location ? (
              <View style={styles.locRow}>
                <Icon name="location_on" size={16} color={colors.outline} />
                <Text style={[styles.locText, { color: colors.outline }]}>
                  {details.location}
                </Text>
              </View>
            ) : null}

            <View
              style={[
                styles.counterpartsBox,
                {
                  backgroundColor: colors.surfaceSecondary,
                  borderColor: colors.border,
                },
              ]}
            >
              <View style={styles.counterpartItem}>
                <Text style={[styles.roleTag, { color: colors.outline }]}>
                  PROVIDER
                </Text>
                <Text
                  style={[styles.counterpartName, { color: colors.onSurface }]}
                  numberOfLines={1}
                >
                  {providerDisplay}
                </Text>
              </View>
              <View
                style={[
                  styles.dividerVertical,
                  { backgroundColor: colors.border },
                ]}
              />
              <View style={styles.counterpartItem}>
                <Text style={[styles.roleTag, { color: colors.outline }]}>
                  REQUESTER
                </Text>
                <Text
                  style={[styles.counterpartName, { color: colors.onSurface }]}
                  numberOfLines={1}
                >
                  {requesterDisplay}
                </Text>
              </View>
            </View>

            <Button
              title="Open messages"
              variant="blueOutline"
              size="md"
              leftIcon="chat"
              onPress={() => {
                if (assignment.conversationId) {
                  router.push(`/messages/${assignment.conversationId}` as any);
                } else {
                  setFeedback({
                    tone: "error",
                    message:
                      "A conversation has not been created for this assignment yet.",
                  });
                }
              }}
            />
          </Card>

          <Card style={styles.card}>
            <Text style={[styles.sectionTitle, { color: colors.onSurface }]}>
              Next steps
            </Text>

            <View
              style={[
                styles.statusCallout,
                {
                  backgroundColor:
                    assignment.status === "completed"
                      ? colors.volunteerBg
                      : assignment.status === "in_progress"
                        ? colors.paidBg
                        : colors.surfaceSecondary,
                },
              ]}
            >
              <Text
                style={[
                  styles.statusCalloutTitle,
                  {
                    color:
                      assignment.status === "completed"
                        ? colors.volunteerText
                        : assignment.status === "in_progress"
                          ? colors.paidText
                          : colors.onSurface,
                  },
                ]}
              >
                Status: {assignment.status.replace(/_/g, " ").toUpperCase()}
              </Text>
              <Text
                style={[
                  styles.statusCalloutDesc,
                  { color: colors.onSurfaceVariant },
                ]}
              >
                {assignment.status === "awaiting_agreement" &&
                  "Review and confirm the agreement before work begins."}
                {assignment.status === "agreed" &&
                  "Both parties confirmed the agreement. Work can now begin."}
                {assignment.status === "in_progress" &&
                  "Work is in progress. Keep the other participant updated as needed."}
                {assignment.status === "completion_pending" &&
                  "The provider reported completion. The requester can confirm or request changes."}
                {assignment.status === "completed" &&
                  "The requester confirmed that the task is complete."}
                {assignment.status === "cancelled" &&
                  "This task assignment has been cancelled."}
              </Text>
            </View>

            {assignment.completionConcern ? (
              <InlineBanner
                tone="error"
                title="Requested changes"
                message={assignment.completionConcern.reason}
              />
            ) : null}

            {details?.schedule ? (
              <View
                style={[
                  styles.scheduleBox,
                  { backgroundColor: colors.surfaceSecondary },
                ]}
              >
                <Text style={[styles.scheduleLabel, { color: colors.outline }]}>
                  Schedule Window
                </Text>
                <Text
                  style={[styles.scheduleValue, { color: colors.onSurface }]}
                >
                  {formatDateTime(details.schedule.start)} –{" "}
                  {formatDateTime(details.schedule.end)}
                </Text>
              </View>
            ) : null}

            <View style={styles.actionGroup}>
              {assignment.status === "awaiting_agreement" ? (
                <Button
                  title="Review & Confirm Agreement"
                  onPress={() =>
                    router.push(`/assignments/${id}/agreement` as any)
                  }
                />
              ) : null}

              {assignment.status === "agreed" && isProvider ? (
                <Button
                  title="Start Work 🚀"
                  loading={actionLoading}
                  onPress={handleStartWork}
                />
              ) : null}

              {assignment.status === "in_progress" && isProvider ? (
                <Button
                  title="Report Task Completed ✓"
                  loading={actionLoading}
                  onPress={handleReportCompletion}
                />
              ) : null}

              {assignment.status === "completion_pending" && isRequester ? (
                <View style={styles.buttonRow}>
                  <Button
                    title="Confirm Completed ✓"
                    loading={actionLoading}
                    onPress={handleConfirmCompletion}
                    style={[
                      styles.flexButton,
                      { backgroundColor: colors.volunteerText },
                    ]}
                  />
                  <Button
                    title="Raise Concern"
                    variant="outline"
                    disabled={actionLoading}
                    onPress={() => setConcernVisible(true)}
                    style={styles.flexButton}
                  />
                </View>
              ) : null}

              {assignment.status === "completed" ? (
                <>
                  {needsPayment ? (
                    <Button
                      title="Confirm payment"
                      onPress={() =>
                        router.push(`/assignments/${id}/payment` as any)
                      }
                    />
                  ) : null}
                  <Button
                    title={
                      hasSubmittedReview ? "Review submitted" : "Leave a review"
                    }
                    variant={needsPayment ? "blueOutline" : "primary"}
                    disabled={hasSubmittedReview}
                    onPress={() =>
                      !hasSubmittedReview &&
                      router.push(`/assignments/${id}/review` as any)
                    }
                  />
                </>
              ) : null}

              {[
                "awaiting_agreement",
                "agreed",
                "in_progress",
                "completion_pending",
              ].includes(assignment.status) && !assignment.paymentLocked ? (
                <Button
                  title="Cancel Assignment"
                  variant="outline"
                  size="md"
                  disabled={actionLoading}
                  onPress={() => setCancelVisible(true)}
                />
              ) : null}
            </View>
          </Card>

          <Card style={styles.card}>
            <Text style={[styles.sectionTitle, { color: colors.onSurface }]}>
              Payment status
            </Text>
            <Text style={[styles.bodyText, { color: colors.onSurfaceVariant }]}>
              {!isPaid
                ? "Volunteer work · no payment required"
                : payment?.status === "mutually_acknowledged"
                  ? "Both parties acknowledged payment"
                  : payment?.status === "requester_declared_paid"
                    ? "Requester declared payment · awaiting provider confirmation"
                    : "Payment has not been declared"}
            </Text>
            {isPaid ? (
              <Button
                title="View payment details"
                variant="blueOutline"
                size="md"
                rightIcon="arrow_forward"
                onPress={() => router.push(`/assignments/${id}/payment` as any)}
              />
            ) : null}
          </Card>

          {assignment.status === "cancelled" &&
          assignment.cancellationReason ? (
            <Card style={styles.card}>
              <Text style={[styles.sectionTitle, { color: colors.onSurface }]}>
                Cancellation reason
              </Text>
              <Text style={[styles.bodyText, { color: colors.onSurfaceVariant }]}>
                {assignment.cancellationReason}
              </Text>
            </Card>
          ) : null}

          <Card style={styles.card}>
            <Text style={[styles.sectionTitle, { color: colors.onSurface }]}>
              Activity & Audit History
            </Text>
            {events.length === 0 ? (
              <View style={styles.emptyFeed}>
                <Text style={[styles.emptyText, { color: colors.outline }]}>
                  Contract initiated on {formatDateTime(assignment.createdAt)}.
                </Text>
              </View>
            ) : (
              <View style={styles.timeline}>
                {events.map((ev, i) => (
                  <View key={ev._id || i} style={styles.timelineItem}>
                    <View
                      style={[
                        styles.timelineDot,
                        { backgroundColor: colors.primary },
                      ]}
                    />
                    <View style={styles.timelineContent}>
                      <Text
                        style={[styles.timelineTime, { color: colors.outline }]}
                      >
                        {formatDateTime(ev.createdAt)}
                      </Text>
                      <Text
                        style={[
                          styles.timelineEvent,
                          { color: colors.onSurface },
                        ]}
                      >
                        Agreement v{ev.version} {ev.eventType}
                      </Text>
                    </View>
                  </View>
                ))}
              </View>
            )}
          </Card>

          <InlineBanner
            tone="success"
            title="Payment and completion checks"
            message="The requester and provider confirm payment directly. Review the work before marking this task complete."
          />
        </ScrollView>
      )}

      <BottomSheet
        visible={cancelVisible}
        onClose={closeCancellationModal}
        dismissDisabled={actionLoading}
        title="Cancel assignment"
        subtitle="Tell the other participant why you are cancelling."
        footer={
          <Button
            title={actionLoading ? "Cancelling…" : "Confirm cancellation"}
            variant="danger"
            loading={actionLoading}
            disabled={cancellationReason.trim().length < 3 || actionLoading}
            onPress={handleCancelAssignment}
          />
        }
      >
        <Textarea
          label="Reason"
          helperText="This reason will appear in the task history."
          placeholder="Cancellation reason"
          maxLength={300}
          rows={3}
          value={cancellationReason}
          onChangeText={setCancellationReason}
        />
      </BottomSheet>

      <BottomSheet
        visible={concernVisible}
        onClose={closeConcernModal}
        dismissDisabled={actionLoading}
        title="Request changes"
        subtitle="Describe what is incomplete or needs revision."
        footer={
          <Button
            title={actionLoading ? "Saving…" : "Send requested changes"}
            variant="danger"
            loading={actionLoading}
            disabled={concernReason.trim().length < 10 || actionLoading}
            onPress={submitConcern}
          />
        }
      >
        <Textarea
          label="Changes"
          helperText="Saved with the assignment and shown to the provider (min 10 chars)."
          placeholder="Describe the concern and requested changes"
          maxLength={500}
          rows={4}
          value={concernReason}
          onChangeText={setConcernReason}
        />
      </BottomSheet>
      <ConfirmSheet
        visible={Boolean(confirmAction)}
        title={
          confirmAction === "report_completion"
            ? "Report completion?"
            : "Verify & complete task?"
        }
        message={
          confirmAction === "report_completion"
            ? "Have you completed all deliverables specified in the agreed terms?"
            : "Confirm that the task deliverables are completely and satisfactorily done?"
        }
        confirmLabel={
          confirmAction === "report_completion"
            ? "Confirm & Report"
            : "Confirm & Finish"
        }
        loading={actionLoading}
        error={confirmError}
        onConfirm={runConfirmedCompletionAction}
        onClose={() => {
          if (!actionLoading) {
            setConfirmAction(null);
            setConfirmError("");
          }
        }}
      />
    </AppShell>
  );
}

const styles = StyleSheet.create({
  stateWrap: {
    padding: Spacing.gutter,
  },
  scroll: { gap: Spacing.md, padding: Spacing.gutter },
  stepperContainer: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.md,
    position: "relative",
  },
  stepperTrack: {
    height: 2,
    left: 34,
    position: "absolute",
    right: 34,
    top: 28,
    zIndex: 0,
  },
  trackLine: {
    height: 2,
    width: "100%",
  },
  stepsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    zIndex: 1,
  },
  stepItem: {
    alignItems: "center",
    flex: 1,
    paddingHorizontal: 2,
  },
  stepBadge: {
    alignItems: "center",
    borderRadius: 13,
    borderWidth: 2,
    height: 26,
    justifyContent: "center",
    marginBottom: 4,
    width: 26,
  },
  stepBadgeText: {
    fontSize: 11,
    fontWeight: "700",
  },
  stepLabel: {
    fontSize: 11,
    textAlign: "center",
  },
  card: {
    gap: Spacing.sm,
  },
  badgeRow: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
  },
  badge: {
    borderRadius: BorderRadius.sm,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: "700",
  },
  compAmount: {
    fontSize: 16,
    fontWeight: "700",
  },
  taskTitle: {
    fontSize: 17,
    fontWeight: "700",
    lineHeight: 23,
  },
  locRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: 4,
  },
  locText: {
    fontSize: 13,
  },
  counterpartsBox: {
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    flexDirection: "row",
    marginVertical: 4,
    padding: Spacing.sm,
  },
  counterpartItem: {
    flex: 1,
    gap: 2,
    minWidth: 0,
  },
  roleTag: {
    fontSize: 10,
    fontWeight: "700",
  },
  counterpartName: {
    fontSize: 13,
    fontWeight: "600",
  },
  dividerVertical: {
    marginHorizontal: Spacing.sm,
    width: 1,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: "700",
  },
  bodyText: {
    fontSize: 14,
    lineHeight: 20,
  },
  statusCallout: {
    borderRadius: BorderRadius.md,
    gap: 4,
    padding: Spacing.md,
  },
  statusCalloutTitle: {
    fontSize: 12,
    fontWeight: "700",
  },
  statusCalloutDesc: {
    fontSize: 13,
    lineHeight: 18,
  },
  scheduleBox: {
    borderRadius: BorderRadius.md,
    gap: 2,
    padding: Spacing.sm,
  },
  scheduleLabel: {
    fontSize: 11,
    fontWeight: "600",
  },
  scheduleValue: {
    fontSize: 13,
    fontWeight: "600",
  },
  actionGroup: {
    gap: Spacing.sm,
    marginTop: 4,
  },
  buttonRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: Spacing.sm,
  },
  flexButton: {
    flex: 1,
    minWidth: 132,
  },
  timeline: {
    gap: Spacing.sm,
    paddingLeft: Spacing.sm,
  },
  timelineItem: {
    alignItems: "flex-start",
    flexDirection: "row",
    gap: Spacing.sm,
  },
  timelineDot: {
    borderRadius: 4,
    height: 8,
    marginTop: 4,
    width: 8,
  },
  timelineContent: {
    flex: 1,
    gap: 1,
  },
  timelineTime: {
    fontSize: 11,
  },
  timelineEvent: {
    fontSize: 13,
    fontWeight: "600",
  },
  emptyFeed: {
    paddingVertical: Spacing.xs,
  },
  emptyText: {
    fontSize: 13,
    fontStyle: "italic",
  },
});
