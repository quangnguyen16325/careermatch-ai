import React, { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput } from "react-native";
import { useRouter } from "expo-router";
import { ScreenContainer } from "../../src/components/ScreenContainer";
import { Card } from "../../src/components/Card";
import { Button } from "../../src/components/Button";
import { forgotPassword } from "../../src/api/authApi";
import { useI18n } from "../../src/i18n/I18nContext";
import { useTheme } from "../../src/theme/ThemeContext";
import { RADIUS, SPACING } from "../../src/theme/tokens";

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const { tx } = useI18n();
  const { theme } = useTheme();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function handleSubmit() {
    if (!email.trim()) return;
    setLoading(true);
    setError("");
    setMessage("");
    try {
      const res = await forgotPassword(email.trim());
      setMessage(
        res.message ||
          tx(
            "If eligible, password reset instructions were sent to your email.",
            "Nếu email hợp lệ, hướng dẫn đặt lại mật khẩu đã được gửi.",
          ),
      );
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : tx("Unable to send reset request.", "Không thể gửi yêu cầu lúc này."),
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <ScreenContainer>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <Text style={[styles.heading, { color: theme.ink }]}>
          {tx("Reset Password", "Khôi phục mật khẩu")}
        </Text>
        <Card>
          <Text style={[styles.label, { color: theme.ink }]}>Email</Text>
          <TextInput
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
            placeholder="student@example.com"
            placeholderTextColor={theme.muted}
            style={[
              styles.input,
              { color: theme.ink, borderColor: theme.border, backgroundColor: theme.bg },
            ]}
          />
          {error ? <Text style={{ color: theme.danger, fontSize: 13 }}>{error}</Text> : null}
          {message ? (
            <Text style={{ color: theme.success, fontSize: 13, fontWeight: "600" }}>
              {message}
            </Text>
          ) : null}
          <Button
            label={tx("Send reset link", "Gửi liên kết đặt lại")}
            onPress={() => void handleSubmit()}
            loading={loading}
          />
          <Pressable onPress={() => router.back()}>
            <Text style={[styles.backLink, { color: theme.accent }]}>
              {tx("Back to Sign in", "Quay lại đăng nhập")}
            </Text>
          </Pressable>
        </Card>
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flexGrow: 1,
    padding: SPACING.lg,
    justifyContent: "center",
    gap: SPACING.md,
  },
  heading: { fontSize: 26, fontWeight: "800" },
  label: { fontSize: 13, fontWeight: "700" },
  input: {
    borderWidth: 1,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 15,
  },
  backLink: {
    textAlign: "center",
    fontSize: 14,
    fontWeight: "700",
    paddingTop: 6,
  },
});
