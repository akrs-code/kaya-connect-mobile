/**
 * @file complete.tsx
 * @description Screen 1.5: Onboarding Complete & Dashboard Redirect with verified profile summary
 * and direct transition to the main dashboard.
 */

import { useRouter } from "expo-router";
import React from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import {
  AppShell,
  Button,
  Card,
  Icon,
  SkillTag,
  WizardStepper,
} from "@/components/ui";
import { BorderRadius, Shadows, Spacing } from "@/constants/theme";
import { useAuth } from "@/context/auth-context";
import { useOnboarding } from "@/context/onboarding-context";
import { useTheme } from "@/hooks/use-theme";
import { enableDeviceNotifications } from "@/utils/device-notifications";

/**
 * OnboardingCompleteScreen Component
 *
 * Success confirmation screen acknowledging verified profile submission.
 * Presents a summary of the configured preferences and routes the user into the
 * main discovery feed.
 */
export default function OnboardingCompleteScreen() {
  const router = useRouter();
  const colors = useTheme();
  const { user } = useAuth();
  const { draft } = useOnboarding();
  const [notificationMessage, setNotificationMessage] = React.useState<
    string | null
  >(null);
  const [enablingNotifications, setEnablingNotifications] =
    React.useState(false);

  const displayName = user?.fullName?.split(" ")[0] || "Community Member";

  const getRoleTitle = () => {
    switch (draft.intent) {
      case "provider":
        return "Service Provider";
      case "requester":
        return "Task Requester";
      case "both":
      default:
        return "Service Provider & Requester";
    }
  };

  return (
    <AppShell
      bottomEdge
      header={{ title: "KayaConnect", showBack: false }}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.stepperContainer}>
          <WizardStepper
            step={3}
            totalSteps={3}
            stepTitle="Setup Complete"
            percentage={100}
          />
        </View>

        <View style={styles.celebrateSection}>
          <View
            style={[
              styles.centralBadge,
              Shadows.card,
              { backgroundColor: colors.secondary },
            ]}
          >
            <Icon name="task_alt" size={32} color={colors.onSecondary} />
          </View>

          <Text style={[styles.mainHeadline, { color: colors.onSurface }]}>
            Profile ready, {displayName}
          </Text>
          <Text
            style={[styles.subHeadline, { color: colors.onSurfaceVariant }]}
          >
            You can update your profile anytime.
          </Text>
        </View>

        <Card style={styles.summaryCard}>
          <Text style={[styles.roleTitle, { color: colors.onSurface }]}>
            {getRoleTitle()}
          </Text>

          <View style={styles.metaRow}>
            <View style={styles.metaItem}>
              <Icon
                name="location_on"
                size={16}
                color={colors.primaryContainer}
              />
              <Text style={[styles.metaText, { color: colors.onSurface }]}>
                {draft.serviceArea}
              </Text>
            </View>
          </View>

          {draft.skills.length > 0 ? (
            <>
              <View
                style={[styles.cardDivider, { backgroundColor: colors.border }]}
              />
              <View>
                <View style={styles.skillsHeaderRow}>
                  <Text
                    style={[styles.skillsHeaderTitle, { color: colors.outline }]}
                  >
                    SKILLS
                  </Text>
                  <Text
                    style={[
                      styles.skillsCount,
                      { color: colors.primaryContainer },
                    ]}
                  >
                    {draft.skills.length}
                  </Text>
                </View>

                <View style={styles.skillsChipsWrap}>
                  {draft.skills.map((skill) => (
                    <SkillTag key={skill} label={skill} />
                  ))}
                </View>
              </View>
            </>
          ) : null}
        </Card>

        <Card style={styles.notificationCard}>
          <Text style={[styles.roleTitle, { color: colors.onSurface }]}>
            Stay updated
          </Text>
          <Text
            style={[
              styles.notificationDesc,
              { color: colors.onSurfaceVariant },
            ]}
          >
            Enable device notifications for messages, applications, and task
            updates.
          </Text>
          <Button
            title="Enable notifications"
            variant="outline"
            loading={enablingNotifications}
            onPress={async () => {
              try {
                setEnablingNotifications(true);
                await enableDeviceNotifications();
                setNotificationMessage("Device notifications are enabled.");
              } catch (error: any) {
                setNotificationMessage(
                  error?.message ?? "Could not enable notifications.",
                );
              } finally {
                setEnablingNotifications(false);
              }
            }}
          />
          {notificationMessage ? (
            <Text
              style={[
                styles.notificationMessage,
                { color: colors.onSurfaceVariant },
              ]}
            >
              {notificationMessage}
            </Text>
          ) : null}
        </Card>

        <Button
          title="Start browsing"
          rightIcon="arrow_forward"
          onPress={() => router.replace("/")}
          style={styles.dashboardBtn}
        />
      </ScrollView>
    </AppShell>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    paddingBottom: Spacing.xl * 2,
    paddingHorizontal: Spacing.gutter,
    paddingTop: Spacing.sm,
  },
  stepperContainer: {
    marginBottom: Spacing.md,
  },
  celebrateSection: {
    alignItems: "center",
    marginBottom: Spacing.lg,
  },
  centralBadge: {
    alignItems: "center",
    borderRadius: BorderRadius.full,
    height: 64,
    justifyContent: "center",
    marginVertical: Spacing.md,
    width: 64,
  },
  mainHeadline: {
    fontSize: 22,
    fontWeight: "700",
    letterSpacing: -0.3,
    marginBottom: 4,
    textAlign: "center",
  },
  subHeadline: {
    fontSize: 14,
    lineHeight: 20,
    maxWidth: 300,
    textAlign: "center",
  },
  summaryCard: {
    marginBottom: Spacing.lg,
  },
  notificationCard: {
    gap: Spacing.sm,
    marginBottom: Spacing.lg,
  },
  notificationDesc: {
    fontSize: 13,
    lineHeight: 19,
  },
  notificationMessage: { fontSize: 13 },
  roleTitle: {
    fontSize: 18,
    fontWeight: "600",
    marginBottom: Spacing.xs,
  },
  metaRow: {
    alignItems: "center",
    flexDirection: "row",
    flexWrap: "wrap",
    gap: Spacing.xs,
    marginBottom: Spacing.sm,
  },
  metaItem: {
    alignItems: "center",
    flexDirection: "row",
    gap: 4,
  },
  metaText: {
    fontSize: 13,
    fontWeight: "500",
  },
  cardDivider: {
    height: 1,
    marginVertical: Spacing.sm,
    width: "100%",
  },
  skillsHeaderRow: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: Spacing.xs + 2,
  },
  skillsHeaderTitle: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.5,
  },
  skillsCount: {
    fontSize: 12,
    fontWeight: "600",
  },
  skillsChipsWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: Spacing.xs,
  },
  dashboardBtn: {
    marginBottom: Spacing.sm,
    marginTop: Spacing.xs,
  },
});
