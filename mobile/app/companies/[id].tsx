import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { ScreenContainer } from "../../src/components/ScreenContainer";
import { Card } from "../../src/components/Card";
import { Badge } from "../../src/components/Badge";
import { Button } from "../../src/components/Button";
import {
  getCompanyProfile,
  type CompanyPublicProfile,
} from "../../src/api/jobsApi";
import { useI18n } from "../../src/i18n/I18nContext";
import { useTheme } from "../../src/theme/ThemeContext";
import { SPACING } from "../../src/theme/tokens";

export default function CompanyProfileScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { tx } = useI18n();
  const { theme } = useTheme();

  const [company, setCompany] = useState<CompanyPublicProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!id) return;
    void getCompanyProfile(id)
      .then((res) => setCompany(res))
      .catch((err: unknown) =>
        setError(
          err instanceof Error
            ? err.message
            : tx("Company not found.", "Không tìm thấy thông tin công ty."),
        ),
      )
      .finally(() => setLoading(false));
  }, [id, tx]);

  if (loading) {
    return (
      <ScreenContainer style={styles.center}>
        <ActivityIndicator size="large" color={theme.accent} />
      </ScreenContainer>
    );
  }

  if (!company) {
    return (
      <ScreenContainer style={styles.center}>
        <Text style={{ color: theme.danger }}>{error || "Company not found"}</Text>
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer>
      <ScrollView contentContainerStyle={styles.scroll}>
        <Card>
          <View style={styles.rowBetween}>
            <Text style={{ color: theme.ink, fontSize: 22, fontWeight: "800", flex: 1 }}>
              {company.name}
            </Text>
            <Badge
              label={company.verificationStatus}
              tone={company.verificationStatus === "VERIFIED" ? "success" : "neutral"}
            />
          </View>
          <Text style={{ color: theme.muted, fontSize: 13 }}>
            {[company.industry, company.location, company.companySize]
              .filter(Boolean)
              .join(" · ")}
          </Text>
          {company.website ? (
            <Text style={{ color: theme.accent, fontSize: 13 }}>{company.website}</Text>
          ) : null}
          {company.description ? (
            <Text style={{ color: theme.ink, fontSize: 14, lineHeight: 20 }}>
              {company.description}
            </Text>
          ) : null}
        </Card>

        {company.techStack && company.techStack.length > 0 ? (
          <Card>
            <Text style={{ color: theme.ink, fontWeight: "800", fontSize: 15 }}>
              {tx("Tech Stack", "Công nghệ sử dụng")}
            </Text>
            <View style={styles.pills}>
              {company.techStack.map((tech, idx) => (
                <Badge key={idx} label={tech} tone="ai" />
              ))}
            </View>
          </Card>
        ) : null}

        {company.benefits && company.benefits.length > 0 ? (
          <Card>
            <Text style={{ color: theme.ink, fontWeight: "800", fontSize: 15 }}>
              {tx("Company Benefits", "Phúc lợi công ty")}
            </Text>
            {company.benefits.map((b, idx) => (
              <Text key={idx} style={{ color: theme.ink, fontSize: 13 }}>
                • {b}
              </Text>
            ))}
          </Card>
        ) : null}

        {company.jobs && company.jobs.length > 0 ? (
          <Card>
            <Text style={{ color: theme.ink, fontWeight: "800", fontSize: 15 }}>
              {tx("Open Positions", "Vị trí đang tuyển")} ({company.jobs.length})
            </Text>
            {company.jobs.map((job) => (
              <View key={job.id} style={styles.jobRow}>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: theme.ink, fontWeight: "700", fontSize: 14 }}>
                    {job.title}
                  </Text>
                  <Text style={{ color: theme.muted, fontSize: 12 }}>
                    {[job.salary, job.workMode, job.location].filter(Boolean).join(" · ")}
                  </Text>
                </View>
                <Button
                  label={tx("View", "Xem")}
                  compact
                  onPress={() => router.push(`/jobs/${job.id}`)}
                />
              </View>
            ))}
          </Card>
        ) : null}
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: "center", justifyContent: "center" },
  scroll: { padding: SPACING.md, gap: SPACING.md, paddingBottom: SPACING.xl },
  rowBetween: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 },
  pills: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  jobRow: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 4 },
});
