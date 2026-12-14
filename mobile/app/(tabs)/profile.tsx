import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { ScreenContainer } from "../../src/components/ScreenContainer";
import { Card } from "../../src/components/Card";
import { Badge } from "../../src/components/Badge";
import { Button } from "../../src/components/Button";
import {
  getStudentProfile,
  updateStudentProfile,
  type StudentProfile,
} from "../../src/api/studentApi";
import { useAuth } from "../../src/context/AuthContext";
import { useI18n } from "../../src/i18n/I18nContext";
import { useTheme } from "../../src/theme/ThemeContext";
import { RADIUS, SPACING } from "../../src/theme/tokens";

export default function ProfileTabScreen() {
  const router = useRouter();
  const { user, logout } = useAuth();
  const { tx, locale, toggleLocale } = useI18n();
  const { theme, mode, toggleTheme } = useTheme();

  const [profile, setProfile] = useState<StudentProfile | null>(null);
  const [fullName, setFullName] = useState("");
  const [headline, setHeadline] = useState("");
  const [location, setLocation] = useState("");
  const [careerGoal, setCareerGoal] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");

  const loadProfile = useCallback(async () => {
    try {
      const data = await getStudentProfile();
      setProfile(data);
      setFullName(data.fullName ?? "");
      setHeadline(data.headline ?? "");
      setLocation(data.location ?? "");
      setCareerGoal(data.careerGoal ?? "");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadProfile();
  }, [loadProfile]);

  async function handleSave() {
    if (!profile) return;
    setSaving(true);
    setStatusMsg("");
    try {
      const updated = await updateStudentProfile({
        expectedVersion: profile.version,
        fullName: fullName.trim() || profile.fullName,
        headline: headline.trim() || null,
        location: location.trim() || null,
        careerGoal: careerGoal.trim() || null,
      });
      setProfile(updated);
      setStatusMsg(tx("Profile saved!", "Đã lưu hồ sơ thành công!"));
    } catch (err: unknown) {
      setStatusMsg(
        err instanceof Error
          ? err.message
          : tx("Failed to save profile.", "Không thể lưu hồ sơ."),
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleSignOut() {
    await logout();
    router.replace("/(auth)/login");
  }

  if (loading) {
    return (
      <ScreenContainer style={styles.center}>
        <ActivityIndicator size="large" color={theme.accent} />
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer>
      <ScrollView contentContainerStyle={styles.scroll}>
        <Card>
          <Text style={{ color: theme.ink, fontSize: 20, fontWeight: "800" }}>
            {profile?.fullName || user?.email}
          </Text>
          <Text style={{ color: theme.muted, fontSize: 13 }}>{user?.email}</Text>
          <View style={styles.rowGap}>
            <Button
              label={tx("Manage CVs & AI", "Quản lý CV & AI")}
              compact
              onPress={() => router.push("/cvs")}
            />
            <Button
              label={tx("Compare Jobs", "So sánh việc làm")}
              variant="ai"
              compact
              onPress={() => router.push("/compare")}
            />
          </View>
        </Card>

        <Card>
          <Text style={{ color: theme.ink, fontSize: 16, fontWeight: "800" }}>
            {tx("Career Profile", "Hồ sơ nghề nghiệp")}
          </Text>

          <Text style={[styles.label, { color: theme.muted }]}>
            {tx("Full name", "Họ và tên")}
          </Text>
          <TextInput
            value={fullName}
            onChangeText={setFullName}
            style={[styles.input, { color: theme.ink, borderColor: theme.border, backgroundColor: theme.bg }]}
          />

          <Text style={[styles.label, { color: theme.muted }]}>
            {tx("Headline", "Tiêu đề giới thiệu")}
          </Text>
          <TextInput
            value={headline}
            onChangeText={setHeadline}
            placeholder={tx("e.g. Final-year CS student", "VD: Sinh viên năm cuối CNTT")}
            placeholderTextColor={theme.muted}
            style={[styles.input, { color: theme.ink, borderColor: theme.border, backgroundColor: theme.bg }]}
          />

          <Text style={[styles.label, { color: theme.muted }]}>
            {tx("Location", "Địa điểm")}
          </Text>
          <TextInput
            value={location}
            onChangeText={setLocation}
            placeholder="Da Nang / Ho Chi Minh City"
            placeholderTextColor={theme.muted}
            style={[styles.input, { color: theme.ink, borderColor: theme.border, backgroundColor: theme.bg }]}
          />

          <Text style={[styles.label, { color: theme.muted }]}>
            {tx("Career goal (used by AI Comparison)", "Mục tiêu nghề nghiệp (AI dùng để so sánh)")}
          </Text>
          <TextInput
            value={careerGoal}
            onChangeText={setCareerGoal}
            multiline
            numberOfLines={3}
            placeholder={tx(
              "Describe your target role and growth path…",
              "Mô tả vị trí mong muốn và định hướng phát triển…",
            )}
            placeholderTextColor={theme.muted}
            style={[
              styles.input,
              styles.multiline,
              { color: theme.ink, borderColor: theme.border, backgroundColor: theme.bg },
            ]}
          />

          {statusMsg ? (
            <Text style={{ color: theme.accent, fontWeight: "700", fontSize: 13 }}>
              {statusMsg}
            </Text>
          ) : null}

          <Button
            label={tx("Save changes", "Lưu thay đổi")}
            loading={saving}
            onPress={() => void handleSave()}
          />
        </Card>

        <Card>
          <Text style={{ color: theme.ink, fontSize: 16, fontWeight: "800" }}>
            {tx("Confirmed Skills", "Kỹ năng đã xác nhận")} ({profile?.skills.length ?? 0})
          </Text>
          <View style={styles.pills}>
            {profile?.skills.length ? (
              profile.skills.map((s) => (
                <Badge key={s.skillId} label={s.name} tone="accent" />
              ))
            ) : (
              <Text style={{ color: theme.muted, fontSize: 13 }}>
                {tx("No skills added yet.", "Chưa có kỹ năng nào.")}
              </Text>
            )}
          </View>
        </Card>

        <Card>
          <Text style={{ color: theme.ink, fontSize: 16, fontWeight: "800" }}>
            {tx("Preferences", "Cài đặt hiển thị")}
          </Text>
          <View style={styles.rowGap}>
            <Button
              label={`${tx("Language", "Ngôn ngữ")}: ${locale.toUpperCase()}`}
              variant="secondary"
              compact
              onPress={toggleLocale}
            />
            <Button
              label={`${tx("Theme", "Giao diện")}: ${mode === "dark" ? "Dark" : "Light"}`}
              variant="secondary"
              compact
              onPress={toggleTheme}
            />
          </View>
          <Button
            label={tx("Sign out", "Đăng xuất")}
            variant="danger"
            onPress={() => void handleSignOut()}
          />
        </Card>
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: "center", justifyContent: "center" },
  scroll: { padding: SPACING.md, gap: SPACING.md, paddingBottom: SPACING.xl },
  rowGap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  label: { fontSize: 12, fontWeight: "700" },
  input: {
    borderWidth: 1,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
  },
  multiline: { minHeight: 76, textAlignVertical: "top" },
  pills: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
});
