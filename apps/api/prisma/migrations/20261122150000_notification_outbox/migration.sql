-- Every existing notification writer participates, including recruitment transactions.
CREATE TABLE "NotificationOutbox" (
  "id" BIGSERIAL PRIMARY KEY,
  "userId" UUID NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
  "event" TEXT NOT NULL,
  "payload" JSONB NOT NULL,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  "processedAt" TIMESTAMPTZ
);
CREATE INDEX "NotificationOutbox_pending_idx" ON "NotificationOutbox"("id") WHERE "processedAt" IS NULL;
CREATE FUNCTION enqueue_notification_event() RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO "NotificationOutbox"("userId","event","payload") VALUES (NEW."userId",'created',to_jsonb(NEW));
  ELSIF TG_OP = 'UPDATE' AND OLD."readAt" IS DISTINCT FROM NEW."readAt" THEN
    INSERT INTO "NotificationOutbox"("userId","event","payload") VALUES (NEW."userId",'read',jsonb_build_object('id',NEW."id"));
  ELSIF TG_OP = 'DELETE' THEN
    -- Parent-user cascades must not recreate a row referencing a deleted user.
    IF EXISTS(SELECT 1 FROM "User" WHERE "id"=OLD."userId") THEN
      INSERT INTO "NotificationOutbox"("userId","event","payload") VALUES (OLD."userId",'deleted',jsonb_build_object('id',OLD."id"));
    END IF;
  END IF;
  RETURN NULL;
END;
$$;
CREATE TRIGGER notification_outbox AFTER INSERT OR UPDATE OR DELETE ON "Notification"
FOR EACH ROW EXECUTE FUNCTION enqueue_notification_event();
