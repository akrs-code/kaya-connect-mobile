/**
 * @file admin/users/[id].tsx
 * @description Admin user account moderation context and status controls.
 */

import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import React, { useCallback, useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { adminService } from "@/api/services/admin.service";
import {
  AdminDetailFacts,
  AdminDetailHero,
  AdminDetailSection,
  AppShell,
  Button,
  BottomSheet,
  EmptyState,
  InlineBanner,
  LoadingState,
  Textarea,
} from "@/components/ui";
import { Spacing } from "@/constants/theme";
import { useAuth } from "@/context/auth-context";
import { useTheme } from "@/hooks/use-theme";

const titleCase = (value: string) =>
  value.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());

/**
 * Displays a user's moderation history, reports, and account status actions.
 */
export default function AdminUserScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const colors = useTheme();
  const [detail, setDetail] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [action, setAction] = useState<
    "suspend" | "deactivate" | "reactivate" | null
  >(null);
  const [reason, setReason] = useState("");

  const load = useCallback(async () => {
    if (!id || user?.role !== "admin") {
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      setError("");
      setDetail(await adminService.userModeration(id));
    } catch (err: any) {
      setError(err?.message || "Unable to load account context.");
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
    if (!id || !action || reason.trim().length < 5) {
      setError("Enter a reason of at least 5 characters.");
      return;
    }
    try {
      setBusy(true);
      setError("");
      await adminService.setAccountStatus(id, action, reason.trim());
      setAction(null);
      setReason("");
      await load();
    } catch (err: any) {
      setError(err?.message || "Unable to update account.");
    } finally {
      setBusy(false);
    }
  };

  const account = detail?.user;
  const reportsAboutUser = Array.isArray(detail?.reportsAboutUser)
    ? detail.reportsAboutUser
    : [];
  const opportunities = Array.isArray(detail?.opportunities)
    ? detail.opportunities
    : [];
  const assignments = Array.isArray(detail?.assignments)
    ? detail.assignments
    : [];
  const reviews = Array.isArray(detail?.reviews) ? detail.reviews : [];

  return (
    <AppShell
      keyboardAvoiding
      bottomEdge
      header={{
        title: "Account context",
        showBack: true,
        onBack: () =>
          router.canGoBack() ? router.back() : router.replace("/admin/appeals"),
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
            description="Sign in with an administrator account to inspect member moderation."
          />
        ) : null}
        {user?.role === "admin" && loading ? (
          <LoadingState label="Loading account context…" />
        ) : null}
        {error ? (
          <InlineBanner
            tone="error"
            message={error}
            actionLabel="Refresh"
            onAction={() => void load()}
          />
        ) : null}
        {account ? (
          <>
            <AdminDetailHero
              title={account.fullName}
              meta="Account moderation context"
              primaryPill={titleCase(account.accountStatus)}
              primaryTone={
                account.accountStatus === "active" ? "success" : "danger"
              }
            />
            <AdminDetailFacts
              facts={[
                {
                  icon: "flag",
                  label: "Reports about account",
                  value: String(reportsAboutUser.length),
                },
                {
                  icon: "inventory_2",
                  label: "Listings",
                  value: String(opportunities.length),
                },
                {
                  icon: "assignment",
                  label: "Assignments",
                  value: String(assignments.length),
                },
              ]}
            />
            <AdminDetailSection
              title={`Reports about this account · ${reportsAboutUser.length}`}
            >
              {reportsAboutUser.length ? (
                reportsAboutUser.slice(0, 5).map((report: any) => (
                  <Text
                    key={report._id}
                    style={{ color: colors.onSurfaceVariant }}
                  >
                    • {report.category}: {report.description}
                  </Text>
                ))
              ) : (
                <Text style={{ color: colors.onSurfaceVariant }}>
                  No reports recorded for this account.
                </Text>
              )}
            </AdminDetailSection>
            <AdminDetailSection title="Activity context">
              <Text style={{ color: colors.onSurfaceVariant }}>
                {opportunities.length} listings · {assignments.length}{" "}
                assignments · {reviews.length} reviews
              </Text>
            </AdminDetailSection>
            <AdminDetailSection title="Account actions">
              {account.accountStatus === "active" ? (
                <>
                  <Button
                    title="Suspend account"
                    variant="danger"
                    onPress={() => setAction("suspend")}
                  />
                  <Button
                    title="Deactivate account"
                    variant="outline"
                    onPress={() => setAction("deactivate")}
                  />
                </>
              ) : (
                <Button
                  title="Reactivate account"
                  onPress={() => setAction("reactivate")}
                />
              )}
            </AdminDetailSection>
          </>
        ) : null}
      </ScrollView>
      <BottomSheet
        visible={Boolean(action)}
        onClose={() => {
          if (!busy) {
            setAction(null);
            setReason("");
          }
        }}
        dismissDisabled={busy}
        title={`${titleCase(action ?? "")} account`}
        subtitle="This action will be recorded and the member notified."
        footer={
          <View style={styles.modalActions}>
            <Button
              title="Cancel"
              variant="outline"
              style={styles.modalButton}
              disabled={busy}
              onPress={() => {
                setAction(null);
                setReason("");
              }}
            />
            <Button
              title="Confirm"
              variant={action === "reactivate" ? "primary" : "danger"}
              style={styles.modalButton}
              loading={busy}
              onPress={() => void submit()}
            />
          </View>
        }
      >
        <Textarea
          label="Reason"
          value={reason}
          onChangeText={setReason}
          maxLength={300}
          rows={4}
        />
      </BottomSheet>
    </AppShell>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: Spacing.md,
    padding: Spacing.gutter,
    paddingBottom: Spacing.xl,
  },
  modalActions: { flexDirection: "row", gap: Spacing.sm },
  modalButton: { flex: 1 },
});
