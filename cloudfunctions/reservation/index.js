const { createEntrypoint } = require('../../shared/entrypoint');
const reservationService = require('../../shared/services/reservation');

exports.main = createEntrypoint({
  createReservation: reservationService.createReservation,
  listTeamReservations: reservationService.listTeamReservations,
  getReservationDetail: reservationService.getReservationDetail,
  respondParticipation: reservationService.respondParticipation,
  cancelReservation: reservationService.cancelReservation,
  completeReservation: reservationService.completeReservation,
});
