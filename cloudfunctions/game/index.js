const { createEntrypoint } = require('../../shared/entrypoint');
const gameService = require('../../shared/services/game');

exports.main = createEntrypoint({
  listGames: gameService.listGames,
  adminSeedGames: gameService.adminSeedGames,
});
