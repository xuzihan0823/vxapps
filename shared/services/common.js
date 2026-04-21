const { COLLECTIONS, MESSAGE_TYPE, NOTIFICATION_STATUS, NOTIFICATION_TYPE } = require('../constants');
const { add, getById, list } = require('../dao');
const { nowIso, toMap, uniq } = require('../utils');

async function getUsersByIds(db, userIds) {
  const uniqueIds = uniq(userIds);
  const users = await Promise.all(uniqueIds.map((id) => getById(db, COLLECTIONS.USERS, id)));
  return toMap(users.filter(Boolean));
}

async function getTeamsByIds(db, teamIds) {
  const uniqueIds = uniq(teamIds);
  const teams = await Promise.all(uniqueIds.map((id) => getById(db, COLLECTIONS.TEAMS, id)));
  return toMap(teams.filter(Boolean));
}

async function getGroupsByIds(db, groupIds) {
  const uniqueIds = uniq(groupIds);
  const groups = await Promise.all(uniqueIds.map((id) => getById(db, COLLECTIONS.GROUPS, id)));
  return toMap(groups.filter(Boolean));
}

async function createNotificationPair(db, userId, reservationId, templateData, now = nowIso()) {
  await add(db, COLLECTIONS.NOTIFICATIONS, {
    userId,
    reservationId,
    type: NOTIFICATION_TYPE.SUBSCRIPTION,
    status: NOTIFICATION_STATUS.PENDING,
    templateData,
    sentAt: '',
    createdAt: now,
    updatedAt: now,
  });

  await add(db, COLLECTIONS.NOTIFICATIONS, {
    userId,
    reservationId,
    type: NOTIFICATION_TYPE.IN_APP_RING,
    status: NOTIFICATION_STATUS.PENDING,
    templateData,
    sentAt: '',
    createdAt: now,
    updatedAt: now,
  });
}

async function createSystemMessage(db, groupId, type, payload, now = nowIso()) {
  return add(db, COLLECTIONS.GROUP_MESSAGES, {
    groupId,
    senderUserId: '',
    type,
    payload,
    createdAt: now,
  });
}

async function createGroupNotice(db, groupId, content, now = nowIso()) {
  return createSystemMessage(db, groupId, MESSAGE_TYPE.SYSTEM_NOTICE, { content }, now);
}

async function listActiveTeamMembers(db, teamId) {
  return list(db, COLLECTIONS.TEAM_MEMBERS, { teamId }, { orderBy: { field: 'joinedAt', direction: 'asc' } });
}

module.exports = {
  createGroupNotice,
  createNotificationPair,
  createSystemMessage,
  getGroupsByIds,
  getTeamsByIds,
  getUsersByIds,
  listActiveTeamMembers,
};
