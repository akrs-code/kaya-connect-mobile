import React from "react";
import {
  StyleProp,
  StyleSheet,
  TextInput,
  TextInputProps,
  TouchableOpacity,
  View,
  ViewStyle,
} from "react-native";
import { BorderRadius, Spacing } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { Icon } from "./icon";

type SearchBarProps = {
  value: string;
  onChangeText: (value: string) => void;
  placeholder: string;
  onClear?: () => void;
  clearAccessibilityLabel?: string;
  containerStyle?: StyleProp<ViewStyle>;
  inputRef?: React.Ref<React.ComponentRef<typeof TextInput>>;
} & Pick<
  TextInputProps,
  "accessibilityLabel" | "onSubmitEditing" | "returnKeyType"
>;

/** A consistent 50px search field used across the app. */
export function SearchBar({
  value,
  onChangeText,
  placeholder,
  onClear,
  clearAccessibilityLabel = "Clear search",
  containerStyle,
  inputRef,
  accessibilityLabel,
  onSubmitEditing,
  returnKeyType = "search",
}: SearchBarProps) {
  const colors = useTheme();
  const clear = onClear ?? (() => onChangeText(""));

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: colors.surfaceSecondary,
          borderColor: colors.border,
        },
        containerStyle,
      ]}
    >
      <Icon name="search" size={18} color={colors.outline} />
      <TextInput
        ref={inputRef}
        accessibilityLabel={accessibilityLabel}
        style={[styles.input, { color: colors.onSurface }]}
        placeholder={placeholder}
        placeholderTextColor={colors.outline}
        value={value}
        onChangeText={onChangeText}
        onSubmitEditing={onSubmitEditing}
        returnKeyType={returnKeyType}
      />
      {value ? (
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={clearAccessibilityLabel}
          onPress={clear}
          style={styles.clearButton}
        >
          <Icon name="close" size={16} color={colors.outline} />
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: "center",
    borderRadius: BorderRadius.sm,
    borderWidth: 1,
    flexDirection: "row",
    gap: Spacing.xs,
    height: 50,
    paddingHorizontal: Spacing.sm,
  },
  input: { flex: 1, fontSize: 16, padding: 0 },
  clearButton: {
    alignItems: "center",
    justifyContent: "center",
    minHeight: 44,
    minWidth: 44,
  },
});
