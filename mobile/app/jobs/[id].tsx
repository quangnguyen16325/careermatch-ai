import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { ScreenContainer } from "../../src/components/ScreenContainer";
import { Card } from "../../src/components/Card";
import { Badge } from "../../src/components/Badge";
import { Button } from "../../src/components/Button";
import {
  applyToJob,
  getJobDetail,
  reportContent,
  saveJob,
  type JobSummary,
} from "../../src/api/jobsApi";
import { listStudentCvs, type StudentCv } from "../../src/api/studentApi";
import { useCompare } from "../../src/context/CompareContext";
import { useI18n } from "../../src/i18n/I18nContext";
import { useTheme } from "../../src/theme/ThemeContext";
import { RADIUS, SPACING } from "../../src/theme/tokens";

export default function JobDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { tx } = useI18n();
  const { theme } = useTheme();
  const compare = useCompare();

  const [job, setJob] = useState<JobSummary | null>(null);
  const [cvs, setCvs] = useState<StudentCv[]>([]);
  const [selectedCvId, setSelectedCvId] = useState<string | undefined>(undefined);
  const [coverLetter, setCoverLetter] = useState("");
  const [reportReason, setReportReason] = useState("");
  const [reporting, setReporting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [applying, setApplying] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!id) return;
    void Promise.all([getJobDetail(id), listStudentCvs(1, 10).catch(() => ({ data: [] }))])
      .then(([jobRes, cvRes]) => {
        setJob(jobRes);
        setCvs(cvRes.data);
        if (cvRes.data[0]) setSelectedCvId(cvRes.data[0].id);
      })
      .catch((err: unknown) => {
        setError(
          err instanceof Error
            ? err.message
            : tx("Unable to load job details.", "Không thể tải chi tiết việc làm."),
        );
      })
      .finally(() => setLoading(false));
  }, [id, tx]);

  async function handleApply() {
    if (!job) return;
    setApplying(true);
    setFeedback("");
    setError("");
    try {
      await applyToJob(job.id, {
        ...(selectedCvId ? { cvId: selectedCvId } : {}),
        ...(coverLetter.trim() ? { coverLetter: coverLetter.trim() } : {}),
      });
      setFeedback(
        tx(
          "Application submitted successfully!",
          "Đã nộp hồ sơ ứng tuyển thành công!",
        ),
      );
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : tx("Could not submit application.", "Không thể nộp hồ sơ lúc này."),
      );
    } finally {
      setApplying(false);
    }
  }

  if (loading) {
    return (
      <ScreenContainer style={styles.center}>
        <ActivityIndicator size="large" color={theme.accent} />
      </ScreenContainer>
    );
  }

  if (!job) {
    return (
      <ScreenContainer style={styles.center}>
        <Text style={{ color: theme.danger }}>{error || "Job not found"}</Text>
      </ScreenContainer>
    );
  }

  const isCompareSelected = compare.isSelected(job.id);

  return (
    <ScreenContainer>
      <ScrollView contentContainerStyle={styles.scroll}>
        <Card>
          <Pressable onPress={() => router.push(`/companies/${job.company.id}`)}>
            <Text style={{ color: theme.accent, fontWeight: "700", fontSize: 13 }}>
              {job.company.name} →
            </Text>
          </Pressable>
          <Text style={{ color: theme.ink, fontSize: 22, fontWeight: "800" }}>
            {job.title}
          </Text>
          <View style={styles.pills}>
            {job.salary ? <Badge label={job.salary} tone="success" /> : null}
            {job.workMode ? <Badge label={job.workMode} tone="accent" /> : null}
            {job.employmentType ? <Badge label={job.employmentType} tone="neutral" /> : null}
            {job.experienceLevel ? <Badge label={job.experienceLevel} tone="neutral" /> : null}
          </View>
          {job.location ? (
            <Text style={{ color: theme.muted, fontSize: 13 }}>📍 {job.location}</Text>
          ) : null}

          <View style={styles.pills}>
            <Button
              label={tx("Save Job", "Lưu việc")}
              variant="secondary"
              compact
              onPress={() => {
                void saveJob(job.id).then(() =>
                  setFeedback(tx("Job saved!", "Đã lưu việc làm!")),
                );
              }}
            />
            <Button
              label={isCompareSelected ? tx("In Compare", "Đã chọn so sánh") : tx("Add to Compare", "Thêm so sánh")}
              variant={isCompareSelected ? "ai" : "secondary"}
              compact
              disabled={!isCompareSelected && !compare.canAddMore}
              onPress={() =>
                compare.toggleJob({
                  id: job.id,
                  title: job.title,
                  companyName: job.company.name,
                })
              }
            />
          </View>
        </Card>

        <Card>
          <Text style={{ color: theme.ink, fontWeight: "800", fontSize: 16 }}>
            {tx("Description", "Mô tả công việc")}
          </Text>
          <Text style={{ color: theme.ink, fontSize: 14, lineHeight: 21 }}>
            {job.description}
          </Text>
          {job.requirements ? (
            <>
              <Text style={{ color: theme.ink, fontWeight: "800", fontSize: 15, marginTop: 8 }}>
                {tx("Requirements", "Yêu cầu")}
              </Text>
              <Text style={{ color: theme.muted, fontSize: 14, lineHeight: 20 }}>
                {job.requirements}
              </Text>
            </>
          ) : null}
          {job.benefits ? (
            <>
              <Text style={{ color: theme.ink, fontWeight: "800", fontSize: 15, marginTop: 8 }}>
                {tx("Benefits", "Quyền lợi")}
              </Text>
              <Text style={{ color: theme.muted, fontSize: 14, lineHeight: 20 }}>
                {job.benefits}
              </Text>
            </>
          ) : null}
        </Card>

        <Card>
          <Text style={{ color: theme.ink, fontWeight: "800", fontSize: 16 }}>
            {tx("Quick Apply", "Ứng tuyển nhanh")}
          </Text>
          {cvs.length > 0 ? (
            <View style={{ gap: 6 }}>
              <Text style={{ color: theme.muted, fontSize: 12, fontWeight: "700" }}>
                {tx("Attach CV:", "Đính kèm CV:")}
              </Text>
              <View style={styles.pills}>
                {cvs.map((cv) => (
                  <Button
                    key={cv.id}
                    label={cv.originalName}
                    variant={selectedCvId === cv.id ? "primary" : "secondary"}
                    compact
                    onPress={() => setSelectedCvId(cv.id)}
                  />
                ))}
              </View>
            </View>
          ) : null}
          <TextInput
            value={coverLetter}
            onChangeText={setCoverLetter}
            multiline
            numberOfLines={3}
            placeholder={tx(
              "Optional short note to recruiter…",
              "Lời nhắn ngắn gửi nhà tuyển dụng (không bắt buộc)…",
            )}
            placeholderTextColor={theme.muted}
            style={[
              styles.input,
              { color: theme.ink, borderColor: theme.border, backgroundColor: theme.bg },
            ]}
          />
          {error ? <Text style={{ color: theme.danger, fontSize: 13 }}>{error}</Text> : null}
          {feedback ? (
            <Text style={{ color: theme.success, fontSize: 13, fontWeight: "700" }}>
              {feedback}
            </Text>
          ) : null}
          <Button
            label={tx("Submit Application", "Nộp hồ sơ ứng tuyển")}
            loading={applying}
            onPress={() => void handleApply()}
          />
        </Card>

        <Card>
          <Text style={{ color: theme.ink, fontWeight: "800", fontSize: 15 }}>
            {tx("Report suspicious job", "Báo cáo tin tuyển dụng vi phạm")}
          </Text>
          <TextInput
            value={reportReason}
            onChangeText={setReportReason}
            placeholder={tx("Reason (e.g. spam, misleading info)…", "Lý do báo cáo (VD: spam, thông tin sai lệch)…")}
            placeholderTextColor={theme.muted}
            style={[
              styles.input,
              { color: theme.ink, borderColor: theme.border, backgroundColor: theme.bg, minHeight: 44 },
            ]}
          />
          <Button
            label={tx("Submit Report", "Gửi báo cáo")}
            variant="danger"
            compact
            loading={reporting}
            onPress={() => {
              if (!reportReason.trim()) return;
              setReporting(true);
              void reportContent({
                targetType: "JOB",
                targetId: job.id,
                reason: reportReason.trim(),
              })
                .then(() => {
                  setReportReason("");
                  setFeedback(tx("Report submitted for admin review.", "Đã gửi báo cáo tới quản trị viên."));
                })
                .catch((err: unknown) =>
                  setError(err instanceof Error ? err.message : "Could not submit report."),
                )
                .finally(() => setReporting(false));
            }}
          />
        </Card>
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: "center", justifyContent: "center" },
  scroll: { padding: SPACING.md, gap: SPACING.md, paddingBottom: SPACING.xl },
  pills: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  input: {
    borderWidth: 1,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 12,
    paddingVertical: 10,
    minHeight: 72,
    textAlignVertical: "top",
    fontSize: 14,
  },
});
