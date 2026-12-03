/**
 * @file admin/reports/[id].tsx
 * @description Admin report case review and sanction resolution screen.
 */

import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import React, { useCallback, useState } from "react";
import { ScrollView, StyleSheet, Text } from "react-native";
import { adminService } from "@/api/services/admin.service";
import type { ReportDecision, ReportDetail } from "@/api/types/reports.types";
import { formatCampusZone } from "@/constants/campus-zones";
import {
  AdminDetailFacts,
  AdminDetailHero,
  AdminDetailSection,
  AppShell,
  Button,
  EmptyState,
  InlineBanner,
  LoadingState,
  Textarea,
} from "@/components/ui";
import { Spacing } from "@/constants/theme";
import { useAuth } from "@/context/auth-context";
import { useTheme } from "@/hooks/use-theme";

type Action = ReportDecision | "under_review";
const labels: Record<Action, string> = {
  under_review: "Start Review",
  dismiss: "Dismiss Report",
  resolve: "Resolve Without Sanction",
  remove_listing: "Remove Listing And Resolve",
  suspend_user: "Suspend Account And Resolve",
};

/**
 * Case-detail workspace for administrators to investigate a report and apply sanctions.
 */
export default function ReportCaseScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const colors = useTheme();
  const [detail, setDetail] = useState<ReportDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [action, setAction] = useState<Action | null>(null);
  const [note, setNote] = useState("");
  const [publicReason, setPublicReason] = useState("");

  const load = useCallback(async () => {
    if (!id || user?.role !== "admin") return;
    try {
      setLoading(true);
      setError("");
      setDetail(await adminService.reportDetail(id));
    } catch (err: any) {
      setError(err?.message || "Unable to load this case.");
    } finally {
      setLoading(false);
    }
  }, [id, user?.role]);

  useFocusEffect(
    useCallback(() => {
      void Promise.resolve().then(() => load());
    }, [load]),
  );

  const submit = async () => {
    if (!id || !action || note.trim().length < 5) {
      setError("Write at least 5 characters explaining the decision.");
      return;
    }
    if (
      (action === "remove_listing" || action === "suspend_user") &&
      publicReason.trim().length < 5
    ) {
      setError("Write a reason for the affected member.");
      return;
    }
    try {
      setBusy(true);
      setError("");
      if (action === "under_review") {
        await adminService.resolveReport(id, {
          status: "under_review",
          note: note.trim(),
        });
      } else {
        await adminService.decideReport(
          id,
          action,
          note.trim(),
          publicReason.trim() || undefined,
        );
      }
      setAction(null);
      setNote("");
      setPublicReason("");
      await load();
    } catch (err: any) {
      setError(
        err?.message ||
          "The decision could not be saved. Refresh the case and try again.",
      );
    } finally {
      setBusy(false);
    }
  };

  const report = detail?.report;
  const target = report?.target;

  return (
    <AppShell
      keyboardAvoiding
      bottomEdge
      header={{
        title: "Report case",
        showBack: true,
        onBack: () =>
          router.canGoBack()
            ? router.back()
            : router.replace("/admin/moderation"),
      }}
    >
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        {user?.role !== "admin" ? (
          <EmptyState
            icon="shield"
            title="Administrator access only"
            description="Sign in with an administrator account to review report cases."
          />
        ) : null}
        {loading ? <LoadingState label="Loading report…" /> : null}
        {error ? (
          <InlineBanner
            tone="error"
            message={error}
            actionLabel="Refresh case"
            onAction={() => void load()}
          />
        ) : null}
        {report ? (
          <>
            <AdminDetailHero
              title={target?.title || target?.fullName || "Reported target"}
              meta={`Submitted ${new Date(report.createdAt).toLocaleString()}`}
              primaryPill={report.status.replaceAll("_", " ")}
              primaryTone={
                report.status === "open"
                  ? "danger"
                  : report.status === "under_review"
                    ? "warning"
                    : "neutral"
              }
              secondaryPill={report.category}
            />
            <AdminDetailFacts
              facts={[
                {
                  icon: "person",
                  label: "Reporter",
                  value:
                    typeof report.reporter === "object"
                      ? report.reporter.fullName
                      : "Confidential reporter",
                },
                {
                  icon: "info",
                  label: "Target status",
                  value: target?.status || target?.accountStatus || "Unavailable",
                },
              ]}
            />
            <AdminDetailSection title="Report details">
              <Text style={[styles.body, { color: colors.onSurface }]}>
                {report.description}
              </Text>
            </AdminDetailSection>
            <AdminDetailSection title="Target context">
              {target ? (
                <>
                  <Text style={[styles.body, { color: colors.onSurface }]}>
                    {target.description ||
                      target.fullName ||
                      "No description available."}
                  </Text>
                  <Text style={{ color: colors.onSurfaceVariant }}>
                    Current status:{" "}
                    {target.status || target.accountStatus || "Unknown"}
                  </Text>
                  {target.location ? (
                    <Text style={{ color: colors.onSurfaceVariant }}>
                      Location:{" "}
                      {typeof target.location === "string"
                        ? formatCampusZone(target.location)
                        : [
                            target.location.area
                              ? formatCampusZone(target.location.area)
                              : "",
                            target.location.address,
                          ]
                            .filter(Boolean)
                            .join(" · ") || "On campus"}
                    </Text>
                  ) : null}
                </>
              ) : (
                <Text style={{ color: colors.error }}>
                  Target no longer available.
                </Text>
              )}
              {report.targetType === "user" && target ? (
                <Button
                  title="View account context"
                  variant="outline"
                  onPress={() =>
                    router.push(`/admin/users/${report.targetId}` as any)
                  }
                />
              ) : null}
              <Text style={{ color: colors.onSurfaceVariant }}>
                {detail?.relatedReports?.length || 0} recent related reports
              </Text>
              {detail?.relatedReports?.map((related) => (
                <Text
                  key={related._id}
                  style={{ color: colors.onSurfaceVariant }}
                >
                  • {related.category} · {related.status} ·{" "}
                  {new Date(related.createdAt).toLocaleDateString()}
                </Text>
              ))}
              <Text style={[styles.label, { color: colors.outline }]}>
                Recent moderation actions
              </Text>
              {detail?.recentActions?.length ? (
                detail.recentActions.map((event) => (
                  <Text
                    key={event._id}
                    style={{ color: colors.onSurfaceVariant }}
                  >
                    • {event.eventType.replaceAll(".", " ")} ·{" "}
                    {new Date(event.createdAt).toLocaleDateString()}
                  </Text>
                ))
              ) : (
                <Text style={{ color: colors.onSurfaceVariant }}>
                  No prior actions recorded.
                </Text>
              )}
            </AdminDetailSection>
            {report.reviewNote ? (
              <AdminDetailSection title="Review note">
                <Text style={{ color: colors.onSurface }}>
                  {report.reviewNote}
                </Text>
              </AdminDetailSection>
            ) : null}
            {report.resolutionNote ? (
              <AdminDetailSection title="Decision note">
                <Text style={{ color: colors.onSurface }}>
                  {report.resolutionNote}
                </Text>
              </AdminDetailSection>
            ) : null}
            {report.status === "open" ? (
              <AdminDetailSection title="Next step">
                <Text style={{ color: colors.onSurfaceVariant }}>
                  Start review before closing this report.
                </Text>
                <Button
                  title="Start review"
                  onPress={() => setAction("under_review")}
                />
              </AdminDetailSection>
            ) : null}
            {report.status === "under_review" ? (
              <AdminDetailSection title="Case Outcome">
                <Button
                  title={labels.resolve}
                  onPress={() => setAction("resolve")}
                />
                <Button
                  title={labels.dismiss}
                  variant="outline"
                  onPress={() => setAction("dismiss")}
                />
              </AdminDetailSection>
            ) : null}
            {report.status === "under_review" &&
            report.targetType === "opportunity" &&
            target?.status !== "removed" ? (
              <AdminDetailSection title="Listing Action">
                <Button
                  title={labels.remove_listing}
                  variant="danger"
                  onPress={() => setAction("remove_listing")}
                />
              </AdminDetailSection>
            ) : null}
            {report.status === "under_review" &&
            report.targetType === "user" &&
            target?.accountStatus === "active" ? (
              <AdminDetailSection title="Account Action">
                <Button
                  title={labels.suspend_user}
                  variant="danger"
                  onPress={() => setAction("suspend_user")}
                />
              </AdminDetailSection>
            ) : null}
            {action ? (
              <AdminDetailSection title={labels[action]}>
                <Text style={{ color: colors.onSurfaceVariant }}>
                  {action === "remove_listing"
                    ? "The listing will be removed, pending applications declined, and the report closed."
                    : action === "suspend_user"
                      ? "The account will be suspended, its sessions revoked, and the report closed."
                      : action === "under_review"
                        ? "The report will move into the review queue."
                        : "The report will be closed."}{" "}
                  The reporter receives a neutral status update.
                </Text>
                <Textarea
                  label="Internal note"
                  value={note}
                  onChangeText={setNote}
                  maxLength={300}
                  rows={4}
                  placeholder="Explain the evidence and reason"
                />
                {action === "remove_listing" || action === "suspend_user" ? (
                  <Textarea
                    label="Member reason"
                    value={publicReason}
                    onChangeText={setPublicReason}
                    maxLength={300}
                    rows={3}
                    placeholder="Explain the action to the member"
                  />
                ) : null}
                <Button
                  title={`Confirm: ${labels[action]}`}
                  variant={
                    action === "remove_listing" || action === "suspend_user"
                      ? "danger"
                      : "primary"
                  }
                  loading={busy}
                  onPress={() => void submit()}
                />
                <Button
                  title="Cancel"
                  variant="outline"
                  disabled={busy}
                  onPress={() => {
                    setAction(null);
                    setNote("");
                    setPublicReason("");
                    setError("");
                  }}
                />
              </AdminDetailSection>
            ) : null}
          </>
        ) : null}
      </ScrollView>
    </AppShell>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: Spacing.md,
    padding: Spacing.gutter,
    paddingBottom: Spacing.xl,
  },
  label: { fontSize: 11, fontWeight: "800" },
  body: { fontSize: 15, lineHeight: 22 },
});
