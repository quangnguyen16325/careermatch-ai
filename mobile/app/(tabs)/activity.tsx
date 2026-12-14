import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Switch,
  Text,
  View,
} from "react-native";
import { ScreenContainer } from "../../src/components/ScreenContainer";
import { Card } from "../../src/components/Card";
import { Badge } from "../../src/components/Badge";
import { Button } from "../../src/components/Button";
import { EmptyState } from "../../src/components/EmptyState";
import {
  acceptInterview,
  declineInterview,
  getMyApplications,
  getMyNotifications,
  getRejectionAnalysis,
  markAllNotificationsRead,
  markNotificationRead,
  startRejectionAnalysis,
  updateRejectionProgress,
  withdrawApplication,
  type RejectionAnalysis,
  type StudentApplication,
  type StudentNotification,
} from "../../src/api/activityApi";
import { connectNotificationSocket } from "../../src/api/notificationSocket";
import { useI18n } from "../../src/i18n/I18nContext";
import { useTheme } from "../../src/theme/ThemeContext";
import { RADIUS, SPACING } from "../../src/theme/tokens";

export default function ActivityTabScreen() {
  const { tx, locale } = useI18n();
  const { theme } = useTheme();

  const [section, setSection] = useState<"applications" | "notifications">("applications");
  const [applications, setApplications] = useState<StudentApplication[]>([]);
  const [notifications, setNotifications] = useState<StudentNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [realtimeConnected, setRealtimeConnected] = useState(false);
  const [consent, setConsent] = useState(false);
  const [rejectionByApp, setRejectionByApp] = useState<Record<string, RejectionAnalysis>>({});
  const [rejectionBusyId, setRejectionBusyId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadAll = useCallback(async () => {
    try {
      const [appsRes, notifRes] = await Promise.all([
        getMyApplications(1, 25),
        getMyNotifications(1, 30),
      ]);
      setApplications(appsRes.data);
      setNotifications(notifRes.data);
      setUnreadCount(
        typeof notifRes.unreadCount === "number"
          ? notifRes.unreadCount
          : notifRes.data.filter((n) => !n.readAt).length,
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  useEffect(() => {
    const socket = connectNotificationSocket({
      onNotification: () => {
        void loadAll();
      },
      onUnreadCount: (count) => {
        setUnreadCount(count);
      },
    });
    if (!socket) return;
    socket.on("connected", () => setRealtimeConnected(true));
    socket.on("disconnect", () => setRealtimeConnected(false));
    return () => {
      socket.disconnect();
    };
  }, [loadAll]);

  async function handleRejectionCoach(applicationId: string) {
    setRejectionBusyId(applicationId);
    try {
      let analysis: RejectionAnalysis;
      try {
        analysis = await getRejectionAnalysis(applicationId);
      } catch {
        analysis = await startRejectionAnalysis(applicationId, consent, locale);
      }
      setRejectionByApp((prev) => ({ ...prev, [applicationId]: analysis }));
    } catch {
      // Surface via next retry
    } finally {
      setRejectionBusyId(null);
    }
  }

  async function toggleActionDone(applicationId: string, actionIndex: string) {
    const current = rejectionByApp[applicationId];
    if (!current) return;
    const prevSet = new Set(current.completedActionIds ?? []);
    if (prevSet.has(actionIndex)) prevSet.delete(actionIndex);
    else prevSet.add(actionIndex);
    const updated = await updateRejectionProgress(applicationId, [...prevSet]);
    setRejectionByApp((prev) => ({ ...prev, [applicationId]: updated }));
  }

  return (
    <ScreenContainer>
      <View style={styles.top}>
        <View style={[styles.segment, { backgroundColor: theme.surfaceElevated }]}>
          <Pressable
            onPress={() => setSection("applications")}
            style={[
              styles.segBtn,
              section === "applications" && { backgroundColor: theme.surface },
            ]}
          >
            <Text
              style={{
                fontWeight: "700",
                fontSize: 13,
                color: section === "applications" ? theme.accent : theme.muted,
              }}
            >
              {tx(`Applications (${applications.length})`, `Đơn ứng tuyển (${applications.length})`)}
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setSection("notifications")}
            style={[
              styles.segBtn,
              section === "notifications" && { backgroundColor: theme.surface },
            ]}
          >
            <Text
              style={{
                fontWeight: "700",
                fontSize: 13,
                color: section === "notifications" ? theme.accent : theme.muted,
              }}
            >
              {tx(`Inbox (${unreadCount})`, `Thông báo (${unreadCount})`)}
              {realtimeConnected ? " ●" : ""}
            </Text>
          </Pressable>
        </View>

        {section === "applications" ? (
          <View
            style={[
              styles.consentRow,
              { backgroundColor: theme.surface, borderColor: theme.border },
            ]}
          >
            <Text style={{ color: theme.muted, fontSize: 12, flex: 1 }}>
              {tx(
                "Allow external AI for rejection feedback coaching",
                "Cho phép AI bên ngoài khi phân tích cải thiện đơn bị từ chối",
              )}
            </Text>
            <Switch value={consent} onValueChange={setConsent} />
          </View>
        ) : unreadCount > 0 ? (
          <Button
            label={tx("Mark all as read", "Đánh dấu đã đọc tất cả")}
            variant="secondary"
            compact
            onPress={() => {
              void markAllNotificationsRead().then(() => void loadAll());
            }}
          />
        ) : null}
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={theme.accent} />
        </View>
      ) : section === "applications" ? (
        <FlatList
          data={applications}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                void loadAll();
              }}
            />
          }
          ListEmptyComponent={
            <EmptyState
              title={tx("No applications yet", "Chưa có đơn ứng tuyển nào")}
              description={tx(
                "Apply to a job from the Discover or AI Matches tab to track progress here.",
                "Hãy ứng tuyển công việc ở tab Việc làm hoặc Gợi ý AI để theo dõi tiến trình tại đây.",
              )}
            />
          }
          renderItem={({ item }) => {
            const rej = rejectionByApp[item.id];
            return (
              <Card>
                <View style={styles.rowBetween}>
                  <Text style={{ color: theme.accent, fontWeight: "700", fontSize: 12 }}>
                    {item.job.company?.name ?? "Company"}
                  </Text>
                  <Badge
                    label={item.status}
                    tone={
                      item.status === "ACCEPTED" || item.status === "SHORTLISTED"
                        ? "success"
                        : item.status === "REJECTED" || item.status === "WITHDRAWN"
                          ? "danger"
                          : "accent"
                    }
                  />
                </View>
                <Text style={{ color: theme.ink, fontWeight: "800", fontSize: 16 }}>
                  {item.job.title}
                </Text>

                {item.interviews?.map((iv) => (
                  <View
                    key={iv.id}
                    style={[
                      styles.interviewBox,
                      { backgroundColor: theme.surfaceElevated, borderColor: theme.border },
                    ]}
                  >
                    <Text style={{ color: theme.ink, fontWeight: "700", fontSize: 13 }}>
                      {tx("Interview:", "Lịch phỏng vấn:")} {iv.mode} · {iv.status}
                    </Text>
                    <Text style={{ color: theme.muted, fontSize: 12 }}>
                      {new Date(iv.scheduledAt).toLocaleString()}
                    </Text>
                    {iv.status === "SCHEDULED" ? (
                      <View style={styles.rowGap}>
                        <Button
                          label={tx("Accept", "Chấp nhận")}
                          compact
                          onPress={() => {
                            void acceptInterview(iv.id).then(() => void loadAll());
                          }}
                        />
                        <Button
                          label={tx("Decline", "Từ chối")}
                          variant="danger"
                          compact
                          onPress={() => {
                            void declineInterview(iv.id).then(() => void loadAll());
                          }}
                        />
                      </View>
                    ) : null}
                  </View>
                ))}

                {item.status === "REJECTED" ? (
                  <View style={{ gap: 6 }}>
                    <Button
                      label={tx("AI Rejection Coach", "AI Hỗ trợ cải thiện")}
                      variant="ai"
                      compact
                      loading={rejectionBusyId === item.id}
                      onPress={() => void handleRejectionCoach(item.id)}
                    />
                    {rej ? (
                      <View
                        style={[
                          styles.interviewBox,
                          { backgroundColor: theme.aiSoft, borderColor: theme.ai },
                        ]}
                      >
                        <Text style={{ color: theme.ai, fontWeight: "800", fontSize: 12 }}>
                          AI Coach · {rej.status}
                        </Text>
                        {rej.summary ? (
                          <Text style={{ color: theme.ink, fontSize: 12 }}>{rej.summary}</Text>
                        ) : null}
                        {rej.actionPlan?.map((step, idx) => {
                          const key = String(idx);
                          const done = rej.completedActionIds?.includes(key);
                          return (
                            <Pressable
                              key={key}
                              onPress={() => void toggleActionDone(item.id, key)}
                            >
                              <Text
                                style={{
                                  color: done ? theme.success : theme.ink,
                                  fontSize: 12,
                                  textDecorationLine: done ? "line-through" : "none",
                                }}
                              >
                                {done ? "☑" : "☐"} {step}
                              </Text>
                            </Pressable>
                          );
                        })}
                      </View>
                    ) : null}
                  </View>
                ) : null}

                {["APPLIED", "UNDER_REVIEW", "SHORTLISTED"].includes(item.status) ? (
                  <Button
                    label={tx("Withdraw application", "Rút đơn ứng tuyển")}
                    variant="danger"
                    compact
                    onPress={() => {
                      void withdrawApplication(item.id).then(() => void loadAll());
                    }}
                  />
                ) : null}
              </Card>
            );
          }}
        />
      ) : (
        <FlatList
          data={notifications}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                void loadAll();
              }}
            />
          }
          ListEmptyComponent={
            <EmptyState
              title={tx("Inbox is empty", "Hộp thư trống")}
              description={tx(
                "You will see application and interview updates here.",
                "Các cập nhật về đơn ứng tuyển và phỏng vấn sẽ hiển thị tại đây.",
              )}
            />
          }
          renderItem={({ item }) => (
            <Pressable
              onPress={() => {
                if (!item.readAt) {
                  void markNotificationRead(item.id).then(() => void loadAll());
                }
              }}
            >
              <Card style={!item.readAt ? { borderColor: theme.accent } : undefined}>
                <View style={styles.rowBetween}>
                  <Text style={{ color: theme.ink, fontWeight: "800", fontSize: 14, flex: 1 }}>
                    {item.title}
                  </Text>
                  {!item.readAt ? <Badge label={tx("New", "Mới")} tone="accent" /> : null}
                </View>
                <Text style={{ color: theme.muted, fontSize: 13 }}>{item.body}</Text>
              </Card>
            </Pressable>
          )}
        />
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  top: { padding: SPACING.md, gap: SPACING.sm },
  segment: { flexDirection: "row", borderRadius: RADIUS.md, padding: 4 },
  segBtn: { flex: 1, paddingVertical: 8, borderRadius: RADIUS.sm, alignItems: "center" },
  consentRow: {
    borderWidth: 1,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 10,
    paddingVertical: 6,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  list: { paddingHorizontal: SPACING.md, paddingBottom: SPACING.xl, gap: SPACING.sm },
  rowBetween: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 },
  rowGap: { flexDirection: "row", gap: 8, marginTop: 6 },
  interviewBox: {
    borderWidth: 1,
    borderRadius: RADIUS.sm,
    padding: 10,
    gap: 4,
  },
});
