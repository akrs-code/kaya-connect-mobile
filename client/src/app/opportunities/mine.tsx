/**
 * @file mine.tsx
 * @description Screen 4.2: My Listings Dashboard.
 * Allows campus requesters to manage their published, in-progress, and draft opportunities,
 * inspect applicant counts, transition to applicant selection, and create new task postings.
 */

import { useFocusEffect, useRouter } from "expo-router";
import React, { useCallback, useState } from "react";
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { applicationsService } from "@/api/services/applications.service";
import { assignmentsService } from "@/api/services/assignments.service";
import { opportunitiesService } from "@/api/services/opportunities.service";
import { Assignment, Opportunity } from "@/api/types";
import {
  AppShell,
  Button,
  Card,
  ConfirmSheet,
  EmptyContentCard,
  FilterPills,
  Icon,
  InlineBanner,
  LoadingState,
  OpportunityMetaGrid,
  SkillTag,
} from "@/components/ui";
import { formatCampusZone } from "@/constants/campus-zones";
import { BorderRadius, Spacing, ThemeColors, TouchTarget } from "@/constants/theme";
import { useAuth } from "@/context/auth-context";
import { useTheme } from "@/hooks/use-theme";

type StatusTab = "all" | "published" | "assigned" | "closed" | "draft";

const STATUS_LABELS: Record<string, string> = {
  published: "Active",
  assigned: "In Progress",
  closed: "Completed",
  draft: "Draft",
};

function getListingStatusColors(
  status: Opportunity["status"],
  colors: ThemeColors,
) {
  switch (status) {
    case "published":
      return {
        backgroundColor: colors.paidBg,
        borderColor: colors.primary,
        color: colors.paidText,
      };
    case "assigned":
      return {
        backgroundColor: colors.warningBg,
        borderColor: colors.warningText,
        color: colors.warningText,
      };
    case "closed":
      return {
        backgroundColor: colors.volunteerBg,
        borderColor: colors.secondary,
        color: colors.volunteerText,
      };
    case "cancelled":
    case "removed":
      return {
        backgroundColor: colors.alertBg,
        borderColor: colors.error,
        color: colors.alertText,
      };
    case "draft":
    default:
      return {
        backgroundColor: colors.surfaceSecondary,
        borderColor: colors.border,
        color: colors.onSurfaceVariant,
      };
  }
}

function formatLocationLabel(opp: Opportunity): string {
  const raw = opp as unknown as Record<string, any>;
  const candidate =
    raw.location ?? raw.campusLocation ?? raw.venue ?? raw.locationMode;
  if (typeof candidate === "string" && candidate.trim()) {
    return formatCampusZone(candidate);
  }
  if (candidate && typeof candidate === "object") {
    const nested =
      candidate.area ?? candidate.label ?? candidate.name ?? candidate.address;
    if (typeof nested === "string" && nested.trim()) {
      return formatCampusZone(nested);
    }
  }
  return "On Campus";
}

function formatTimeLabel(opp: Opportunity): string {
  const raw = opp as unknown as Record<string, any>;
  const textCandidate =
    raw.schedule ?? raw.timeWindow ?? raw.timeEstimate ?? raw.duration;
  if (typeof textCandidate === "string" && textCandidate.trim()) {
    return textCandidate.trim();
  }
  if (textCandidate && typeof textCandidate === "object" && textCandidate.start) {
    const start = new Date(textCandidate.start);
    if (!Number.isNaN(start.valueOf())) {
      const date = start.toLocaleDateString([], { month: "short", day: "numeric" });
      const end = textCandidate.end ? new Date(textCandidate.end) : null;
      const followingDay = new Date(
        start.getFullYear(),
        start.getMonth(),
        start.getDate() + 1,
      );
      if (
        end &&
        !Number.isNaN(end.valueOf()) &&
        start.getHours() === 0 &&
        start.getMinutes() === 0 &&
        end.getHours() === 0 &&
        end.getMinutes() === 0 &&
        end.valueOf() === followingDay.valueOf()
      ) {
        return `${date} · Whole day`;
      }
      const startStr = start.toLocaleTimeString([], {
        hour: "numeric",
        minute: "2-digit",
      });
      const endStr =
        end && !Number.isNaN(end.valueOf())
          ? `–${end.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}`
          : "";
      return `${date} · ${startStr}${endStr}`;
    }
  }

  const dateSource =
    raw.scheduledAt ?? raw.deadline ?? raw.dueAt ?? raw.startDate;
  if (typeof dateSource === "string" && dateSource.trim()) {
    const parsed = new Date(dateSource);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed.toLocaleDateString([], { month: "short", day: "numeric" });
    }
    return dateSource.trim();
  }

  return "Flexible";
}

