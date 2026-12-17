import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../dist/generated/prisma/client.js';
import { NotificationsService } from '../dist/notifications/notifications.service.js';

assert.equal(process.env.NOTIFICATIONS_TEST_DISPOSABLE, '1');
const p = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});
const service = new NotificationsService({ client: p });
let user, otherUser, notif1, notif2;

try {
  user = await p.user.create({
    data: {
      email: `${randomUUID()}@example.com`,
      passwordHash: 'fixture-hash',
      role: 'STUDENT',
      status: 'ACTIVE',
    },
  });

  otherUser = await p.user.create({
    data: {
      email: `${randomUUID()}@example.com`,
      passwordHash: 'fixture-hash',
      role: 'EMPLOYER',
      status: 'ACTIVE',
    },
  });

  // 1. Create notifications via service
  notif1 = await service.createNotification({
    userId: user.id,
    type: 'APPLICATION_SHORTLISTED',
    title: 'Shortlisted',
    body: 'You have been shortlisted',
    data: { note: 'Great profile' },
  });
  assert.equal(notif1.userId, user.id);
  assert.equal(notif1.readAt, null);

  notif2 = await service.createNotification({
    userId: user.id,
    type: 'INTERVIEW_INVITATION',
    title: 'Interview invitation',
    body: 'Interview proposed',
  });

  // 2. Query unread count
  const unreadCount = await service.getUnreadCount(user.id);
  assert.equal(unreadCount.unreadCount, 2);

  // 3. Query list
  const list = await service.getUserNotifications(user.id, {
    page: 1,
    limit: 10,
    unreadOnly: true,
  });
  assert.equal(list.total, 2);
  assert.equal(list.items.length, 2);

  // 4. Mark notif1 as read
  const readNotif1 = await service.markAsRead(user.id, notif1.id);
  assert.notEqual(readNotif1.readAt, null);

  // 5. Query unread count again
  const unreadCountAfter = await service.getUnreadCount(user.id);
  assert.equal(unreadCountAfter.unreadCount, 1);

  // 6. Isolation check: otherUser cannot access user's notification
  await assert.rejects(
    service.getNotificationById(otherUser.id, notif1.id),
    (e) => e.getResponse().code === 'NOTIFICATION_NOT_FOUND',
  );
  await assert.rejects(
    service.markAsRead(otherUser.id, notif1.id),
    (e) => e.getResponse().code === 'NOTIFICATION_NOT_FOUND',
  );

  // 7. Mark all as read
  const markAllResult = await service.markAllAsRead(user.id);
  assert.equal(markAllResult.updatedCount, 1);
  const unreadCountFinal = await service.getUnreadCount(user.id);
  assert.equal(unreadCountFinal.unreadCount, 0);

  const repeated = await Promise.all(
    [1, 2].map(() => service.markAsRead(user.id, notif1.id)),
  );
  assert.ok(repeated.every((record) => record.readAt));
  assert.ok(
    repeated.every(
      (record) => record.readAt.getTime() === readNotif1.readAt.getTime(),
    ),
  );
  // 8. Delete notification
  const delResult = await service.deleteNotification(user.id, notif1.id);
  assert.equal(delResult.success, true);
  notif1 = null;

  console.log(
    'PASS notification persist, inbox list, unread-count, mark-read, user isolation and delete on PostgreSQL',
  );
} finally {
  if (notif1) await p.notification.deleteMany({ where: { id: notif1.id } });
  if (notif2) await p.notification.deleteMany({ where: { id: notif2.id } });
  if (user) await p.user.deleteMany({ where: { id: user.id } });
  if (otherUser) await p.user.deleteMany({ where: { id: otherUser.id } });
  await p.$disconnect();
}
