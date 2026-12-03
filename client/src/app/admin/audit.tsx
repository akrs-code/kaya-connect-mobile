/**
 * @file admin/audit.tsx
 * @description Admin audit log screen with search, event filtering, and date range tabs.
 */

import { useRouter } from "expo-router";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { FlatList, RefreshControl, StyleSheet, Text, View } from "react-native";
import { adminService } from "@/api/services/admin.service";
import { AuditEvent } from "@/api/types";
import {
  AdminQueueCard,
  AppShell,
  Button,
  EmptyContentCard,
  EmptyState,
  FilterPills,
  InlineBanner,
  LoadingState,
  SearchBar,
  SegmentedTabs,
} from "@/components/ui";
import { Spacing } from "@/constants/theme";
import { useAuth } from "@/context/auth-context";
import { useTheme } from "@/hooks/use-theme";

const EVENT_FILTERS = [
  { label: "All activity", value: "all" },
  { label: "Report resolutions", value: "report.resolved" },
  { label: "Suspensions", value: "user.suspended" },
  { label: "Removed listings", value: "opportunity.removed" },
] as const;

const DATE_FILTERS = [
  { label: "7 days", value: 7 },
  { label: "30 days", value: 30 },
  { label: "All time", value: "all" },
] as const;

const labelForEvent = (eventType: string) =>
  eventType
    .replaceAll(".", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());

function AuditCard({ event }: { event: AuditEvent }) {
  const actor =
    typeof event.actor === "string" ? "System" : event.actor.fullName;
  const timestamp = new Date(event.createdAt).toLocaleString();
  const metadata = event.metadata ?? {};
  const details = [
    typeof metadata.reason === "string" ? metadata.reason : undefined,
    typeof metadata.from === "string"
      ? `Previous status: ${metadata.from.replaceAll("_", " ")}`
      : undefined,
    typeof metadata.version === "number"
      ? `Version ${metadata.version}`
      : undefined,
  ].filter(Boolean);

  return (
    <AdminQueueCard
      actor={actor}
      date={timestamp}
      primaryPill={event.targetType}
      primaryTone={
        event.eventType.includes("suspended") ||
        event.eventType.includes("removed") ||
        event.eventType.includes("hidden")
          ? "danger"
          : event.eventType.includes("reactivated") ||
              event.eventType.includes("reinstate")
            ? "success"
            : "info"
      }
      title={labelForEvent(event.eventType)}
      description={details.join(" · ") || "No additional details recorded."}
    />
  );
}

/**
 * Searchable, filterable audit trail for campus administrators.
 */
export default function AdminAuditScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const colors = useTheme();
  const [events, setEvents] = useState<AuditEvent[]>([]);
  const [search, setSearch] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [eventType, setEventType] =
    useState<(typeof EVENT_FILTERS)[number]["value"]>("all");
  const [days, setDays] =
    useState<(typeof DATE_FILTERS)[number]["value"]>(30);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");

  const hasMore = events.length < total;
  const query = useMemo(
    () => ({
      eventType: eventType === "all" ? undefined : eventType,
      search: appliedSearch || undefined,
      days: days === "all" ? undefined : days,
      limit: 20,
    }),
    [appliedSearch, days, eventType],
  );

  const loadEvents = useCallback(
    async (requestedPage = 1, append = false) => {
      try {
        if (append) setLoadingMore(true);
        else setLoading(true);
        setError("");
        const result = await adminService.listAuditEvents({
          ...query,
          page: requestedPage,
        });
        setEvents((current) =>
          append ? [...current, ...result.items] : result.items,
        );
        setTotal(result.total);
        setPage(requestedPage);
      } catch (err: any) {
        setError(err?.message || "Unable to load audit activity.");
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [query],
  );

  useEffect(() => {
    void Promise.resolve().then(() => {
      if (user?.role === "admin") return loadEvents();
      setLoading(false);
    });
  }, [loadEvents, user?.role]);

  if (user?.role !== "admin") {
    return (
      <AppShell
        bottomEdge
        header={{
          title: "Audit Activity",
          showBack: true,
          onBack: () =>
            router.canGoBack() ? router.back() : router.replace("/admin"),
        }}
      >
        <View style={styles.stateWrap}>
          <EmptyState
            icon="shield"
            title="Administrator access only"
            description="Sign in with an administrator account to inspect audit logs."
            action={user ? "Return home" : "Sign in"}
            onAction={() => router.replace(user ? "/" : "/auth/login")}
          />
        </View>
      </AppShell>
    );
  }

  return (
    <AppShell
      header={{
        title: "Audit Activity",
        showBack: true,
        onBack: () =>
          router.canGoBack() ? router.back() : router.replace("/admin"),
      }}
      adminTab="audit"
    >
      <FlatList
        data={events}
        keyExtractor={(item) => item._id}
        renderItem={({ item }) => <AuditCard event={item} />}
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl
            refreshing={loading && events.length > 0}
            onRefresh={() => loadEvents()}
            tintColor={colors.primary}
          />
        }
        ListHeaderComponent={
          <View style={styles.header}>
            <Text style={[styles.heading, { color: colors.onSurface }]}>
              Recorded activity
            </Text>
            <Text
              style={[styles.subheading, { color: colors.onSurfaceVariant }]}
            >
              Review recorded actions.
            </Text>
            <SearchBar
              accessibilityLabel="Search audit activity"
              clearAccessibilityLabel="Clear audit search"
              containerStyle={styles.searchBox}
              placeholder="Search actions or target type"
              value={search}
              onChangeText={setSearch}
              onClear={() => {
                setSearch("");
                setAppliedSearch("");
              }}
              onSubmitEditing={() => setAppliedSearch(search.trim())}
              returnKeyType="search"
            />
            <FilterPills
              accessibilityLabel="Audit activity type"
              pills={EVENT_FILTERS}
              value={eventType}
              onChange={setEventType}
              scrollable
            />
            <SegmentedTabs
              accessibilityLabel="Audit date range"
              tabs={DATE_FILTERS}
              value={days}
              onChange={setDays}
            />
            {error ? <InlineBanner tone="error" message={error} /> : null}
          </View>
        }
        ListEmptyComponent={
          loading ? (
            <LoadingState label="Loading audit activity…" />
          ) : (
            <EmptyContentCard
              icon="history"
              title="No audit activity"
              description="No audit activity matches these filters."
            />
          )
        }
        ListFooterComponent={
          hasMore ? (
            <Button
              title="Load more"
              variant="outline"
              loading={loadingMore}
              onPress={() => loadEvents(page + 1, true)}
              style={styles.loadMore}
            />
          ) : undefined
        }
      />
    </AppShell>
  );
}

const styles = StyleSheet.create({
  stateWrap: { padding: Spacing.gutter },
  list: {
    gap: Spacing.sm,
    padding: Spacing.gutter,
    paddingBottom: Spacing.xl,
  },
  header: { gap: Spacing.sm, marginBottom: Spacing.xs },
  heading: { fontSize: 22, fontWeight: "700" },
  subheading: { fontSize: 14, lineHeight: 20 },
  searchBox: { marginBottom: Spacing.xs },
  loadMore: { marginVertical: Spacing.sm },
});
