import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  StyleSheet,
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
  getLatestCvAnalysis,
  listStudentCvs,
  triggerCvAnalysis,
  uploadStudentCv,
  type CvAnalysisSnapshot,
  type StudentCv,
} from "../src/api/studentApi";
import { useI18n } from "../src/i18n/I18nContext";
import { useTheme } from "../src/theme/ThemeContext";
import { SPACING } from "../src/theme/tokens";

export default function CvsScreen() {
  const { tx } = useI18n();
  const { theme } = useTheme();

  const [cvs, setCvs] = useState<StudentCv[]>([]);
  const [analyses, setAnalyses] = useState<Record<string, CvAnalysisSnapshot>>({});
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [message, setMessage] = useState("");

  const loadCvs = useCallback(async () => {
    try {
      const res = await listStudentCvs(1, 20);
      setCvs(res.data);
      const latestEntries = await Promise.all(
        res.data.map(async (cv) => {
          try {
            const analysis = await getLatestCvAnalysis(cv.id);
            return [cv.id, analysis] as const;
          } catch {
            return null;
          }
        }),
      );
      const map: Record<string, CvAnalysisSnapshot> = {};
      for (const entry of latestEntries) {
        if (entry) map[entry[0]] = entry[1];
      }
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
        err instanceof Error
          ? err.message
          : tx("CV upload failed.", "Tải CV lên thất bại."),
      );
    } finally {
      setUploading(false);
    }
  }

  return (
    <ScreenContainer>
      <View style={styles.top}>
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
                  <Badge
                    label={`AI: ${analysis.status}`}
                    tone={analysis.status === "COMPLETED" ? "success" : "ai"}
                  />
                ) : null}
                <View style={styles.rowGap}>
                  <Button
                    label={tx("Analyze with AI", "Phân tích AI")}
                    variant="ai"
                    compact
                    onPress={() => {
                      void triggerCvAnalysis(item.id, false)
                        .then(() => {
                          setMessage(
                            tx("AI analysis queued!", "Đã gửi yêu cầu phân tích AI!"),
                          );
                          return loadCvs();
                        })
                        .catch((err: unknown) =>
                          setMessage(err instanceof Error ? err.message : "Error"),
                        );
                    }}
                  />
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
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  list: { paddingHorizontal: SPACING.md, paddingBottom: SPACING.xl, gap: SPACING.sm },
  rowGap: { flexDirection: "row", gap: 8, paddingTop: 4 },
});
