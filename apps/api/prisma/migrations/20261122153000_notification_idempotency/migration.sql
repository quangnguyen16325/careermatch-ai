ALTER TABLE "Notification" ADD COLUMN "eventKey" TEXT;
CREATE UNIQUE INDEX "Notification_userId_eventKey_key" ON "Notification"("userId", "eventKey");
CREATE INDEX "NotificationOutbox_processedAt_id_idx" ON "NotificationOutbox"("processedAt", "id");
