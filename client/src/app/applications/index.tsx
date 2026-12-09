/**
 * @file index.tsx
 * @description Screen 3.5: My Applications Tracking.
 * Displays submitted, selected, and completed task applications with live metrics,
 * proposal review, cancellation / withdrawal actions, and opportunity links.
 */

import { useFocusEffect, useRouter } from "expo-router";
import React, { useCallback, useState } from "react";
import { RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { applicationsService } from "@/api/services/applications.service";
import { Application, Opportunity } from "@/api/types";
import {
  AppShell,
  Button,
  ConfirmSheet,
  EmptyContentCard,
  FilterPills,
  InlineBanner,
  LoadingState,
  OpportunityCard,
  type OpportunityCardStatusTone,
  SearchBar,
} from "@/components/ui";
import { BorderRadius, Spacing } from "@/constants/theme";
import { useAuth } from "@/context/auth-context";
import { useTheme } from "@/hooks/use-theme";

type StatusFilter = "all" | "submitted" | "selected" | "withdrawn";

const APPLICATION_STATUS_TONES: Record<
  Application["status"],
  OpportunityCardStatusTone
> = {
  submitted: "warning",
  selected: "success",
  withdrawn: "neutral",
  declined: "danger",
};

/**
 * MyApplicationsScreen Component
 *
 * Provides authenticated students and community providers with a comprehensive dashboard
 * to monitor their applied tasks (Screen 3.5).
 * Connects directly to `GET /applications/mine` and `POST /applications/:id/withdraw`.
 */
export default function MyApplicationsScreen() {
  const router = useRouter();
  const colors = useTheme();
  const { isAuthenticated } = useAuth();

  const [applications, setApplications] = useState<Application[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedTab, setSelectedTab] = useState<StatusFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [withdrawingId, setWithdrawingId] = useState<string | null>(null);
  const [withdrawTargetId, setWithdrawTargetId] = useState<string | null>(null);
  const [withdrawError, setWithdrawError] = useState("");
  const [error, setError] = useState("");

  const loadApplications = useCallback(async () => {
    try {
      setError("");
      const data = await applicationsService.listMine();
      if (Array.isArray(data)) {
        setApplications(data);
      }
    } catch (err: any) {
      setError(
        err?.message || "Unable to load your applications. Please try again.",
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (!isAuthenticated) {
        router.replace("/auth/login");
        return;
      }
      void Promise.resolve().then(() => loadApplications());
    }, [isAuthenticated, loadApplications, router]),
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await loadApplications();
  };

  const handleWithdraw = (appId: string) => {
    setWithdrawError("");
    setWithdrawTargetId(appId);
  };

  const confirmWithdraw = async () => {
    if (!withdrawTargetId || withdrawingId) return;
    setWithdrawingId(withdrawTargetId);
    setWithdrawError("");
    try {
      await applicationsService.withdraw(withdrawTargetId);
      setWithdrawTargetId(null);
      await loadApplications();
    } catch (err: any) {
      setWithdrawError(err?.message || "Failed to withdraw application");
    } finally {
      setWithdrawingId(null);
    }
  };

  const activeCount = applications.filter(
    (a) => a.status === "submitted" || a.status === "selected",
  ).length;
  const selectedCount = applications.filter(
    (a) => a.status === "selected",
  ).length;
  const submittedCount = applications.filter(
    (a) => a.status === "submitted",
  ).length;
  const withdrawnCount = applications.filter(
    (a) => a.status === "withdrawn" || a.status === "declined",
  ).length;

  const filteredApps = applications.filter((a) => {
    if (selectedTab === "submitted" && a.status !== "submitted") return false;
    if (selectedTab === "selected" && a.status !== "selected") return false;
    if (
      selectedTab === "withdrawn" &&
      a.status !== "withdrawn" &&
      a.status !== "declined"
    ) {
      return false;
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const opp =
        typeof a.opportunity === "object"
          ? (a.opportunity as Opportunity)
          : null;
      const title = opp?.title?.toLowerCase() ?? "";
      const msg = a.message?.toLowerCase() ?? "";
      return title.includes(q) || msg.includes(q);
    }
    return true;
  });

  const tabs: { value: StatusFilter; label: string }[] = [
    { value: "all", label: `All · ${applications.length}` },
    { value: "submitted", label: `Submitted · ${submittedCount}` },
    { value: "selected", label: `Selected · ${selectedCount}` },
    { value: "withdrawn", label: `Withdrawn · ${withdrawnCount}` },
  ];

  return (
    <AppShell
      header={{
        title: "My Applications",
        showBack: true,
        onBack: () => router.replace("/"),
      }}
      activeTab="applications"
      applicationCount={activeCount}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        {error ? (
          <InlineBanner
            tone="error"
            message={error}
            actionLabel="Retry"
            onAction={loadApplications}
            style={styles.errorBanner}
          />
        ) : null}

        <View style={styles.heroRow}>
          <View style={styles.heroCopy}>
            <Text style={[styles.heroTitle, { color: colors.onSurface }]}>
              My applications
            </Text>
            <Text
              style={[styles.heroSubtitle, { color: colors.onSurfaceVariant }]}
            >
              Track and manage your submissions.
            </Text>
          </View>
        </View>

        <SearchBar
          accessibilityLabel="Search applications"
          clearAccessibilityLabel="Clear application search"
          containerStyle={styles.searchBox}
          placeholder="Search applied tasks..."
          value={searchQuery}
          onChangeText={setSearchQuery}
        />

        <View style={styles.tabsWrap}>
          <FilterPills
            accessibilityLabel="Application status"
            pills={tabs}
            value={selectedTab}
            onChange={setSelectedTab}
            scrollable
          />
        </View>

        {loading && applications.length === 0 ? (
          <LoadingState label="Loading applications…" />
        ) : filteredApps.length > 0 ? (
          <View style={styles.feedList}>
            {filteredApps.map((app) => {
              const opp =
                typeof app.opportunity === "object"
                  ? (app.opportunity as Opportunity)
                  : null;
              const oppId =
                opp?._id ||
                (typeof app.opportunity === "string" ? app.opportunity : "");
              const title = opp?.title || "Campus Opportunity";
              const isSelected = app.status === "selected";
              const isSubmitted = app.status === "submitted";

              const statusLabel = isSelected
                ? "Selected"
                : isSubmitted
                  ? "Submitted"
                  : app.status.charAt(0).toUpperCase() + app.status.slice(1);

              const listing =
                opp ??
                ({
                  _id: oppId || app._id,
                  title,
                  description: "Listing details are no longer available.",
                  opportunityType: "freelance",
                  compensationType: "paid",
                  location: "On campus",
                  schedule: "Flexible",
                  createdAt: app.createdAt,
                } as Opportunity);

              return (
                <OpportunityCard
                  key={app._id}
                  opportunity={listing}
                  onRequesterPress={(userId) =>
                    router.push(("/users/" + userId) as any)
                  }
                  statusLabel={statusLabel}
                  statusTone={APPLICATION_STATUS_TONES[app.status]}
                  onPress={() => {
                    if (oppId) router.push(`/opportunities/${oppId}`);
                  }}
                  trailing={
                    <View style={styles.trailingCol}>
                      {app.message ? (
                        <View
                          style={[
                            styles.proposalInset,
                            {
                              backgroundColor: colors.surfaceSecondary,
                              borderColor: colors.border,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.proposalLabel,
                              { color: colors.outline },
                            ]}
                          >
                            Your pitch
                          </Text>
                          <Text
                            style={[
                              styles.proposalText,
                              { color: colors.onSurface },
                            ]}
                            numberOfLines={2}
                          >
                            {app.message}
                          </Text>
                        </View>
                      ) : null}

                      <Text
                        style={[
                          styles.nextStepText,
                          { color: colors.onSurfaceVariant },
                        ]}
                      >
                        {isSelected
                          ? app.assignmentId
                            ? "You were selected. Open the task to review the agreement."
                            : "You were selected. Your task details are being prepared."
                          : isSubmitted
                            ? "The requester is reviewing your application."
                            : "This application is closed."}
                      </Text>

                      <View style={styles.cardActionsRow}>
                        {isSelected && app.assignmentId ? (
                          <Button
                            title="Open Task"
                            rightIcon="arrow_forward"
                            size="sm"
                            onPress={() =>
                              router.push(
                                `/assignments/${app.assignmentId}` as any,
                              )
                            }
                            style={styles.cardActionBtn}
                          />
                        ) : null}

                        {oppId ? (
                          <Button
                            title="View Listing"
                            variant="outline"
                            size="sm"
                            onPress={() =>
                              router.push(`/opportunities/${oppId}`)
                            }
                            style={styles.cardActionBtn}
                          />
                        ) : null}

                        {isSubmitted ? (
                          <Button
                            title="Withdraw"
                            variant="danger"
                            size="sm"
                            loading={withdrawingId === app._id}
                            onPress={() => handleWithdraw(app._id)}
                            style={styles.cardActionBtn}
                          />
                        ) : null}
                      </View>
                    </View>
                  }
                />
              );
            })}
          </View>
        ) : !loading ? (
          <EmptyContentCard
            icon="assignment"
            title="No applications found"
            description={
              selectedTab === "all"
                ? "Browse listings to apply."
                : `You have no applications with status "${selectedTab}".`
            }
            action="Explore Gigs"
            onAction={() => router.replace("/")}
          />
        ) : null}
      </ScrollView>

      <ConfirmSheet
        visible={Boolean(withdrawTargetId)}
        title="Withdraw application?"
        message="Are you sure you want to withdraw your application for this opportunity?"
        confirmLabel="Withdraw"
        tone="danger"
        loading={Boolean(withdrawingId)}
        error={withdrawError}
        onConfirm={confirmWithdraw}
        onClose={() => {
          if (!withdrawingId) {
            setWithdrawTargetId(null);
            setWithdrawError("");
          }
        }}
      />
    </AppShell>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    paddingBottom: Spacing.xl,
    paddingHorizontal: Spacing.gutter,
    paddingTop: Spacing.lg,
  },
  errorBanner: {
    marginBottom: Spacing.md,
  },
  heroRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: Spacing.xs,
    justifyContent: "space-between",
    marginBottom: Spacing.md,
  },
  heroCopy: {
    flex: 1,
    minWidth: 0,
  },
  heroTitle: {
    fontSize: 28,
    fontWeight: "700",
    letterSpacing: -0.6,
  },
  heroSubtitle: {
    fontSize: 14,
    marginTop: 4,
  },
  searchBox: {
    marginBottom: Spacing.sm,
  },
  tabsWrap: {
    marginBottom: Spacing.md,
  },
  feedList: {
    gap: Spacing.md,
  },
  trailingCol: {
    gap: Spacing.sm,
    width: "100%",
  },
  nextStepText: {
    fontSize: 13,
    lineHeight: 19,
  },
  proposalInset: {
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    gap: 4,
    padding: Spacing.sm,
  },
  proposalLabel: {
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.4,
    marginBottom: 2,
    textTransform: "uppercase",
  },
  proposalText: {
    fontSize: 13,
    fontStyle: "italic",
    lineHeight: 19,
  },
  cardActionsRow: {
    alignItems: "center",
    flexDirection: "row",
    flexWrap: "wrap",
    gap: Spacing.xs,
    marginTop: 2,
  },
  cardActionBtn: {
    flex: 1,
    minWidth: 112,
  },
});
