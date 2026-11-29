/**
 * @file applicants.tsx
 * @description Screen 4.3: Applicant Management & Selection.
 * Allows campus opportunity owners to review student applicants, inspect their qualifications
 * and pitch notes, and atomically select a provider to initiate a formal task assignment via
 * `POST /applications/:id/select`.
 */

import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import React, { useCallback, useState } from "react";
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { applicationsService } from "@/api/services/applications.service";
import { opportunitiesService } from "@/api/services/opportunities.service";
import { Application, Opportunity } from "@/api/types";
import {
  AppShell,
  Avatar,
  Button,
  Card,
  ConfirmSheet,
  EmptyContentCard,
  EmptyState,
  FilterPills,
  Icon,
  InlineBanner,
  LoadingState,
} from "@/components/ui";
import { BorderRadius, Layout, Spacing } from "@/constants/theme";
import { useAuth } from "@/context/auth-context";
import { useTheme } from "@/hooks/use-theme";

/**
 * ApplicantSelectionScreen Component
 *
 * Manages the candidate review and provider selection lifecycle for an opportunity listing (Screen 4.3).
 * Queries `GET /opportunities/:id/applications` and triggers `POST /applications/:id/select`,
 * atomically transitioning the winning application to `selected` and establishing an agreement assignment.
 */
