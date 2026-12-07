/**
 * @file login.tsx
 * @description Screen 1.6: Account Login with email/student identifier, password verification,
 * and direct authentication with the NestJS backend.
 */

import { useRouter } from "expo-router";
import React, { useState } from "react";
import { Image, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import {
  AppShell,
  Button,
  Card,
  InlineBanner,
  Input,
  SegmentedTabs,
} from "@/components/ui";
import { Spacing, TouchTarget } from "@/constants/theme";
import { useAuth } from "@/context/auth-context";
import { useTheme } from "@/hooks/use-theme";

const AUTH_TABS = [
  { label: "Register", value: "register" },
  { label: "Log In", value: "login" },
] as const;

/**
 * LoginScreen Component
 *
 * Manages user sign-in flow by validating email and password credentials,
 * issuing a call to the backend `POST /auth/login` endpoint via `AuthContext`,
 * storing returned JWT tokens, and redirecting to the main dashboard.
 */
export default function LoginScreen() {
  const router = useRouter();
  const colors = useTheme();
  const { login } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const handleLogin = async () => {
    setErrorMessage("");
    if (!email.trim()) {
      setErrorMessage("Please enter your email address.");
      return;
    }
    if (!password) {
      setErrorMessage("Please enter your password.");
      return;
    }

    setLoading(true);
    try {
      const signedInUser = await login(email.trim().toLowerCase(), password);
      router.replace(signedInUser.role === "admin" ? "/admin" : "/");
    } catch (err: any) {
      setErrorMessage(
        err.message || "Invalid email or password. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <AppShell
      keyboardAvoiding
      bottomEdge
      header={{
        title: "Log In",
        showBack: true,
        onBack: () =>
          router.canGoBack() ? router.back() : router.replace("/"),
      }}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.brandSection}>
          <Image
            source={require("@/assets/images/kayaconnect-logo.png")}
            accessibilityLabel="KayaConnect logo"
            style={styles.logo}
          />

          <Text style={[styles.mainHeading, { color: colors.onSurface }]}>
            Welcome Back
          </Text>
          <Text style={[styles.subHeading, { color: colors.textSecondary }]}>
            Enter your details below to log in to your account.
          </Text>
        </View>

        <View style={styles.tabsWrap}>
          <SegmentedTabs
            accessibilityLabel="Authentication mode"
            tabs={AUTH_TABS}
            value="login"
            tone="primary"
            onChange={(value) => {
              if (value === "register") router.push("/auth/register");
            }}
          />
        </View>

        <Card style={styles.formCard}>
          <Input
            label="Email"
            placeholder="student@msumain.edu.ph"
            leftIcon="mail"
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            value={email}
            onChangeText={setEmail}
          />

          <Input
            label="Password"
            placeholder="Enter your password"
            leftIcon="lock"
            isPassword
            autoComplete="password"
            value={password}
            onChangeText={setPassword}
            onSubmitEditing={handleLogin}
          />

          {errorMessage ? (
            <InlineBanner
              tone="error"
              message={errorMessage}
              style={styles.errorBanner}
            />
          ) : null}

          <Button
            title={loading ? "Signing in…" : "Log In"}
            rightIcon="arrow_forward"
            loading={loading}
            onPress={handleLogin}
            style={styles.loginBtn}
          />
        </Card>

        <View style={styles.bottomLinkContainer}>
          <Text
            style={[styles.bottomLinkText, { color: colors.onSurfaceVariant }]}
          >
            Don&apos;t have an account?
          </Text>
          <TouchableOpacity
            accessibilityRole="link"
            onPress={() => router.push("/auth/register")}
            style={styles.bottomLinkButton}
          >
            <Text style={[styles.bottomLinkAction, { color: colors.primary }]}>
              Register
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </AppShell>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    flexGrow: 1,
    justifyContent: "center",
    paddingHorizontal: Spacing.gutter,
    paddingVertical: Spacing.xl,
  },
  brandSection: {
    alignItems: "center",
    marginBottom: Spacing.md,
  },
  logo: {
    height: 96,
    marginBottom: Spacing.sm,
    resizeMode: "cover",
    width: 96,
  },
  mainHeading: {
    fontSize: 24,
    fontWeight: "700",
    letterSpacing: -0.4,
    marginBottom: Spacing.xs,
    textAlign: "center",
  },
  subHeading: {
    fontSize: 14,
    lineHeight: 20,
    maxWidth: 290,
    textAlign: "center",
  },
  tabsWrap: {
    marginBottom: Spacing.md,
  },
  formCard: {
    marginBottom: Spacing.md,
  },
  loginBtn: {
    marginTop: Spacing.xs,
  },
  errorBanner: {
    marginBottom: Spacing.md,
  },
  bottomLinkContainer: {
    alignItems: "center",
    flexDirection: "row",
    flexWrap: "wrap",
    gap: Spacing.xs,
    justifyContent: "center",
    paddingVertical: Spacing.xs,
  },
  bottomLinkText: {
    fontSize: 14,
  },
  bottomLinkButton: {
    justifyContent: "center",
    minHeight: TouchTarget.minSize,
    paddingHorizontal: Spacing.xs,
  },
  bottomLinkAction: {
    fontSize: 14,
    fontWeight: "700",
  },
});
