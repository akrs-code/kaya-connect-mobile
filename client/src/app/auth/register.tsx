/**
 * @file register.tsx
 * @description Screen 1.1: Account Registration with student credentials, password validation,
 * community terms agreement, and direct transition to profile onboarding.
 */

import { useRouter } from "expo-router";
import React, { useState } from "react";
import { Image, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import {
  AppShell,
  Button,
  Card,
  Icon,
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
 * RegisterScreen Component
 *
 * Handles initial user account creation. Enforces client-side validation rules
 * (full name, valid email, minimum 8-character password confirmation, terms agreement)
 * and invokes `POST /auth/register` to establish the user account before progressing
 * to Step 1 of onboarding.
 */
export default function RegisterScreen() {
  const router = useRouter();
  const colors = useTheme();
  const { register } = useAuth();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [agreedToTerms, setAgreedToTerms] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const handleRegister = async () => {
    setErrorMessage("");
    if (!fullName.trim()) {
      setErrorMessage("Please enter your full name.");
      return;
    }
    if (!email.trim() || !email.includes("@")) {
      setErrorMessage("Please enter a valid campus or personal email address.");
      return;
    }
    if (
      password.length < 8 ||
      !/[A-Za-z]/.test(password) ||
      !/\d/.test(password)
    ) {
      setErrorMessage(
        "Password must be at least 8 characters and include both a letter and a number.",
      );
      return;
    }
    if (password !== confirmPassword) {
      setErrorMessage("Passwords do not match. Please re-enter carefully.");
      return;
    }
    if (!agreedToTerms) {
      setErrorMessage(
        "Please agree to the Community Terms and Data Privacy Policy.",
      );
      return;
    }

    setLoading(true);
    try {
      await register(fullName.trim(), email.trim().toLowerCase(), password);
      router.replace("/onboarding/step-1");
    } catch (err: any) {
      setErrorMessage(
        err.message || "Registration failed. Please check your inputs.",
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
        title: "Register",
        showBack: true,
        onBack: () =>
          router.canGoBack() ? router.back() : router.replace("/auth/login"),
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
            Create an Account
          </Text>
          <Text style={[styles.subHeading, { color: colors.textSecondary }]}>
            Enter your details below to create an account.
          </Text>
        </View>

        <View style={styles.tabsWrap}>
          <SegmentedTabs
            accessibilityLabel="Authentication mode"
            tabs={AUTH_TABS}
            value="register"
            tone="primary"
            onChange={(value) => {
              if (value === "login") router.push("/auth/login");
            }}
          />
        </View>

        <Card style={styles.formCard}>
          <Input
            label="Name"
            placeholder="e.g., John Doe"
            leftIcon="person"
            value={fullName}
            onChangeText={setFullName}
            autoCapitalize="words"
          />

          <Input
            label="Email"
            subLabel="s.msumain.edu.ph preferred"
            subLabelColor={colors.secondary}
            placeholder="student@s.msumain.edu.ph"
            leftIcon="mail"
            keyboardType="email-address"
            autoCapitalize="none"
            value={email}
            onChangeText={setEmail}
          />

          <Input
            label="Password"
            placeholder="Min. 8 alphanumeric characters"
            leftIcon="lock"
            isPassword
            value={password}
            onChangeText={setPassword}
          />

          <Input
            label="Confirm"
            placeholder="Re-type your password"
            leftIcon="lock_reset"
            isPassword
            value={confirmPassword}
            onChangeText={setConfirmPassword}
          />
        </Card>

        <View style={styles.termsRow}>
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => setAgreedToTerms((agreed) => !agreed)}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: agreedToTerms }}
            accessibilityLabel="Agree to the Privacy Notice and User Consent"
            style={styles.checkboxButton}
          >
            <View
              style={[
                styles.checkbox,
                {
                  backgroundColor: agreedToTerms
                    ? colors.primaryContainer
                    : "transparent",
                  borderColor: agreedToTerms
                    ? colors.primaryContainer
                    : colors.border,
                },
              ]}
            >
              {agreedToTerms ? (
                <Icon name="check" size={14} color={colors.onPrimary} />
              ) : null}
            </View>
          </TouchableOpacity>
          <View style={styles.termsTextWrap}>
            <Text style={[styles.termsText, { color: colors.onSurfaceVariant }]}>
              I agree to the{" "}
            </Text>
            <TouchableOpacity
              accessibilityRole="link"
              onPress={() => router.push("/auth/privacy-notice" as any)}
              style={styles.termsLinkButton}
            >
              <Text
                style={[
                  styles.termsLinkText,
                  { color: colors.primaryContainer },
                ]}
              >
                Privacy Notice and User Consent
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {errorMessage ? (
          <InlineBanner
            tone="error"
            message={errorMessage}
            style={styles.errorBanner}
          />
        ) : null}

        <Button
          title={loading ? "Creating account…" : "Create Account"}
          rightIcon="arrow_forward"
          loading={loading}
          onPress={handleRegister}
          style={styles.ctaButton}
        />

        <View style={styles.bottomLinkContainer}>
          <Text
            style={[styles.bottomLinkText, { color: colors.onSurfaceVariant }]}
          >
            Already have an account?
          </Text>
          <TouchableOpacity
            accessibilityRole="link"
            onPress={() => router.push("/auth/login")}
            style={styles.bottomLinkButton}
          >
            <Text
              style={[
                styles.bottomLinkAction,
                { color: colors.primaryContainer },
              ]}
            >
              Log In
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
    marginTop: Spacing.xs,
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
  termsRow: {
    alignItems: "center",
    flexDirection: "row",
    marginBottom: Spacing.md,
  },
  checkboxButton: {
    alignItems: "center",
    justifyContent: "center",
    minHeight: TouchTarget.minSize,
    minWidth: TouchTarget.minSize,
  },
  checkbox: {
    alignItems: "center",
    borderRadius: 6,
    borderWidth: 1.5,
    height: 22,
    justifyContent: "center",
    width: 22,
  },
  termsTextWrap: {
    alignItems: "center",
    flex: 1,
    flexDirection: "row",
    flexWrap: "wrap",
  },
  termsText: {
    fontSize: 14,
    lineHeight: 20,
  },
  termsLinkButton: {
    justifyContent: "center",
    minHeight: TouchTarget.minSize,
  },
  termsLinkText: {
    fontSize: 14,
    fontWeight: "600",
    lineHeight: 20,
  },
  errorBanner: {
    marginBottom: Spacing.md,
  },
  ctaButton: {
    marginBottom: Spacing.sm,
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
