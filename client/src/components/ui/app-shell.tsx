/**
 * @file app-shell.tsx
 * @description Standard mobile frame owning safe areas, shared header, optional keyboard-avoiding
 * sticky footer, and role-appropriate bottom navigation.
 */

import type { PropsWithChildren } from "react";
import React from "react";
import { KeyboardAvoidingView, Platform, StyleSheet, View } from "react-native";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import { MaxContentWidth, Shadows, Spacing } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { AdminBottomTabs, type AdminTab } from "./admin-bottom-tabs";
import { AppBottomTabs, type AppTab } from "./app-bottom-tabs";
import { AppHeader, type TopAppBarProps } from "./top-app-bar";

type AppShellProps = PropsWithChildren<{
  header?: TopAppBarProps;
  activeTab?: AppTab | null;
  adminTab?: AdminTab;
  applicationCount?: number;
  footer?: React.ReactNode;
  keyboardAvoiding?: boolean;
  bottomEdge?: boolean;
}>;

/**
 * Standard mobile frame for user and admin screens. It owns safe areas,
 * the shared header, optional keyboard avoidance, a flex sticky footer,
 * and bottom navigation tabs.
 */
export function AppShell({
  children,
  header,
  activeTab,
  adminTab,
  applicationCount,
  footer,
  keyboardAvoiding = false,
  bottomEdge = false,
}: AppShellProps) {
  const colors = useTheme();
  const insets = useSafeAreaInsets();

  const mainContent = (
    <>
      <View style={[styles.content, { maxWidth: MaxContentWidth }]}>
        {children}
      </View>
      {footer ? (
        <View
          style={[
            styles.footer,
            Shadows.stickyBar,
            {
              backgroundColor: colors.surface,
              borderTopColor: colors.border,
              paddingBottom: bottomEdge
                ? Spacing.sm
                : Math.max(insets.bottom, Spacing.sm),
            },
          ]}
        >
          <View style={[styles.footerInner, { maxWidth: MaxContentWidth }]}>
            {footer}
          </View>
        </View>
      ) : null}
    </>
  );

  return (
    <SafeAreaView
      edges={
        bottomEdge
          ? ["top", "bottom", "left", "right"]
          : ["top", "left", "right"]
      }
      style={[styles.safeArea, { backgroundColor: colors.canvas }]}
    >
      {header ? <AppHeader {...header} /> : null}
      {keyboardAvoiding ? (
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          style={styles.flex}
        >
          {mainContent}
        </KeyboardAvoidingView>
      ) : (
        mainContent
      )}
      {activeTab !== undefined ? (
        <AppBottomTabs active={activeTab} applicationCount={applicationCount} />
      ) : null}
      {adminTab !== undefined ? <AdminBottomTabs active={adminTab} /> : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  flex: { flex: 1 },
  content: { alignSelf: "center", flex: 1, width: "100%" },
  footer: {
    borderTopWidth: 1,
    paddingHorizontal: Spacing.gutter,
    paddingTop: Spacing.sm + 2,
  },
  footerInner: {
    alignSelf: "center",
    width: "100%",
  },
});
