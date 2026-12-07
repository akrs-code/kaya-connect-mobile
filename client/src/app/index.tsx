/**
 * @file index.tsx
 * @description Screens 3.1 & 3.2: Opportunity Browse & Search Main Feed with interactive Search Filter Sheet.
 * Provides real-time query filtering, category classification, compensation thresholds,
 * and direct navigation to opportunity details, applications tracking, and user profile.
 */

import { useFocusEffect, useRouter } from "expo-router";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { applicationsService } from "@/api/services/applications.service";
import { assignmentsService } from "@/api/services/assignments.service";
import {
  opportunitiesService,
  OpportunityQuery,
} from "@/api/services/opportunities.service";
import {
  Application,
  Assignment,
  Opportunity,
  OpportunityType,
} from "@/api/types";
import {
  AppShell,
  Button,
  Card,
  EmptyContentCard,
  EmptyState,
  FilterPills,
  Icon,
  InlineBanner,
  LoadingState,
  OpportunityCard,
  OpportunityFilterSheet,
  OpportunityFilterState,
  SearchBar,
} from "@/components/ui";
import { BorderRadius, Spacing, TouchTarget } from "@/constants/theme";
import { useAuth } from "@/context/auth-context";
import { useTheme } from "@/hooks/use-theme";
import { getNextStep, NextStep } from "@/utils/next-step";

type FilterType = "all" | "gig" | "freelance" | "volunteer" | "part_time";

/**
 * HomeScreen Component
 *
 * Serves as the primary discovery canvas for campus opportunities (Screen 3.1).
 * Connects directly to `GET /opportunities` with full server-side search, category taxonomy,
 * campus location filtering, and houses the interactive Filter Bottom Sheet (Screen 3.2).
 */