export default function ApplicantSelectionScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const colors = useTheme();
  const { isAuthenticated } = useAuth();

  const [opp, setOpp] = useState<Opportunity | null>(null);
  const [applicants, setApplicants] = useState<Application[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectingId, setSelectingId] = useState<string | null>(null);
  const [selectTarget, setSelectTarget] = useState<{
    id: string;
    name: string;
  } | null>(null);
  const [selectError, setSelectError] = useState("");
  const [statusMessage, setStatusMessage] = useState("");
  const [filterMode, setFilterMode] = useState<
    "all" | "submitted" | "selected"
  >("all");

  const loadData = useCallback(async () => {
    if (!id) {
      setError("This listing is unavailable.");
      setLoading(false);
      return;
    }
    try {
      setError(null);
      const [oppData, appsData] = await Promise.all([
        opportunitiesService.getOne(id),
        applicationsService.listForOpportunity(id),
      ]);
      setOpp(oppData);
      if (Array.isArray(appsData)) {
        setApplicants(appsData);
      }
    } catch (err: any) {
      setError(
        err?.message ??
        "Unable to load applicants. Check your connection and try again.",
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      if (!isAuthenticated) {
        router.replace("/auth/login");
        return;
      }
      void Promise.resolve().then(() => loadData());
    }, [isAuthenticated, loadData, router]),
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await loadData();
  };

  const handleSelectCandidate = (appId: string, candidateName: string) => {
    setSelectError("");
    setSelectTarget({ id: appId, name: candidateName });
  };

  const confirmSelectCandidate = async () => {
    if (!selectTarget || selectingId) return;
    setSelectingId(selectTarget.id);
    setSelectError("");
    try {
      await applicationsService.select(selectTarget.id);
      const selectedName = selectTarget.name;
      setSelectTarget(null);
      setStatusMessage(
        `${selectedName} has been selected. A task agreement has been issued for mutual confirmation.`,
      );
      await loadData();
    } catch (err: any) {
      setSelectError(err.message || "Failed to select applicant");
    } finally {
      setSelectingId(null);
    }
  };

  const getCandidateName = (app: Application) => {
    if (typeof app.provider === "object" && app.provider?.fullName) {
      return app.provider.fullName;
    }
    if (typeof app.applicant === "object" && app.applicant?.fullName) {
      return app.applicant.fullName;
    }
    return "Campus Member";
  };

  const getCandidateId = (app: Application) => {
    const candidate =
      typeof app.provider === "object" ? app.provider : app.applicant;
    if (candidate && typeof candidate === "object") {
      return (
        (candidate as { id?: string; _id?: string }).id ||
        (candidate as { _id?: string })._id
      );
    }
    return typeof app.provider === "string"
      ? app.provider
      : typeof app.applicant === "string"
        ? app.applicant
        : undefined;
  };

  const isVolunteer =
    opp?.opportunityType === "volunteer" || opp?.compensationType === "unpaid";
  const compAmount = opp?.compensationAmount ?? opp?.compensation?.amount ?? 0;
  const locationArea =
    typeof opp?.location === "object" && opp.location?.area
      ? opp.location.area
      : "MSU Campus";

  const filteredApplicants = applicants.filter((a) => {
    if (filterMode === "submitted") return a.status === "submitted";
    if (filterMode === "selected") return a.status === "selected";
    return true;
  });
  const stackCandidateActions = width <= Layout.narrowBreakpoint;
  const selectionBlocked = Boolean(opp?.selectionBlocked);

  return (
    <AppShell
      bottomEdge
      header={{
        title: "Applicant Selection",
        showBack: true,
        onBack: () =>
          router.canGoBack()
            ? router.back()
            : router.replace("/opportunities/mine"),
      }}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        {opp ? (
          <Card style={styles.summaryCard}>
            <View style={styles.summaryTopRow}>
              <View
                style={[
                  styles.badgePill,
                  {
                    backgroundColor: isVolunteer
                      ? colors.volunteerBg
                      : colors.paidBg,
                  },
                ]}
              >
                <Icon
                  name={isVolunteer ? "volunteer_activism" : "payments"}
                  size={14}
                  color={isVolunteer ? colors.secondary : colors.primary}
                />
                <Text
                  style={[
                    styles.badgeText,
                    { color: isVolunteer ? colors.secondary : colors.paidText },
                  ]}
                >
                  {isVolunteer ? "Volunteer Service" : "Paid Task"}
                </Text>
              </View>

              <Text
                style={[
                  styles.applicantSummaryText,
                  { color: colors.onSurfaceVariant },
                ]}
              >
                {applicants.length}{" "}
                {applicants.length === 1 ? "Applicant" : "Applicants"} Received
              </Text>
            </View>

            <Text style={[styles.oppTitle, { color: colors.onSurface }]}>
              {opp.title}
            </Text>

            <View style={styles.metaRow}>
              <Text
                style={[styles.priceText, { color: colors.primaryContainer }]}
              >
                {isVolunteer ? "Unpaid / Volunteer" : `₱${compAmount}.00 PHP`}
              </Text>
              <Text style={[styles.dotSep, { color: colors.outline }]}>•</Text>
              <Text
                style={[styles.metaText, { color: colors.onSurfaceVariant }]}
              >
                {locationArea}
              </Text>
            </View>

            <InlineBanner
              tone="info"
              message="Selecting an applicant immediately issues a Task Agreement invitation for mutual confirmation."
            />
          </Card>
        ) : null}

        {selectionBlocked ? (
          <InlineBanner
            tone="error"
            title="Applicant selection paused"
            message="This listing is being reviewed after a report. You can still review profiles, but cannot select an applicant until moderation is resolved."
            style={styles.blockedBanner}
          />
        ) : null}

        {statusMessage ? (
          <InlineBanner
            tone="success"
            title="Applicant selected"
            message={statusMessage}
            style={styles.blockedBanner}
          />
        ) : null}

        <View style={styles.filterBar}>
          <Text style={[styles.filterBarTitle, { color: colors.onSurface }]}>
            Candidates Ready ({applicants.length})
          </Text>

          <FilterPills
            accessibilityLabel="Filter candidates"
            pills={[
              { label: `All (${applicants.length})`, value: "all" },
              { label: "Under Review", value: "submitted" },
              { label: "Selected", value: "selected" },
            ]}
            value={filterMode}
            onChange={setFilterMode}
            scrollable
          />
        </View>

        {loading ? (
          <LoadingState label="Loading applicants…" />
        ) : error ? (
          <EmptyState
            icon="error"
            title="Unable to load applicants"
            description={error}
            action="Try again"
            onAction={() => void loadData()}
          />
        ) : filteredApplicants.length > 0 ? (
          filteredApplicants.map((app) => {
            const candidateName = getCandidateName(app);
            const candidateId = getCandidateId(app);
            const isSelected = app.status === "selected";

            return (
              <Card
                key={app._id}
                style={[
                  styles.candidateCard,
                  isSelected && {
                    borderColor: colors.secondary,
                    borderWidth: 2,
                  },
                ]}
              >
                {isSelected ? (
                  <View
                    style={[
                      styles.selectedBanner,
                      { backgroundColor: colors.secondary },
                    ]}
                  >
                    <Icon
                      name="stars"
                      size={13}
                      color={colors.onPrimary}
                      filled
                    />
                    <Text
                      style={[
                        styles.selectedBannerText,
                        { color: colors.onPrimary },
                      ]}
                    >
                      Selected Provider
                    </Text>
                  </View>
                ) : null}

                <View style={styles.candidateHeaderRow}>
                  <Avatar
                    name={candidateName}
                    uri={
                      typeof app.provider === "object"
                        ? app.provider.avatarUrl
                        : undefined
                    }
                  />

                  <View style={styles.candidateIdentity}>
                    <Text
                      style={[styles.candidateName, { color: colors.onSurface }]}
                    >
                      {candidateName}
                    </Text>
                    <Text
                      style={[styles.candidateDate, { color: colors.outline }]}
                    >
                      Applied{" "}
                      {new Date(app.createdAt).toLocaleDateString([], {
                        month: "short",
                        day: "numeric",
                      })}
                    </Text>
                  </View>
                </View>

                {app.message ? (
                  <View
                    style={[
                      styles.pitchBox,
                      {
                        backgroundColor: colors.surfaceSecondary,
                        borderColor: colors.border,
                      },
                    ]}
                  >
                    <Icon
                      name="format_quote"
                      size={16}
                      color={colors.outline}
                    />
                    <Text
                      style={[styles.pitchText, { color: colors.onSurface }]}
                    >
                      {app.message}
                    </Text>
                  </View>
                ) : (
                  <View
                    style={[
                      styles.pitchBox,
                      {
                        backgroundColor: colors.surfaceSecondary,
                        borderColor: colors.border,
                      },
                    ]}
                  >
                    <Text
                      style={[styles.pitchEmptyText, { color: colors.outline }]}
                    >
                      Candidate submitted standard application without custom
                      cover note.
                    </Text>
                  </View>
                )}

                {candidateId ? (
                  <View
                    style={[
                      styles.candidateUtilityActions,
                      stackCandidateActions &&
                      styles.candidateUtilityActionsNarrow,
                    ]}
                  >
                    <Button
                      title="View Profile"
                      variant="outline"
                      size="sm"
                      leftIcon="person"
                      onPress={() =>
                        router.push(`/users/${candidateId}` as any)
                      }
                      style={styles.flexAction}
                    />
                    <Button
                      title="Report"
                      variant="outline"
                      size="sm"
                      leftIcon="flag"
                      onPress={() =>
                        router.push({
                          pathname: "/reports/create" as any,
                          params: {
                            targetType: "user",
                            targetId: candidateId,
                            targetTitle: candidateName,
                          },
                        })
                      }
                      style={styles.flexAction}
                    />
                  </View>
                ) : null}

                <View style={styles.actionRow}>
                  {isSelected ? (
                    <View
                      style={[
                        styles.confirmedPill,
                        { backgroundColor: colors.volunteerBg },
                      ]}
                    >
                      <Icon
                        name="check_circle"
                        size={16}
                        color={colors.secondary}
                        filled
                      />
                      <Text
                        style={[
                          styles.confirmedPillText,
                          { color: colors.secondary },
                        ]}
                      >
                        Agreement Invitation Issued
                      </Text>
                    </View>
                  ) : selectionBlocked ? null : (
                    <Button
                      title={`Select ${candidateName.split(" ")[0]}`}
                      rightIcon="check"
                      loading={selectingId === app._id}
                      onPress={() =>
                        handleSelectCandidate(app._id, candidateName)
                      }
                      style={styles.flexAction}
                    />
                  )}
                </View>
              </Card>
            );
          })
        ) : !loading ? (
          <EmptyContentCard
            icon="group"
            title="No candidates found"
            description={
              filterMode === "all"
                ? "No student applicants have applied for this opportunity listing yet."
                : `No candidates currently under status "${filterMode}".`
            }
          />
        ) : null}

        <InlineBanner
          tone="success"
          icon="verified_user"
          title="KayaConnect Mutual Agreement Policy"
          message="When you select a provider, agreed task terms are locked for dual confirmation."
        />
      </ScrollView>

      <ConfirmSheet
        visible={Boolean(selectTarget)}
        title="Confirm provider selection"
        message={`Select ${selectTarget?.name || "this applicant"} for this task? This will issue the agreement and notify the applicant.`}
        confirmLabel="Select & Award"
        loading={Boolean(selectingId)}
        error={selectError}
        onConfirm={confirmSelectCandidate}
        onClose={() => {
          if (!selectingId) {
            setSelectTarget(null);
            setSelectError("");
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
    paddingTop: Spacing.sm,
  },
  summaryCard: {
    gap: Spacing.xs,
    marginBottom: Spacing.md,
  },
  blockedBanner: {
    marginBottom: Spacing.md,
  },
  summaryTopRow: {
    alignItems: "center",
    flexDirection: "row",
    flexWrap: "wrap",
    gap: Spacing.xs,
    justifyContent: "space-between",
  },
  badgePill: {
    alignItems: "center",
    borderRadius: BorderRadius.full,
    flexDirection: "row",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: "700",
  },
  applicantSummaryText: {
    fontSize: 12,
  },
  oppTitle: {
    fontSize: 16,
    fontWeight: "700",
    marginTop: 2,
  },
  metaRow: {
    alignItems: "center",
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    marginBottom: Spacing.xs,
  },
  priceText: {
    fontSize: 14,
    fontWeight: "700",
  },
  dotSep: {
    fontSize: 12,
  },
  metaText: {
    fontSize: 12,
  },
  filterBar: {
    gap: Spacing.xs,
    marginBottom: Spacing.md,
  },
  filterBarTitle: {
    fontSize: 14,
    fontWeight: "700",
  },
  candidateCard: {
    gap: Spacing.sm,
    marginBottom: Spacing.md,
    overflow: "hidden",
    position: "relative",
  },
  selectedBanner: {
    alignItems: "center",
    borderBottomLeftRadius: BorderRadius.md,
    flexDirection: "row",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
    position: "absolute",
    right: 0,
    top: 0,
  },
  selectedBannerText: {
    fontSize: 10,
    fontWeight: "700",
  },
  candidateHeaderRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: Spacing.sm,
  },
  candidateIdentity: {
    flex: 1,
    minWidth: 0,
  },
  candidateName: {
    fontSize: 15,
    fontWeight: "700",
  },
  candidateDate: {
    fontSize: 12,
    marginTop: 1,
  },
  pitchBox: {
    alignItems: "flex-start",
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    flexDirection: "row",
    gap: 6,
    padding: Spacing.sm,
  },
  pitchText: {
    flex: 1,
    fontSize: 13,
    fontStyle: "italic",
    lineHeight: 19,
  },
  pitchEmptyText: {
    flex: 1,
    fontSize: 12,
  },
  candidateUtilityActions: {
    flexDirection: "row",
    gap: Spacing.sm,
  },
  candidateUtilityActionsNarrow: { flexDirection: "column" },
  flexAction: {
    flex: 1,
  },
  actionRow: {
    alignItems: "center",
    flexDirection: "row",
  },
  confirmedPill: {
    alignItems: "center",
    borderRadius: BorderRadius.md,
    flexDirection: "row",
    gap: 6,
    justifyContent: "center",
    minHeight: 44,
    paddingVertical: Spacing.sm,
    width: "100%",
  },
  confirmedPillText: {
    fontSize: 13,
    fontWeight: "700",
  },
});
