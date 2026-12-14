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
import * as DocumentPicker from "expo-document-picker";
import { ScreenContainer } from "../src/components/ScreenContainer";
import { Card } from "../src/components/Card";
import { Badge } from "../src/components/Badge";
import { Button } from "../src/components/Button";
import { EmptyState } from "../src/components/EmptyState";
import {
  deleteStudentCv,
  getCvAnalysis,
  getStudentProfile,
  listStudentCvs,
  replaceStudentSkills,
  requestCvAiReview,
  triggerCvAnalysis,
  uploadStudentCv,
  type CvAiReview,
  type CvAnalysisSnapshot,
  type StudentCv,
} from "../src/api/studentApi";
import { useI18n } from "../src/i18n/I18nContext";
import { useTheme } from "../src/theme/ThemeContext";
import { RADIUS, SPACING } from "../src/theme/tokens";

export default function CvsScreen() {
  const { tx, locale } = useI18n();
  const { theme } = useTheme();

  const [cvs, setCvs] = useState<StudentCv[]>([]);
  const [analyses, setAnalyses] = useState<Record<string, CvAnalysisSnapshot>>({});
  const [reviews, setReviews] = useState<Record<string, CvAiReview>>({});
  const [consent, setConsent] = useState(false);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [reviewingId, setReviewingId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [message, setMessage] = useState("");

  const loadCvs = useCallback(async () => {
    try {
      const res = await listStudentCvs(1, 20);
      setCvs(res.data);
      const map: Record<string, CvAnalysisSnapshot> = {};
      await Promise.all(
        res.data.map(async (cv) => {
          if (cv.latestAnalysis?.id) {
            try {
              const full = await getCvAnalysis(cv.id, cv.latestAnalysis.id);
              map[cv.id] = full;
            } catch {
              map[cv.id] = cv.latestAnalysis;
            }
          }
        }),
      );
      setAnalyses(map);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadCvs();
  }, [loadCvs]);

  async function handlePickAndUpload() {
    setMessage("");
    const result = await DocumentPicker.getDocumentAsync({
      type: [
        "application/pdf",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      ],
      copyToCacheDirectory: true,
    });
    if (result.canceled || !result.assets[0]) return;
    const asset = result.assets[0];
    setUploading(true);
    try {
      await uploadStudentCv({
        uri: asset.uri,
        name: asset.name,
        mimeType: asset.mimeType || "application/pdf",
      });
      setMessage(tx("CV uploaded successfully!", "Đã tải lên CV thành công!"));
      await loadCvs();
    } catch (err: unknown) {
      setMessage(
        err instanceof Error ? err.message : tx("CV upload failed.", "Tải CV lên thất bại."),
      );
    } finally {
      setUploading(false);
    }
  }

  async function handleConfirmExtractedSkills(analysis: CvAnalysisSnapshot) {
    const extractedIds = (analysis.skills ?? [])
      .map((s) => s.skillId)
      .filter((id): id is string => Boolean(id));
    if (extractedIds.length === 0) {
      setMessage(tx("No catalog skills available to confirm.", "Không có kỹ năng catalog nào để thêm."));
      return;
    }
    try {
      const profile = await getStudentProfile();
      const merged = new Map<string, number | null>();
      for (const existing of profile.skills) {
        merged.set(existing.skillId, existing.level ?? null);
      }
      for (const id of extractedIds) {
        if (!merged.has(id)) merged.set(id, null);
      }
      await replaceStudentSkills({
        expectedVersion: profile.version,
        skills: [...merged.entries()].map(([skillId, level]) => ({ skillId, level })),
      });
      setMessage(
        tx(
          `Confirmed ${extractedIds.length} extracted skill(s) into your profile!`,
          `Đã thêm ${extractedIds.length} kỹ năng từ CV vào hồ sơ!`,
        ),
      );
    } catch (err: unknown) {
      setMessage(err instanceof Error ? err.message : "Could not confirm skills.");
    }
  }

  async function handleAiReview(cvId: string, analysisId: string) {
    setReviewingId(cvId);
    setMessage("");
    try {
      const review = await requestCvAiReview(cvId, analysisId, consent, locale);
      setReviews((prev) => ({ ...prev, [cvId]: review }));
    } catch (err: unknown) {
      setMessage(err instanceof Error ? err.message : "AI CV review unavailable.");
    } finally {
      setReviewingId(null);
    }
  }

  return (
    <ScreenContainer>
      <View style={styles.top}>
        <View
          style={[
            styles.consentRow,
            { backgroundColor: theme.surface, borderColor: theme.border },
          ]}
        >
          <Text style={{ color: theme.ink, fontSize: 12, flex: 1 }}>
            {tx(
              "Allow external AI processing for CV analysis & review",
              "Cho phép AI xử lý bên ngoài khi phân tích & đánh giá CV",
            )}
          </Text>
          <Switch value={consent} onValueChange={setConsent} />
        </View>
        <Button
          label={tx("Upload CV (PDF / DOCX)", "Tải CV lên (PDF / DOCX)")}
          loading={uploading}
          onPress={() => void handlePickAndUpload()}
        />
        {message ? (
          <Text style={{ color: theme.accent, fontWeight: "700", fontSize: 13 }}>
            {message}
          </Text>
        ) : null}
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={theme.accent} />
        </View>
      ) : (
        <FlatList
          data={cvs}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                void loadCvs();
              }}
            />
          }
          ListEmptyComponent={
            <EmptyState
              title={tx("No CVs uploaded yet", "Chưa có CV nào")}
              description={tx(
                "Upload a PDF or DOCX resume to attach to job applications and run AI skill extraction.",
                "Tải lên CV định dạng PDF hoặc DOCX để đính kèm khi ứng tuyển và chạy trích xuất kỹ năng bằng AI.",
              )}
            />
          }
          renderItem={({ item }) => {
            const analysis = analyses[item.id];
            const review = reviews[item.id];
            return (
              <Card>
                <Text style={{ color: theme.ink, fontSize: 15, fontWeight: "800" }}>
                  📄 {item.originalName}
                </Text>
                <Text style={{ color: theme.muted, fontSize: 12 }}>
                  {(item.sizeBytes / 1024).toFixed(1)} KB ·{" "}
                  {new Date(item.createdAt).toLocaleDateString()}
                </Text>

                {analysis ? (
                  <View style={{ gap: 6 }}>
                    <Badge
                      label={`AI: ${analysis.status}`}
                      tone={analysis.status === "COMPLETED" ? "success" : "ai"}
                    />
                    {analysis.skills && analysis.skills.length > 0 ? (
                      <View style={{ gap: 6 }}>
                        <Text style={{ color: theme.muted, fontSize: 12, fontWeight: "700" }}>
                          {tx("Extracted skills:", "Kỹ năng trích xuất từ CV:")}
                        </Text>
                        <View style={styles.pills}>
                          {analysis.skills.slice(0, 10).map((s, idx) => (
                            <Badge
                              key={idx}
                              label={s.name || s.skillName || "Skill"}
                              tone="success"
                            />
                          ))}
                        </View>
                        <Button
                          label={tx("Confirm skills to Profile", "Thêm kỹ năng vào Hồ sơ")}
                          variant="secondary"
                          compact
                          onPress={() => void handleConfirmExtractedSkills(analysis)}
                        />
                      </View>
                    ) : null}
                  </View>
                ) : null}

                {review ? (
                  <View
                    style={[
                      styles.reviewBox,
                      { backgroundColor: theme.aiSoft, borderColor: theme.ai },
                    ]}
                  >
                    <Text style={{ color: theme.ai, fontWeight: "800", fontSize: 13 }}>
                      {tx("AI CV Readiness:", "Điểm sẵn sàng CV:")} {review.readinessScore}/100
                    </Text>
                    <Text style={{ color: theme.ink, fontSize: 12 }}>{review.summary}</Text>
                    {review.improvements.slice(0, 3).map((imp, idx) => (
                      <Text key={idx} style={{ color: theme.muted, fontSize: 12 }}>
                        • {imp}
                      </Text>
                    ))}
                  </View>
                ) : null}

                <View style={styles.rowGap}>
                  <Button
                    label={tx("Analyze CV", "Phân tích CV")}
                    variant="ai"
                    compact
                    onPress={() => {
                      void triggerCvAnalysis(item.id, consent)
                        .then((created) => {
                          setAnalyses((prev) => ({ ...prev, [item.id]: created }));
                          setMessage(
                            tx(
                              "AI analysis queued! Pull down to refresh results.",
                              "Đã gửi phân tích CV! Kéo xuống để cập nhật kết quả.",
                            ),
                          );
                        })
                        .catch((err: unknown) =>
                          setMessage(err instanceof Error ? err.message : "Error"),
                        );
                    }}
                  />
                  {analysis?.status === "COMPLETED" ? (
                    <Button
                      label={tx("AI CV Review", "Đánh giá CV AI")}
                      variant="primary"
                      compact
                      loading={reviewingId === item.id}
                      onPress={() => void handleAiReview(item.id, analysis.id)}
                    />
                  ) : null}
                  <Button
                    label={tx("Delete", "Xóa")}
                    variant="danger"
                    compact
                    onPress={() => {
                      void deleteStudentCv(item.id).then(() => void loadCvs());
                    }}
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
  top: { padding: SPACING.md, gap: SPACING.sm },
  consentRow: {
    borderWidth: 1,
    borderRadius: RADIUS.md,
    padding: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  list: { paddingHorizontal: SPACING.md, paddingBottom: SPACING.xl, gap: SPACING.sm },
  pills: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  reviewBox: { borderWidth: 1, borderRadius: RADIUS.sm, padding: 10, gap: 4 },
  rowGap: { flexDirection: "row", flexWrap: "wrap", gap: 8, paddingTop: 4 },
});
