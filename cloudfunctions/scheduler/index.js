const { createEntrypoint } = require('../../shared/entrypoint');
const schedulerService = require('../../shared/services/scheduler');

exports.main = createEntrypoint({
  tick: schedulerService.tick,
});
