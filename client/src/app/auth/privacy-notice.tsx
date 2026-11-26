/**
 * @file privacy-notice.tsx
 * @description Data Privacy Act notice and user consent details.
 */

import { useRouter } from "expo-router";
import React from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { AppShell, Card, Icon } from "@/components/ui";
import { BorderRadius, Spacing } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";

const policyItems = [
  [
    "Data collection",
    "We collect your name, contact details, and profile information to create and manage your account.",
  ],
  [
    "Profile visibility",
    "Other users may view relevant profile information when browsing opportunities or connecting with you.",
  ],
  [
    "Communication",
    "Messages and shared information are used to facilitate communication between users.",
  ],
  [
    "Feedback",
    "Ratings and reviews may be displayed on your profile to help build trust within the community.",
  ],
  [
    "Data handling",
    "Personal information is used only for legitimate platform purposes and protected with appropriate safeguards.",
  ],
  [
    "Data retention",
    "Your account information is retained while your account remains active.",
  ],
  [
    "Account and data deletion",
    "You may request deletion of your account and associated profile data.",
  ],
] as const;

/**
 * Displays the Data Privacy Act of 2012 notice and consent disclosures.
 */
export default function PrivacyNoticeScreen() {
  const router = useRouter();
  const colors = useTheme();

  return (
    <AppShell
      bottomEdge
      header={{
        title: "Privacy Notice",
        showBack: true,
        showNotifications: false,
        onBack: () =>
          router.canGoBack() ? router.back() : router.replace("/auth/register"),
      }}
    >
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View
          style={[
            styles.hero,
            { backgroundColor: colors.paidBg, borderColor: colors.border },
          ]}
        >
          <Icon name="privacy_tip" size={28} color={colors.primary} />
          <Text style={[styles.title, { color: colors.onSurface }]}>
            Privacy Notice & User Consent
          </Text>
          <Text style={[styles.intro, { color: colors.onSurfaceVariant }]}>
            KayaConnect respects your privacy and protects your personal
            information in accordance with the Data Privacy Act of 2012
            (Republic Act No. 10173).
          </Text>
        </View>
        <Card style={styles.card}>
          <Text style={[styles.heading, { color: colors.onSurface }]}>
            How we handle your information
          </Text>
          <Text style={[styles.body, { color: colors.onSurfaceVariant }]}>
            Before registering, please understand how your information will be
            handled:
          </Text>
          {policyItems.map(([title, description]) => (
            <View key={title} style={styles.item}>
              <View
                style={[
                  styles.bullet,
                  { backgroundColor: colors.primaryContainer },
                ]}
              />
              <Text
                style={[
                  styles.body,
                  styles.itemText,
                  { color: colors.onSurfaceVariant },
                ]}
              >
                <Text style={{ color: colors.onSurface, fontWeight: "700" }}>
                  {title}:{" "}
                </Text>
                {description}
              </Text>
            </View>
          ))}
          <Text
            style={[
              styles.body,
              styles.rights,
              { color: colors.onSurfaceVariant },
            ]}
          >
            You have the right to be informed about how your personal
            information is used and to exercise your applicable rights under the
            Data Privacy Act of 2012.
          </Text>
        </Card>
      </ScrollView>
    </AppShell>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: Spacing.gutter,
    paddingBottom: Spacing.xl * 2,
  },
  hero: {
    alignItems: "center",
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    gap: Spacing.xs,
    marginBottom: Spacing.md,
    padding: Spacing.lg,
  },
  title: {
    fontSize: 20,
    fontWeight: "700",
    textAlign: "center",
  },
  intro: {
    fontSize: 14,
    lineHeight: 20,
    textAlign: "center",
  },
  card: {
    marginBottom: Spacing.md,
  },
  heading: {
    fontSize: 16,
    fontWeight: "700",
    marginBottom: Spacing.xs,
  },
  body: {
    fontSize: 14,
    lineHeight: 20,
  },
  item: {
    alignItems: "flex-start",
    flexDirection: "row",
    marginTop: Spacing.sm,
  },
  bullet: {
    borderRadius: BorderRadius.full,
    height: 6,
    marginRight: Spacing.sm,
    marginTop: 7,
    width: 6,
  },
  itemText: {
    flex: 1,
  },
  rights: {
    marginTop: Spacing.md,
  },
});
