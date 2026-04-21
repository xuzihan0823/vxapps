const { createEntrypoint } = require('../../shared/entrypoint');
const adminService = require('../../shared/services/admin');

exports.main = createEntrypoint({
  getDashboard: adminService.getDashboard,
  listUsers: adminService.listUsers,
  getUserDetail: adminService.getUserDetail,
  banUser: adminService.banUser,
  unbanUser: adminService.unbanUser,
  listAdmins: adminService.listAdmins,
  addAdmin: adminService.addAdmin,
  updateAdminRole: adminService.updateAdminRole,
  disableAdmin: adminService.disableAdmin,
  listAuditLogs: adminService.listAuditLogs,
});
