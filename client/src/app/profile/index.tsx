/**
 * @file index.tsx
 * @description Screen 2.1: User Profile View.
 * Displays user identity, verified skills, biography, portfolio carousel,
 * and authentic community reviews connected to the backend.
 */

import { useFocusEffect, useRouter } from "expo-router";
import React, { useCallback, useEffect, useState } from "react";
import { RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { usersService } from "@/api/services/users.service";
import { Review } from "@/api/types";
import {
  AppShell,
  Button,
  BottomSheet,
  Card,
  EmptyState,
  InlineBanner,
  MetricTile,
  PortfolioSectionCard,
  ProfileHeader,
  ReviewsSectionCard,
  SectionHeader,
  SkillTag,
  Textarea,
} from "@/components/ui";
import { formatCampusZone } from "@/constants/campus-zones";
import { Spacing } from "@/constants/theme";
import { useAuth } from "@/context/auth-context";
import { useTheme } from "@/hooks/use-theme";

/**
 * ProfileScreen Component
 *
 * Renders the authentic profile view for the logged-in user or public member.
 * Loads verified completed tasks, peer reviews, portfolio work samples, and
 * active campus service areas from NestJS endpoints (`GET /users/:id/profile`,
 * `GET /users/:id/reviews`, `GET /users/:id/history`).
 */
export default function ProfileScreen() {
  const router = useRouter();
  const colors = useTheme();
  const { user, profile, refreshProfile } = useAuth();

  const [reviews, setReviews] = useState<Review[]>([]);
  const [stats, setStats] = useState<{
    tasksDone: number;
    rating: number | null;
    reviewCount: number;
  }>({
    tasksDone: 0,
    rating: null,
    reviewCount: 0,
  });
  const [refreshing, setRefreshing] = useState(false);
  const [activityError, setActivityError] = useState<string | null>(null);
  const [appealOpen, setAppealOpen] = useState(false);
  const [appealReason, setAppealReason] = useState("");
  const [appealBusy, setAppealBusy] = useState(false);
  const userId = user?.id;

  const loadUserData = useCallback(async () => {
    if (!userId) return;
    try {
      const [reviewData, historyData, publicProfile, completedCount] =
        await Promise.all([
        usersService.getReviews(userId),
        usersService.getHistory(userId),
        usersService.getPublicProfile(userId).catch(() => null),
        usersService.getCompletedWorkCount(userId),
        ]);

      if (reviewData?.items) {
        setReviews(reviewData.items);
      }

      const avgRating = publicProfile?.reviewSummary?.averageRating ?? null;
      const revCount =
        publicProfile?.reviewSummary?.totalReviews ?? (reviewData?.total || 0);

      setStats({
        tasksDone:
          typeof completedCount?.count === "number"
            ? completedCount.count
            : Array.isArray(historyData)
              ? historyData.length
              : 0,
        rating: avgRating,
        reviewCount: revCount,
      });
      setActivityError(null);
    } catch {
      setActivityError("Could not update tasks and reviews.");
    }
  }, [userId]);

  useFocusEffect(
    useCallback(() => {
      void Promise.resolve().then(() => loadUserData());
    }, [loadUserData]),
  );

  useEffect(() => {
    if (user?.role === "admin") router.replace("/admin");
  }, [router, user?.role]);

  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([refreshProfile(), loadUserData()]);
    setRefreshing(false);
  };

  const displayName = user?.fullName || "Community Member";
  const serviceArea = formatCampusZone(
    profile?.serviceArea?.[0] || "MSU Main Campus Area",
  );
  const hasBio = Boolean(profile?.biography?.trim());
  const bio = profile?.biography?.trim() ?? "";
  const skills = profile?.skills || [];
  const portfolio = profile?.portfolio || [];
  const taskActionLabel =
    profile?.intent === "requester"
      ? "My Requests"
      : profile?.intent === "both"
        ? "Work & Requests"
        : "My Work";

  if (user?.role === "admin") return null;

  return (
    <AppShell
      bottomEdge
      header={{
        title: "Profile",
        showBack: true,
        hideProfileAvatar: true,
        onBack: () => router.replace("/"),
      }}
    >
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        {user?.accountStatus === "suspended" ? (
          <Card style={styles.suspendedCard}>
            <Text style={[styles.suspendedTitle, { color: colors.warningText }]}>
              Suspended
            </Text>
            <Text style={{ color: colors.onSurfaceVariant }}>
              {user.accountAppeal?.status === "pending"
                ? "Appeal pending"
                : "Your account is read-only until an appeal is reviewed."}
            </Text>
            <Button
              title={user.accountAppeal?.status === "pending" ? "Appeal pending" : "Appeal"}
              variant="outline"
              disabled={user.accountAppeal?.status === "pending"}
              onPress={() => setAppealOpen(true)}
            />
          </Card>
        ) : null}
        <View style={styles.profileHeaderContainer}>
          <ProfileHeader
            name={displayName}
            avatarUrl={user?.avatarUrl}
            subtitle={serviceArea}
            label="Your profile"
            isMsuVerified={user?.isMsuVerified}
          >
            <View style={styles.metricsGrid}>
              <MetricTile
                icon="task_alt"
                label="Tasks completed"
                value={stats.tasksDone}
              />
              <MetricTile
                icon="star"
                label="Average rating"
                value={stats.rating !== null ? stats.rating.toFixed(1) : "—"}
              />
              <MetricTile
                icon="rate_review"
                label="Reviews"
                value={stats.reviewCount}
              />
            </View>
            <Button
              title="Edit Profile"
              leftIcon="edit"
              onPress={() => router.push("/profile/edit")}
            />
            <View style={styles.profileActions}>
              {profile?.intent !== "provider" ? (
                <Button
                  title={taskActionLabel}
                  variant="outline"
                  leftIcon="assignment"
                  onPress={() => router.push("/assignments" as any)}
                  style={styles.profileAction}
                />
              ) : null}
              <Button
                title="Saved listings"
                variant="blueOutline"
                leftIcon="bookmark"
                onPress={() => router.push("/opportunities/saved" as any)}
                style={styles.profileAction}
              />
            </View>
          </ProfileHeader>
        </View>

        {activityError ? (
          <InlineBanner
            tone="error"
            message={activityError}
            actionLabel="Retry"
            onAction={loadUserData}
            style={styles.activityError}
          />
        ) : null}

        <Card style={styles.sectionCard}>
          <SectionHeader title="About" />
          {hasBio ? (
            <Text style={[styles.bioText, { color: colors.onSurfaceVariant }]}>
              {bio}
            </Text>
          ) : (
            <EmptyState
              compact
              icon="edit"
              description="No self-introduction added yet. Tap Edit Profile to add one."
            />
          )}
        </Card>

        <Card style={styles.sectionCard}>
          <SectionHeader title="Skills and services" />
          {skills.length > 0 ? (
            <View style={styles.skillsWrap}>
              {skills.map((skill) => (
                <SkillTag key={skill} label={skill} />
              ))}
            </View>
          ) : (
            <EmptyState
              compact
              icon="task_alt"
              description="No skills added yet. Tap Edit Profile to add skills."
            />
          )}
        </Card>

        <PortfolioSectionCard
          items={portfolio}
          emptyDescription="No work samples added yet. Tap Edit Profile to upload some."
        />

        <ReviewsSectionCard
          reviews={reviews}
          emptyDescription="No reviews received yet. Reviews appear once completed tasks are evaluated."
        />
      </ScrollView>
      <BottomSheet
        visible={appealOpen}
        onClose={() => !appealBusy && setAppealOpen(false)}
        dismissDisabled={appealBusy}
        title="Appeal suspension"
        footer={
          <View style={styles.appealActions}>
            <Button
              title="Cancel"
              variant="outline"
              style={styles.appealButton}
              disabled={appealBusy}
              onPress={() => setAppealOpen(false)}
            />
            <Button
              title="Submit"
              style={styles.appealButton}
              loading={appealBusy}
              onPress={async () => {
                if (appealReason.trim().length < 5) return;
                setAppealBusy(true);
                try {
                  await usersService.submitAccountAppeal(appealReason.trim());
                  setAppealOpen(false);
                  setAppealReason("");
                  await refreshProfile();
                } finally {
                  setAppealBusy(false);
                }
              }}
            />
          </View>
        }
      >
        <Textarea
          label="Reason"
          value={appealReason}
          onChangeText={setAppealReason}
          maxLength={500}
          rows={5}
        />
      </BottomSheet>
    </AppShell>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: Spacing.xl,
    paddingHorizontal: Spacing.gutter,
    paddingTop: Spacing.lg,
  },
  metricsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: Spacing.xs,
    marginBottom: Spacing.md,
  },
  profileHeaderContainer: {
    marginBottom: Spacing.md,
  },
  suspendedCard: { gap: Spacing.sm, marginBottom: Spacing.md },
  suspendedTitle: { fontSize: 18, fontWeight: "800" },
  appealActions: { flexDirection: "row", gap: Spacing.sm },
  appealButton: { flex: 1 },
  sectionCard: {
    marginBottom: Spacing.md,
  },
  bioText: {
    fontSize: 15,
    lineHeight: 22,
  },
  skillsWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: Spacing.xs,
  },
  profileActions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: Spacing.sm,
    marginTop: Spacing.sm,
  },
  profileAction: {
    flex: 1,
    minWidth: 136,
  },
  activityError: {
    marginBottom: Spacing.md,
  },
});
