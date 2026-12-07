/**
 * @file _layout.tsx
 * @description Root application layout wrapping the app in theme, authentication,
 * and onboarding context providers with seamless stack navigation.
 */

import {
  DefaultTheme,
  ThemeProvider,
  Stack,
  useRouter,
  useSegments,
} from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import React from "react";
import { StyleSheet, View } from "react-native";
import { AnimatedSplashOverlay } from "@/components/animated-icon";
import { LoadingState } from "@/components/ui";
import { AuthProvider, useAuth } from "@/context/auth-context";
import { OnboardingProvider } from "@/context/onboarding-context";
import { ThemePreferenceProvider } from "@/context/theme-context";
import { roleDefaultRoute } from "@/constants/role-navigation";
import { Colors, ZIndex } from "@/constants/theme";

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  return (
    <ThemePreferenceProvider>
      <RootNavigator />
    </ThemePreferenceProvider>
  );
}

function RootNavigator() {
  return (
    <ThemeProvider value={DefaultTheme}>
      <AuthProvider>
        <OnboardingProvider>
          <Stack screenOptions={{ headerShown: false }}>
            <Stack.Screen name="index" />
            <Stack.Screen name="auth/register" />
            <Stack.Screen name="auth/login" />
            <Stack.Screen name="auth/privacy-notice" />
            <Stack.Screen name="onboarding/step-1" />
            <Stack.Screen name="onboarding/step-2" />
            <Stack.Screen name="onboarding/step-3" />
            <Stack.Screen name="onboarding/complete" />
            <Stack.Screen name="profile/index" />
            <Stack.Screen name="profile/edit" />
            <Stack.Screen name="users/[id]" />
            <Stack.Screen name="opportunities/[id]" />
            <Stack.Screen name="opportunities/create" />
            <Stack.Screen name="opportunities/mine" />
            <Stack.Screen name="opportunities/saved" />
            <Stack.Screen name="opportunities/[id]/applicants" />
            <Stack.Screen name="applications/index" />
            <Stack.Screen name="notifications/index" />
            <Stack.Screen name="messages/index" />
            <Stack.Screen name="messages/[id]" />
            <Stack.Screen name="assignments/[id]/index" />
            <Stack.Screen name="assignments/index" />
            <Stack.Screen name="assignments/[id]/agreement" />
            <Stack.Screen name="assignments/[id]/payment" />
            <Stack.Screen name="assignments/[id]/review" />
            <Stack.Screen name="reports/create" />
            <Stack.Screen name="admin/index" />
            <Stack.Screen name="admin/account" />
            <Stack.Screen name="admin/moderation" />
            <Stack.Screen name="admin/reports/[id]" />
            <Stack.Screen name="admin/appeals" />
            <Stack.Screen name="admin/reviews" />
            <Stack.Screen name="admin/users/[id]" />
            <Stack.Screen name="admin/assignments/[id]" />
            <Stack.Screen name="admin/audit" />
          </Stack>
          <RoleRouteGuard />
          <AnimatedSplashOverlay />
        </OnboardingProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}

/** Blocks deep links into a role's private routes and returns to its home tab. */
function RoleRouteGuard() {
  const { isAuthenticated, isLoading, user, authOperation } = useAuth();
  const router = useRouter();
  const segments = useSegments();

  React.useEffect(() => {
    if (isLoading) return;
    const root = segments[0];
    const route = segments.join("/");
    const isPublicRoute =
      !root ||
      root === "auth" ||
      root === "users" ||
      (route.startsWith("opportunities/") &&
        route.split("/").length === 2 &&
        route !== "opportunities/create" &&
        route !== "opportunities/mine" &&
        route !== "opportunities/saved");

    if (!isAuthenticated || !user) {
      if (!isPublicRoute) router.replace("/auth/login");
      return;
    }

    const isAdminRoute = segments[0] === "admin";
    const isAuthRoute = segments[0] === "auth";
    if (
      user.role === "admin" &&
      !isAdminRoute &&
      segments[0] !== "notifications"
    ) {
      router.replace(roleDefaultRoute.admin as any);
    } else if (user.role === "user" && isAdminRoute) {
      router.replace(roleDefaultRoute.user as any);
    } else if (route === "auth/register") {
      // A newly registered account starts onboarding, but can use "Skip for Now"
      // on its first step to continue directly to the app.
      router.replace("/onboarding/step-1");
    } else if (isAuthRoute) {
      router.replace(roleDefaultRoute[user.role] as any);
    }
  }, [isAuthenticated, isLoading, router, segments, user]);

  if (!isLoading) return null;
  const loadingLabels = {
    restoring: "Restoring session…",
    "signing-in": "Signing in…",
    "creating-account": "Creating account…",
    "signing-out": "Signing out…",
    "refreshing-account": "Refreshing account…",
  } as const;
  const loadingLabel = loadingLabels[authOperation ?? "restoring"];
  return (
    <View
      accessibilityLabel={loadingLabel}
      style={[
        StyleSheet.absoluteFill,
        {
          alignItems: "center",
          backgroundColor: Colors.light.canvas,
          justifyContent: "center",
          zIndex: ZIndex.sessionGuard,
        },
      ]}
    >
      <LoadingState label={loadingLabel} compact />
    </View>
  );
}
