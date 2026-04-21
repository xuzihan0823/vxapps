const { createEntrypoint } = require('../../shared/entrypoint');
const teamService = require('../../shared/services/team');

exports.main = createEntrypoint({
  createTeam: teamService.createTeam,
  listMyTeams: teamService.listMyTeams,
  getTeamDetail: teamService.getTeamDetail,
  generateInviteCode: teamService.generateInviteCode,
  joinTeamByCode: teamService.joinTeamByCode,
  leaveTeam: teamService.leaveTeam,
  archiveTeam: teamService.archiveTeam,
});
