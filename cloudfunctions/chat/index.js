const { createEntrypoint } = require('../../shared/entrypoint');
const chatService = require('../../shared/services/chat');

exports.main = createEntrypoint({
  sendTextMessage: chatService.sendTextMessage,
  sendTeamInviteCard: chatService.sendTeamInviteCard,
  sendReservationCard: chatService.sendReservationCard,
  listMessages: chatService.listMessages,
});
