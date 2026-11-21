/**
 * @file textarea.tsx
 * @description Standardized multiline textarea with live character counter, label, helper text, and error states.
 */

import React, { useState } from "react";
import { StyleSheet, Text, TextInput, TextInputProps, View } from "react-native";
import { BorderRadius, Spacing, Typography } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";

export interface TextareaProps extends TextInputProps {
  label?: string;
  subLabel?: string;
  helperText?: string;
  maxLength?: number;
  rows?: number;
  error?: string;
}

/**
 * Standardized multiline form field with 16px input text (preventing iOS focus zoom)
 * and a live character counter.
 */
export function Textarea({
  label,
  subLabel,
  helperText,
  maxLength,
  rows = 3,
  value,
  error,
  style,
  ...rest
}: TextareaProps) {
  const colors = useTheme();
  const [isFocused, setIsFocused] = useState(false);

  const currentLength = (value ? String(value) : "").length;
  const isOverLimit = maxLength !== undefined && currentLength > maxLength;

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
            <Text style={[styles.subLabel, { color: colors.outline }]}>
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
            borderColor:
              error || isOverLimit
                ? colors.error
                : isFocused
                  ? colors.primaryContainer
                  : colors.border,
            borderWidth: isFocused || error || isOverLimit ? 1.5 : 1,
            minHeight: rows * 24 + Spacing.lg,
          },
        ]}
      >
        <TextInput
          multiline
          accessibilityLabel={label || rest.accessibilityLabel || rest.placeholder}
          accessibilityHint={
            error || (isOverLimit ? "Character limit exceeded" : undefined)
          }
          textAlignVertical="top"
          value={value}
          maxLength={maxLength ? maxLength + 20 : undefined}
          placeholderTextColor={colors.outline}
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
            {
              color: colors.onSurface,
              minHeight: rows * 22,
            },
            style,
          ]}
          {...rest}
        />
      </View>

      {(helperText || maxLength !== undefined) ? (
        <View style={styles.bottomRow}>
          {helperText ? (
            <Text style={[styles.helperText, { color: colors.onSurfaceVariant }]}>
              {helperText}
            </Text>
          ) : (
            <View />
          )}
          {maxLength !== undefined ? (
            <Text
              style={[
                styles.counterText,
                { color: isOverLimit ? colors.error : colors.outline },
              ]}
            >
              {currentLength}/{maxLength}
            </Text>
          ) : null}
        </View>
      ) : null}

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
    fontWeight: "400",
  },
  inputContainer: {
    borderRadius: BorderRadius.sm,
    padding: Spacing.md,
  },
  textInput: {
    ...Typography.input,
    padding: 0,
  },
  bottomRow: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: Spacing.xs,
  },
  helperText: {
    flex: 1,
    fontSize: 12,
    marginRight: Spacing.sm,
  },
  counterText: {
    fontSize: 12,
    fontVariant: ["tabular-nums"],
    fontWeight: "500",
  },
  errorText: {
    fontSize: 12,
    fontWeight: "500",
    marginTop: Spacing.xs,
  },
});
