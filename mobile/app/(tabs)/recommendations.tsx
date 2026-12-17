import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  StyleSheet,
  Switch,
  Text,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { ScreenContainer } from "../../src/components/ScreenContainer";
import { Card } from "../../src/components/Card";
import { Badge } from "../../src/components/Badge";
import { Button } from "../../src/components/Button";
import { EmptyState } from "../../src/components/EmptyState";
import {
  getJobRecommendations,
  requestJobFitAdvice,
  type JobFitAdvice,
  type RecommendedJob,
} from "../../src/api/jobsApi";
import { MAX_COMPARE_JOBS, useCompare } from "../../src/context/CompareContext";
import { useI18n } from "../../src/i18n/I18nContext";
import { useTheme } from "../../src/theme/ThemeContext";
import { RADIUS, SPACING } from "../../src/theme/tokens";

export default function RecommendationsTabScreen() {
  const router = useRouter();
  const { tx, locale } = useI18n();
  const { theme } = useTheme();
  const compare = useCompare();

  const [jobs, setJobs] = useState<RecommendedJob[]>([]);
  const [profileStatus, setProfileStatus] = useState<string>("READY");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [consent, setConsent] = useState(false);
  const [adviceByJob, setAdviceByJob] = useState<Record<string, JobFitAdvice>>({});
  const [adviceLoadingId, setAdviceLoadingId] = useState<string | null>(null);

  const loadRecommendations = useCallback(async () => {
    setError("");
    try {
      const res = await getJobRecommendations(1, 20);
      setJobs(res.data);
      setProfileStatus(res.profileStatus);
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : tx("Recommendations unavailable.", "Tạm thời không tải được gợi ý AI."),
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [tx]);

  useEffect(() => {
    void loadRecommendations();
  }, [loadRecommendations]);

  async function handleAdvice(jobId: string) {
    setAdviceLoadingId(jobId);
    try {
      const result = await requestJobFitAdvice(jobId, consent, locale);
      setAdviceByJob((prev) => ({ ...prev, [jobId]: result }));
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : tx("AI advice unavailable.", "Không thể lấy tư vấn AI lúc này."),
      );
    } finally {
      setAdviceLoadingId(null);
    }
  }

  return (
    <ScreenContainer>
      <View style={styles.topSection}>
        <View
          style={[
            styles.consentRow,
            { backgroundColor: theme.surface, borderColor: theme.border },
          ]}
        >
          <View style={{ flex: 1 }}>
            <Text style={{ color: theme.ink, fontSize: 13, fontWeight: "700" }}>
              {tx("Allow external AI coaching", "Cho phép xử lý AI bên ngoài")}
            </Text>
            <Text style={{ color: theme.muted, fontSize: 11 }}>
              {tx(
                "Required when staging uses Groq/Gemini provider.",
                "Cần bật khi server dùng provider thật (Groq/Gemini).",
              )}
            </Text>
          </View>
          <Switch value={consent} onValueChange={setConsent} />
        </View>

        {compare.selectedJobs.length > 0 ? (
          <View
            style={[
              styles.compareBar,
              { backgroundColor: theme.aiSoft, borderColor: theme.ai },
            ]}
          >
            <Text style={{ color: theme.ai, fontWeight: "700", fontSize: 13 }}>
              {tx(
                `Selected ${compare.selectedJobs.length}/${MAX_COMPARE_JOBS}`,
                `Đã chọn ${compare.selectedJobs.length}/${MAX_COMPARE_JOBS}`,
              )}
            </Text>
            <Button
              label={tx("Compare with AI", "So sánh bằng AI")}
              variant="ai"
              compact
              disabled={compare.selectedJobs.length < 2}
              onPress={() => router.push("/compare")}
            />
          </View>
        ) : null}
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={theme.ai} />
        </View>
      ) : profileStatus !== "READY" ? (
        <EmptyState
          title={tx("Complete your skills first", "Cập nhật kỹ năng để bật gợi ý AI")}
          description={tx(
            "Add skills or upload a CV in Profile so CareerMatch AI can rank matching jobs for you.",
            "Hãy thêm kỹ năng hoặc tải CV trong mục Hồ sơ để AI gợi ý và chấm điểm công việc phù hợp.",
          )}
          actionLabel={tx("Go to Profile", "Mở Hồ sơ")}
          onAction={() => router.push("/(tabs)/profile")}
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
                void loadRecommendations();
              }}
            />
          }
          ListHeaderComponent={
            error ? (
              <Text style={{ color: theme.danger, fontSize: 13, marginBottom: 8 }}>
                {error}
              </Text>
            ) : null
          }
          renderItem={({ item }) => {
            const selected = compare.isSelected(item.id);
            const advice = adviceByJob[item.id];
            return (
              <Card>
                <View style={styles.rowBetween}>
                  <Badge label={`#${item.rank} · ${Math.round(item.match.score)}%`} tone="ai" />
                  <Text style={{ color: theme.accent, fontWeight: "700", fontSize: 12 }}>
                    {item.company.name}
                  </Text>
                </View>

                <Text style={[styles.title, { color: theme.ink }]}>{item.title}</Text>
                <Text style={{ color: theme.muted, fontSize: 13 }}>
                  {item.match.explanation}
                </Text>

                {item.match.matchedSkills.length > 0 ? (
                  <View style={styles.pills}>
                    {item.match.matchedSkills.slice(0, 5).map((skill) => (
                      <Badge key={skill} label={skill} tone="success" />
                    ))}
                  </View>
                ) : null}

                {item.match.missingSkills.length > 0 ? (
                  <View style={styles.pills}>
                    {item.match.missingSkills.slice(0, 4).map((skill) => (
                      <Badge key={skill} label={`- ${skill}`} tone="warning" />
                    ))}
                  </View>
                ) : null}

                {advice ? (
                  <View
                    style={[
                      styles.adviceBox,
                      { backgroundColor: theme.aiSoft, borderColor: theme.ai },
                    ]}
                  >
                    <Text style={{ color: theme.ai, fontWeight: "800", fontSize: 12 }}>
                      {tx("AI Career Coach", "Trợ lý AI")} ({advice.provider})
                    </Text>
                    <Text style={{ color: theme.ink, fontSize: 13 }}>{advice.summary}</Text>
                    {advice.actionPlan.slice(0, 3).map((step, idx) => (
                      <Text key={idx} style={{ color: theme.muted, fontSize: 12 }}>
                        • {step}
                      </Text>
                    ))}
                  </View>
                ) : null}

                <View style={styles.actions}>
                  <Button
                    label={tx("AI Fit Advice", "Tư vấn AI")}
                    variant="ai"
                    compact
                    loading={adviceLoadingId === item.id}
                    onPress={() => void handleAdvice(item.id)}
                  />
                  <Button
                    label={selected ? tx("Selected", "Đã chọn") : tx("Compare", "So sánh")}
                    variant={selected ? "primary" : "secondary"}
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
                  <Button
                    label={tx("Details", "Chi tiết")}
                    variant="secondary"
                    compact
                    onPress={() => router.push(`/jobs/${item.id}`)}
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
  topSection: {
    padding: SPACING.md,
    gap: SPACING.sm,
  },
  consentRow: {
    borderWidth: 1,
    borderRadius: RADIUS.md,
    padding: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  compareBar: {
    borderWidth: 1,
    borderRadius: RADIUS.md,
    padding: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  list: {
    paddingHorizontal: SPACING.md,
    paddingBottom: SPACING.xl,
    gap: SPACING.sm,
  },
  rowBetween: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  title: {
    fontSize: 17,
    fontWeight: "800",
  },
  pills: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  adviceBox: {
    borderWidth: 1,
    borderRadius: RADIUS.md,
    padding: 10,
    gap: 4,
  },
  actions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    paddingTop: 4,
  },
});
