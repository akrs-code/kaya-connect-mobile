/**
 * @file admin/account.tsx
 * @description Administrative account screen exposing account details and logout control.
 */

import { useRouter } from "expo-router";
import React from "react";
import { StyleSheet, Text, View } from "react-native";
import {
  AppShell,
  Avatar,
  Button,
  Card,
  EmptyState,
  Icon,
} from "@/components/ui";
import { BorderRadius, Spacing } from "@/constants/theme";
import { useAuth } from "@/context/auth-context";
import { useTheme } from "@/hooks/use-theme";

/**
 * Administrative account screen. It intentionally exposes account controls only,
 * not the marketplace profile editor reserved for regular community members.
 */
export default function AdminAccountScreen() {
  const router = useRouter();
  const { user, logout } = useAuth();
  const colors = useTheme();

  const handleLogout = async () => {
    await logout();
    router.replace("/auth/login");
  };

  if (user?.role !== "admin") {
    return (
      <AppShell
        bottomEdge
        header={{
          title: "Admin account",
          showBack: true,
          onBack: () => router.replace("/"),
        }}
      >
        <View style={styles.stateWrap}>
          <EmptyState
            icon="shield"
            title="Administrator access only"
            description="Sign in with an administrator account to view this page."
            action="Return home"
            onAction={() => router.replace("/")}
          />
        </View>
      </AppShell>
    );
  }

  return (
    <AppShell
      bottomEdge
      header={{
        title: "Admin account",
        showBack: true,
        onBack: () =>
          router.canGoBack() ? router.back() : router.replace("/admin"),
      }}
    >
      <View style={styles.content}>
        <Card style={styles.accountCard}>
          <Avatar name={user.fullName} uri={user.avatarUrl} size={64} />
          <View style={styles.accountInfo}>
            <Text style={[styles.name, { color: colors.onSurface }]}>
              {user.fullName}
            </Text>
            <Text style={[styles.email, { color: colors.onSurfaceVariant }]}>
              {user.email}
            </Text>
            <View style={[styles.role, { backgroundColor: colors.paidBg }]}>
              <Icon name="shield" size={14} color={colors.paidText} />
              <Text style={[styles.roleText, { color: colors.paidText }]}>
                Campus administrator
              </Text>
            </View>
          </View>
        </Card>

        <Card style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.onSurface }]}>
            Administrator access
          </Text>
          <Text
            style={[styles.sectionText, { color: colors.onSurfaceVariant }]}
          >
            Your account can moderate reports and review recorded
            administrative actions.
          </Text>
        </Card>

        <Button title="Log out" leftIcon="logout" onPress={handleLogout} />
      </View>
    </AppShell>
  );
}

const styles = StyleSheet.create({
  stateWrap: { padding: Spacing.gutter },
  content: {
    gap: Spacing.md,
    padding: Spacing.gutter,
  },
  accountCard: { alignItems: "center", flexDirection: "row", gap: Spacing.md },
  accountInfo: { flex: 1, gap: 3, minWidth: 0 },
  name: { fontSize: 18, fontWeight: "700" },
  email: { fontSize: 13 },
  role: {
    alignItems: "center",
    alignSelf: "flex-start",
    borderRadius: BorderRadius.full,
    flexDirection: "row",
    gap: 4,
    marginTop: Spacing.xs,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
  },
  roleText: { fontSize: 11, fontWeight: "700" },
  section: { gap: Spacing.sm },
  sectionTitle: { fontSize: 16, fontWeight: "700" },
  sectionText: { fontSize: 14, lineHeight: 20 },
});
