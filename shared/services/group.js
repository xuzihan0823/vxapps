const { COLLECTIONS, GROUP_ROLE } = require('../constants');
const { add, getById, list, removeById } = require('../dao');
const { assertRegisteredUser, assertWritableUser, requireGroup, requireGroupMember, roles } = require('../policies');
const { getUsersByIds } = require('./common');
const { nowIso, requireString } = require('../utils');

async function createGroup(ctx, event) {
  assertWritableUser(ctx);
  const currentTime = nowIso();
  const group = await add(ctx.db, COLLECTIONS.GROUPS, {
    name: requireString(event.name, 'name', 48),
    avatarUrl: event.avatarUrl || '',
    ownerUserId: ctx.currentUser._id,
    status: 'active',
    createdAt: currentTime,
    updatedAt: currentTime,
  });

  await add(ctx.db, COLLECTIONS.GROUP_MEMBERS, {
    groupId: group._id,
    userId: ctx.currentUser._id,
    role: GROUP_ROLE.OWNER,
    joinedAt: currentTime,
  });

  return group;
}

async function listMyGroups(ctx) {
  assertRegisteredUser(ctx);
  const memberships = await list(ctx.db, COLLECTIONS.GROUP_MEMBERS, {
    userId: ctx.currentUser._id,
  });
  const groups = await Promise.all(memberships.map((item) => getById(ctx.db, COLLECTIONS.GROUPS, item.groupId)));
  return groups.filter(Boolean).map((group) => {
    const membership = memberships.find((item) => item.groupId === group._id);
    return {
      ...group,
      membershipRole: membership ? membership.role : null,
    };
  });
}

async function getGroupDetail(ctx, event) {
  assertRegisteredUser(ctx);
  const groupId = requireString(event.groupId, 'groupId');
  const group = await requireGroup(ctx.db, groupId);
  await requireGroupMember(ctx, groupId);

  const members = await list(ctx.db, COLLECTIONS.GROUP_MEMBERS, { groupId });
  const usersById = await getUsersByIds(ctx.db, members.map((item) => item.userId));

  return {
    ...group,
    members: members.map((member) => ({
      ...member,
      user: usersById.get(member.userId) || null,
    })),
  };
}

async function addGroupMember(ctx, event) {
  assertWritableUser(ctx);
  const groupId = requireString(event.groupId, 'groupId');
  const userId = requireString(event.userId, 'userId');
  await requireGroupMember(ctx, groupId, roles.GROUP_ADMIN);

  const existing = await list(ctx.db, COLLECTIONS.GROUP_MEMBERS, { groupId, userId });
  if (existing.length) {
    return existing[0];
  }

  return add(ctx.db, COLLECTIONS.GROUP_MEMBERS, {
    groupId,
    userId,
    role: GROUP_ROLE.MEMBER,
    joinedAt: nowIso(),
  });
}

async function removeGroupMember(ctx, event) {
  assertWritableUser(ctx);
  const groupId = requireString(event.groupId, 'groupId');
  const userId = requireString(event.userId, 'userId');
  await requireGroupMember(ctx, groupId, roles.GROUP_ADMIN);

  const memberships = await list(ctx.db, COLLECTIONS.GROUP_MEMBERS, { groupId, userId });
  if (memberships[0]) {
    await removeById(ctx.db, COLLECTIONS.GROUP_MEMBERS, memberships[0]._id);
  }
  return { success: true };
}

module.exports = {
  addGroupMember,
  createGroup,
  getGroupDetail,
  listMyGroups,
  removeGroupMember,
};
