const {
  COLLECTIONS,
  INVITE_STATUS,
  PARTICIPATION_STATUS,
  READY_STATUS,
  RESERVATION_STATUS,
  TEAM_STATUS,
  TEAM_TYPE,
} = require('../constants');
const { add, findOne, getById, list, updateById } = require('../dao');
const { createNotificationPair } = require('./common');
const { minutesBetween, nowIso } = require('../utils');

function reminderIntervalMinutes() {
  return Number(process.env.READY_REMINDER_INTERVAL_MINUTES || 5);
}

function reminderMaxMinutes() {
  return Number(process.env.READY_REMINDER_MAX_MINUTES || 30);
}

async function ensureReadyRecord(db, reservationId, userId, currentTime) {
  const existing = await findOne(db, COLLECTIONS.READY_STATUSES, { reservationId, userId });
  if (existing) {
    return existing;
  }
  return add(db, COLLECTIONS.READY_STATUSES, {
    reservationId,
    userId,
    status: READY_STATUS.UNKNOWN,
    createdAt: currentTime,
    updatedAt: currentTime,
  });
}

async function triggerReadyCheck(db, reservation, currentTime) {
  const participants = await list(db, COLLECTIONS.RESERVATION_PARTICIPANTS, {
    reservationId: reservation._id,
  });
  const activeParticipants = participants.filter((item) => item.status !== PARTICIPATION_STATUS.DECLINED);

  await Promise.all(activeParticipants.map((participant) => ensureReadyRecord(db, reservation._id, participant.userId, currentTime)));
  await Promise.all(activeParticipants.map((participant) => createNotificationPair(db, participant.userId, reservation._id, {
    kind: 'ready_check_start',
    reservationId: reservation._id,
    scheduledAt: reservation.scheduledAt,
    title: reservation.title,
  }, currentTime)));

  await updateById(db, COLLECTIONS.RESERVATIONS, reservation._id, {
    status: RESERVATION_STATUS.CHECKING_READY,
    readyCheckStartedAt: currentTime,
    lastReminderAt: currentTime,
    updatedAt: currentTime,
  });
}

async function remindPendingUsers(db, reservation, currentTime) {
  const startedAt = reservation.readyCheckStartedAt || reservation.scheduledAt;
  const elapsedMinutes = minutesBetween(startedAt, currentTime);
  if (elapsedMinutes < 0 || elapsedMinutes > reminderMaxMinutes()) {
    return 0;
  }

  if (reservation.lastReminderAt) {
    const sinceLastReminder = minutesBetween(reservation.lastReminderAt, currentTime);
    if (sinceLastReminder < reminderIntervalMinutes()) {
      return 0;
    }
  }

  const participants = await list(db, COLLECTIONS.RESERVATION_PARTICIPANTS, {
    reservationId: reservation._id,
  });
  const readyStatuses = await list(db, COLLECTIONS.READY_STATUSES, {
    reservationId: reservation._id,
  });

  const pendingUsers = participants
    .filter((item) => item.status !== PARTICIPATION_STATUS.DECLINED)
    .filter((item) => {
      const status = (readyStatuses.find((record) => record.userId === item.userId) || {}).status || READY_STATUS.UNKNOWN;
      return status !== READY_STATUS.READY;
    });

  await Promise.all(pendingUsers.map((participant) => createNotificationPair(db, participant.userId, reservation._id, {
    kind: 'ready_check_reminder',
    reservationId: reservation._id,
    scheduledAt: reservation.scheduledAt,
    title: reservation.title,
  }, currentTime)));

  if (pendingUsers.length) {
    await updateById(db, COLLECTIONS.RESERVATIONS, reservation._id, {
      lastReminderAt: currentTime,
      updatedAt: currentTime,
    });
  }

  return pendingUsers.length;
}

async function expireInvites(db, currentTime) {
  const invites = await list(db, COLLECTIONS.TEAM_INVITES, {
    status: INVITE_STATUS.ACTIVE,
  });

  let expiredCount = 0;
  for (const invite of invites) {
    if (new Date(invite.expiresAt).getTime() <= new Date(currentTime).getTime()) {
      expiredCount += 1;
      await updateById(db, COLLECTIONS.TEAM_INVITES, invite._id, {
        status: INVITE_STATUS.EXPIRED,
        updatedAt: currentTime,
      });
    }
  }

  return expiredCount;
}

async function archiveTemporaryTeams(db, currentTime) {
  const teams = await list(db, COLLECTIONS.TEAMS, {
    type: TEAM_TYPE.TEMPORARY,
    status: TEAM_STATUS.ACTIVE,
  });

  let archivedCount = 0;
  for (const team of teams) {
    const reservations = await list(db, COLLECTIONS.RESERVATIONS, { teamId: team._id }, {
      orderBy: { field: 'scheduledAt', direction: 'desc' },
    });
    const activeReservation = reservations.find((item) => [
      RESERVATION_STATUS.SCHEDULED,
      RESERVATION_STATUS.CHECKING_READY,
      RESERVATION_STATUS.IN_PROGRESS,
    ].includes(item.status));

    if (activeReservation) {
      continue;
    }

    const latestReservation = reservations[0];
    if (!latestReservation) {
      continue;
    }

    const ageMinutes = minutesBetween(latestReservation.scheduledAt, currentTime);
    if (ageMinutes >= 24 * 60) {
      archivedCount += 1;
      await updateById(db, COLLECTIONS.TEAMS, team._id, {
        status: TEAM_STATUS.ARCHIVED,
        updatedAt: currentTime,
      });
    }
  }

  return archivedCount;
}

async function tick(ctx) {
  const currentTime = nowIso();
  const scheduledReservations = await list(ctx.db, COLLECTIONS.RESERVATIONS, {
    status: RESERVATION_STATUS.SCHEDULED,
  });
  const checkingReservations = await list(ctx.db, COLLECTIONS.RESERVATIONS, {
    status: RESERVATION_STATUS.CHECKING_READY,
  });

  let activatedCount = 0;
  let reminderCount = 0;

  for (const reservation of scheduledReservations) {
    if (new Date(reservation.scheduledAt).getTime() <= new Date(currentTime).getTime()) {
      activatedCount += 1;
      await triggerReadyCheck(ctx.db, reservation, currentTime);
    }
  }

  for (const reservation of checkingReservations) {
    reminderCount += await remindPendingUsers(ctx.db, reservation, currentTime);
  }

  const expiredInviteCount = await expireInvites(ctx.db, currentTime);
  const archivedTeamCount = await archiveTemporaryTeams(ctx.db, currentTime);

  return {
    activatedCount,
    reminderCount,
    expiredInviteCount,
    archivedTeamCount,
  };
}

module.exports = {
  tick,
};
