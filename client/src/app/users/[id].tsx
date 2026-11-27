/**
 * @file [id].tsx
 * @description Public community member profile screen with direct messaging and report links.
 */

import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useCallback, useEffect, useState } from "react";
import { RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { conversationsService } from "@/api/services/conversations.service";
import { usersService } from "@/api/services/users.service";
import { PublicProfile, Review } from "@/api/types";
import {
  AppShell,
  Button,
  Card,
  EmptyState,
  LoadingState,
  MetricTile,
  PortfolioSectionCard,
  ProfileHeader,
  ReviewsSectionCard,
  SectionHeader,
  SkillTag,
} from "@/components/ui";
import { Spacing } from "@/constants/theme";
import { useAuth } from "@/context/auth-context";
import { useTheme } from "@/hooks/use-theme";

/**
 * Displays another community member's public profile, skills, portfolio, and reviews.
 */
export default function PublicProfileScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { isAuthenticated, user } = useAuth();
  const colors = useTheme();
  const [profile, setProfile] = useState<PublicProfile | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [messaging, setMessaging] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const loadProfile = useCallback(async () => {
    if (!id) {
      setError("This member profile is unavailable.");
      setLoading(false);
      return;
    }
    try {
      setError(null);
      const [member, reviewData] = await Promise.all([
        usersService.getPublicProfile(id),
        isAuthenticated
          ? usersService.getReviews(id).catch(() => null)
          : Promise.resolve(null),
      ]);
      setProfile(member);
      setReviews(reviewData?.items ?? []);
    } catch (loadError: any) {
      setError(loadError?.message ?? "This member profile is unavailable.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [id, isAuthenticated]);

  useEffect(() => {
    void Promise.resolve().then(() => loadProfile());
  }, [loadProfile]);

  const handleMessage = async () => {
    if (!profile) return;
    if (!isAuthenticated) {
      router.push("/auth/login");
      return;
    }
    try {
      setMessaging(true);
      const conversation = await conversationsService.startDirect(profile.id);
      router.push(`/messages/${conversation._id}` as any);
    } catch (messageError: any) {
      setError(messageError?.message ?? "Could not start a conversation.");
    } finally {
      setMessaging(false);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    void loadProfile();
  };

  const back = () => (router.canGoBack() ? router.back() : router.replace("/"));
  const profileSkills = Array.isArray(profile?.skills) ? profile.skills : [];
  const profileAreas = Array.isArray(profile?.serviceArea)
    ? profile.serviceArea
    : [];
  const profilePortfolio = Array.isArray(profile?.portfolio)
    ? profile.portfolio
    : [];

  return (
    <AppShell
      bottomEdge
      header={{ title: "Member profile", showBack: true, onBack: back }}
    >
      {loading ? (
        <LoadingState label="Loading member profile…" />
      ) : error || !profile ? (
        <View style={styles.stateWrap}>
          <EmptyState
            icon="person"
            title="Profile unavailable"
            description={error ?? "This member could not be found."}
            action="Go back"
            onAction={back}
          />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
          }
        >
          <View style={styles.profileHeaderContainer}>
            <ProfileHeader
              name={profile.fullName}
              avatarUrl={profile.avatarUrl}
              subtitle={profileAreas[0] || "MSU Main Campus Area"}
              label="Member"
              isMsuVerified={profile.isMsuVerified}
            >
              <View style={styles.metrics}>
                <MetricTile
                  icon="star"
                  label="Average rating"
                  value={
                    profile.reviewSummary?.totalReviews
                      ? (profile.reviewSummary.averageRating?.toFixed(1) ?? "—")
                      : "—"
                  }
                />
                <MetricTile
                  icon="rate_review"
                  label="Reviews"
                  value={profile.reviewSummary?.totalReviews ?? 0}
                />
                <MetricTile
                  icon="psychology"
                  label="Skills"
                  value={profileSkills.length}
                />
              </View>
              {profile.id !== user?.id ? (
                <>
                  <Button
                    title="Message"
                    leftIcon="chat"
                    loading={messaging}
                    onPress={handleMessage}
                  />
                  <View style={styles.profileActions}>
                    <Button
                      title="Report user"
                      variant="outline"
                      leftIcon="flag"
                      onPress={() =>
                        router.push({
                          pathname: "/reports/create" as any,
                          params: {
                            targetType: "user",
                            targetId: profile.id,
                            targetTitle: profile.fullName,
                          },
                        })
                      }
                      style={styles.profileAction}
                    />
                  </View>
                </>
              ) : null}
            </ProfileHeader>
          </View>

          <Card style={styles.section}>
            <SectionHeader title="About" />
            {profile.biography?.trim() ? (
              <Text style={[styles.body, { color: colors.onSurfaceVariant }]}>
                {profile.biography.trim()}
              </Text>
            ) : (
              <EmptyState
                compact
                icon="edit"
                description="This member has not added an introduction yet."
              />
            )}
          </Card>

          <Card style={styles.section}>
            <SectionHeader
              title="Skills and services"
              action={
                profileSkills.length
                  ? `${profileSkills.length} listed`
                  : undefined
              }
            />
            {profileSkills.length ? (
              <View style={styles.chips}>
                {profileSkills.map((skill) => (
                  <SkillTag key={skill} label={skill} />
                ))}
              </View>
            ) : (
              <EmptyState
                compact
                icon="task_alt"
                description="No skills listed yet."
              />
            )}
          </Card>

          <PortfolioSectionCard
            items={profilePortfolio}
            showCount
            emptyDescription="No work samples added yet."
          />

          <ReviewsSectionCard
            reviews={reviews}
            showCount={false}
            emptyDescription="No reviews received yet."
          />
        </ScrollView>
      )}
    </AppShell>
  );
}

const styles = StyleSheet.create({
  stateWrap: {
    padding: Spacing.gutter,
  },
  content: {
    paddingBottom: Spacing.xl,
    paddingHorizontal: Spacing.gutter,
    paddingTop: Spacing.lg,
  },
  metrics: {
    flexDirection: "row",
    gap: Spacing.xs,
    marginBottom: Spacing.md,
  },
  profileHeaderContainer: { marginBottom: Spacing.md },
  profileAction: { flex: 1 },
  profileActions: {
    flexDirection: "row",
    gap: Spacing.sm,
    marginTop: Spacing.sm,
  },
  section: { marginBottom: Spacing.md },
  body: { fontSize: 15, lineHeight: 22 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: Spacing.xs },
});
