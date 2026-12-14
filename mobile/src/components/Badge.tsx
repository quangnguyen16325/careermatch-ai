import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { RADIUS } from "../theme/tokens";
import { useTheme } from "../theme/ThemeContext";

export type BadgeTone = "neutral" | "accent" | "ai" | "success" | "warning" | "danger";

export function Badge({
  label,
  tone = "neutral",
}: {
  label: string;
  tone?: BadgeTone;
}) {
  const { theme } = useTheme();
  const colors = {
    neutral: { bg: theme.surfaceElevated, text: theme.muted },
    accent: { bg: theme.accentSoft, text: theme.accent },
    ai: { bg: theme.aiSoft, text: theme.ai },
    success: { bg: theme.successSoft, text: theme.success },
    warning: { bg: theme.warningSoft, text: theme.warning },
    danger: { bg: theme.dangerSoft, text: theme.danger },
  }[tone];

  return (
    <View style={[styles.pill, { backgroundColor: colors.bg }]}>
      <Text style={[styles.text, { color: colors.text }]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    borderRadius: RADIUS.full,
    paddingHorizontal: 10,
    paddingVertical: 4,
    alignSelf: "flex-start",
  },
  text: {
    fontSize: 12,
    fontWeight: "700",
  },
});