export default function HomeScreen() {
  const router = useRouter();
  const colors = useTheme();
  const { user, profile, isAuthenticated, sessionError, retrySession } =
    useAuth();

  const [opportunities, setOpportunities] = useState<Opportunity[]>([]);
  const [totalOpportunities, setTotalOpportunities] = useState(0);
  const [page, setPage] = useState(1);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadMoreError, setLoadMoreError] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [submittedQuery, setSubmittedQuery] = useState("");
  const [activeTab, setActiveTab] = useState<FilterType>("all");
  const [myAppsCount, setMyAppsCount] = useState<number>(0);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [applications, setApplications] = useState<Application[]>([]);
  const [journeyLoading, setJourneyLoading] = useState(false);
  const [journeyError, setJourneyError] = useState(false);
  const searchInputRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const feedRequestRef = useRef(0);
  const journeyRequestRef = useRef(0);

  const [filterModalVisible, setFilterModalVisible] = useState(false);
  const [filters, setFilters] = useState<OpportunityFilterState>({});
  const [appliedFilters, setAppliedFilters] = useState<OpportunityFilterState>(
    {},
  );
  const closeFilterModal = useCallback(() => setFilterModalVisible(false), []);

  useEffect(() => {
    if (user?.role === "admin") router.replace("/admin");
  }, [router, user?.role]);

  const loadData = useCallback(
    async (
      queryOverride?: Partial<OpportunityQuery>,
      filterOverride = appliedFilters,
      append = false,
    ) => {
      const requestId = ++feedRequestRef.current;
      try {
        if (append) setLoadMoreError(false);
        else setLoadError(false);
        const q: OpportunityQuery = {
          limit: 20,
          page: 1,
          ...(submittedQuery ? { q: submittedQuery } : {}),
          ...(activeTab !== "all"
            ? { type: activeTab as OpportunityType }
            : {}),
          ...queryOverride,
        };

        if (filterOverride.compensationType) {
          q.compensationType = filterOverride.compensationType;
        }
        if (filterOverride.category) {
          q.category = filterOverride.category;
        }
        if (filterOverride.area) {
          q.area = filterOverride.area;
        }

        const oppsRes = await opportunitiesService.list(q);
        if (requestId !== feedRequestRef.current) return;

        if (oppsRes && oppsRes.items) {
          let filteredItems = oppsRes.items;
          if (filterOverride.minAmount && filterOverride.minAmount > 0) {
            filteredItems = filteredItems.filter((item) => {
              const amt =
                item.compensationAmount ?? item.compensation?.amount ?? 0;
              return amt >= filterOverride.minAmount!;
            });
          }
          setOpportunities((previous) =>
            append ? [...previous, ...filteredItems] : filteredItems,
          );
          setTotalOpportunities(oppsRes.total);
          setPage(q.page ?? 1);
        }
      } catch {
        if (requestId !== feedRequestRef.current) return;
        if (append) setLoadMoreError(true);
        else setLoadError(true);
      } finally {
        if (requestId === feedRequestRef.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [activeTab, appliedFilters, submittedQuery],
  );

  const loadJourney = useCallback(async () => {
    const requestId = ++journeyRequestRef.current;
    if (!isAuthenticated || user?.role === "admin") {
      setAssignments([]);
      setApplications([]);
      setMyAppsCount(0);
      setJourneyError(false);
      return;
    }
    setJourneyLoading(true);
    setJourneyError(false);
    const [tasksResult, applicationsResult] = await Promise.allSettled([
      assignmentsService.listMine(),
      applicationsService.listMine(),
    ]);
    if (requestId !== journeyRequestRef.current) return;
    if (tasksResult.status === "fulfilled") setAssignments(tasksResult.value);
    else setAssignments([]);
    if (applicationsResult.status === "fulfilled") {
      setApplications(applicationsResult.value);
      setMyAppsCount(
        applicationsResult.value.filter(
          (item) => item.status === "submitted" || item.status === "selected",
        ).length,
      );
    } else {
      setApplications([]);
      setMyAppsCount(0);
    }
    setJourneyError(
      tasksResult.status === "rejected" &&
        applicationsResult.status === "rejected",
    );
    setJourneyLoading(false);
  }, [isAuthenticated, user?.role]);

  useEffect(() => {
    void Promise.resolve().then(() => loadData());
  }, [loadData]);

  useFocusEffect(
    useCallback(() => {
      void loadJourney();
    }, [loadJourney]),
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await loadData();
    await loadJourney();
  };

  const onLoadMore = async () => {
    if (loadingMore || page * 20 >= totalOpportunities) return;
    setLoadingMore(true);
    await loadData({ page: page + 1 }, appliedFilters, true);
    setLoadingMore(false);
  };

  const handleSearchSubmit = () => {
    setLoading(true);
    const query = searchQuery.trim();
    setSubmittedQuery(query);
    if (query === submittedQuery) void loadData({ q: query });
  };

  const handleApplyFilterSheet = () => {
    setFilterModalVisible(false);
    setLoading(true);
    setAppliedFilters(filters);
  };

  const handleResetFilters = () => {
    const resetFilters: OpportunityFilterState = {};
    setFilters(resetFilters);
    setAppliedFilters(resetFilters);
    setActiveTab("all");
    setSearchQuery("");
    setSubmittedQuery("");
    setFilterModalVisible(false);
    setLoading(true);
  };

  const nextStep: NextStep = isAuthenticated
    ? getNextStep(assignments, applications, user?.id, profile?.intent)
    : {
        status: "Welcome to KayaConnect",
        tone: "info",
        title: "Find your place in the community",
        description:
          "Create an account to apply for work, volunteer, or post a task.",
        action: "Create an account",
        route: "/auth/register",
      };
  const nextStepPillColors = {
    info: {
      backgroundColor: colors.paidBg,
      borderColor: colors.primary,
      color: colors.paidText,
    },
    success: {
      backgroundColor: colors.volunteerBg,
      borderColor: colors.secondary,
      color: colors.volunteerText,
    },
    warning: {
      backgroundColor: colors.warningBg,
      borderColor: colors.warningText,
      color: colors.warningText,
    },
    danger: {
      backgroundColor: colors.alertBg,
      borderColor: colors.error,
      color: colors.alertText,
    },
  }[nextStep.tone];
  const { color: nextStepPillTextColor, ...nextStepPillStyle } =
    nextStepPillColors;

  if (user?.role === "admin") return null;

  return (
    <AppShell
      header={{ title: "KayaConnect", showBack: false }}
      activeTab="browse"
      applicationCount={myAppsCount}
    >
      <ScrollView
        contentContainerStyle={styles.pageScroll}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        {user?.accountStatus === "suspended" ? (
          <Card
            style={[
              styles.suspendedCard,
              { backgroundColor: colors.warningBg, borderColor: colors.warningText },
            ]}
          >
            <Text style={[styles.heroTitle, { color: colors.warningText }]}>
              Suspended
            </Text>
            <Text style={[styles.heroDescription, { color: colors.onSurfaceVariant }]}>
              Your account is read-only until an appeal is reviewed.
            </Text>
            <Button
              title={user.accountAppeal?.status === "pending" ? "Appeal pending" : "Appeal"}
              variant="outline"
              disabled={user.accountAppeal?.status === "pending"}
              onPress={() => router.push("/profile" as any)}
            />
          </Card>
        ) : null}
        <View style={styles.intro}>
          <Text style={[styles.greeting, { color: colors.onSurfaceVariant }]}>
            {user?.fullName
              ? `Hello, ${user.fullName.split(" ")[0]}`
              : "Welcome to KayaConnect"}
          </Text>
          <Text style={[styles.pageTitle, { color: colors.onSurface }]}>
            What’s next for you?
          </Text>
        </View>

        <Card
          style={[
            styles.heroCard,
            {
              backgroundColor: colors.backgroundSelected,
              borderColor: colors.primaryContainer,
            },
          ]}
        >
          <View style={styles.heroCardHeader}>
            {!journeyLoading && !journeyError ? (
              <View style={[styles.heroStatusPill, nextStepPillStyle]}>
                <Text
                  style={[styles.heroStatus, { color: nextStepPillTextColor }]}
                  numberOfLines={1}
                >
                  {nextStep.status}
                </Text>
              </View>
            ) : null}
          </View>
          {journeyLoading && !assignments.length && !applications.length ? (
            <View style={styles.heroLoading}>
              <Text
                style={[
                  styles.heroDescription,
                  { color: colors.onSurfaceVariant },
                ]}
              >
                Finding your next step…
              </Text>
            </View>
          ) : journeyError ? (
            <>
              <Text style={[styles.heroTitle, { color: colors.onSurface }]}>
                Your next step is unavailable
              </Text>
              <Text
                style={[
                  styles.heroDescription,
                  { color: colors.onSurfaceVariant },
                ]}
              >
                Check your connection and try again.
              </Text>
              <Button
                title="Try again"
                size="md"
                onPress={loadJourney}
                style={styles.heroAction}
              />
            </>
          ) : (
            <>
              <Text style={[styles.heroTitle, { color: colors.onSurface }]}>
                {nextStep.title}
              </Text>
              <Text
                style={[
                  styles.heroDescription,
                  { color: colors.onSurfaceVariant },
                ]}
              >
                {nextStep.description}
              </Text>
              <Button
                title={nextStep.action}
                size="md"
                rightIcon="arrow_forward"
                onPress={() =>
                  nextStep.route === "#browse"
                    ? searchInputRef.current?.focus()
                    : router.push(nextStep.route as any)
                }
                style={styles.heroAction}
              />
            </>
          )}
        </Card>

        <Text style={[styles.discoveryTitle, { color: colors.onSurface }]}>
          Find opportunities
        </Text>

        <View style={styles.browseControls}>
          {sessionError ? (
            <InlineBanner
              tone="warning"
              message={sessionError}
              actionLabel="Retry"
              actionAccessibilityLabel="Retry session"
              onAction={retrySession}
              style={styles.sessionBanner}
            />
          ) : null}

          <View style={styles.searchRow}>
            <SearchBar
              inputRef={searchInputRef}
              accessibilityLabel="Search opportunities"
              placeholder="Search gigs, tutoring, repairs..."
              value={searchQuery}
              onChangeText={setSearchQuery}
              onClear={() => {
                setSearchQuery("");
                setSubmittedQuery("");
              }}
              onSubmitEditing={handleSearchSubmit}
              containerStyle={styles.searchFlex}
            />

            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Filter opportunities"
              onPress={() => setFilterModalVisible(true)}
              style={[
                styles.filterIconBtn,
                {
                  backgroundColor: colors.surfaceSecondary,
                  borderColor: colors.border,
                },
              ]}
            >
              <Icon name="tune" size={18} color={colors.onSurface} />
            </TouchableOpacity>
          </View>

          <FilterPills
            accessibilityLabel="Opportunity type"
            pills={
              [
                { label: "All", value: "all" },
                { label: "Paid Gigs", value: "gig" },
                { label: "Volunteer", value: "volunteer" },
                { label: "Freelance", value: "freelance" },
              ] as const
            }
            value={activeTab}
            onChange={setActiveTab}
            scrollable
          />
        </View>

        <View style={styles.feedScroll}>
          {loading ? (
            <LoadingState label="Loading opportunities…" />
          ) : loadError ? (
            <EmptyState
              icon="error"
              title="Unable to load opportunities"
              description="Check your connection and try again."
              action="Try again"
              onAction={() => {
                setLoading(true);
                loadData();
              }}
            />
          ) : opportunities.length > 0 ? (
            opportunities.map((opp) => (
              <OpportunityCard
                key={opp._id}
                opportunity={opp}
                onPress={() => router.push(`/opportunities/${opp._id}`)}
              />
            ))
          ) : !loading && page * 20 < totalOpportunities ? (
            <Text style={[styles.moreHint, { color: colors.onSurfaceVariant }]}>
              Continue to see more listings that match your filters.
            </Text>
          ) : !loading ? (
            <EmptyContentCard
              icon="travel_explore"
              title="No matching listings found"
              description="Try adjusting your search criteria or resetting filters."
              action="Reset filters"
              onAction={handleResetFilters}
            />
          ) : null}
          {!loadError && page * 20 < totalOpportunities ? (
            <Button
              title={
                loadMoreError ? "Retry loading more" : "Load more opportunities"
              }
              variant="outline"
              loading={loadingMore}
              onPress={onLoadMore}
              style={styles.loadMoreButton}
            />
          ) : null}
        </View>
      </ScrollView>

      <OpportunityFilterSheet
        visible={filterModalVisible}
        filters={filters}
        onChange={setFilters}
        onApply={handleApplyFilterSheet}
        onReset={handleResetFilters}
        onClose={closeFilterModal}
      />
    </AppShell>
  );
}

const styles = StyleSheet.create({
  pageScroll: {
    paddingBottom: Spacing.xl,
  },
  intro: {
    paddingBottom: Spacing.lg,
    paddingHorizontal: Spacing.gutter,
    paddingTop: Spacing.xl,
  },
  suspendedCard: { borderWidth: 1, gap: Spacing.sm, marginBottom: Spacing.md },
  greeting: { fontSize: 14, fontWeight: "500", marginBottom: 4 },
  pageTitle: {
    fontSize: 30,
    fontWeight: "700",
    letterSpacing: -0.8,
    lineHeight: 36,
  },
  heroCard: {
    gap: Spacing.sm,
    marginHorizontal: Spacing.gutter,
    padding: Spacing.lg,
  },
  heroCardHeader: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "flex-start",
    marginBottom: Spacing.xs,
  },
  heroStatusPill: {
    borderRadius: BorderRadius.full,
    borderWidth: 1,
    maxWidth: "85%",
    paddingHorizontal: Spacing.sm,
    paddingVertical: 5,
  },
  heroStatus: { fontSize: 12, fontWeight: "700" },
  heroTitle: {
    fontSize: 22,
    fontWeight: "700",
    letterSpacing: -0.45,
    lineHeight: 28,
  },
  heroDescription: { fontSize: 15, lineHeight: 22 },
  heroLoading: { justifyContent: "center", minHeight: 66 },
  heroAction: { marginTop: Spacing.sm, width: "100%" },
  discoveryTitle: {
    fontSize: 21,
    fontWeight: "700",
    letterSpacing: -0.35,
    marginBottom: Spacing.md,
    marginHorizontal: Spacing.gutter,
    marginTop: Spacing.xl,
  },
  browseControls: {
    paddingBottom: Spacing.sm,
    paddingHorizontal: Spacing.gutter,
  },
  sessionBanner: {
    marginBottom: Spacing.sm,
  },
  searchRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: Spacing.sm,
    marginBottom: Spacing.sm,
  },
  searchFlex: {
    flex: 1,
  },
  filterIconBtn: {
    alignItems: "center",
    borderRadius: BorderRadius.sm,
    borderWidth: 1,
    height: TouchTarget.controlHeight,
    justifyContent: "center",
    width: TouchTarget.controlHeight,
  },
  feedScroll: {
    gap: Spacing.md,
    paddingHorizontal: Spacing.gutter,
    paddingTop: Spacing.sm,
  },
  loadMoreButton: { marginTop: Spacing.sm },
  moreHint: { fontSize: 14, lineHeight: 20, marginBottom: Spacing.sm },
});
