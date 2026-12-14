import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { ScreenContainer } from "../src/components/ScreenContainer";
import { Card } from "../src/components/Card";
import { Badge } from "../src/components/Badge";
import { Button } from "../src/components/Button";
import {
  getStudentProfile,
  replaceStudentSkills,
  searchCatalogSkills,
  type CatalogSkill,
  type StudentProfile,
} from "../src/api/studentApi";
import { useI18n } from "../src/i18n/I18nContext";
import { useTheme } from "../src/theme/ThemeContext";
import { RADIUS, SPACING } from "../src/theme/tokens";

interface SelectedSkill {
  skillId: string;
  name: string;
  level: number | null;
}

export default function SkillEditorScreen() {
  const { tx } = useI18n();
  const { theme } = useTheme();

  const [profile, setProfile] = useState<StudentProfile | null>(null);
  const [selected, setSelected] = useState<SelectedSkill[]>([]);
  const [search, setSearch] = useState("");
  const [catalog, setCatalog] = useState<CatalogSkill[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  const loadInitial = useCallback(async () => {
    try {
      const [prof, skillsRes] = await Promise.all([
        getStudentProfile(),
        searchCatalogSkills("", 40),
      ]);
      setProfile(prof);
      setSelected(
        prof.skills.map((s) => ({
          skillId: s.skillId,
          name: s.name,
          level: s.level ?? null,
        })),
      );
      setCatalog(Array.isArray(skillsRes) ? skillsRes : skillsRes.data ?? []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadInitial();
  }, [loadInitial]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void searchCatalogSkills(search, 30)
        .then((res) => setCatalog(Array.isArray(res) ? res : res.data ?? []))
        .catch(() => {});
    }, 250);
    return () => clearTimeout(timer);
  }, [search]);

  function toggleSkill(skill: CatalogSkill) {
    setSelected((prev) => {
      if (prev.some((item) => item.skillId === skill.id)) {
        return prev.filter((item) => item.skillId !== skill.id);
      }
      return [...prev, { skillId: skill.id, name: skill.name, level: 3 }];
    });
  }

  function cycleLevel(skillId: string) {
    setSelected((prev) =>
      prev.map((item) => {
        if (item.skillId !== skillId) return item;
        const nextLevel = item.level === null ? 1 : item.level >= 5 ? null : item.level + 1;
        return { ...item, level: nextLevel };
      }),
    );
  }

  async function handleSave() {
    if (!profile) return;
    setSaving(true);
    setMessage("");
    try {
      const updated = await replaceStudentSkills({
        expectedVersion: profile.version,
        skills: selected.map((s) => ({ skillId: s.skillId, level: s.level })),
      });
      setProfile(updated);
      setMessage(tx("Skills saved!", "Đã lưu danh sách kỹ năng!"));
    } catch (err: unknown) {
      setMessage(
        err instanceof Error
          ? err.message
          : tx("Failed to save skills.", "Không thể lưu kỹ năng."),
      );
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <ScreenContainer style={styles.center}>
        <ActivityIndicator size="large" color={theme.accent} />
      </ScreenContainer>
    );
  }

  const selectedIds = new Set(selected.map((s) => s.skillId));

  return (
    <ScreenContainer>
      <View style={styles.top}>
        <Card>
          <View style={styles.rowBetween}>
            <Text style={{ color: theme.ink, fontWeight: "800", fontSize: 15 }}>
              {tx("Your Skills", "Kỹ năng của bạn")} ({selected.length})
            </Text>
            <Button
              label={tx("Save", "Lưu")}
              compact
              loading={saving}
              onPress={() => void handleSave()}
            />
          </View>
          <Text style={{ color: theme.muted, fontSize: 12 }}>
            {tx(
              "Tap a selected skill pill to cycle proficiency level (1–5).",
              "Nhấn vào kỹ năng đã chọn để đổi trình độ (1–5).",
            )}
          </Text>
          <View style={styles.pills}>
            {selected.length ? (
              selected.map((item) => (
                <Pressable key={item.skillId} onPress={() => cycleLevel(item.skillId)}>
                  <Badge
                    label={
                      item.level ? `${item.name} · Lv.${item.level}` : item.name
                    }
                    tone="accent"
                  />
                </Pressable>
              ))
            ) : (
              <Text style={{ color: theme.muted, fontSize: 13 }}>
                {tx("No skills selected yet.", "Chưa chọn kỹ năng nào.")}
              </Text>
            )}
          </View>
          {message ? (
            <Text style={{ color: theme.accent, fontWeight: "700", fontSize: 13 }}>
              {message}
            </Text>
          ) : null}
        </Card>

        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder={tx("Search catalog skills (e.g. React, Python)…", "Tìm kỹ năng trong danh mục (VD: React, Python)…")}
          placeholderTextColor={theme.muted}
          style={[
            styles.input,
            { color: theme.ink, borderColor: theme.border, backgroundColor: theme.surface },
          ]}
        />
      </View>

      <FlatList
        data={catalog}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        renderItem={({ item }) => {
          const isPicked = selectedIds.has(item.id);
          return (
            <Pressable
              onPress={() => toggleSkill(item)}
              style={[
                styles.catalogRow,
                {
                  backgroundColor: theme.surface,
                  borderColor: isPicked ? theme.accent : theme.border,
                },
              ]}
            >
              <Text style={{ color: theme.ink, fontWeight: "700", fontSize: 14 }}>
                {item.name}
              </Text>
              <Badge
                label={isPicked ? tx("Selected", "Đã chọn") : tx("+ Add", "+ Thêm")}
                tone={isPicked ? "accent" : "neutral"}
              />
            </Pressable>
          );
        }}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: "center", justifyContent: "center" },
  top: { padding: SPACING.md, gap: SPACING.sm },
  rowBetween: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  pills: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  input: {
    borderWidth: 1,
    borderRadius: RADIUS.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
  },
  list: { paddingHorizontal: SPACING.md, paddingBottom: SPACING.xl, gap: 8 },
  catalogRow: {
    borderWidth: 1,
    borderRadius: RADIUS.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
});
