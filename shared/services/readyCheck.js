const {
  COLLECTIONS,
  MESSAGE_TYPE,
  PARTICIPATION_STATUS,
  READY_STATUS,
  RESERVATION_STATUS,
} = require('../constants');
const { add, findOne, getById, list, updateById } = require('../dao');
const { AppError } = require('../errors');
const { assertRegisteredUser, assertWritableUser, requireTeamMember, roles } = require('../policies');
const { createNotificationPair, createSystemMessage, getUsersByIds } = require('./common');
const { nowIso, requireString } = require('../utils');

async function setReadyStatus(ctx, event) {
  assertWritableUser(ctx);
  const reservationId = requireString(event.reservationId, 'reservationId');
  const status = requireString(event.status, 'status');
  if (![READY_STATUS.READY, READY_STATUS.NOT_READY].includes(status)) {
    throw new AppError('INVALID_ARGUMENT', 'status must be ready or not_ready');
  }
  const reservation = await getById(ctx.db, COLLECTIONS.RESERVATIONS, reservationId);
  if (!reservation) {
    throw new AppError('NOT_FOUND', 'Reservation not found', 404);
  }
  if (![RESERVATION_STATUS.SCHEDULED, RESERVATION_STATUS.CHECKING_READY].includes(reservation.status)) {
    throw new AppError('INVALID_STATUS', 'Reservation cannot accept ready updates');
  }

  const participant = await findOne(ctx.db, COLLECTIONS.RESERVATION_PARTICIPANTS, {
    reservationId,
    userId: ctx.currentUser._id,
  });
  if (!participant || participant.status === PARTICIPATION_STATUS.DECLINED) {
    throw new AppError('FORBIDDEN', 'You are not an active participant', 403);
  }

  const existing = await findOne(ctx.db, COLLECTIONS.READY_STATUSES, {
    reservationId,
    userId: ctx.currentUser._id,
  });
  const currentTime = nowIso();
  let readyRecord;

  if (existing) {
    readyRecord = await updateById(ctx.db, COLLECTIONS.READY_STATUSES, existing._id, {
      status,
      updatedAt: currentTime,
    });
  } else {
    readyRecord = await add(ctx.db, COLLECTIONS.READY_STATUSES, {
      reservationId,
      userId: ctx.currentUser._id,
      status,
      updatedAt: currentTime,
      createdAt: currentTime,
    });
  }

  const teamMembership = await requireTeamMember(ctx, reservation.teamId);
  if (teamMembership && reservation.groupId) {
    await createSystemMessage(ctx.db, reservation.groupId, MESSAGE_TYPE.READY_STATUS_CARD, {
      reservationId,
      userId: ctx.currentUser._id,
      status,
    }, currentTime);
  }

  return readyRecord;
}

async function getReadyBoard(ctx, event) {
  assertRegisteredUser(ctx);
  const reservationId = requireString(event.reservationId, 'reservationId');
  const reservation = await getById(ctx.db, COLLECTIONS.RESERVATIONS, reservationId);
  if (!reservation) {
    throw new AppError('NOT_FOUND', 'Reservation not found', 404);
  }
  await requireTeamMember(ctx, reservation.teamId);

  const participants = await list(ctx.db, COLLECTIONS.RESERVATION_PARTICIPANTS, { reservationId });
  const readyStatuses = await list(ctx.db, COLLECTIONS.READY_STATUSES, { reservationId });
  const usersById = await getUsersByIds(ctx.db, participants.map((item) => item.userId));

  return participants.map((participant) => ({
    userId: participant.userId,
    participationStatus: participant.status,
    readyStatus: (readyStatuses.find((item) => item.userId === participant.userId) || {}).status || READY_STATUS.UNKNOWN,
    user: usersById.get(participant.userId) || null,
  }));
}

async function manualNudgeNotReady(ctx, event) {
  assertWritableUser(ctx);
  const reservationId = requireString(event.reservationId, 'reservationId');
  const reservation = await getById(ctx.db, COLLECTIONS.RESERVATIONS, reservationId);
  if (!reservation) {
    throw new AppError('NOT_FOUND', 'Reservation not found', 404);
  }
  await requireTeamMember(ctx, reservation.teamId, roles.TEAM_ADMIN);

  const participants = await list(ctx.db, COLLECTIONS.RESERVATION_PARTICIPANTS, { reservationId });
  const readyStatuses = await list(ctx.db, COLLECTIONS.READY_STATUSES, { reservationId });
  const pendingUsers = participants
    .filter((participant) => participant.status !== PARTICIPATION_STATUS.DECLINED)
    .filter((participant) => {
      const status = (readyStatuses.find((item) => item.userId === participant.userId) || {}).status || READY_STATUS.UNKNOWN;
      return status !== READY_STATUS.READY;
    });

  const currentTime = nowIso();
  await Promise.all(pendingUsers.map((participant) => createNotificationPair(ctx.db, participant.userId, reservationId, {
    kind: 'manual_ready_nudge',
    reservationId,
    scheduledAt: reservation.scheduledAt,
  }, currentTime)));

  return {
    nudgedUserIds: pendingUsers.map((item) => item.userId),
    count: pendingUsers.length,
  };
}

module.exports = {
  getReadyBoard,
  manualNudgeNotReady,
  setReadyStatus,
};
