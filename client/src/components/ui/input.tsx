/**
 * @file input.tsx
 * @description Standardized form text input with label, sublabel hint, leading icon,
 * secure password visibility toggle, and validation error messages.
 */

import React, { useState } from "react";
import {
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  TouchableOpacity,
  View,
} from "react-native";
import {
  BorderRadius,
  Spacing,
  TouchTarget,
  Typography,
} from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { Icon } from "./icon";

export interface InputProps extends TextInputProps {
  label?: string;
  subLabel?: string;
  subLabelColor?: string;
  leftIcon?: string;
  error?: string;
  isPassword?: boolean;
}

/**
 * Standardized single-line form field enforcing 16px input typography (to prevent
 * mobile Safari zoom on focus) and a 44x44px password toggle target.
 */
export function Input({
  label,
  subLabel,
  subLabelColor,
  leftIcon,
  error,
  isPassword = false,
  style,
  ...rest
}: InputProps) {
  const colors = useTheme();
  const [showPassword, setShowPassword] = useState(!isPassword);
  const [isFocused, setIsFocused] = useState(false);

  return (
    <View style={styles.container}>
      {(label || subLabel) && (
        <View style={styles.labelRow}>
          {label ? (
            <Text style={[styles.label, { color: colors.onSurface }]}>
              {label}
            </Text>
          ) : null}
          {subLabel ? (
            <Text
              style={[
                styles.subLabel,
                { color: subLabelColor || colors.outline },
              ]}
            >
              {subLabel}
            </Text>
          ) : null}
        </View>
      )}

      <View
        style={[
          styles.inputContainer,
          {
            backgroundColor: colors.surfaceSecondary,
            borderColor: error
              ? colors.error
              : isFocused
                ? colors.primaryContainer
                : colors.border,
            borderWidth: isFocused || error ? 1.5 : 1,
          },
        ]}
      >
        {leftIcon ? (
          <Icon
            name={leftIcon}
            size={18}
            color={colors.outline}
            style={styles.leftIcon}
          />
        ) : null}

        <TextInput
          accessibilityLabel={label || rest.accessibilityLabel || rest.placeholder}
          accessibilityHint={error || undefined}
          placeholderTextColor={colors.outline}
          secureTextEntry={isPassword && !showPassword}
          onFocus={(event) => {
            setIsFocused(true);
            rest.onFocus?.(event);
          }}
          onBlur={(event) => {
            setIsFocused(false);
            rest.onBlur?.(event);
          }}
          style={[
            styles.textInput,
            { color: colors.onSurface },
            style,
          ]}
          {...rest}
        />

        {isPassword ? (
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={
              showPassword ? "Hide password" : "Show password"
            }
            onPress={() => setShowPassword((prev) => !prev)}
            style={styles.rightAction}
          >
            <Icon
              name={showPassword ? "visibility_off" : "visibility"}
              size={18}
              color={colors.outline}
            />
          </TouchableOpacity>
        ) : null}
      </View>

      {error ? (
        <Text style={[styles.errorText, { color: colors.error }]}>{error}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: Spacing.sm,
    width: "100%",
  },
  labelRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: Spacing.xs,
    justifyContent: "space-between",
    marginBottom: Spacing.xs,
  },
  label: {
    fontSize: 13,
    fontWeight: "700",
  },
  subLabel: {
    fontSize: 12,
    fontWeight: "500",
  },
  inputContainer: {
    alignItems: "center",
    borderRadius: BorderRadius.sm,
    flexDirection: "row",
    minHeight: TouchTarget.controlHeight,
    paddingLeft: Spacing.md,
    paddingRight: Spacing.xs,
  },
  leftIcon: {
    marginRight: Spacing.sm,
  },
  textInput: {
    flex: 1,
    fontSize: Typography.input.fontSize,
    minWidth: 0,
    paddingRight: Spacing.sm,
    paddingVertical: Spacing.sm,
  },
  rightAction: {
    alignItems: "center",
    justifyContent: "center",
    minHeight: TouchTarget.minSize,
    minWidth: TouchTarget.minSize,
  },
  errorText: {
    fontSize: 12,
    fontWeight: "500",
    marginTop: Spacing.xs,
  },
});
