/**
 * @file [id].tsx
 * @description Screens 3.3 & 3.4: Opportunity Details View and Application Submission Bottom Sheet.
 * Displays comprehensive task scope, compensation breakdown, campus location, qualifications,
 * and enables direct application submission to `POST /opportunities/:id/applications`.
 */

import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import React, { useCallback, useState } from "react";
import {
  Image,
  Linking,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { applicationsService } from "@/api/services/applications.service";
import { opportunitiesService } from "@/api/services/opportunities.service";
import { usersService } from "@/api/services/users.service";
import { Application, Opportunity } from "@/api/types";
import {
  AppShell,
  Avatar,
  Badge,
  BottomSheet,
  Button,
  Card,
  EmptyState,
  Icon,
  InlineBanner,
  LoadingState,
  SkillTag,
  Textarea,
} from "@/components/ui";
import { BorderRadius, Spacing, TouchTarget } from "@/constants/theme";
import { useAuth } from "@/context/auth-context";
import { useTheme } from "@/hooks/use-theme";
import { getOpportunityCategoryLabel } from "@/utils/opportunity-category";

/**
 * OpportunityDetailScreen Component
 *
 * Renders full task details for a selected campus gig or mutual aid opportunity (Screen 3.3)
 * and controls the application proposal submission flow (Screen 3.4).
 * Enforces authenticated submission rules and prevents duplicate applications.
 */
export default function OpportunityDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const colors = useTheme();
  const { user, profile, isAuthenticated } = useAuth();

  const [opp, setOpp] = useState<Opportunity | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [hasApplied, setHasApplied] = useState(false);
  const [myApplication, setMyApplication] = useState<Application | null>(null);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  const [modalVisible, setModalVisible] = useState(false);
  const [pitchMessage, setPitchMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");

  const loadOpportunity = useCallback(async () => {
    if (!id) return;
    try {
      setLoading(true);
      setErrorMessage("");
      const data = await opportunitiesService.getOne(id);
      setOpp(data);

      if (isAuthenticated) {
        const [mine, savedOpportunities] = await Promise.all([
          applicationsService.listMine().catch(() => []),
          usersService.listSavedOpportunities().catch(() => []),
        ]);
        setSaved(
          savedOpportunities.some((opportunity) => opportunity._id === id),
        );
        const existing = mine.find(
          (a) =>
            (typeof a.opportunity === "string"
              ? a.opportunity
              : a.opportunity?._id) === id && a.status !== "withdrawn",
        );
        if (existing) {
          setHasApplied(true);
          setMyApplication(existing);
        } else {
          setHasApplied(false);
          setMyApplication(null);
        }
      } else {
        setSaved(false);
        setHasApplied(false);
        setMyApplication(null);
      }
    } catch (err: any) {
      setErrorMessage(err.message || "Opportunity not found");
    } finally {
      setLoading(false);
    }
  }, [id, isAuthenticated]);

  useFocusEffect(
    useCallback(() => {
      void Promise.resolve().then(() => loadOpportunity());
    }, [loadOpportunity]),
  );

  const handleOpenApplyModal = () => {
    if (!isAuthenticated) {
      router.push("/auth/login");
      return;
    }
    setSubmitError("");
    setModalVisible(true);
  };

  const toggleSaved = async () => {
    if (!id || saving) return;
    if (!isAuthenticated) {
      router.push("/auth/login");
      return;
    }
    try {
      setSaving(true);
      if (saved) await usersService.removeSavedOpportunity(id);
      else await usersService.saveOpportunity(id);
      setSaved((current) => !current);
    } catch (error: any) {
      setErrorMessage(error?.message || "Could not update saved listings.");
    } finally {
      setSaving(false);
    }
  };

  const closeApplicationModal = () => {
    if (submitting) return;
    setModalVisible(false);
    setPitchMessage("");
    setSubmitError("");
  };

  const handleSubmitApplication = async () => {
    if (!id) return;
    setSubmitError("");
    setSubmitting(true);
    try {
      const app = await applicationsService.apply(
        id,
        pitchMessage.trim() || undefined,
      );
      setHasApplied(true);
      setMyApplication(app);
      setModalVisible(false);
      setPitchMessage("");
      setSubmitError("");
    } catch (err: any) {
      setSubmitError(
        err.message || "Failed to submit application. Please try again.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const backAction = () =>
    router.canGoBack() ? router.back() : router.replace("/");

  if (loading) {
    return (
      <AppShell
        bottomEdge
        header={{ title: "Opportunity Details", showBack: true, onBack: backAction }}
      >
        <LoadingState label="Loading task details…" mode="screen" />
      </AppShell>
    );
  }

  if (!opp || errorMessage) {
    return (
      <AppShell
        bottomEdge
        header={{ title: "Opportunity Details", showBack: true, onBack: backAction }}
      >
        <View style={styles.errorStateWrap}>
          <EmptyState
            icon="error"
            title="Unable to load listing"
            description={errorMessage || "Listing does not exist"}
            action="Try again"
            onAction={loadOpportunity}
          />
          <Button
            title="Back to Discover"
            size="md"
            onPress={() => router.replace("/")}
          />
        </View>
      </AppShell>
    );
  }

  const isVolunteer =
    opp.opportunityType === "volunteer" || opp.compensationType === "unpaid";
  const compAmount = opp.compensationAmount ?? opp.compensation?.amount ?? 0;
  const isOwner =
    user?.id &&
    typeof opp.requester !== "string" &&
    (opp.requester._id === user.id || opp.requester.id === user.id);
  const canApply =
    profile?.intent !== "requester" && opp.status === "published";

  const requesterName =
    typeof opp.requester === "object" && opp.requester?.fullName
      ? opp.requester.fullName
      : "Community member";

  const requesterId =
    typeof opp.requester === "object"
      ? opp.requester._id || opp.requester.id
      : undefined;

  const categoryName = getOpportunityCategoryLabel(opp);

  const locationArea =
    typeof opp.location === "object" && opp.location?.area
      ? opp.location.area
      : typeof opp.location === "string"
        ? opp.location
        : "";

  const locationAddress =
    typeof opp.location === "object" && opp.location?.address
      ? opp.location.address
      : "";

  const formatScheduleRange = () => {
    if (!opp.schedule) return "Flexible Schedule";
    if (typeof opp.schedule === "string") return opp.schedule;
    try {
      const start = new Date(opp.schedule.start);
      const end = new Date(opp.schedule.end);
      const dayStr = start.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
      });
      const followingDay = new Date(
        start.getFullYear(),
        start.getMonth(),
        start.getDate() + 1,
      );
      if (
        start.getHours() === 0 &&
        start.getMinutes() === 0 &&
        end.getHours() === 0 &&
        end.getMinutes() === 0 &&
        end.valueOf() === followingDay.valueOf()
      ) {
        return `${dayStr} • Whole day`;
      }
      const startStr = start.toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      });
      const endStr = end.toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      });
      return `${dayStr} • ${startStr} - ${endStr}`;
    } catch {
      return "Scheduled Task";
    }
  };

  const skillsList = opp.qualifications || opp.skillsRequired || [];
  const hasDescription = Boolean(opp.description?.trim());
  const hasLocation = Boolean(locationArea || locationAddress);
  const hasSchedule = Boolean(
    typeof opp.schedule === "string"
      ? opp.schedule.trim()
      : opp.schedule?.start || opp.schedule?.end,
  );
  const hasCompensation = isVolunteer || compAmount > 0;

  const footerContent = hasApplied ? (
    <Button
      title={myApplication?.assignmentId ? "Open task" : "View application"}
      rightIcon="arrow_forward"
      onPress={() =>
        router.push(
          (myApplication?.assignmentId
            ? `/assignments/${myApplication.assignmentId}`
            : "/applications") as any,
        )
      }
    />
  ) : isOwner ? (
    <Button
      title="Manage applicants"
      rightIcon="arrow_forward"
      onPress={() => router.push(`/opportunities/${opp._id}/applicants`)}
    />
  ) : opp.status !== "published" ? (
    <InlineBanner
      tone="info"
      message="This listing is no longer accepting applications."
    />
  ) : !canApply ? (
    <InlineBanner
      tone="info"
      message="Your poster-only profile cannot apply for tasks."
    />
  ) : (
    <Button
      title="Apply for this Task"
      rightIcon="arrow_forward"
      onPress={handleOpenApplyModal}
    />
  );

  return (
    <AppShell
      header={{
        title: "Opportunity Details",
        showBack: true,
        onBack: backAction,
        rightAction: !isOwner ? (
          <View style={styles.headerActions}>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel={
                saved ? "Remove saved listing" : "Save listing"
              }
              disabled={saving}
              onPress={toggleSaved}
              style={styles.headerIconBtn}
            >
              <Icon
                name={saved ? "bookmark" : "bookmark_border"}
                size={22}
                color={saved ? colors.primary : colors.outline}
                filled={saved}
              />
            </TouchableOpacity>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Report listing"
              onPress={() =>
                router.push({
                  pathname: "/reports/create" as any,
                  params: {
                    targetType: "opportunity",
                    targetId: opp._id,
                    targetTitle: opp.title,
                  },
                })
              }
              style={styles.headerIconBtn}
            >
              <Icon name="flag" size={20} color={colors.onSurfaceVariant} />
            </TouchableOpacity>
          </View>
        ) : undefined,
      }}
      footer={footerContent}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <Card style={styles.heroCard}>
          <View style={styles.badgeRow}>
            <Badge
              label={isVolunteer ? "Volunteer" : "Paid"}
              variant={isVolunteer ? "volunteer" : "paid"}
            />
            {categoryName ? (
              <View
                style={[
                  styles.categoryPill,
                  {
                    backgroundColor: colors.surfaceSecondary,
                    borderColor: colors.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.categoryPillText,
                    { color: colors.onSurfaceVariant },
                  ]}
                >
                  {categoryName}
                </Text>
              </View>
            ) : null}
          </View>
          <Text style={[styles.title, { color: colors.onSurface }]}>
            {opp.title}
          </Text>
          <View style={styles.metaRow}>
            <Icon name="schedule" size={14} color={colors.outline} />
            <Text style={[styles.metaText, { color: colors.onSurfaceVariant }]}>
              Posted{" "}
              {new Date(opp.createdAt).toLocaleDateString([], {
                month: "short",
                day: "numeric",
              })}
            </Text>
          </View>
        </Card>

        {hasLocation || hasSchedule || hasCompensation ? (
          <Card style={styles.quickFactsCard}>
            <View
              style={[
                styles.quickFactsList,
                {
                  backgroundColor: colors.surfaceSecondary,
                  borderColor: colors.border,
                },
              ]}
            >
              {hasLocation ? (
                <View style={styles.factRow}>
                  <Icon name="location_on" size={22} color={colors.primary} />
                  <View style={styles.factCopy}>
                    <Text style={[styles.factLabel, { color: colors.outline }]}>
                      Location
                    </Text>
                    <Text
                      style={[styles.factValue, { color: colors.onSurface }]}
                    >
                      {locationArea}
                      {locationAddress ? ` · ${locationAddress}` : ""}
                    </Text>
                  </View>
                </View>
              ) : null}
              {hasSchedule ? (
                <View
                  style={[
                    styles.factRow,
                    hasLocation && {
                      borderTopColor: colors.border,
                      borderTopWidth: StyleSheet.hairlineWidth,
                    },
                  ]}
                >
                  <Icon name="schedule" size={22} color={colors.primary} />
                  <View style={styles.factCopy}>
                    <Text style={[styles.factLabel, { color: colors.outline }]}>
                      Schedule
                    </Text>
                    <Text
                      style={[styles.factValue, { color: colors.onSurface }]}
                    >
                      {formatScheduleRange()}
                    </Text>
                  </View>
                </View>
              ) : null}
              {hasCompensation ? (
                <View
                  style={[
                    styles.factRow,
                    (hasLocation || hasSchedule) && {
                      borderTopColor: colors.border,
                      borderTopWidth: StyleSheet.hairlineWidth,
                    },
                  ]}
                >
                  <Icon
                    name="payments"
                    size={22}
                    color={isVolunteer ? colors.secondary : colors.primary}
                  />
                  <View style={styles.factCopy}>
                    <Text style={[styles.factLabel, { color: colors.outline }]}>
                      Compensation
                    </Text>
                    <Text
                      style={[
                        styles.factValue,
                        {
                          color: isVolunteer
                            ? colors.secondary
                            : colors.primary,
                        },
                      ]}
                    >
                      {isVolunteer
                        ? "Volunteer"
                        : `₱${compAmount.toLocaleString()}${opp.compensationUnit === "per_hour" ? "/hr" : ""}`}
                    </Text>
                  </View>
                </View>
              ) : null}
            </View>
          </Card>
        ) : null}

        {hasDescription ? (
          <Card style={styles.sectionCard}>
            <View style={styles.sectionHeaderRow}>
              <Text style={[styles.sectionTitle, { color: colors.onSurface }]}>
                About this opportunity
              </Text>
            </View>
            <Text
              style={[
                styles.descriptionBody,
                { color: colors.onSurfaceVariant },
              ]}
            >
              {opp.description}
            </Text>
          </Card>
        ) : null}

        {opp.attachments?.length ? (
          <Card style={styles.sectionCard}>
            <View style={styles.sectionHeaderRow}>
              <Text style={[styles.sectionTitle, { color: colors.onSurface }]}>
                Attachments
              </Text>
            </View>
            <View style={styles.attachmentsList}>
              {opp.attachments.map((attachment, index) => (
                <TouchableOpacity
                  key={attachment._id ?? `${attachment.url}-${index}`}
                  accessibilityRole="link"
                  accessibilityLabel={`Open ${attachment.fileName}`}
                  onPress={() => Linking.openURL(attachment.url)}
                  style={[
                    styles.attachmentRow,
                    {
                      backgroundColor: colors.surfaceSecondary,
                      borderColor: colors.border,
                    },
                  ]}
                >
                  {attachment.mimeType.startsWith("image/") ? (
                    <Image
                      source={{ uri: attachment.url }}
                      style={styles.attachmentThumb}
                    />
                  ) : (
                    <Icon name="picture_as_pdf" size={20} color={colors.primary} />
                  )}
                  <View style={styles.attachmentText}>
                    <Text
                      numberOfLines={1}
                      style={[
                        styles.attachmentName,
                        { color: colors.onSurface },
                      ]}
                    >
                      {attachment.fileName}
                    </Text>
                    <Text
                      style={[
                        styles.attachmentMeta,
                        { color: colors.onSurfaceVariant },
                      ]}
                    >
                      {attachment.mimeType === "application/pdf"
                        ? "PDF document"
                        : "Reference image"}{" "}
                      · {Math.max(1, Math.round(attachment.size / 1024))} KB
                    </Text>
                  </View>
                  <Icon name="open_in_new" size={18} color={colors.outline} />
                </TouchableOpacity>
              ))}
            </View>
          </Card>
        ) : null}

        {skillsList.length > 0 ? (
          <Card style={styles.sectionCard}>
            <View style={styles.sectionHeaderRow}>
              <Text style={[styles.sectionTitle, { color: colors.onSurface }]}>
                Skills needed
              </Text>
            </View>

            <View style={styles.skillsWrap}>
              {skillsList.map((skill) => (
                <SkillTag key={skill} label={skill} />
              ))}
            </View>
          </Card>
        ) : null}

        <Card
          accessibilityLabel={
            requesterId ? `View ${requesterName}'s profile` : undefined
          }
          onPress={
            requesterId
              ? () =>
                  router.push({
                    pathname: "/users/[id]",
                    params: { id: requesterId },
                  })
              : undefined
          }
          style={styles.sectionCard}
        >
          <View style={styles.requesterCardRow}>
            <Avatar
              name={requesterName}
              uri={
                typeof opp.requester === "object"
                  ? opp.requester.avatarUrl
                  : undefined
              }
              size={44}
            />
            <View style={styles.requesterCol}>
              <Text
                style={[styles.requesterSubtitle, { color: colors.outline }]}
              >
                Posted by
              </Text>
              <Text
                style={[styles.requesterTitle, { color: colors.onSurface }]}
                numberOfLines={1}
              >
                {requesterName}
              </Text>
            </View>
            {requesterId ? (
              <Icon name="arrow_forward" size={18} color={colors.primary} />
            ) : null}
          </View>
        </Card>
      </ScrollView>

      <BottomSheet
        visible={modalVisible}
        onClose={closeApplicationModal}
        dismissDisabled={submitting}
        title="Apply for Task"
        subtitle={`${opp.title} (${isVolunteer ? "Volunteer" : `₱${compAmount}.00 PHP`})`}
        footer={
          <>
            <Button
              title="Submit Application"
              rightIcon="send"
              loading={submitting}
              onPress={handleSubmitApplication}
            />
            <Button
              title="Cancel"
              variant="outline"
              size="md"
              disabled={submitting}
              onPress={closeApplicationModal}
            />
          </>
        }
      >
        <View
          style={[
            styles.summaryCard,
            {
              backgroundColor: colors.surfaceSecondary,
              borderColor: colors.border,
            },
          ]}
        >
          <View style={styles.summaryRow}>
            <Text style={[styles.summaryLabel, { color: colors.outline }]}>
              Requester
            </Text>
            <Text style={[styles.summaryValue, { color: colors.onSurface }]}>
              {requesterName}
            </Text>
          </View>
          <View style={styles.summaryRow}>
            <Text style={[styles.summaryLabel, { color: colors.outline }]}>
              Location
            </Text>
            <Text style={[styles.summaryValue, { color: colors.onSurface }]}>
              {locationArea}
            </Text>
          </View>
          <View style={styles.summaryRow}>
            <Text style={[styles.summaryLabel, { color: colors.outline }]}>
              Payout
            </Text>
            <Text
              style={[styles.summaryValue, { color: colors.primaryContainer }]}
            >
              {isVolunteer
                ? "Volunteer Mutual Aid"
                : `₱${compAmount}.00 PHP`}
            </Text>
          </View>
        </View>

        <View
          style={[
            styles.applicantCard,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.applicantName, { color: colors.onSurface }]}>
            Applying as {user?.fullName || "Community Member"}
          </Text>
          {profile?.skills && profile.skills.length > 0 ? (
            <View style={styles.matchedSkillsRow}>
              <Text
                style={[
                  styles.matchedSkillsLabel,
                  { color: colors.onSurfaceVariant },
                ]}
              >
                Profile Skills:
              </Text>
              <View style={styles.matchedChipsWrap}>
                {profile.skills.slice(0, 3).map((sk) => (
                  <SkillTag key={sk} label={sk} />
                ))}
              </View>
            </View>
          ) : null}
        </View>

        <Textarea
          label="Note (optional)"
          placeholder="Briefly explain why you are a good fit"
          maxLength={500}
          rows={3}
          value={pitchMessage}
          onChangeText={setPitchMessage}
        />

        {submitError ? (
          <InlineBanner tone="error" message={submitError} />
        ) : null}
      </BottomSheet>
    </AppShell>
  );
}

