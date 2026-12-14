import React, { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { ScreenContainer } from "../src/components/ScreenContainer";
import { Card } from "../src/components/Card";
import { Badge } from "../src/components/Badge";
import { Button } from "../src/components/Button";
import { EmptyState } from "../src/components/EmptyState";
import {
  compareJobs,
  requestJobComparisonAiAdvice,
  type JobComparisonAiAdvice,
  type JobComparisonData,
} from "../src/api/jobsApi";
import { MAX_COMPARE_JOBS, useCompare } from "../src/context/CompareContext";
import { useI18n } from "../src/i18n/I18nContext";
import { useTheme } from "../src/theme/ThemeContext";
import { RADIUS, SPACING } from "../src/theme/tokens";

export default function CompareJobsScreen() {
  const router = useRouter();
  const { tx, locale } = useI18n();
  const { theme } = useTheme();
  const compare = useCompare();

  const jobIdsKey = compare.selectedJobs.map((j) => j.id).join(",");
  const jobIds = useMemo(() => (jobIdsKey ? jobIdsKey.split(",") : []), [jobIdsKey]);

  const [data, setData] = useState<JobComparisonData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [consent, setConsent] = useState(false);
  const [advice, setAdvice] = useState<JobComparisonAiAdvice | null>(null);
  const [adviceLoading, setAdviceLoading] = useState(false);
  const [adviceError, setAdviceError] = useState("");

  useEffect(() => {
    setAdvice(null);
    setAdviceError("");
    if (jobIds.length < 2) {
      setData(null);
      return;
    }
    setLoading(true);
    setError("");
    void compareJobs(jobIds)
      .then((res) => setData(res))
      .catch((err: unknown) => {
        setError(
          err instanceof Error
            ? err.message
            : tx("Unable to compare jobs.", "Không thể tải bảng so sánh."),
        );
      })
      .finally(() => setLoading(false));
  }, [jobIds, tx]);

  async function handleRunAi() {
    if (jobIds.length < 2) return;
    setAdviceLoading(true);
    setAdviceError("");
    try {
      const res = await requestJobComparisonAiAdvice(jobIds, consent, locale);
      setAdvice(res);
    } catch (err: unknown) {
      setAdviceError(
        err instanceof Error
          ? err.message
          : tx("AI comparison unavailable.", "Tạm thời không lấy được phân tích AI."),
      );
    } finally {
      setAdviceLoading(false);
    }
  }

  if (jobIds.length < 2) {
    return (
      <ScreenContainer>
        <EmptyState
          title={tx(
            `Select 2–${MAX_COMPARE_JOBS} jobs to compare`,
            `Chọn từ 2–${MAX_COMPARE_JOBS} việc làm để so sánh`,
          )}
          description={tx(
            "Tap Compare on jobs from the Jobs or AI Matches tabs first.",
            "Hãy nhấn nút So sánh trên 2–3 việc làm ở tab Việc làm hoặc Gợi ý AI trước nhé.",
          )}
          actionLabel={tx("Browse AI Matches", "Xem Gợi ý AI")}
          onAction={() => router.replace("/(tabs)/recommendations")}
        />
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer>
      {loading && !data ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={theme.ai} />
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.scroll}>
          {error ? <Text style={{ color: theme.danger }}>{error}</Text> : null}

          <Card style={{ borderColor: theme.ai, backgroundColor: theme.aiSoft }}>
            <Text style={{ color: theme.ai, fontWeight: "800", fontSize: 15 }}>
              {tx("AI Priority & Trade-off Advisor", "Trợ lý AI — Xếp hạng & Ưu/Nhược điểm")}
            </Text>
            <View style={styles.consentRow}>
              <Text style={{ color: theme.ink, fontSize: 12, flex: 1 }}>
                {tx(
                  "Allow external AI processing (required for Groq/Gemini)",
                  "Cho phép AI xử lý bên ngoài (cần bật với Groq/Gemini)",
                )}
              </Text>
              <Switch value={consent} onValueChange={setConsent} />
            </View>
            {adviceError ? (
              <Text style={{ color: theme.danger, fontSize: 12 }}>{adviceError}</Text>
            ) : null}
            <Button
              label={
                advice
                  ? tx("Re-run AI Comparison", "Phân tích lại bằng AI")
                  : tx("Analyze & Rank with AI", "Phân tích & xếp hạng bằng AI")
              }
              variant="ai"
              loading={adviceLoading}
              onPress={() => void handleRunAi()}
            />

            {advice ? (
              <View style={{ gap: 8, paddingTop: 6 }}>
                <Text style={{ color: theme.ink, fontSize: 13, lineHeight: 19 }}>
                  {advice.summary}
                </Text>
                {advice.recommendedOrder.map((rankItem) => {
                  const job = data?.jobs.find((j) => j.id === rankItem.jobId);
                  return (
                    <View
                      key={rankItem.jobId}
                      style={[
                        styles.rankBox,
                        { backgroundColor: theme.surface, borderColor: theme.border },
                      ]}
                    >
                      <Badge label={`#${rankItem.rank}`} tone="ai" />
                      <View style={{ flex: 1 }}>
                        <Text style={{ color: theme.ink, fontWeight: "800", fontSize: 13 }}>
                          {job?.title ?? rankItem.jobId}
                        </Text>
                        <Text style={{ color: theme.muted, fontSize: 12 }}>
                          {rankItem.reason}
                        </Text>
                      </View>
                    </View>
                  );
                })}
                <Text style={{ color: theme.success, fontWeight: "700", fontSize: 12 }}>
                  💡 {advice.decisionTip}
                </Text>
              </View>
            ) : null}
          </Card>

          {data?.jobs.map((job) => {
            const aiItem = advice?.jobAnalyses.find((a) => a.jobId === job.id);
            return (
              <Card key={job.id}>
                <View style={styles.rowBetween}>
                  <Text style={{ color: theme.accent, fontWeight: "700", fontSize: 12 }}>
                    {job.company.name}
                  </Text>
                  <Badge
                    label={
                      job.match
                        ? `${Math.round(job.match.score)}% match`
                        : tx("Score N/A", "Chưa có điểm")
                    }
                    tone="success"
                  />
                </View>

                <Text style={{ color: theme.ink, fontSize: 17, fontWeight: "800" }}>
                  {job.title}
                </Text>

                <Text style={{ color: theme.ink, fontSize: 13 }}>
                  💰 {job.salary || tx("Negotiable", "Thỏa thuận")} · 🏢{" "}
                  {job.workMode || tx("N/A", "Chưa rõ")} · 📍{" "}
                  {job.location || tx("N/A", "Chưa rõ")}
                </Text>

                {job.match?.matchedSkills.length ? (
                  <View style={styles.pills}>
                    {job.match.matchedSkills.map((s) => (
                      <Badge key={s} label={s} tone="success" />
                    ))}
                  </View>
                ) : null}

                {job.match?.missingSkills.length ? (
                  <View style={styles.pills}>
                    {job.match.missingSkills.map((s) => (
                      <Badge key={s} label={`- ${s}`} tone="warning" />
                    ))}
                  </View>
                ) : null}

                {aiItem ? (
                  <View style={{ gap: 4, paddingTop: 4 }}>
                    <Text style={{ color: theme.success, fontWeight: "700", fontSize: 12 }}>
                      {tx("Pros:", "Ưu điểm:")}
                    </Text>
                    {aiItem.pros.map((p, idx) => (
                      <Text key={idx} style={{ color: theme.ink, fontSize: 12 }}>
                        • {p}
                      </Text>
                    ))}
                    <Text style={{ color: theme.warning, fontWeight: "700", fontSize: 12, marginTop: 4 }}>
                      {tx("Cons:", "Nhược điểm:")}
                    </Text>
                    {aiItem.cons.map((c, idx) => (
                      <Text key={idx} style={{ color: theme.ink, fontSize: 12 }}>
                        • {c}
                      </Text>
                    ))}
                    <Text style={{ color: theme.ai, fontSize: 12, marginTop: 4 }}>
                      🎯 {aiItem.careerGoalAlignment}
                    </Text>
                  </View>
                ) : null}

                <View style={styles.rowGap}>
                  <Button
                    label={tx("View & Apply", "Xem & Ứng tuyển")}
                    compact
                    onPress={() => router.push(`/jobs/${job.id}`)}
                  />
                  <Button
                    label={tx("Remove", "Gỡ")}
                    variant="secondary"
                    compact
                    onPress={() => compare.removeJob(job.id)}
                  />
                </View>
              </Card>
            );
          })}
        </ScrollView>
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  scroll: { padding: SPACING.md, gap: SPACING.md, paddingBottom: SPACING.xl },
  consentRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  rankBox: {
    borderWidth: 1,
    borderRadius: RADIUS.sm,
    padding: 8,
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
  },
  rowBetween: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  pills: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  rowGap: { flexDirection: "row", gap: 8, paddingTop: 4 },
});
