import React from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  type ViewStyle,
} from "react-native";
import { RADIUS, SPACING } from "../theme/tokens";
import { useTheme } from "../theme/ThemeContext";

export type ButtonVariant = "primary" | "secondary" | "ai" | "danger";

export function Button({
  label,
  onPress,
  variant = "primary",
  disabled = false,
  loading = false,
  compact = false,
  style,
}: {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  disabled?: boolean;
  loading?: boolean;
  compact?: boolean;
  style?: ViewStyle;
}) {
  const { theme } = useTheme();

  const palette = {
    primary: { bg: theme.accent, border: theme.accent, text: theme.white },
    secondary: { bg: theme.surface, border: theme.border, text: theme.ink },
    ai: { bg: theme.ai, border: theme.ai, text: theme.white },
    danger: { bg: theme.dangerSoft, border: theme.danger, text: theme.danger },
  }[variant];

  const isDisabled = disabled || loading;

  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      style={({ pressed }) => [
        styles.base,
        compact ? styles.compact : styles.regular,
        {
          backgroundColor: palette.bg,
          borderColor: palette.border,
          opacity: isDisabled ? 0.5 : pressed ? 0.85 : 1,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={palette.text} />
      ) : (
        <Text
          numberOfLines={1}
          style={[
            styles.label,
            compact ? styles.compactLabel : styles.regularLabel,
            { color: palette.text },
          ]}
        >
          {label}
        </Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    borderWidth: 1,
    borderRadius: RADIUS.md,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
  },
  regular: {
    paddingVertical: 12,
    paddingHorizontal: SPACING.md,
    minHeight: 46,
  },
  compact: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    minHeight: 36,
  },
  label: {
    fontWeight: "700",
  },
  regularLabel: {
    fontSize: 15,
  },
  compactLabel: {
    fontSize: 13,
  },
});
