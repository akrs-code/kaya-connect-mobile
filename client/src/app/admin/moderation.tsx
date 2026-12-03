/**
 * @file admin/moderation.tsx
 * @description Admin reports moderation queue with status filtering and pagination.
 */

import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import React, { useCallback, useState } from "react";
import { RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { adminService } from "@/api/services/admin.service";
import type { Report } from "@/api/types/reports.types";
import {
  AdminQueueCard,
  AppShell,
  Button,
  EmptyContentCard,
  EmptyState,
  FilterPills,
  InlineBanner,
  LoadingState,
} from "@/components/ui";
import { Spacing } from "@/constants/theme";
import { useAuth } from "@/context/auth-context";
import { useTheme } from "@/hooks/use-theme";

const filters = [
  "open",
  "under_review",
  "resolved",
  "dismissed",
  "all",
] as const;
type Filter = (typeof filters)[number];
const label = (value: string) =>
  value.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());

/**
 * Displays the admin moderation queue filtered by report status.
 */
export default function ModerationScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ status?: string }>();
  const { user } = useAuth();
  const colors = useTheme();
  const [filter, setFilter] = useState<Filter>(
    filters.includes(params.status as Filter)
      ? (params.status as Filter)
      : "open",
  );
  const [reports, setReports] = useState<Report[]>([]);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");
  const [hasMore, setHasMore] = useState(false);

  const load = useCallback(
    async (nextPage = 1) => {
      if (user?.role !== "admin") return;
      try {
        if (nextPage === 1) setLoading(true);
        else setLoadingMore(true);
        setError("");
        const items = await adminService.listReports({
          status: filter === "all" ? undefined : filter,
          page: nextPage,
          limit: 20,
        });
        setReports((current) =>
          nextPage === 1 ? items : [...current, ...items],
        );
        setPage(nextPage);
        setHasMore(items.length === 20);
      } catch (err: any) {
        setError(err?.message || "Unable to load reports.");
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [filter, user?.role],
  );

  useFocusEffect(
    useCallback(() => {
      void Promise.resolve().then(() => load());
    }, [load]),
  );

  if (user?.role !== "admin") {
    return (
      <AppShell bottomEdge header={{ title: "Reports", showBack: true }}>
        <View style={styles.stateWrap}>
          <EmptyState
            icon="shield"
            title="Administrator access only"
            description="Sign in with an admin account to review reports."
          />
        </View>
      </AppShell>
    );
  }

  return (
    <AppShell
      header={{
        title: "Reports",
        showBack: true,
        onBack: () => router.replace("/admin"),
      }}
      adminTab="reports"
    >
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={loading && reports.length > 0}
            onRefresh={() => void load()}
          />
        }
      >
        <Text style={[styles.title, { color: colors.onSurface }]}>
          Moderation queue
        </Text>
        <Text style={[styles.subtitle, { color: colors.onSurfaceVariant }]}>
          Open a case to review its context and choose an outcome.
        </Text>
        <FilterPills
          accessibilityLabel="Report status"
          pills={filters.map((value) => ({ label: label(value), value }))}
          value={filter}
          onChange={setFilter}
          scrollable
        />
        {error ? (
          <InlineBanner
            tone="error"
            message={error}
            actionLabel="Retry"
            onAction={() => void load()}
          />
        ) : null}
        {loading && reports.length === 0 ? (
          <LoadingState label="Loading reports…" />
        ) : null}
        {!loading && !error && reports.length === 0 ? (
          <EmptyContentCard
            icon="shield"
            title="No reports here"
            description={`No ${label(filter).toLowerCase()} reports were found.`}
          />
        ) : null}
        {reports.map((report) => (
          <AdminQueueCard
            key={report._id}
            onPress={() => router.push(`/admin/reports/${report._id}` as any)}
            actor={
              typeof report.reporter === "object"
                ? report.reporter.fullName
                : "Confidential reporter"
            }
            actorDetail={`${label(report.targetType)} report`}
            date={new Date(report.createdAt).toLocaleDateString()}
            primaryPill={label(report.status)}
            primaryTone={
              report.status === "open"
                ? "danger"
                : report.status === "under_review"
                  ? "warning"
                  : "neutral"
            }
            secondaryPill={label(report.category)}
            title={
              report.target?.title ||
              report.target?.fullName ||
              `${label(report.targetType)} ${report.targetId.slice(-6)}`
            }
            description={report.description}
            footer="Open case →"
          />
        ))}
        {hasMore ? (
          <Button
            title="Load more reports"
            variant="outline"
            loading={loadingMore}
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
});
