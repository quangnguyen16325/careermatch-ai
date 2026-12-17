import React, { useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Link, useRouter } from "expo-router";
import { ScreenContainer } from "../../src/components/ScreenContainer";
import { Card } from "../../src/components/Card";
import { Button } from "../../src/components/Button";
import { Badge } from "../../src/components/Badge";
import { useAuth } from "../../src/context/AuthContext";
import { useI18n } from "../../src/i18n/I18nContext";
import { useTheme } from "../../src/theme/ThemeContext";
import { RADIUS, SPACING } from "../../src/theme/tokens";
import { getApiBaseUrl } from "../../src/config/env";

export default function LoginScreen() {
  const router = useRouter();
  const { login } = useAuth();
  const { tx, toggleLocale, locale } = useI18n();
  const { theme, toggleTheme, mode } = useTheme();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit() {
    if (!email.trim() || password.length < 12) {
      setError(
        tx(
          "Enter a valid email and password (at least 12 characters).",
          "Nhập email hợp lệ và mật khẩu (tối thiểu 12 ký tự).",
        ),
      );
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      await login(email.trim(), password);
      router.replace("/(tabs)/jobs");
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : tx("Sign in failed. Please try again.", "Đăng nhập thất bại. Vui lòng thử lại."),
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <ScreenContainer>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <View style={styles.topRow}>
            <Badge label="CareerMatch AI · Student" tone="accent" />
            <View style={styles.topActions}>
              <Pressable onPress={toggleLocale} style={styles.chip}>
                <Text style={[styles.chipText, { color: theme.ink }]}>
                  {locale.toUpperCase()}
                </Text>
              </Pressable>
              <Pressable onPress={toggleTheme} style={styles.chip}>
                <Text style={[styles.chipText, { color: theme.ink }]}>
                  {mode === "dark" ? "☀️" : "🌙"}
                </Text>
              </Pressable>
            </View>
          </View>

          <Text style={[styles.heading, { color: theme.ink }]}>
            {tx("Welcome back", "Chào mừng trở lại")}
          </Text>
          <Text style={[styles.sub, { color: theme.muted }]}>
            {tx(
              "Sign in with your Student account to explore AI job matches, compare roles, and track applications.",
              "Đăng nhập bằng tài khoản Sinh viên để khám phá gợi ý việc làm AI, so sánh công việc và theo dõi đơn ứng tuyển.",
            )}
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

            <Text style={[styles.label, { color: theme.ink }]}>
              {tx("Password", "Mật khẩu")}
            </Text>
            <TextInput
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              placeholder="••••••••••••"
              placeholderTextColor={theme.muted}
              style={[
                styles.input,
                { color: theme.ink, borderColor: theme.border, backgroundColor: theme.bg },
              ]}
            />

            {error ? (
              <Text style={[styles.error, { color: theme.danger }]}>{error}</Text>
            ) : null}

            <Button
              label={tx("Sign in", "Đăng nhập")}
              onPress={() => void handleSubmit()}
              loading={submitting}
            />

            <View style={styles.linksRow}>
              <Link href="/(auth)/forgot-password" asChild>
                <Pressable>
                  <Text style={[styles.link, { color: theme.accent }]}>
                    {tx("Forgot password?", "Quên mật khẩu?")}
                  </Text>
                </Pressable>
              </Link>
              <Link href="/(auth)/register" asChild>
                <Pressable>
                  <Text style={[styles.link, { color: theme.accent }]}>
                    {tx("Create account", "Tạo tài khoản")}
                  </Text>
                </Pressable>
              </Link>
            </View>
            <Link href="/(auth)/resend-verification" asChild>
              <Pressable>
                <Text style={[styles.link, { color: theme.muted, textAlign: "center" }]}>
                  {tx("Resend verification email", "Gửi lại email xác thực")}
                </Text>
              </Pressable>
            </Link>
          </Card>

          <Text style={[styles.apiHint, { color: theme.muted }]}>
            API: {getApiBaseUrl()}
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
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
  topRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  topActions: {
    flexDirection: "row",
    gap: SPACING.xs,
  },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  chipText: {
    fontWeight: "700",
    fontSize: 13,
  },
  heading: {
    fontSize: 28,
    fontWeight: "800",
  },
  sub: {
    fontSize: 14,
    lineHeight: 20,
  },
  label: {
    fontSize: 13,
    fontWeight: "700",
  },
  input: {
    borderWidth: 1,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 15,
  },
  error: {
    fontSize: 13,
    fontWeight: "600",
  },
  linksRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingTop: 4,
  },
  link: {
    fontSize: 13,
    fontWeight: "700",
  },
  apiHint: {
    fontSize: 11,
    textAlign: "center",
  },
});
