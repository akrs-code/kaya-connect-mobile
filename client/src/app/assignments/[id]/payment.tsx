/**
 * @file assignments/[id]/payment.tsx
 * @description Direct payment declaration and mutual receipt acknowledgment flow.
 */

import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useCallback, useEffect, useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { assignmentsService } from "@/api/services/assignments.service";
import { paymentsService } from "@/api/services/payments.service";
import { Assignment, Payment } from "@/api/types";
import {
  AppShell,
  Badge,
  Button,
  Card,
  ConfirmSheet,
  EmptyState,
  Icon,
  InlineBanner,
  LoadingState,
} from "@/components/ui";
import { Spacing } from "@/constants/theme";
import { useAuth } from "@/context/auth-context";
import { useTheme } from "@/hooks/use-theme";

const displayTime = (value?: string | null) =>
  value
    ? new Date(value).toLocaleString([], {
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
      })
    : "Not recorded";
const entityId = (value: any) =>
  typeof value === "string" ? value : (value?._id ?? value?.id ?? "");
const titleFor = (assignment: Assignment) =>
  typeof assignment.opportunity === "object"
    ? (assignment.opportunity.title ?? "Task assignment")
    : "Task assignment";

/**
 * Payment acknowledgment screen allowing requesters to declare direct payment
 * and providers to confirm receipt.
 */
export default function PaymentAcknowledgmentScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const colors = useTheme();
  const [assignment, setAssignment] = useState<Assignment | null>(null);
  const [payment, setPayment] = useState<Payment | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [confirmMode, setConfirmMode] = useState<"declare" | "confirm" | null>(
    null,
  );
  const [actionError, setActionError] = useState("");

  const load = useCallback(async () => {
    if (!id) return;
    try {
      setLoading(true);
      setError("");
      const current = await assignmentsService.getOne(id);
      setAssignment(current);
      setPayment(await paymentsService.get(id));
    } catch (cause: any) {
      setError(cause?.message ?? "Unable to load payment details.");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void Promise.resolve().then(load);
  }, [load]);

  const declare = () => {
    if (!id || !assignment || saving) return;
    setActionError("");
    setConfirmMode("declare");
  };

  const confirm = () => {
    if (!id || !assignment || saving) return;
    setActionError("");
    setConfirmMode("confirm");
  };

  const runConfirmedPaymentAction = async () => {
    if (!id || !confirmMode || saving) return;
    try {
      setSaving(true);
      setActionError("");
      setPayment(
        confirmMode === "declare"
          ? await paymentsService.declare(id)
          : await paymentsService.confirm(id),
      );
      setConfirmMode(null);
    } catch (cause: any) {
      setActionError(cause?.message ?? "Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const isRequester =
    assignment && entityId(assignment.requester) === user?.id;
  const isProvider = assignment && entityId(assignment.provider) === user?.id;
  const declared = Boolean(payment?.requesterDeclaredPaidAt);
  const confirmed = payment?.status === "mutually_acknowledged";
  const amount =
    payment?.agreedAmount ?? assignment?.agreedDetails?.compensationAmount ?? 0;
  const isPaid = assignment?.agreedDetails?.compensationType === "paid";

  return (
    <AppShell
      bottomEdge
      header={{
        title: "Payment acknowledgment",
        onBack: () =>
          router.canGoBack() ? router.back() : router.replace("/assignments"),
      }}
    >
      {loading ? (
        <LoadingState label="Loading payment details…" mode="screen" />
      ) : error || !assignment ? (
        <View style={styles.stateWrap}>
          <EmptyState
            icon="error"
            title="Payment details unavailable"
            description={error || "Assignment not found."}
            action="Try again"
            onAction={load}
          />
        </View>
      ) : !isPaid ? (
        <View style={styles.stateWrap}>
          <EmptyState
            icon="volunteer_activism"
            title="Volunteer assignment"
            description="This volunteer assignment does not require payment acknowledgment."
          />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
          <Card style={styles.taskCard}>
            <Badge label="Paid assignment" icon="payments" variant="paid" />
            <Text style={[styles.title, { color: colors.onSurface }]}>
              {titleFor(assignment)}
            </Text>
            <Text style={[styles.amount, { color: colors.primary }]}>
              PHP {Number(amount).toLocaleString()}
            </Text>
            <Text style={[styles.caption, { color: colors.onSurfaceVariant }]}>
              Agreed direct compensation · no platform payment processing
            </Text>
          </Card>

          <InlineBanner
            tone="warning"
            title="Direct payment only"
            message="Make payment outside KayaConnect using your agreed method. The steps below record each party’s acknowledgment; they do not prove that money moved."
          />

          <Text
            style={[styles.sectionLabel, { color: colors.onSurfaceVariant }]}
          >
            ACKNOWLEDGMENT STATUS
          </Text>

          <Card style={styles.stepCard}>
            <View style={styles.stepRow}>
              <View
                style={[
                  styles.stepIcon,
                  {
                    backgroundColor: declared
                      ? colors.volunteerBg
                      : colors.surfaceSecondary,
                  },
                ]}
              >
                <Icon
                  name={declared ? "check" : "looks_one"}
                  size={18}
                  color={declared ? colors.volunteerText : colors.outline}
                />
              </View>
              <View style={styles.stepCopy}>
                <Text style={[styles.stepTitle, { color: colors.onSurface }]}>
                  Requester declares payment
                </Text>
                <Text
                  style={[styles.stepText, { color: colors.onSurfaceVariant }]}
                >
                  {declared
                    ? `Declared ${displayTime(payment?.requesterDeclaredPaidAt)}`
                    : "Waiting for the requester to record payment sent."}
                </Text>
              </View>
              <Badge
                label={declared ? "Done" : "Pending"}
                variant={declared ? "volunteer" : "neutral"}
              />
            </View>
            {!declared && isRequester ? (
              <Button
                title="Declare payment sent"
                leftIcon="payments"
                loading={saving}
                onPress={declare}
              />
            ) : null}
          </Card>

          <Card style={styles.stepCard}>
            <View style={styles.stepRow}>
              <View
                style={[
                  styles.stepIcon,
                  {
                    backgroundColor: confirmed
                      ? colors.volunteerBg
                      : colors.surfaceSecondary,
                  },
                ]}
              >
                <Icon
                  name={confirmed ? "check" : "looks_two"}
                  size={18}
                  color={confirmed ? colors.volunteerText : colors.outline}
                />
              </View>
              <View style={styles.stepCopy}>
                <Text style={[styles.stepTitle, { color: colors.onSurface }]}>
                  Provider confirms receipt
                </Text>
                <Text
                  style={[styles.stepText, { color: colors.onSurfaceVariant }]}
                >
                  {confirmed
                    ? `Confirmed ${displayTime(payment?.providerConfirmedReceivedAt)}`
                    : declared
                      ? "Check the agreed payment method before confirming."
                      : "Available after the requester declares payment."}
                </Text>
              </View>
              <Badge
                label={
                  confirmed ? "Confirmed" : declared ? "Action needed" : "Locked"
                }
                variant={
                  confirmed ? "volunteer" : declared ? "paid" : "neutral"
                }
              />
            </View>
            {declared && !confirmed && isProvider ? (
              <Button
                title="Confirm payment received"
                leftIcon="verified"
                loading={saving}
                onPress={confirm}
              />
            ) : null}
          </Card>

          {confirmed ? (
            <InlineBanner
              tone="success"
              icon="verified"
              title="Payment mutually acknowledged"
              message="Both parties have recorded their payment acknowledgment."
            />
          ) : null}
        </ScrollView>
      )}

      <ConfirmSheet
        visible={Boolean(confirmMode)}
        title={
          confirmMode === "declare"
            ? "Declare payment sent?"
            : "Confirm payment received?"
        }
        message={
          confirmMode === "declare"
            ? `Confirm that you sent PHP ${Number(amount).toLocaleString()} directly to the provider. KayaConnect does not process or verify the transfer.`
            : `Confirm that you received PHP ${Number(amount).toLocaleString()}. This records your acknowledgment only.`
        }
        confirmLabel={
          confirmMode === "declare" ? "Declare sent" : "Confirm receipt"
        }
        loading={saving}
        error={actionError}
        onConfirm={runConfirmedPaymentAction}
        onClose={() => {
          if (!saving) {
            setConfirmMode(null);
            setActionError("");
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
  content: {
    gap: Spacing.md,
    padding: Spacing.gutter,
    paddingBottom: Spacing.xl,
  },
  taskCard: { gap: Spacing.sm },
  title: { fontSize: 20, fontWeight: "800", lineHeight: 27 },
  amount: { fontSize: 28, fontWeight: "800", letterSpacing: -0.5 },
  caption: { fontSize: 13, lineHeight: 19 },
  sectionLabel: {
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 0.8,
    marginLeft: Spacing.xs,
  },
  stepCard: { gap: Spacing.md },
  stepRow: { alignItems: "flex-start", flexDirection: "row", gap: Spacing.sm },
  stepIcon: {
    alignItems: "center",
    borderRadius: 18,
    height: 36,
    justifyContent: "center",
    width: 36,
  },
  stepCopy: { flex: 1, gap: 3, minWidth: 0 },
  stepTitle: { fontSize: 14, fontWeight: "800" },
  stepText: { fontSize: 13, lineHeight: 19 },
});