function formatCompensationLabel(opp: Opportunity): string {
  const raw = opp as unknown as Record<string, any>;
  const value =
    raw.compensation ??
    raw.compensationAmount ??
    raw.compensationText ??
    raw.budget ??
    raw.reward ??
    raw.amount;

  if (typeof value === "number") {
    return value > 0 ? `₱${value.toLocaleString()}` : "Volunteer";
  }
  if (typeof value === "string" && value.trim()) {
    const trimmed = value.trim();
    return /^\d+(\.\d+)?$/.test(trimmed)
      ? `₱${Number(trimmed).toLocaleString()}`
      : trimmed;
  }
  if (value && typeof value === "object") {
    if (typeof value.amount === "number") {
      const currency =
        typeof value.currency === "string" && value.currency
          ? value.currency
          : "₱";
      return value.amount > 0
        ? `${currency}${value.amount.toLocaleString()}`
        : "Volunteer";
    }
    if (typeof value.label === "string" && value.label.trim()) {
      return value.label.trim();
    }
  }

  return "—";
}

/**
 * MyListingsScreen Component
 *
 * Provides an administrative dashboard for campus requesters to monitor their posted tasks (Screen 4.2).
 * Connects directly to `GET /opportunities/mine` and `POST /opportunities/:id/close`.
 */
