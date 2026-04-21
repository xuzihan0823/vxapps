const {
  COLLECTIONS,
  INVITE_STATUS,
  MESSAGE_TYPE,
} = require('../constants');
const { add, getById, list } = require('../dao');
const { AppError } = require('../errors');
const { assertRegisteredUser, assertWritableUser, requireGroupMember, requireTeamMember, roles } = require('../policies');
const { addHours, randomCode, requireString } = require('../utils');

async function sendTextMessage(ctx, event) {
  assertWritableUser(ctx);
  const groupId = requireString(event.groupId, 'groupId');
  await requireGroupMember(ctx, groupId);
  return add(ctx.db, COLLECTIONS.GROUP_MESSAGES, {
    groupId,
    senderUserId: ctx.currentUser._id,
    type: MESSAGE_TYPE.TEXT,
    payload: {
      content: requireString(event.content, 'content', 500),
    },
    createdAt: new Date().toISOString(),
  });
}

async function sendTeamInviteCard(ctx, event) {
  assertWritableUser(ctx);
  const groupId = requireString(event.groupId, 'groupId');
  const teamId = requireString(event.teamId, 'teamId');
  await requireGroupMember(ctx, groupId);
  const membership = await requireTeamMember(ctx, teamId, roles.TEAM_ADMIN);
  const team = await getById(ctx.db, COLLECTIONS.TEAMS, teamId);
  const now = new Date().toISOString();
  const invite = await add(ctx.db, COLLECTIONS.TEAM_INVITES, {
    teamId,
    code: randomCode(8),
    createdBy: ctx.currentUser._id,
    expiresAt: addHours(now, Number(process.env.DEFAULT_INVITE_EXPIRES_HOURS || 24)),
    usedBy: '',
    usedAt: '',
    status: INVITE_STATUS.ACTIVE,
    createdAt: now,
    updatedAt: now,
  });

  return add(ctx.db, COLLECTIONS.GROUP_MESSAGES, {
    groupId,
    senderUserId: ctx.currentUser._id,
    type: MESSAGE_TYPE.TEAM_INVITE_CARD,
    payload: {
      teamId,
      teamName: team ? team.name : '',
      inviteCode: invite.code,
      teamMemberRole: membership.role,
    },
    createdAt: now,
  });
}

async function sendReservationCard(ctx, event) {
  assertWritableUser(ctx);
  const groupId = requireString(event.groupId, 'groupId');
  const reservationId = requireString(event.reservationId, 'reservationId');
  await requireGroupMember(ctx, groupId);
  const reservation = await getById(ctx.db, COLLECTIONS.RESERVATIONS, reservationId);
  if (!reservation) {
    throw new AppError('NOT_FOUND', 'Reservation not found', 404);
  }
  await requireTeamMember(ctx, reservation.teamId);

  return add(ctx.db, COLLECTIONS.GROUP_MESSAGES, {
    groupId,
    senderUserId: ctx.currentUser._id,
    type: MESSAGE_TYPE.RESERVATION_CARD,
    payload: {
      reservationId,
      teamId: reservation.teamId,
      scheduledAt: reservation.scheduledAt,
      title: reservation.title,
    },
    createdAt: new Date().toISOString(),
  });
}

async function listMessages(ctx, event) {
  assertRegisteredUser(ctx);
  const groupId = requireString(event.groupId, 'groupId');
  await requireGroupMember(ctx, groupId);
  const limit = Number(event.limit) || 20;
  const cursor = Number(event.cursor) || 0;
  const messages = await list(ctx.db, COLLECTIONS.GROUP_MESSAGES, { groupId }, {
    orderBy: { field: 'createdAt', direction: 'desc' },
    skip: cursor,
    limit,
  });
  return {
    items: messages,
    nextCursor: messages.length === limit ? cursor + limit : null,
  };
}

module.exports = {
  listMessages,
  sendReservationCard,
  sendTeamInviteCard,
  sendTextMessage,
};