const styles = StyleSheet.create({
  headerIconBtn: {
    alignItems: "center",
    height: TouchTarget.minSize,
    justifyContent: "center",
    width: TouchTarget.minSize,
  },
  headerActions: {
    flexDirection: "row",
  },
  errorStateWrap: {
    gap: Spacing.md,
    padding: Spacing.gutter,
  },
  scrollContent: {
    paddingBottom: Spacing.xl,
    paddingHorizontal: Spacing.gutter,
    paddingTop: Spacing.md,
  },
  heroCard: { marginBottom: Spacing.md, padding: Spacing.lg },
  badgeRow: {
    alignItems: "center",
    flexDirection: "row",
    flexWrap: "wrap",
    gap: Spacing.xs,
    marginBottom: Spacing.xs,
  },
  categoryPill: {
    borderRadius: BorderRadius.full,
    borderWidth: 1,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
  },
  categoryPillText: { fontSize: 11, fontWeight: "600" },
  title: {
    fontSize: 24,
    fontWeight: "700",
    lineHeight: 32,
    marginBottom: Spacing.xs,
  },
  metaRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: 4,
  },
  metaText: {
    fontSize: 12,
  },
  quickFactsCard: { marginBottom: Spacing.md, padding: Spacing.xs },
  quickFactsList: {
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    overflow: "hidden",
  },
  factRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: Spacing.md,
    minHeight: 64,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  factCopy: { flex: 1, gap: 2, minWidth: 0 },
  factLabel: { fontSize: 11, fontWeight: "700", textTransform: "uppercase" },
  factValue: { fontSize: 15, fontWeight: "700", lineHeight: 20 },
  sectionCard: {
    marginBottom: Spacing.md,
  },
  sectionHeaderRow: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: Spacing.xs,
  },
  sectionTitle: { fontSize: 16, fontWeight: "700" },
  descriptionBody: {
    fontSize: 16,
    lineHeight: 24,
  },
  attachmentsList: { gap: Spacing.xs },
  attachmentThumb: { borderRadius: 6, height: 56, width: 56 },
  attachmentRow: {
    alignItems: "center",
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    flexDirection: "row",
    gap: Spacing.sm,
    minHeight: TouchTarget.comfortable,
    padding: Spacing.sm,
  },
  attachmentText: { flex: 1, minWidth: 0 },
  attachmentName: { fontSize: 13, fontWeight: "600" },
  attachmentMeta: { fontSize: 11, marginTop: 2 },
  skillsWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    marginTop: 4,
  },
  requesterCardRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: Spacing.sm,
  },
  requesterCol: {
    flex: 1,
    minWidth: 0,
  },
  requesterTitle: {
    fontSize: 15,
    fontWeight: "700",
  },
  requesterSubtitle: {
    fontSize: 12,
    marginBottom: 1,
  },
  summaryCard: {
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    gap: 6,
    marginBottom: Spacing.sm,
    padding: Spacing.md,
  },
  summaryRow: {
    flexDirection: "row",
    gap: Spacing.sm,
    justifyContent: "space-between",
  },
  summaryLabel: { fontSize: 12 },
  summaryValue: { flexShrink: 1, fontSize: 13, fontWeight: "700", textAlign: "right" },
  applicantCard: {
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    marginBottom: Spacing.sm,
    padding: Spacing.md,
  },
  applicantName: {
    fontSize: 14,
    fontWeight: "700",
    marginBottom: 4,
  },
  matchedSkillsRow: { gap: 4, marginTop: 2 },
  matchedSkillsLabel: { fontSize: 12 },
  matchedChipsWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 4,
  },
});
