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
import * as ImagePicker from "expo-image-picker";
import { ScreenContainer } from "../../src/components/ScreenContainer";
import { Card } from "../../src/components/Card";
import { Badge } from "../../src/components/Badge";
import { Button } from "../../src/components/Button";
import {
  deleteStudentMedia,
  getStudentProfile,
  updateStudentProfile,
  uploadStudentMedia,
  type EducationItem,
  type ExperienceItem,
  type ProjectItem,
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
  const [biography, setBiography] = useState("");
  const [location, setLocation] = useState("");
  const [graduationYear, setGraduationYear] = useState("");
  const [careerGoal, setCareerGoal] = useState("");
  const [education, setEducation] = useState<EducationItem[]>([]);
  const [experience, setExperience] = useState<ExperienceItem[]>([]);
  const [projects, setProjects] = useState<ProjectItem[]>([]);

  // Quick-add form fields
  const [eduSchool, setEduSchool] = useState("");
  const [eduDegree, setEduDegree] = useState("");
  const [expTitle, setExpTitle] = useState("");
  const [expEmployer, setExpEmployer] = useState("");
  const [projName, setProjName] = useState("");
  const [projDesc, setProjDesc] = useState("");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [mediaBusy, setMediaBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");

  const applyProfile = useCallback((data: StudentProfile) => {
    setProfile(data);
    setFullName(data.fullName ?? "");
    setHeadline(data.headline ?? "");
    setBiography(data.biography ?? "");
    setLocation(data.location ?? "");
    setGraduationYear(data.graduationYear ? String(data.graduationYear) : "");
    setCareerGoal(data.careerGoal ?? "");
    setEducation(Array.isArray(data.education) ? data.education : []);
    setExperience(Array.isArray(data.experience) ? data.experience : []);
    setProjects(Array.isArray(data.projects) ? data.projects : []);
  }, []);

  const loadProfile = useCallback(async () => {
    try {
      const data = await getStudentProfile();
      applyProfile(data);
    } finally {
      setLoading(false);
    }
  }, [applyProfile]);

  useEffect(() => {
    void loadProfile();
  }, [loadProfile]);

  async function handleSave() {
    if (!profile) return;
    setSaving(true);
    setStatusMsg("");
    try {
      const parsedYear = graduationYear.trim()
        ? Number.parseInt(graduationYear.trim(), 10)
        : null;
      const updated = await updateStudentProfile({
        expectedVersion: profile.version,
        fullName: fullName.trim() || profile.fullName,
        headline: headline.trim() || null,
        biography: biography.trim() || null,
        location: location.trim() || null,
        graduationYear: Number.isFinite(parsedYear) ? parsedYear : null,
        careerGoal: careerGoal.trim() || null,
        education,
        experience,
        projects,
      });
      applyProfile(updated);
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

  async function handleUploadMedia(kind: "avatar" | "cover") {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      quality: 0.85,
    });
    if (result.canceled || !result.assets[0]) return;
    const asset = result.assets[0];
    setMediaBusy(true);
    setStatusMsg("");
    try {
      const updated = await uploadStudentMedia(kind, {
        uri: asset.uri,
        name: asset.fileName || `${kind}.jpg`,
        mimeType: asset.mimeType || "image/jpeg",
      });
      applyProfile(updated);
      setStatusMsg(
        kind === "avatar"
          ? tx("Avatar updated!", "Đã cập nhật ảnh đại diện!")
          : tx("Cover updated!", "Đã cập nhật ảnh bìa!"),
      );
    } catch (err: unknown) {
      setStatusMsg(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setMediaBusy(false);
    }
  }

  async function handleDeleteMedia(kind: "avatar" | "cover") {
    setMediaBusy(true);
    try {
      const updated = await deleteStudentMedia(kind);
      applyProfile(updated);
      setStatusMsg(tx("Photo removed.", "Đã gỡ ảnh."));
    } catch (err: unknown) {
      setStatusMsg(err instanceof Error ? err.message : "Remove failed.");
    } finally {
      setMediaBusy(false);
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
          <View style={styles.rowGap}>
            <Button
              label={tx("Upload Avatar", "Đổi ảnh đại diện")}
              variant="secondary"
              compact
              loading={mediaBusy}
              onPress={() => void handleUploadMedia("avatar")}
            />
            <Button
              label={tx("Upload Cover", "Đổi ảnh bìa")}
              variant="secondary"
              compact
              loading={mediaBusy}
              onPress={() => void handleUploadMedia("cover")}
            />
            {profile?.avatarUrl ? (
              <Button
                label={tx("Remove Avatar", "Xóa Avatar")}
                variant="danger"
                compact
                onPress={() => void handleDeleteMedia("avatar")}
              />
            ) : null}
          </View>
        </Card>

        <Card>
          <Text style={{ color: theme.ink, fontSize: 16, fontWeight: "800" }}>
            {tx("Basic Info & Career Goal", "Thông tin cơ bản & Mục tiêu")}
          </Text>

          <Text style={[styles.label, { color: theme.muted }]}>{tx("Full name", "Họ và tên")}</Text>
          <TextInput
            value={fullName}
            onChangeText={setFullName}
            style={[styles.input, { color: theme.ink, borderColor: theme.border, backgroundColor: theme.bg }]}
          />

          <Text style={[styles.label, { color: theme.muted }]}>{tx("Headline", "Tiêu đề giới thiệu")}</Text>
          <TextInput
            value={headline}
            onChangeText={setHeadline}
            placeholder={tx("e.g. Final-year CS student", "VD: Sinh viên năm cuối CNTT")}
            placeholderTextColor={theme.muted}
            style={[styles.input, { color: theme.ink, borderColor: theme.border, backgroundColor: theme.bg }]}
          />

          <Text style={[styles.label, { color: theme.muted }]}>{tx("Biography", "Giới thiệu bản thân")}</Text>
          <TextInput
            value={biography}
            onChangeText={setBiography}
            multiline
            numberOfLines={3}
            placeholder={tx("Short bio…", "Mô tả ngắn về bản thân…")}
            placeholderTextColor={theme.muted}
            style={[styles.input, styles.multiline, { color: theme.ink, borderColor: theme.border, backgroundColor: theme.bg }]}
          />

          <View style={styles.rowGap}>
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={[styles.label, { color: theme.muted }]}>{tx("Location", "Địa điểm")}</Text>
              <TextInput
                value={location}
                onChangeText={setLocation}
                placeholder="Da Nang"
                placeholderTextColor={theme.muted}
                style={[styles.input, { color: theme.ink, borderColor: theme.border, backgroundColor: theme.bg }]}
              />
            </View>
            <View style={{ width: 110, gap: 4 }}>
              <Text style={[styles.label, { color: theme.muted }]}>{tx("Grad Year", "Năm TN")}</Text>
              <TextInput
                value={graduationYear}
                onChangeText={setGraduationYear}
                keyboardType="number-pad"
                placeholder="2026"
                placeholderTextColor={theme.muted}
                style={[styles.input, { color: theme.ink, borderColor: theme.border, backgroundColor: theme.bg }]}
              />
            </View>
          </View>

          <Text style={[styles.label, { color: theme.muted }]}>
            {tx("Career goal", "Mục tiêu nghề nghiệp")}
          </Text>
          <TextInput
            value={careerGoal}
            onChangeText={setCareerGoal}
            multiline
            numberOfLines={3}
            placeholder={tx("Target role and career path…", "Vị trí mục tiêu và định hướng…")}
            placeholderTextColor={theme.muted}
            style={[styles.input, styles.multiline, { color: theme.ink, borderColor: theme.border, backgroundColor: theme.bg }]}
          />
        </Card>

        {/* Education / Experience / Projects */}
        <Card>
          <Text style={{ color: theme.ink, fontSize: 16, fontWeight: "800" }}>
            {tx("Education", "Học vấn")} ({education.length})
          </Text>
          {education.map((item, idx) => (
            <View key={idx} style={styles.entryRow}>
              <Text style={{ color: theme.ink, flex: 1, fontSize: 13 }}>
                🎓 {item.degree} — {item.institution}
              </Text>
              <Button
                label="✕"
                variant="danger"
                compact
                onPress={() => setEducation((prev) => prev.filter((_, i) => i !== idx))}
              />
            </View>
          ))}
          <TextInput
            value={eduSchool}
            onChangeText={setEduSchool}
            placeholder={tx("University / Institution", "Trường đại học")}
            placeholderTextColor={theme.muted}
            style={[styles.input, { color: theme.ink, borderColor: theme.border, backgroundColor: theme.bg }]}
          />
          <TextInput
            value={eduDegree}
            onChangeText={setEduDegree}
            placeholder={tx("Degree / Major", "Bằng cấp / Chuyên ngành")}
            placeholderTextColor={theme.muted}
            style={[styles.input, { color: theme.ink, borderColor: theme.border, backgroundColor: theme.bg }]}
          />
          <Button
            label={tx("+ Add Education", "+ Thêm Học vấn")}
            variant="secondary"
            compact
            onPress={() => {
              if (!eduSchool.trim() || !eduDegree.trim()) return;
              setEducation((prev) => [
                ...prev,
                { institution: eduSchool.trim(), degree: eduDegree.trim(), startDate: "2022-09" },
              ]);
              setEduSchool("");
              setEduDegree("");
            }}
          />
        </Card>

        <Card>
          <Text style={{ color: theme.ink, fontSize: 16, fontWeight: "800" }}>
            {tx("Experience", "Kinh nghiệm")} ({experience.length})
          </Text>
          {experience.map((item, idx) => (
            <View key={idx} style={styles.entryRow}>
              <Text style={{ color: theme.ink, flex: 1, fontSize: 13 }}>
                💼 {item.title} @ {item.employer}
              </Text>
              <Button
                label="✕"
                variant="danger"
                compact
                onPress={() => setExperience((prev) => prev.filter((_, i) => i !== idx))}
              />
            </View>
          ))}
          <TextInput
            value={expTitle}
            onChangeText={setExpTitle}
            placeholder={tx("Role / Title", "Vị trí / Chức danh")}
            placeholderTextColor={theme.muted}
            style={[styles.input, { color: theme.ink, borderColor: theme.border, backgroundColor: theme.bg }]}
          />
          <TextInput
            value={expEmployer}
            onChangeText={setExpEmployer}
            placeholder={tx("Company / Organization", "Công ty / Tổ chức")}
            placeholderTextColor={theme.muted}
            style={[styles.input, { color: theme.ink, borderColor: theme.border, backgroundColor: theme.bg }]}
          />
          <Button
            label={tx("+ Add Experience", "+ Thêm Kinh nghiệm")}
            variant="secondary"
            compact
            onPress={() => {
              if (!expTitle.trim() || !expEmployer.trim()) return;
              setExperience((prev) => [
                ...prev,
                { title: expTitle.trim(), employer: expEmployer.trim(), startDate: "2025-06" },
              ]);
              setExpTitle("");
              setExpEmployer("");
            }}
          />
        </Card>

        <Card>
          <Text style={{ color: theme.ink, fontSize: 16, fontWeight: "800" }}>
            {tx("Projects", "Dự án")} ({projects.length})
          </Text>
          {projects.map((item, idx) => (
            <View key={idx} style={styles.entryRow}>
              <Text style={{ color: theme.ink, flex: 1, fontSize: 13 }}>
                🚀 {item.name}{item.description ? `: ${item.description}` : ""}
              </Text>
              <Button
                label="✕"
                variant="danger"
                compact
                onPress={() => setProjects((prev) => prev.filter((_, i) => i !== idx))}
              />
            </View>
          ))}
          <TextInput
            value={projName}
            onChangeText={setProjName}
            placeholder={tx("Project name", "Tên dự án")}
            placeholderTextColor={theme.muted}
            style={[styles.input, { color: theme.ink, borderColor: theme.border, backgroundColor: theme.bg }]}
          />
          <TextInput
            value={projDesc}
            onChangeText={setProjDesc}
            placeholder={tx("Short description", "Mô tả ngắn")}
            placeholderTextColor={theme.muted}
            style={[styles.input, { color: theme.ink, borderColor: theme.border, backgroundColor: theme.bg }]}
          />
          <Button
            label={tx("+ Add Project", "+ Thêm Dự án")}
            variant="secondary"
            compact
            onPress={() => {
              if (!projName.trim()) return;
              setProjects((prev) => [
                ...prev,
                { name: projName.trim(), description: projDesc.trim() || null },
              ]);
              setProjName("");
              setProjDesc("");
            }}
          />
        </Card>

        {statusMsg ? (
          <Text style={{ color: theme.accent, fontWeight: "700", fontSize: 13 }}>
            {statusMsg}
          </Text>
        ) : null}

        <Button
          label={tx("Save Full Profile", "Lưu toàn bộ hồ sơ")}
          loading={saving}
          onPress={() => void handleSave()}
        />

        <Card>
          <View style={styles.rowBetween}>
            <Text style={{ color: theme.ink, fontSize: 16, fontWeight: "800" }}>
              {tx("Confirmed Skills", "Kỹ năng đã xác nhận")} ({profile?.skills.length ?? 0})
            </Text>
            <Button
              label={tx("Edit Skills", "Chỉnh sửa")}
              compact
              onPress={() => router.push("/skills")}
            />
          </View>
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
  rowBetween: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  entryRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  label: { fontSize: 12, fontWeight: "700" },
  input: {
    borderWidth: 1,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
  },
  multiline: { minHeight: 70, textAlignVertical: "top" },
  pills: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
});
