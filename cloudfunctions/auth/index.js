const { createEntrypoint } = require('../../shared/entrypoint');
const authService = require('../../shared/services/auth');

exports.main = createEntrypoint({
  login: authService.login,
});
