import React, { useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
} from "react-native";
import { useRouter } from "expo-router";
import { ScreenContainer } from "../../src/components/ScreenContainer";
import { Card } from "../../src/components/Card";
import { Button } from "../../src/components/Button";
import { registerStudent } from "../../src/api/authApi";
import { useI18n } from "../../src/i18n/I18nContext";
import { useTheme } from "../../src/theme/ThemeContext";
import { RADIUS, SPACING } from "../../src/theme/tokens";

export default function RegisterScreen() {
  const router = useRouter();
  const { tx } = useI18n();
  const { theme } = useTheme();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function handleRegister() {
    if (!fullName.trim() || !email.trim() || password.length < 12) {
      setError(
        tx(
          "Please provide full name, valid email, and password (min 12 chars).",
          "Vui lòng nhập họ tên, email hợp lệ và mật khẩu (tối thiểu 12 ký tự).",
        ),
      );
      return;
    }
    setSubmitting(true);
    setError("");
    setSuccess("");
    try {
      await registerStudent({
        fullName: fullName.trim(),
        email: email.trim(),
        password,
      });
      setSuccess(
        tx(
          "Account created! Check your email to verify before signing in.",
          "Đăng ký thành công! Hãy kiểm tra email để xác thực tài khoản trước khi đăng nhập.",
        ),
      );
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : tx("Registration failed.", "Đăng ký thất bại."),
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
          <Text style={[styles.heading, { color: theme.ink }]}>
            {tx("Create Student Account", "Tạo tài khoản Sinh viên")}
          </Text>

          <Card>
            <Text style={[styles.label, { color: theme.ink }]}>
              {tx("Full name", "Họ và tên")}
            </Text>
            <TextInput
              value={fullName}
              onChangeText={setFullName}
              placeholder="Nguyen Van A"
              placeholderTextColor={theme.muted}
              style={[
                styles.input,
                { color: theme.ink, borderColor: theme.border, backgroundColor: theme.bg },
              ]}
            />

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
              {tx("Password (12+ chars)", "Mật khẩu (từ 12 ký tự)")}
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

            {error ? <Text style={{ color: theme.danger, fontSize: 13 }}>{error}</Text> : null}
            {success ? (
              <Text style={{ color: theme.success, fontSize: 13, fontWeight: "600" }}>
                {success}
              </Text>
            ) : null}

            <Button
              label={tx("Register", "Đăng ký")}
              onPress={() => void handleRegister()}
              loading={submitting}
            />

            <Pressable onPress={() => router.back()}>
              <Text style={[styles.backLink, { color: theme.accent }]}>
                {tx("Back to Sign in", "Quay lại đăng nhập")}
              </Text>
            </Pressable>
          </Card>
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
  heading: {
    fontSize: 26,
    fontWeight: "800",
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
  backLink: {
    textAlign: "center",
    fontSize: 14,
    fontWeight: "700",
    paddingTop: 6,
  },
});
