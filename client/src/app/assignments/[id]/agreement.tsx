/**
 * @file assignments/[id]/agreement.tsx
 * @description Screen 6.1 — Dual Task Agreement Matrix.
 *
 * Why: Before work begins, both requester and provider must independently confirm
 * the same versioned terms (scope, schedule, location, compensation).
 * The backend enforces this via POST /assignments/:id/agreement/accept with
 * { version } — only when BOTH parties have confirmed the same version does
 * the assignment transition from 'awaiting_agreement' to 'agreed'.
 */

import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useCallback, useEffect, useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { assignmentsService } from "@/api/services/assignments.service";
import { Assignment } from "@/api/types";
import {
  AppShell,
  Button,
  Card,
  ConfirmSheet,
  EmptyState,
  InlineBanner,
  LoadingState,
} from "@/components/ui";
import { BorderRadius, Spacing, ThemeColors } from "@/constants/theme";
import { useAuth } from "@/context/auth-context";
import { useTheme } from "@/hooks/use-theme";

function fmt(d?: string | null): string {
  if (!d) return "—";
  return new Date(d).toLocaleString([], {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function displayName(ref: Assignment["requester"]): string {
  if (typeof ref === "string") return ref.slice(-6);
  return (ref as any)?.fullName ?? "—";
}

interface ConfirmTileProps {
  label: string;
  name: string;
  confirmedAt?: string | null;
  isMe: boolean;
  colors: ThemeColors;
}

function ConfirmTile({
  label,
  name,
  confirmedAt,
  isMe,
  colors,
}: ConfirmTileProps) {
  const confirmed = !!confirmedAt;
  return (
    <View
      style={[
        styles.tile,
        {
          borderColor: confirmed ? colors.secondaryContainer : colors.warningBg,
          backgroundColor: colors.surface,
        },
      ]}
    >
      <View style={styles.tileHeader}>
        <Text
          style={[
            styles.tileRole,
            { color: confirmed ? colors.volunteerText : colors.warningText },
          ]}
        >
          {label}
          {isMe ? " (YOU)" : ""}
        </Text>
        <Text style={{ fontSize: 16 }}>{confirmed ? "✓" : "⏳"}</Text>
      </View>
      <Text
        style={[styles.tileName, { color: colors.onSurface }]}
        numberOfLines={1}
      >
        {name}
      </Text>
      <View
        style={[
          styles.tileStatus,
          {
            backgroundColor: confirmed ? colors.volunteerBg : colors.warningBg,
          },
        ]}
      >
        <Text
          style={[
            styles.tileStatusText,
            { color: confirmed ? colors.volunteerText : colors.warningText },
          ]}
        >
          {confirmed ? "CONFIRMED ✓" : "PENDING REVIEW ⏳"}
        </Text>
      </View>
      {confirmed && confirmedAt ? (
        <Text style={[styles.tileTime, { color: colors.outline }]}>
          {fmt(confirmedAt)}
        </Text>
      ) : null}
      {!confirmed ? (
        <Text style={[styles.tileTime, { color: colors.warningText }]}>
          Awaiting approval
        </Text>
      ) : null}
    </View>
  );
}

interface TermRowProps {
  number: number;
  title: string;
  value: string;
  note?: string;
  colors: ThemeColors;
}

function TermRow({ number, title, value, note, colors }: TermRowProps) {
  return (
    <View style={[styles.termRow, { borderTopColor: colors.border }]}>
      <Text style={[styles.termTitle, { color: colors.onSurface }]}>
        {number}. {title}
      </Text>
      <Text style={[styles.termValue, { color: colors.onSurfaceVariant }]}>
        {value}
      </Text>
      {note ? (
        <Text style={[styles.termNote, { color: colors.outline }]}>{note}</Text>
      ) : null}
    </View>
  );
}

/**
 * Dual confirmation agreement review screen for task requester and provider.
 */
export default function AgreementScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const colors = useTheme();
  const { user } = useAuth();
  const router = useRouter();

  const [assignment, setAssignment] = useState<Assignment | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendingAction, setPendingAction] = useState<
    "accept" | "reject" | null
  >(null);
  const [actionError, setActionError] = useState("");
  const [actionMessage, setActionMessage] = useState("");

  const load = useCallback(async () => {
    if (!id) return;
    try {
      setLoading(true);
      setError(null);
      const data = await assignmentsService.getOne(id);
      setAssignment(data);
    } catch (e: any) {
      setError(e?.message ?? "Failed to load agreement");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void Promise.resolve().then(() => load());
  }, [load]);

  const isRequester = assignment
    ? (typeof assignment.requester === "string"
      ? assignment.requester
      : ((assignment.requester as any)?._id ??
        (assignment.requester as any)?.id)) === user?.id
    : false;

  const alreadyConfirmed = isRequester
    ? !!assignment?.requesterConfirmedAt
    : !!assignment?.providerConfirmedAt;

  const canConfirm =
    assignment?.status === "awaiting_agreement" && !alreadyConfirmed;

  const handleAccept = useCallback(() => {
    if (!assignment || !canConfirm || submitting) return;
    setActionError("");
    setPendingAction("accept");
  }, [assignment, canConfirm, submitting]);

  const handleReject = useCallback(() => {
    if (!assignment || submitting) return;
    setActionError("");
    setPendingAction("reject");
  }, [assignment, submitting]);

  const confirmAgreementDecision = useCallback(async () => {
    if (!assignment || !id || !pendingAction || submitting) return;
    const version = assignment.agreementVersion ?? 1;
    try {
      setSubmitting(true);
      setActionError("");
      if (pendingAction === "accept") {
        const updated = await assignmentsService.acceptAgreement(id, version);
        setAssignment(updated);
        setPendingAction(null);
        setActionMessage(
          updated.status === "agreed"
            ? "Agreement finalised. Both parties confirmed."
            : "Your confirmation was recorded. Waiting for the other party.",
        );
      } else {
        await assignmentsService.rejectAgreement(id, version);
        setPendingAction(null);
        setActionMessage("Terms rejected. The requester has been notified.");
      }
    } catch (e: any) {
      setActionError(
        e?.message ??
        (pendingAction === "accept"
          ? "Failed to accept agreement"
          : "Failed to reject agreement"),
      );
    } finally {
      setSubmitting(false);
    }
  }, [assignment, id, pendingAction, submitting]);

  const d = assignment?.agreedDetails;
  const requesterName = displayName(assignment?.requester ?? "");
  const providerName = displayName(assignment?.provider ?? "");
  const compensationLabel =
    d?.compensationType === "paid"
      ? `₱${d.compensationAmount?.toLocaleString() ?? "—"} PHP`
      : "Volunteer (Unpaid)";
  const scheduleLabel = d?.schedule
    ? `${fmt(d.schedule.start)} – ${fmt(d.schedule.end)}`
    : "—";

  const footer =
    !loading && !error && assignment ? (
      canConfirm ? (
        <View style={styles.footerActions}>
          <Button
            title="Accept & Confirm Agreement ✓"
            loading={submitting}
            onPress={handleAccept}
          />
          <Button
            title="Reject Terms"
            variant="outline"
            size="md"
            disabled={submitting}
            onPress={handleReject}
          />
        </View>
      ) : (
        <InlineBanner
          tone="info"
          message={
            alreadyConfirmed
              ? "You have already confirmed these terms. Waiting for the other party."
              : assignment.status === "agreed"
                ? "Agreement is finalised. Both parties confirmed."
                : `Agreement cannot be confirmed while status is "${assignment.status}".`
          }
        />
      )
    ) : undefined;

  return (
    <AppShell
      bottomEdge
      header={{
        title: "Task Agreement",
        showBack: true,
        onBack: () =>
          router.canGoBack()
            ? router.back()
            : router.replace((id ? `/assignments/${id}` : "/assignments") as any),
      }}
      footer={footer}
    >
      {loading ? (
        <LoadingState label="Loading agreement…" mode="screen" />
      ) : error || !assignment ? (
        <View style={styles.stateWrap}>
          <EmptyState
            icon="error"
            title="Unable to load agreement"
            description={error ?? "Agreement unavailable"}
            action="Retry"
            onAction={load}
          />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.scroll}
          showsVerticalScrollIndicator={false}
        >
          {actionMessage ? (
            <InlineBanner tone="success" message={actionMessage} />
          ) : null}
          <View style={styles.intro}>
            <Text style={[styles.status, { color: colors.secondary }]}>
              {assignment.status === "awaiting_agreement"
                ? alreadyConfirmed
                  ? "Waiting for confirmation"
                  : "Your confirmation needed"
                : assignment.status.replace(/_/g, " ")}
            </Text>
            <Text style={[styles.introTitle, { color: colors.onSurface }]}>
              Review the agreement
            </Text>
            <Text
              style={[styles.introBody, { color: colors.onSurfaceVariant }]}
            >
              {canConfirm
                ? "Check the terms below before confirming or requesting changes."
                : assignment.status === "awaiting_agreement" && alreadyConfirmed
                  ? "You confirmed this version. The other member’s confirmation is still needed."
                  : "These are the current agreed terms for this task."}
            </Text>
          </View>

          <Card style={styles.card}>
            <Text style={[styles.cardTitle, { color: colors.onSurface }]}>
              {typeof assignment.opportunity === "string"
                ? "Task Agreement"
                : ((assignment.opportunity as any)?.title ?? "Task Agreement")}
            </Text>
            <View style={styles.row}>
              <Text style={[styles.meta, { color: colors.outline }]}>
                Compensation
              </Text>
              <Text style={[styles.metaValue, { color: colors.primary }]}>
                {compensationLabel}
              </Text>
            </View>
            <View style={styles.row}>
              <Text style={[styles.meta, { color: colors.outline }]}>
                Agreement Version
              </Text>
              <Text style={[styles.metaValue, { color: colors.onSurface }]}>
                v{assignment.agreementVersion ?? 1}
              </Text>
            </View>
          </Card>

          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: colors.onSurface }]}>
              Confirmations
            </Text>
            <Text style={[styles.sectionMeta, { color: colors.outline }]}>
              {assignment.requesterConfirmedAt && assignment.providerConfirmedAt
                ? "2 of 2 Complete"
                : assignment.requesterConfirmedAt ||
                  assignment.providerConfirmedAt
                  ? "1 of 2 Complete"
                  : "0 of 2 Complete"}
            </Text>
          </View>
          <View style={styles.tileGrid}>
            <ConfirmTile
              label="REQUESTER"
              name={requesterName}
              confirmedAt={assignment.requesterConfirmedAt}
              isMe={isRequester}
              colors={colors}
            />
            <ConfirmTile
              label="PROVIDER"
              name={providerName}
              confirmedAt={assignment.providerConfirmedAt}
              isMe={!isRequester}
              colors={colors}
            />
          </View>

          <Card style={styles.card}>
            <Text style={[styles.cardTitle, { color: colors.onSurface }]}>
              Mutual Terms
            </Text>
            {d ? (
              <>
                <TermRow
                  number={1}
                  title="Scope of Work"
                  value={d.description ?? "—"}
                  colors={colors}
                />
                <TermRow
                  number={2}
                  title="Schedule"
                  value={scheduleLabel}
                  colors={colors}
                />
                <TermRow
                  number={3}
                  title="Location"
                  value={d.location ?? "—"}
                  colors={colors}
                />
                <TermRow
                  number={4}
                  title="Compensation"
                  value={compensationLabel}
                  note={
                    d.compensationUnit
                      ? `Paid ${d.compensationUnit.replace("_", " ")}`
                      : undefined
                  }
                  colors={colors}
                />
              </>
            ) : (
              <Text style={[styles.termValue, { color: colors.outline }]}>
                Terms have not yet been proposed by the requester.
              </Text>
            )}
          </Card>

          <InlineBanner
            tone="success"
            title="MSU Campus Honor Code Protection"
            message="Both parties must confirm these terms before work begins. Cancellation after mutual lock requires mutual consent or moderator resolution."
          />
        </ScrollView>
      )}

      <ConfirmSheet
        visible={Boolean(pendingAction)}
        title={pendingAction === "accept" ? "Confirm agreement?" : "Reject terms?"}
        message={
          pendingAction === "accept"
            ? `You are confirming version ${assignment?.agreementVersion ?? 1} of the task terms. This action cannot be undone.`
            : "The requester will be notified to revise the agreement terms."
        }
        confirmLabel={pendingAction === "accept" ? "Accept" : "Reject"}
        tone={pendingAction === "reject" ? "danger" : "primary"}
        loading={submitting}
        error={actionError}
        onConfirm={confirmAgreementDecision}
        onClose={() => {
          if (!submitting) {
            setPendingAction(null);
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
  scroll: {
    gap: Spacing.md,
    paddingBottom: Spacing.xl,
    paddingHorizontal: Spacing.gutter,
    paddingTop: Spacing.lg,
  },
  intro: { gap: Spacing.xs, marginBottom: Spacing.xs },
  status: {
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 0.3,
    textTransform: "uppercase",
  },
  introTitle: { fontSize: 26, fontWeight: "700", letterSpacing: -0.5 },
  introBody: { fontSize: 15, lineHeight: 22 },
  card: {
    gap: Spacing.sm,
  },
  cardTitle: { fontSize: 17, fontWeight: "700", marginBottom: 2 },
  row: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
  },
  meta: { fontSize: 13 },
  metaValue: { fontSize: 14, fontWeight: "600" },
  sectionHeader: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: Spacing.xs,
  },
  sectionTitle: { fontSize: 17, fontWeight: "700" },
  sectionMeta: { fontSize: 12 },
  tileGrid: { flexDirection: "row", flexWrap: "wrap", gap: Spacing.sm },
  tile: {
    borderRadius: BorderRadius.lg,
    borderWidth: 2,
    flex: 1,
    gap: 4,
    minWidth: 148,
    padding: Spacing.md,
  },
  tileHeader: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
  },
  tileRole: { fontSize: 10, fontWeight: "700", letterSpacing: 0.5 },
  tileName: { fontSize: 14, fontWeight: "700" },
  tileStatus: {
    alignItems: "center",
    borderRadius: BorderRadius.sm,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
  },
  tileStatusText: { fontSize: 10, fontWeight: "700" },
  tileTime: { fontSize: 11, textAlign: "center" },
  termRow: { borderTopWidth: 1, gap: 2, paddingTop: Spacing.sm },
  termTitle: { fontSize: 13, fontWeight: "700" },
  termValue: { fontSize: 14, lineHeight: 20 },
  termNote: { fontSize: 12, fontStyle: "italic" },
  footerActions: {
    gap: Spacing.sm,
  },
});
