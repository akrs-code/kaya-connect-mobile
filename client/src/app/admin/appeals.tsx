/**
 * @file admin/appeals.tsx
 * @description Admin pending account appeals queue and decision workflow.
 */

import { useFocusEffect, useRouter } from "expo-router";
import React, { useCallback, useState } from "react";
import { RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { adminService } from "@/api/services/admin.service";
import {
  AdminQueueCard,
  AppShell,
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

type Appeal = {
  _id: string;
  fullName: string;
  accountStatus: string;
  accountAppeal?: { reason?: string; submittedAt?: string };
};

/**
 * Displays pending user account suspension appeals for administrator review.
 */
export default function AppealsScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const colors = useTheme();
  const [items, setItems] = useState<Appeal[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState<{
    id: string;
    decision: "reinstate" | "uphold";
  } | null>(null);
  const [note, setNote] = useState("");

  const load = useCallback(
    async (nextPage = 1) => {
      if (user?.role !== "admin") return;
      try {
        setLoading(true);
        setError("");
        const result = await adminService.listAppeals(nextPage);
        setItems((current) =>
          nextPage === 1 ? result : [...current, ...result],
        );
        setPage(nextPage);
        setHasMore(result.length === 20);
      } catch (err: any) {
        setError(err?.message || "Unable to load appeals.");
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

  const decide = async () => {
    if (!selected || note.trim().length < 5) {
      setError("Enter a reason of at least 5 characters.");
      return;
    }
    try {
      setBusy(true);
      setError("");
      await adminService.decideAppeal(
        selected.id,
        selected.decision,
        note.trim(),
      );
      setSelected(null);
      setNote("");
      await load();
    } catch (err: any) {
      setError(err?.message || "Could not decide the appeal.");
    } finally {
      setBusy(false);
    }
  };

  if (user?.role !== "admin") {
    return (
      <AppShell
        bottomEdge
        header={{
          title: "Appeals",
          showBack: true,
          onBack: () => router.replace(user ? "/" : "/auth/login"),
        }}
      >
        <View style={styles.stateWrap}>
          <EmptyState
            icon="shield"
            title="Administrator access only"
            description="Sign in with an admin account to review appeals."
          />
        </View>
      </AppShell>
    );
  }

  return (
    <AppShell
      keyboardAvoiding
      header={{
        title: "Appeals",
        showBack: true,
        onBack: () => router.replace("/admin"),
      }}
      adminTab="appeals"
    >
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={loading && items.length > 0}
            onRefresh={() => void load()}
            tintColor={colors.primary}
          />
        }
      >
        <Text style={[styles.title, { color: colors.onSurface }]}>
          Pending appeals
        </Text>
        <Text style={[styles.subtitle, { color: colors.onSurfaceVariant }]}>
          Review account context before deciding.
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
          <LoadingState label="Loading appeals…" />
        ) : null}
        {!loading && items.length === 0 && !error ? (
          <EmptyContentCard
            icon="gavel"
            title="No pending appeals"
            description="New appeals will appear here."
          />
        ) : null}
        {items.map((item) => (
          <AdminQueueCard
            key={item._id}
            actor={item.fullName}
            actorDetail="Account appeal"
            date={
              item.accountAppeal?.submittedAt
                ? new Date(item.accountAppeal.submittedAt).toLocaleDateString()
                : "Pending"
            }
            primaryPill="Pending"
            primaryTone="warning"
            secondaryPill={item.accountStatus}
            title={item.fullName}
            description={
              item.accountAppeal?.reason || "No appeal reason supplied."
            }
          >
            <Button
              title="View account context"
              variant="outline"
              onPress={() => router.push(`/admin/users/${item._id}` as any)}
            />
            <View style={styles.row}>
              <Button
                title="Reinstate"
                style={styles.half}
                onPress={() =>
                  setSelected({ id: item._id, decision: "reinstate" })
                }
              />
              <Button
                title="Uphold"
                variant="outline"
                style={styles.half}
                onPress={() =>
                  setSelected({ id: item._id, decision: "uphold" })
                }
              />
            </View>
            {selected?.id === item._id ? (
              <>
                <Text style={[styles.heading, { color: colors.onSurface }]}>
                  {selected.decision === "reinstate"
                    ? "Reinstate account"
                    : "Uphold account action"}
                </Text>
                <Text style={[styles.subtitle, { color: colors.onSurfaceVariant }]}>
                  This decision will be recorded and the account holder
                  notified.
                </Text>
                <Textarea
                  label="Decision reason"
                  value={note}
                  onChangeText={setNote}
                  maxLength={300}
                  rows={4}
                />
                <Button
                  title="Confirm decision"
                  loading={busy}
                  onPress={() => void decide()}
                />
                <Button
                  title="Cancel"
                  variant="outline"
                  onPress={() => {
                    setSelected(null);
                    setNote("");
                  }}
                />
              </>
            ) : null}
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
  heading: { fontSize: 16, fontWeight: "700" },
  row: { flexDirection: "row", gap: Spacing.sm },
  half: { flex: 1 },
});