export default function MyListingsScreen() {
  const router = useRouter();
  const colors = useTheme();
  const { isAuthenticated } = useAuth();

  const [listings, setListings] = useState<Opportunity[]>([]);
  const [applicantCounts, setApplicantCounts] = useState<
    Record<string, number>
  >({});
  const [assignmentIds, setAssignmentIds] = useState<Record<string, string>>(
    {},
  );
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedTab, setSelectedTab] = useState<StatusTab>("all");
  const [closingId, setClosingId] = useState<string | null>(null);
  const [closeTarget, setCloseTarget] = useState<{
    id: string;
    title: string;
  } | null>(null);
  const [closeError, setCloseError] = useState("");
  const [error, setError] = useState("");

  const loadListings = useCallback(async () => {
    try {
      setError("");
      const [items, assignments] = await Promise.all([
        opportunitiesService.mine(),
        assignmentsService.listMine(),
      ]);
      if (Array.isArray(items)) {
        setListings(items);
        const assignmentList = Array.isArray(assignments)
          ? (assignments as Assignment[])
          : [];
        const byOpportunity = assignmentList.reduce<Record<string, string>>(
          (result, assignment) => {
            const opportunityId =
              typeof assignment.opportunity === "string"
                ? assignment.opportunity
                : assignment.opportunity?._id;
            if (opportunityId) result[opportunityId] = assignment._id;
            return result;
          },
          {},
        );
        setAssignmentIds(byOpportunity);

        const counts: Record<string, number> = {};
        await Promise.all(
          items.map(async (opp) => {
            try {
              const apps = await applicationsService.listForOpportunity(
                opp._id,
              );
              counts[opp._id] = Array.isArray(apps) ? apps.length : 0;
            } catch {
              counts[opp._id] = 0;
            }
          }),
        );
        setApplicantCounts(counts);
      }
    } catch (err: any) {
      setError(
        err?.message || "Unable to load your listings. Please try again.",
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
      void Promise.resolve().then(() => loadListings());
    }, [isAuthenticated, loadListings, router]),
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await loadListings();
  };

  const handleCloseListing = (oppId: string, title: string) => {
    setCloseError("");
    setCloseTarget({ id: oppId, title });
  };

  const confirmCloseListing = async () => {
    if (!closeTarget || closingId) return;
    setClosingId(closeTarget.id);
    setCloseError("");
    try {
      await opportunitiesService.close(closeTarget.id);
      setCloseTarget(null);
      await loadListings();
    } catch (err: any) {
      setCloseError(err?.message || "Failed to close opportunity");
    } finally {
      setClosingId(null);
    }
  };

  const activeCount = listings.filter((l) => l.status === "published").length;
  const inProgressCount = listings.filter(
    (l) => l.status === "assigned",
  ).length;
  const completedCount = listings.filter((l) => l.status === "closed").length;
  const draftCount = listings.filter((l) => l.status === "draft").length;

  const filteredListings = listings.filter((l) => {
    if (selectedTab === "published") return l.status === "published";
    if (selectedTab === "assigned") return l.status === "assigned";
    if (selectedTab === "closed") return l.status === "closed";
    if (selectedTab === "draft") return l.status === "draft";
    return true;
  });

  const tabs: { value: StatusTab; label: string }[] = [
    { value: "all", label: `All · ${listings.length}` },
    { value: "published", label: `Active · ${activeCount}` },
    { value: "assigned", label: `In Progress · ${inProgressCount}` },
    { value: "closed", label: `Completed · ${completedCount}` },
    { value: "draft", label: `Drafts · ${draftCount}` },
  ];

  return (
    <AppShell
      header={{
        title: "My Posted Listings",
        showBack: true,
        onBack: () => router.replace("/"),
      }}
      activeTab="listings"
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
            onAction={loadListings}
            style={styles.errorBanner}
          />
        ) : null}

        <View style={styles.heroRow}>
          <View style={styles.heroCopy}>
            <Text style={[styles.heroTitle, { color: colors.onSurface }]}>
              My listings
            </Text>
            <Text
              style={[styles.heroSubtitle, { color: colors.onSurfaceVariant }]}
            >
              Manage tasks and applicants.
            </Text>
          </View>

          <Button
            title="Post Task"
            leftIcon="add"
            size="sm"
            onPress={() => router.push("/opportunities/create")}
          />
        </View>

        <View style={styles.tabsWrap}>
          <FilterPills
            accessibilityLabel="Listing status"
            pills={tabs}
            value={selectedTab}
            onChange={setSelectedTab}
            scrollable
          />
        </View>

        {loading && listings.length === 0 ? (
          <LoadingState label="Loading listings…" />
        ) : filteredListings.length > 0 ? (
          filteredListings.map((opp) => {
            const count = applicantCounts[opp._id] ?? 0;
            const assignmentId = assignmentIds[opp._id];
            const isPublished = opp.status === "published";
            const { color: statusTextColor, ...statusBadgeStyle } =
              getListingStatusColors(opp.status, colors);

            return (
              <Card key={opp._id} style={styles.listingCard}>
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityLabel={`View ${opp.title}`}
                  activeOpacity={0.85}
                  onPress={() => router.push(`/opportunities/${opp._id}`)}
                  style={styles.cardBody}
                >
                  <View style={styles.cardHeader}>
                    <Text
                      style={[styles.listingTitle, { color: colors.onSurface }]}
                      numberOfLines={2}
                    >
                      {opp.title}
                    </Text>
                    <View style={[styles.statusBadge, statusBadgeStyle]}>
                      <Text
                        style={[
                          styles.statusBadgeText,
                          { color: statusTextColor },
                        ]}
                      >
                        {STATUS_LABELS[opp.status] ?? opp.status}
                      </Text>
                    </View>
                  </View>

                  <OpportunityMetaGrid
                    location={formatLocationLabel(opp)}
                    time={formatTimeLabel(opp)}
                    compensation={formatCompensationLabel(opp)}
                    isVolunteer={opp.opportunityType === "volunteer"}
                  />

                  {opp.qualifications?.length ? (
                    <View style={styles.skillSection}>
                      <Text
                        style={[styles.skillLabel, { color: colors.outline }]}
                      >
                        Skills needed
                      </Text>
                      <View style={styles.skillRow}>
                        {opp.qualifications.slice(0, 3).map((skill) => (
                          <SkillTag key={skill} label={skill} />
                        ))}
                      </View>
                    </View>
                  ) : null}
                </TouchableOpacity>

                <View style={styles.cardActionsRow}>
                  {assignmentId ? (
                    <Button
                      title="Open Task"
                      rightIcon="arrow_forward"
                      size="sm"
                      onPress={() =>
                        router.push(`/assignments/${assignmentId}` as any)
                      }
                      style={styles.primaryAction}
                    />
                  ) : isPublished && count > 0 ? (
                    <Button
                      title={`Review applicants · ${count}`}
                      rightIcon="arrow_forward"
                      size="sm"
                      onPress={() =>
                        router.push(`/opportunities/${opp._id}/applicants`)
                      }
                      style={styles.primaryAction}
                    />
                  ) : (
                    <Button
                      title="View Details"
                      variant="outline"
                      size="sm"
                      onPress={() => router.push(`/opportunities/${opp._id}`)}
                      style={styles.primaryAction}
                    />
                  )}

                  {["draft", "published"].includes(opp.status) ? (
                    <TouchableOpacity
                      accessibilityRole="button"
                      accessibilityLabel="Edit Listing"
                      onPress={() =>
                        router.push(`/opportunities/create?id=${opp._id}`)
                      }
                      style={[
                        styles.iconActionBtn,
                        {
                          borderColor: colors.border,
                          backgroundColor: colors.surface,
                        },
                      ]}
                    >
                      <Icon
                        name="edit"
                        size={17}
                        color={colors.onSurfaceVariant}
                      />
                    </TouchableOpacity>
                  ) : null}

                  {isPublished ? (
                    <TouchableOpacity
                      accessibilityRole="button"
                      accessibilityLabel="Close Listing"
                      disabled={closingId === opp._id}
                      onPress={() => handleCloseListing(opp._id, opp.title)}
                      style={[
                        styles.iconActionBtn,
                        {
                          borderColor: colors.alertBg,
                          backgroundColor: colors.surface,
                        },
                      ]}
                    >
                      <Icon name="cancel" size={17} color={colors.alertText} />
                    </TouchableOpacity>
                  ) : null}
                </View>
              </Card>
            );
          })
        ) : (
          <EmptyContentCard
            icon="post_add"
            title="No listings in this view"
            description="Post a task to start receiving applications."
            action="Post task"
            onAction={() => router.push("/opportunities/create")}
          />
        )}
      </ScrollView>

      <ConfirmSheet
        visible={Boolean(closeTarget)}
        title="Close opportunity listing?"
        message={`"${closeTarget?.title || "This listing"}" will stop accepting new applicants and notify pending candidates.`}
        confirmLabel="Close Listing"
        tone="danger"
        loading={Boolean(closingId)}
        error={closeError}
        onConfirm={confirmCloseListing}
        onClose={() => {
          if (!closingId) {
            setCloseTarget(null);
            setCloseError("");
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
  heroRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: Spacing.sm,
    justifyContent: "space-between",
    marginBottom: Spacing.md,
  },
  heroCopy: {
    flex: 1,
    minWidth: 0,
  },
  errorBanner: {
    marginBottom: Spacing.md,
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
  tabsWrap: {
    marginBottom: Spacing.md,
  },
  listingCard: {
    gap: Spacing.sm,
    marginBottom: Spacing.md,
    padding: Spacing.md,
  },
  cardBody: {
    gap: Spacing.sm,
  },
  cardHeader: {
    alignItems: "center",
    flexDirection: "row",
    gap: Spacing.sm,
    justifyContent: "space-between",
    paddingVertical: 2,
  },
  statusBadge: {
    borderRadius: BorderRadius.full,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  statusBadgeText: {
    fontSize: 11,
    fontWeight: "700",
  },
  listingTitle: {
    flex: 1,
    fontSize: 17,
    fontWeight: "700",
    lineHeight: 22,
  },
  cardActionsRow: {
    alignItems: "center",
    flexDirection: "row",
    flexWrap: "wrap",
    gap: Spacing.xs,
    marginTop: 2,
  },
  primaryAction: {
    flex: 1,
    minWidth: 140,
  },
  iconActionBtn: {
    alignItems: "center",
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    height: TouchTarget.minSize,
    justifyContent: "center",
    width: TouchTarget.minSize,
  },
  skillSection: { gap: Spacing.xs },
  skillLabel: { fontSize: 10, fontWeight: "700", textTransform: "uppercase" },
  skillRow: { flexDirection: "row", flexWrap: "wrap", gap: Spacing.xs },
});
