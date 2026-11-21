/**
 * @file bottom-sheet.tsx
 * @description Safe-area-aware, keyboard-avoiding, Escape-dismissible modal bottom sheet
 * for mobile-first actions, filters, pickers, and forms.
 */

import React from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  BorderRadius,
  MaxContentWidth,
  Shadows,
  Spacing,
  TouchTarget,
  Typography,
} from "@/constants/theme";
import { useEscapeDismiss } from "@/hooks/use-escape-dismiss";
import { useTheme } from "@/hooks/use-theme";
import { Icon } from "./icon";

export interface BottomSheetProps {
  visible: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  leftAction?: React.ReactNode;
  rightAction?: React.ReactNode;
  showCloseButton?: boolean;
  footer?: React.ReactNode;
  scrollable?: boolean;
  keyboardAvoiding?: boolean;
  dismissDisabled?: boolean;
  children: React.ReactNode;
}

/**
 * Reusable bottom sheet dialog anchored to the bottom thumb zone with device safe-area
 * padding, backdrop dismissal, and web Escape-key support.
 */
export function BottomSheet({
  visible,
  onClose,
  title,
  subtitle,
  leftAction,
  rightAction,
  showCloseButton = true,
  footer,
  scrollable = true,
  keyboardAvoiding = true,
  dismissDisabled = false,
  children,
}: BottomSheetProps) {
  const colors = useTheme();
  const insets = useSafeAreaInsets();

  const handleClose = React.useCallback(() => {
    if (!dismissDisabled) onClose();
  }, [dismissDisabled, onClose]);

  useEscapeDismiss(visible, handleClose);

  const hasHeader = Boolean(title || subtitle || leftAction || rightAction);
  const body = scrollable ? (
    <ScrollView
      style={styles.bodyScroll}
      contentContainerStyle={styles.bodyContent}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
      {children}
    </ScrollView>
  ) : (
    <View style={styles.bodyContent}>{children}</View>
  );

  const sheetContent = (
    <View
      style={[
        styles.backdrop,
        { backgroundColor: colors.overlay },
      ]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Dismiss sheet"
        style={styles.dismissArea}
        onPress={handleClose}
      />
      <Pressable
        accessibilityViewIsModal
        onPress={(event) => event.stopPropagation()}
        style={[
          styles.sheet,
          Shadows.sheet,
          {
            backgroundColor: colors.surface,
            paddingBottom: Math.max(insets.bottom, Spacing.lg),
          },
        ]}
      >
        <View style={styles.handleRow}>
          <View style={[styles.handle, { backgroundColor: colors.border }]} />
        </View>

        {hasHeader ? (
          <View style={[styles.header, { borderBottomColor: colors.border }]}>
            {leftAction ? (
              <View style={styles.sideSlot}>{leftAction}</View>
            ) : null}
            <View
              style={[
                styles.titleWrap,
                leftAction ? styles.titleCentered : undefined,
              ]}
            >
              {title ? (
                <Text
                  numberOfLines={1}
                  style={[styles.title, { color: colors.onSurface }]}
                >
                  {title}
                </Text>
              ) : null}
              {subtitle ? (
                <Text
                  numberOfLines={1}
                  style={[styles.subtitle, { color: colors.onSurfaceVariant }]}
                >
                  {subtitle}
                </Text>
              ) : null}
            </View>
            {rightAction ? (
              <View style={[styles.sideSlot, styles.sideSlotRight]}>
                {rightAction}
              </View>
            ) : showCloseButton ? (
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Close sheet"
                disabled={dismissDisabled}
                onPress={handleClose}
                style={styles.closeButton}
              >
                <Icon name="close" size={20} color={colors.onSurfaceVariant} />
              </TouchableOpacity>
            ) : null}
          </View>
        ) : null}

        {body}

        {footer ? (
          <View style={[styles.footer, { borderTopColor: colors.border }]}>
            {footer}
          </View>
        ) : null}
      </Pressable>
    </View>
  );

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={handleClose}
    >
      {keyboardAvoiding ? (
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          style={styles.flex}
        >
          {sheetContent}
        </KeyboardAvoidingView>
      ) : (
        sheetContent
      )}
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  backdrop: {
    flex: 1,
    justifyContent: "flex-end",
  },
  dismissArea: {
    flex: 1,
  },
  sheet: {
    alignSelf: "center",
    borderTopLeftRadius: BorderRadius.xl,
    borderTopRightRadius: BorderRadius.xl,
    maxHeight: "88%",
    maxWidth: MaxContentWidth,
    width: "100%",
  },
  handleRow: {
    alignItems: "center",
    paddingBottom: Spacing.xs,
    paddingTop: Spacing.sm,
  },
  handle: {
    borderRadius: BorderRadius.full,
    height: 4,
    width: 36,
  },
  header: {
    alignItems: "center",
    borderBottomWidth: 1,
    flexDirection: "row",
    gap: Spacing.sm,
    minHeight: 52,
    paddingHorizontal: Spacing.gutter,
    paddingVertical: Spacing.xs,
  },
  sideSlot: {
    minWidth: TouchTarget.minSize,
    justifyContent: "center",
  },
  sideSlotRight: {
    alignItems: "flex-end",
  },
  titleWrap: {
    flex: 1,
    minWidth: 0,
  },
  titleCentered: {
    alignItems: "center",
  },
  title: {
    ...Typography.sectionTitle,
  },
  subtitle: {
    ...Typography.caption,
    marginTop: 2,
  },
  closeButton: {
    alignItems: "center",
    justifyContent: "center",
    marginRight: -Spacing.xs,
    minHeight: TouchTarget.minSize,
    minWidth: TouchTarget.minSize,
  },
  bodyScroll: {
    flexGrow: 0,
  },
  bodyContent: {
    paddingHorizontal: Spacing.gutter,
    paddingVertical: Spacing.md,
  },
  footer: {
    borderTopWidth: 1,
    gap: Spacing.xs,
    paddingHorizontal: Spacing.gutter,
    paddingTop: Spacing.sm,
  },
});
