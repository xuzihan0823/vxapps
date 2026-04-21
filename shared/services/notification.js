const { COLLECTIONS, NOTIFICATION_STATUS, NOTIFICATION_TYPE } = require('../constants');
const { getById, list, updateById } = require('../dao');
const { AppError } = require('../errors');
const { assertRegisteredUser } = require('../policies');
const { nowIso, requireString } = require('../utils');

async function pullInAppAlerts(ctx) {
  assertRegisteredUser(ctx);
  const alerts = await list(ctx.db, COLLECTIONS.NOTIFICATIONS, {
    userId: ctx.currentUser._id,
    type: NOTIFICATION_TYPE.IN_APP_RING,
    status: NOTIFICATION_STATUS.PENDING,
  }, {
    orderBy: { field: 'createdAt', direction: 'desc' },
  });
  return alerts;
}

async function ackAlert(ctx, event) {
  assertRegisteredUser(ctx);
  const notificationId = requireString(event.notificationId, 'notificationId');
  const notification = await getById(ctx.db, COLLECTIONS.NOTIFICATIONS, notificationId);
  if (!notification || notification.userId !== ctx.currentUser._id) {
    throw new AppError('NOT_FOUND', 'Notification not found', 404);
  }
  return updateById(ctx.db, COLLECTIONS.NOTIFICATIONS, notificationId, {
    status: NOTIFICATION_STATUS.ACKNOWLEDGED,
    updatedAt: nowIso(),
  });
}

async function dispatchPendingNotifications(ctx) {
  const notifications = await list(ctx.db, COLLECTIONS.NOTIFICATIONS, {
    type: NOTIFICATION_TYPE.SUBSCRIPTION,
    status: NOTIFICATION_STATUS.PENDING,
  }, {
    orderBy: { field: 'createdAt', direction: 'asc' },
  });

  const updated = [];
  for (const notification of notifications) {
    updated.push(await updateById(ctx.db, COLLECTIONS.NOTIFICATIONS, notification._id, {
      status: NOTIFICATION_STATUS.SENT,
      sentAt: nowIso(),
      updatedAt: nowIso(),
    }));
  }

  return {
    processed: updated.length,
  };
}

module.exports = {
  ackAlert,
  dispatchPendingNotifications,
  pullInAppAlerts,
};
