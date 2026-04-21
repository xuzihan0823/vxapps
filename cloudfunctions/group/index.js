const { createEntrypoint } = require('../../shared/entrypoint');
const groupService = require('../../shared/services/group');

exports.main = createEntrypoint({
  createGroup: groupService.createGroup,
  listMyGroups: groupService.listMyGroups,
  getGroupDetail: groupService.getGroupDetail,
  addGroupMember: groupService.addGroupMember,
  removeGroupMember: groupService.removeGroupMember,
});
