import React from "react";
import { Image, StyleSheet, Text, View } from "react-native";
import { useTheme } from "@/hooks/use-theme";

type AvatarProps = { name?: string; uri?: string | null; size?: number };

export function Avatar({ name = "Member", uri, size = 44 }: AvatarProps) {
  const colors = useTheme();
  const initials =
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0] ?? "")
      .join("")
      .toUpperCase() || "?";
  return (
    <View
      accessibilityRole="image"
      accessibilityLabel={`${name} profile photo`}
      style={[
        styles.frame,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: colors.primaryContainer,
          borderColor: colors.surface,
        },
      ]}
    >
      {uri ? (
        <Image
          source={{ uri }}
          style={{ width: size, height: size, borderRadius: size / 2 }}
        />
      ) : (
        <Text
          style={[
            styles.initials,
            { color: colors.onPrimary, fontSize: size * 0.33 },
          ]}
        >
          {initials}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    alignItems: "center",
    borderWidth: 2,
    justifyContent: "center",
    overflow: "hidden",
  },
  initials: { fontWeight: "700" },
});
