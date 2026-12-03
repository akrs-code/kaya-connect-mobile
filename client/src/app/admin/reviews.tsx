/**
 * @file admin/reviews.tsx
 * @description Admin review moderation screen for inspecting and hiding visible peer reviews.
 */

import { useFocusEffect, useRouter } from "expo-router";
import React, { useCallback, useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { adminService } from "@/api/services/admin.service";
import {
  AdminQueueCard,
  AppShell,
  BottomSheet,
  Button,
  EmptyContentCard,
  EmptyState,
  InlineBanner,
  LoadingState,
  Textarea,
} from "@/components/ui";
import { Spacing } from "@/constants/theme";
import { useAuth } from "@/context/auth-context";
import { useTheme } from "@/hooks/use-theme";

type Review = {
  _id: string;
  reviewer?: { fullName: string };
  reviewee?: { fullName: string };
  rating: number;
  comment: string;
  createdAt: string;
};

/**
 * Allows campus administrators to inspect published member reviews and hide
 * policy-violating feedback with a documented moderation reason.
 */
export default function AdminReviewsScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const colors = useTheme();
  const [items, setItems] = useState<Review[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [reasonError, setReasonError] = useState("");

  const load = useCallback(
    async (nextPage = 1) => {
      if (user?.role !== "admin") return;
      try {
        setLoading(true);
        setError("");
        const result = await adminService.listReviews(nextPage);
        setItems((current) =>
          nextPage === 1 ? result : [...current, ...result],
        );
        setPage(nextPage);
        setHasMore(result.length === 20);
      } catch (err: any) {
        setError(err?.message || "Unable to load reviews.");
      } finally {
        setLoading(false);
      }
    },
    [user?.role],
  );

  useFocusEffect(
    useCallback(() => {
      void Promise.resolve().then(() => load());
    }, [load]),
  );

  const hide = async () => {
    if (!selected || reason.trim().length < 5) {
      setReasonError("Enter a reason of at least 5 characters.");
      return;
    }
    try {
      setBusy(true);
      setError("");
      await adminService.hideReview(selected, reason.trim());
      setSelected(null);
      setReason("");
      setReasonError("");
      await load();
    } catch (err: any) {
      setError(err?.message || "Could not hide the review.");
    } finally {
      setBusy(false);
    }
  };

  const closeHideModal = () => {
    if (busy) return;
    setSelected(null);
    setReason("");
    setReasonError("");
  };

  if (user?.role !== "admin") {
    return (
      <AppShell bottomEdge header={{ title: "Moderation", showBack: true }}>
        <View style={styles.stateWrap}>
          <EmptyState
            icon="shield"
            title="Administrator access only"
            description="Sign in with an admin account to moderate reviews."
          />
        </View>
      </AppShell>
    );
  }

  return (
    <AppShell
      keyboardAvoiding
      header={{
        title: "Moderation",
        showBack: true,
        onBack: () => router.replace("/admin"),
      }}
      adminTab="moderation"
    >
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={[styles.title, { color: colors.onSurface }]}>
          Visible reviews
        </Text>
        <Text style={[styles.subtitle, { color: colors.onSurfaceVariant }]}>
          Inspect feedback before hiding it.
        </Text>
        {error ? (
          <InlineBanner
            tone="error"
            message={error}
            actionLabel="Retry"
            onAction={() => void load()}
          />
        ) : null}
        {loading && items.length === 0 ? (
          <LoadingState label="Loading reviews…" />
        ) : null}
        {!loading && items.length === 0 && !error ? (
          <EmptyContentCard
            icon="rate_review"
            title="No visible reviews"
            description="Reviews will appear here when members publish them."
          />
        ) : null}
        {items.map((item) => (
          <AdminQueueCard
            key={item._id}
            actor={item.reviewer?.fullName || "Member"}
            actorDetail="Review by"
            date={new Date(item.createdAt).toLocaleDateString()}
            primaryPill={String(item.rating)}
            primaryIcon="star"
            primaryTone="warning"
            secondaryPill="Visible"
            title={item.reviewee?.fullName || "Member"}
            description={item.comment}
          >
            <Button
              title="Hide review"
              variant="outline"
              onPress={() => {
                setSelected(item._id);
                setReason("");
                setReasonError("");
              }}
            />
          </AdminQueueCard>
        ))}
        {hasMore ? (
          <Button
            title="Load more"
            variant="outline"
            onPress={() => void load(page + 1)}
          />
        ) : null}
      </ScrollView>

      <BottomSheet
        visible={Boolean(selected)}
        onClose={closeHideModal}
        dismissDisabled={busy}
        title="Hide this review?"
        subtitle="The review will no longer appear publicly."
        footer={
          <View style={styles.modalActions}>
            <Button
              title="Cancel"
              variant="outline"
              style={styles.actionButton}
              disabled={busy}
              onPress={closeHideModal}
            />
            <Button
              title="Hide review"
              variant="danger"
              style={styles.actionButton}
              loading={busy}
              onPress={() => void hide()}
            />
          </View>
        }
      >
        <Text style={[styles.modalHint, { color: colors.onSurfaceVariant }]}>
          Explain the moderation decision to the affected member.
        </Text>
        <Textarea
          label="Reason"
          placeholder="Explain why this review is being hidden"
          maxLength={300}
          rows={3}
          value={reason}
          error={reasonError || undefined}
          onChangeText={(value) => {
            setReason(value);
            if (reasonError) setReasonError("");
          }}
        />
      </BottomSheet>
    </AppShell>
  );
}

const styles = StyleSheet.create({
  stateWrap: { padding: Spacing.gutter },
  content: {
    gap: Spacing.md,
    padding: Spacing.gutter,
    paddingBottom: Spacing.xl,
  },
  title: { fontSize: 22, fontWeight: "800" },
  subtitle: { fontSize: 14, lineHeight: 20 },
  modalHint: { fontSize: 14, lineHeight: 20, marginBottom: Spacing.sm },
  modalActions: { flexDirection: "row", gap: Spacing.sm },
  actionButton: { flex: 1 },
});
