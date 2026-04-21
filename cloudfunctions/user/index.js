const { createEntrypoint } = require('../../shared/entrypoint');
const userService = require('../../shared/services/user');

exports.main = createEntrypoint({
  getProfile: userService.getProfile,
  updateProfile: userService.updateProfile,
  setTeamDisplayName: userService.setTeamDisplayName,
});
