/**
 * @file confirm-sheet.tsx
 * @description Cross-platform confirmation bottom sheet replacing native-only Alert.alert dialogs
 * so destructive and state-changing confirmations work reliably on Web, iOS, and Android.
 */

import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { Spacing, Typography } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { BottomSheet } from "./bottom-sheet";
import { Button } from "./button";
import { InlineBanner } from "./inline-banner";

export interface ConfirmSheetProps {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: "primary" | "danger";
  loading?: boolean;
  error?: string;
  onConfirm: () => void | Promise<void>;
  onClose: () => void;
}

/**
 * Accessible slide-up confirmation sheet that guards against backdrop dismissal
 * and duplicate submissions while the confirmation action is in flight.
 */
export function ConfirmSheet({
  visible,
  title,
  message,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  tone = "primary",
  loading = false,
  error,
  onConfirm,
  onClose,
}: ConfirmSheetProps) {
  const colors = useTheme();

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      dismissDisabled={loading}
      title={title}
      scrollable={false}
      footer={
        <View style={styles.actions}>
          <Button
            title={cancelLabel}
            variant="outline"
            size="md"
            disabled={loading}
            onPress={onClose}
            style={styles.actionButton}
          />
          <Button
            title={confirmLabel}
            variant={tone === "danger" ? "danger" : "primary"}
            size="md"
            loading={loading}
            onPress={onConfirm}
            style={styles.actionButton}
          />
        </View>
      }
    >
      <Text style={[styles.message, { color: colors.onSurfaceVariant }]}>
        {message}
      </Text>
      {error ? (
        <InlineBanner tone="error" message={error} style={styles.errorBanner} />
      ) : null}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  message: {
    ...Typography.body,
  },
  errorBanner: {
    marginTop: Spacing.sm,
  },
  actions: {
    flexDirection: "row",
    gap: Spacing.sm,
  },
  actionButton: {
    flex: 1,
  },
});
