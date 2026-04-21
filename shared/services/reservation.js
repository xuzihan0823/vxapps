const {
  COLLECTIONS,
  MESSAGE_TYPE,
  PARTICIPATION_STATUS,
  READY_STATUS,
  RESERVATION_STATUS,
} = require('../constants');
const { add, getById, list, updateById } = require('../dao');
const { AppError } = require('../errors');
const { assertRegisteredUser, assertWritableUser, requireTeam, requireTeamMember, roles } = require('../policies');
const { createSystemMessage, getUsersByIds, listActiveTeamMembers } = require('./common');
const { nowIso, requireString } = require('../utils');

async function createReservation(ctx, event) {
  assertWritableUser(ctx);
  const teamId = requireString(event.teamId, 'teamId');
  const gameId = requireString(event.gameId, 'gameId');
  const scheduledAt = requireString(event.scheduledAt, 'scheduledAt');
  const team = await requireTeam(ctx.db, teamId);
  await requireTeamMember(ctx, teamId);

  const game = await getById(ctx.db, COLLECTIONS.GAMES, gameId);
  if (!game || game.status !== 'active') {
    throw new AppError('INVALID_GAME', 'Game is not available');
  }

  const currentTime = nowIso();
  const reservation = await add(ctx.db, COLLECTIONS.RESERVATIONS, {
    teamId,
    groupId: team.sourceGroupId || '',
    gameId,
    title: game.name,
    scheduledAt,
    createdBy: ctx.currentUser._id,
    status: RESERVATION_STATUS.SCHEDULED,
    readyCheckStartedAt: '',
    lastReminderAt: '',
    createdAt: currentTime,
    updatedAt: currentTime,
  });

  const members = await listActiveTeamMembers(ctx.db, teamId);
  await Promise.all(members.map((member) => add(ctx.db, COLLECTIONS.RESERVATION_PARTICIPANTS, {
    reservationId: reservation._id,
    userId: member.userId,
    status: PARTICIPATION_STATUS.INVITED,
    createdAt: currentTime,
    updatedAt: currentTime,
  })));

  if (team.sourceGroupId) {
    await createSystemMessage(ctx.db, team.sourceGroupId, MESSAGE_TYPE.RESERVATION_CARD, {
      reservationId: reservation._id,
      teamId,
      gameId,
      gameName: game.name,
      scheduledAt,
    }, currentTime);
  }

  return reservation;
}

async function listTeamReservations(ctx, event) {
  assertRegisteredUser(ctx);
  const teamId = requireString(event.teamId, 'teamId');
  await requireTeamMember(ctx, teamId);
  const query = { teamId };
  if (event.status) {
    query.status = event.status;
  }
  return list(ctx.db, COLLECTIONS.RESERVATIONS, query, {
    orderBy: { field: 'scheduledAt', direction: 'desc' },
  });
}

async function getReservationDetail(ctx, event) {
  assertRegisteredUser(ctx);
  const reservationId = requireString(event.reservationId, 'reservationId');
  const reservation = await getById(ctx.db, COLLECTIONS.RESERVATIONS, reservationId);
  if (!reservation) {
    throw new AppError('NOT_FOUND', 'Reservation not found', 404);
  }
  await requireTeamMember(ctx, reservation.teamId);

  const participants = await list(ctx.db, COLLECTIONS.RESERVATION_PARTICIPANTS, {
    reservationId,
  });
  const readyStatuses = await list(ctx.db, COLLECTIONS.READY_STATUSES, {
    reservationId,
  });
  const usersById = await getUsersByIds(ctx.db, participants.map((item) => item.userId));

  return {
    ...reservation,
    participants: participants.map((participant) => ({
      ...participant,
      readyStatus: (readyStatuses.find((item) => item.userId === participant.userId) || {}).status || READY_STATUS.UNKNOWN,
      user: usersById.get(participant.userId) || null,
    })),
  };
}

async function respondParticipation(ctx, event) {
  assertWritableUser(ctx);
  const reservationId = requireString(event.reservationId, 'reservationId');
  const action = requireString(event.action, 'action');
  const participant = (await list(ctx.db, COLLECTIONS.RESERVATION_PARTICIPANTS, {
    reservationId,
    userId: ctx.currentUser._id,
  }))[0];

  if (!participant) {
    throw new AppError('FORBIDDEN', 'Not a participant', 403);
  }

  const status = action === 'declined'
    ? PARTICIPATION_STATUS.DECLINED
    : PARTICIPATION_STATUS.ACCEPTED;

  return updateById(ctx.db, COLLECTIONS.RESERVATION_PARTICIPANTS, participant._id, {
    status,
    updatedAt: nowIso(),
  });
}

async function cancelReservation(ctx, event) {
  assertWritableUser(ctx);
  const reservationId = requireString(event.reservationId, 'reservationId');
  const reservation = await getById(ctx.db, COLLECTIONS.RESERVATIONS, reservationId);
  if (!reservation) {
    throw new AppError('NOT_FOUND', 'Reservation not found', 404);
  }
  await requireTeamMember(ctx, reservation.teamId, roles.TEAM_ADMIN);
  return updateById(ctx.db, COLLECTIONS.RESERVATIONS, reservationId, {
    status: RESERVATION_STATUS.CANCELLED,
    updatedAt: nowIso(),
  });
}

async function completeReservation(ctx, event) {
  assertWritableUser(ctx);
  const reservationId = requireString(event.reservationId, 'reservationId');
  const reservation = await getById(ctx.db, COLLECTIONS.RESERVATIONS, reservationId);
  if (!reservation) {
    throw new AppError('NOT_FOUND', 'Reservation not found', 404);
  }
  await requireTeamMember(ctx, reservation.teamId, roles.TEAM_ADMIN);
  return updateById(ctx.db, COLLECTIONS.RESERVATIONS, reservationId, {
    status: RESERVATION_STATUS.COMPLETED,
    updatedAt: nowIso(),
  });
}

module.exports = {
  cancelReservation,
  completeReservation,
  createReservation,
  getReservationDetail,
  listTeamReservations,
  respondParticipation,
};
