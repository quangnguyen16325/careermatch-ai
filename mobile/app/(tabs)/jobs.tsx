import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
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
import { EmptyState } from "../../src/components/EmptyState";
import {
  getSavedJobs,
  listCategories,
  saveJob,
  searchPublicJobs,
  unsaveJob,
  type CareerCategory,
  type JobSummary,
} from "../../src/api/jobsApi";
import { MAX_COMPARE_JOBS, useCompare } from "../../src/context/CompareContext";
import { useI18n } from "../../src/i18n/I18nContext";
import { useTheme } from "../../src/theme/ThemeContext";
import { RADIUS, SPACING } from "../../src/theme/tokens";

const WORK_MODES = ["ALL", "REMOTE", "HYBRID", "ONSITE"] as const;

export default function JobsTabScreen() {
  const router = useRouter();
  const { tx } = useI18n();
  const { theme } = useTheme();
  const compare = useCompare();

  const [view, setView] = useState<"all" | "saved">("all");
  const [search, setSearch] = useState("");
  const [workMode, setWorkMode] = useState<(typeof WORK_MODES)[number]>("ALL");
  const [categoryId, setCategoryId] = useState<string>("ALL");
  const [categories, setCategories] = useState<CareerCategory[]>([]);
  const [jobs, setJobs] = useState<JobSummary[]>([]);
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const loadData = useCallback(async () => {
    setError("");
    try {
      const savedRes = await getSavedJobs(1, 50);
      const savedSet = new Set(savedRes.data.map((item) => item.id));
      setSavedIds(savedSet);

      if (view === "saved") {
        setJobs(savedRes.data);
      } else {
        const res = await searchPublicJobs({
          search,
          workMode,
          categoryId,
          page: 1,
          pageSize: 20,
        });
        setJobs(res.data);
      }
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : tx("Could not load jobs.", "Không thể tải danh sách việc làm."),
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [search, workMode, categoryId, view, tx]);

  useEffect(() => {
    void listCategories()
      .then((res) => setCategories(Array.isArray(res) ? res : []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    setLoading(true);
    void loadData();
  }, [loadData]);

  async function handleToggleSave(jobId: string) {
    const isSaved = savedIds.has(jobId);
    try {
      if (isSaved) {
        await unsaveJob(jobId);
        setSavedIds((prev) => {
          const next = new Set(prev);
          next.delete(jobId);
          return next;
        });
        if (view === "saved") {
          setJobs((prev) => prev.filter((item) => item.id !== jobId));
        }
      } else {
        await saveJob(jobId);
        setSavedIds((prev) => new Set(prev).add(jobId));
      }
    } catch {
      // Ignore transient toggle error
    }
  }

  return (
    <ScreenContainer>
      <View style={styles.headerControls}>
        <View style={[styles.segment, { backgroundColor: theme.surfaceElevated }]}>
          {(["all", "saved"] as const).map((tab) => {
            const active = view === tab;
            return (
              <Pressable
                key={tab}
                onPress={() => setView(tab)}
                style={[
                  styles.segmentBtn,
                  active && { backgroundColor: theme.surface },
                ]}
              >
                <Text
                  style={[
                    styles.segmentLabel,
                    { color: active ? theme.accent : theme.muted },
                  ]}
                >
                  {tab === "all"
                    ? tx("Discover", "Khám phá")
                    : tx(`Saved (${savedIds.size})`, `Đã lưu (${savedIds.size})`)}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {view === "all" ? (
          <>
            <TextInput
              value={search}
              onChangeText={setSearch}
              onSubmitEditing={() => void loadData()}
              placeholder={tx("Search title, company, skill…", "Tìm vị trí, công ty, kỹ năng…")}
              placeholderTextColor={theme.muted}
              style={[
                styles.searchInput,
                {
                  color: theme.ink,
                  backgroundColor: theme.surface,
                  borderColor: theme.border,
                },
              ]}
            />
            <View style={styles.filterRow}>
              {WORK_MODES.map((mode) => {
                const active = workMode === mode;
                return (
                  <Pressable
                    key={mode}
                    onPress={() => setWorkMode(mode)}
                    style={[
                      styles.filterChip,
                      {
                        backgroundColor: active ? theme.accent : theme.surface,
                        borderColor: active ? theme.accent : theme.border,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        color: active ? theme.white : theme.muted,
                        fontSize: 12,
                        fontWeight: "700",
                      }}
                    >
                      {mode}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            {categories.length > 0 ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <View style={styles.filterRow}>
                  <Pressable
                    onPress={() => setCategoryId("ALL")}
                    style={[
                      styles.filterChip,
                      {
                        backgroundColor: categoryId === "ALL" ? theme.ai : theme.surface,
                        borderColor: categoryId === "ALL" ? theme.ai : theme.border,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        color: categoryId === "ALL" ? theme.white : theme.muted,
                        fontSize: 12,
                        fontWeight: "700",
                      }}
                    >
                      {tx("All Categories", "Tất cả ngành")}
                    </Text>
                  </Pressable>
                  {categories.map((cat) => {
                    const active = categoryId === cat.id;
                    return (
                      <Pressable
                        key={cat.id}
                        onPress={() => setCategoryId(cat.id)}
                        style={[
                          styles.filterChip,
                          {
                            backgroundColor: active ? theme.ai : theme.surface,
                            borderColor: active ? theme.ai : theme.border,
                          },
                        ]}
                      >
                        <Text
                          style={{
                            color: active ? theme.white : theme.muted,
                            fontSize: 12,
                            fontWeight: "700",
                          }}
                        >
                          {cat.name}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </ScrollView>
            ) : null}
          </>
        ) : null}

        {compare.selectedJobs.length > 0 ? (
          <View
            style={[
              styles.compareBar,
              { backgroundColor: theme.aiSoft, borderColor: theme.ai },
            ]}
          >
            <Text style={{ color: theme.ai, fontWeight: "700", fontSize: 13 }}>
              {tx(
                `Compare (${compare.selectedJobs.length}/${MAX_COMPARE_JOBS})`,
                `So sánh (${compare.selectedJobs.length}/${MAX_COMPARE_JOBS})`,
              )}
            </Text>
            <View style={styles.compareActions}>
              <Button
                label={tx("Clear", "Xóa")}
                variant="secondary"
                compact
                onPress={compare.clearJobs}
              />
              <Button
                label={tx("Compare", "So sánh ngay")}
                variant="ai"
                compact
                disabled={compare.selectedJobs.length < 2}
                onPress={() => router.push("/compare")}
              />
            </View>
          </View>
        ) : null}
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={theme.accent} />
        </View>
      ) : error ? (
        <EmptyState
          title={tx("Unable to load jobs", "Không tải được danh sách")}
          description={error}
          actionLabel={tx("Retry", "Thử lại")}
          onAction={() => void loadData()}
        />
      ) : (
        <FlatList
          data={jobs}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                void loadData();
              }}
            />
          }
          ListEmptyComponent={
            <EmptyState
              title={
                view === "saved"
                  ? tx("No saved jobs yet", "Chưa có việc làm đã lưu")
                  : tx("No jobs matched", "Không tìm thấy việc làm phù hợp")
              }
              description={
                view === "saved"
                  ? tx(
                      "Tap Save on any job to build your shortlist.",
                      "Nhấn Lưu trên các tin tuyển dụng để theo dõi tại đây.",
                    )
                  : tx(
                      "Try a different keyword or work mode filter.",
                      "Thử đổi từ khóa tìm kiếm hoặc bộ lọc hình thức làm việc.",
                    )
              }
            />
          }
          renderItem={({ item }) => {
            const saved = savedIds.has(item.id);
            const selected = compare.isSelected(item.id);
            return (
              <Card>
                <View style={styles.cardHeader}>
                  <Pressable
                    style={{ flex: 1 }}
                    onPress={() => router.push(`/companies/${item.company.id}`)}
                  >
                    <Text style={[styles.company, { color: theme.accent }]} numberOfLines={1}>
                      {item.company.name}
                    </Text>
                  </Pressable>
                  {item.workMode ? <Badge label={item.workMode} tone="accent" /> : null}
                </View>

                <Pressable onPress={() => router.push(`/jobs/${item.id}`)}>
                  <Text style={[styles.jobTitle, { color: theme.ink }]}>{item.title}</Text>
                </Pressable>

                <Text style={[styles.meta, { color: theme.muted }]}>
                  {[item.location, item.salary].filter(Boolean).join(" · ") ||
                    tx("Details inside", "Xem chi tiết bên trong")}
                </Text>

                <View style={styles.cardActions}>
                  <Button
                    label={tx("Details", "Chi tiết")}
                    compact
                    onPress={() => router.push(`/jobs/${item.id}`)}
                  />
                  <Button
                    label={saved ? tx("Saved", "Đã lưu") : tx("Save", "Lưu")}
                    variant="secondary"
                    compact
                    onPress={() => void handleToggleSave(item.id)}
                  />
                  <Button
                    label={selected ? tx("Selected", "Đã chọn") : tx("Compare", "So sánh")}
                    variant={selected ? "ai" : "secondary"}
                    compact
                    disabled={!selected && !compare.canAddMore}
                    onPress={() =>
                      compare.toggleJob({
                        id: item.id,
                        title: item.title,
                        companyName: item.company.name,
                      })
                    }
                  />
                </View>
              </Card>
            );
          }}
        />
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  headerControls: {
    padding: SPACING.md,
    gap: SPACING.sm,
  },
  segment: {
    flexDirection: "row",
    borderRadius: RADIUS.md,
    padding: 4,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: RADIUS.sm,
    alignItems: "center",
  },
  segmentLabel: {
    fontSize: 13,
    fontWeight: "700",
  },
  searchInput: {
    borderWidth: 1,
    borderRadius: RADIUS.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
  },
  filterRow: {
    flexDirection: "row",
    gap: 8,
  },
  filterChip: {
    borderWidth: 1,
    borderRadius: RADIUS.full,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  compareBar: {
    borderWidth: 1,
    borderRadius: RADIUS.md,
    padding: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  compareActions: {
    flexDirection: "row",
    gap: 8,
  },
  list: {
    paddingHorizontal: SPACING.md,
    paddingBottom: SPACING.xl,
    gap: SPACING.sm,
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  company: {
    fontSize: 13,
    fontWeight: "700",
    flex: 1,
  },
  jobTitle: {
    fontSize: 17,
    fontWeight: "800",
  },
  meta: {
    fontSize: 13,
  },
  cardActions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    paddingTop: 4,
  },
});
