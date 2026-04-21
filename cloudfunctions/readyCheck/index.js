const { createEntrypoint } = require('../../shared/entrypoint');
const readyCheckService = require('../../shared/services/readyCheck');

exports.main = createEntrypoint({
  setReadyStatus: readyCheckService.setReadyStatus,
  getReadyBoard: readyCheckService.getReadyBoard,
  manualNudgeNotReady: readyCheckService.manualNudgeNotReady,
});
