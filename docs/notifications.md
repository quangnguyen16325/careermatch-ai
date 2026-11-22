# Notification inbox and committed realtime delivery — CM-092/CM-093

The notification table is the durable inbox. Every request derives the current user from the validated session; notification detail/read/delete are scoped to that owner and return NOTIFICATION_NOT_FOUND for another user's ID.

## Inbox API

All routes require a bearer token:

- `GET /api/v1/notifications?page=1&limit=20&unreadOnly=true&type=...`: `items`, `total`, `page`, `limit`, `totalPages`, `unreadCount`. Limit is at most 100; type must be a NotificationType enum.
- `GET /api/v1/notifications/unread-count`: current user's unread count.
- `GET /api/v1/notifications/:id`: owned record.
- `PATCH /api/v1/notifications/:id/read`: idempotent conditional read acknowledgement; concurrent calls preserve the first persisted read timestamp.
- `PATCH /api/v1/notifications/read` with optional `ids` (at most 100 UUIDs): marks those owned unread records; omitted/empty IDs mean all unread.
- `PATCH` or `POST /api/v1/notifications/read-all`: explicit mark-all acknowledgement.
- `DELETE /api/v1/notifications/:id`: owned dismissal.

There is no public create-notification endpoint. Trusted domain services may use `createNotification(dto, tx?)`. Supply a stable recipient-scoped `eventKey` when an upstream event may be retried; its unique constraint makes concurrent retries produce one inbox record and one create event. Existing recruitment transitions also use state comparisons to reject duplicate actions.

## Transactional delivery

The additive SQL migrations create NotificationOutbox and a trigger on Notification insert/read/delete. All existing direct `tx.notification.create` domain writers therefore participate without bypassing their business transactions. A rolled-back transaction leaves neither an inbox record nor a delivery event.

A worker claims committed pending events with PostgreSQL `FOR UPDATE SKIP LOCKED`, delivers through the gateway and marks events processed. Concurrent API workers share claims; the Redis adapter reaches sockets on other instances. Failed delivery leaves events pending for retry. Processed outbox entries are removed after one day in bounded batches; inbox records remain until their owner dismisses them.

Realtime is a best-effort hint, not a replacement for the inbox. A disconnect or process crash can interrupt delivery; reconnecting clients must fetch the inbox/unread count. Retry after a partial transport failure can repeat a hint, so clients must upsert/deduplicate by notification ID and must not increment a badge blindly. Subscription to the canonical `notification:new` event is sufficient; `notification` is a compatibility alias and must not be treated as another notification. No exactly-once transport guarantee is claimed.

## Socket contract and privacy

Connect to `/socket.io/` on the frontend origin using `auth: { token: accessToken }`; an Authorization header is also supported for non-browser clients. Do not put tokens in URL query parameters. Nginx proxies WebSocket upgrade and polling traffic to the API.

Connections require the configured `WEB_ORIGIN`, a valid active session and the authenticated user's room. There is no client-controlled join-user-room endpoint. The gateway rechecks token expiry, session revocation and account status **before every private delivery**, including remote sockets reached through Redis. Failed authorization disconnects the socket without sending the event. Refresh/reconnect with a valid token when necessary; do not persist bearer tokens in URLs or browser storage.

Events:

- `connected`: authenticated user ID, no business data.
- `notification:new` / compatibility `notification`: committed notification record.
- `notification:read`: ID and current unread count.
- `notification:deleted`: dismissed ID.
- `notification:unread-count`: authoritative count hint; re-read the API after reconnect.

When REDIS_URL is configured, startup requires a successful bounded Redis connection instead of silently splitting multi-instance delivery into local-only rooms. Connection errors do not log the Redis URL/password. When Redis is deliberately not configured, a single API instance uses the memory adapter. A Redis connection lost after startup requires restoring/restarting the service; durable inbox/outbox data remains available for recovery. Redis must remain trusted internal infrastructure, as required by the [Socket.IO adapter](https://socket.io/docs/v4/redis-adapter/). Bounded connection behavior follows the [node-redis connection options](https://redis.io/docs/latest/develop/clients/nodejs/produsage/).

## Verification

In an isolated Compose stack, CI runs:

```bash
docker compose exec -T -e NOTIFICATIONS_TEST_DISPOSABLE=1 api node test/notifications.database.mjs
docker compose exec -T -e NOTIFICATIONS_TEST_DISPOSABLE=1 api node test/notifications.realtime.mjs
```

The first verifies real inbox CRUD, unread counts, ownership and concurrent read acknowledgements. The second starts a second real API process against the same PostgreSQL/Redis and verifies Nginx WebSocket delivery, an actual apply/shortlist domain event on both replicas, cross-user isolation, rollback with no leaked event, idempotent concurrent helper retries, reconnect catch-up semantics, committed read hints, revocation privacy and untrusted-Origin rejection. Synthetic users/records and the secondary process are cleaned up.

No notification frontend inbox/bell screen is claimed by this backend PR. The new migration must run before starting the updated API; Docker's migration dependency already enforces that order.
