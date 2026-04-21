const { createEntrypoint } = require('../../shared/entrypoint');
const notificationService = require('../../shared/services/notification');

exports.main = createEntrypoint({
  pullInAppAlerts: notificationService.pullInAppAlerts,
  ackAlert: notificationService.ackAlert,
  dispatchPendingNotifications: notificationService.dispatchPendingNotifications,
});
