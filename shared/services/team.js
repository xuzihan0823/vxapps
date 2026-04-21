const {
  COLLECTIONS,
  INVITE_STATUS,
  MESSAGE_TYPE,
  TEAM_ROLE,
  TEAM_STATUS,
  TEAM_TYPE,
} = require('../constants');
const { add, findOne, getById, list, removeById, updateById } = require('../dao');
const { AppError } = require('../errors');
const { assertRegisteredUser, assertWritableUser, requireGroupMember, requireTeam, requireTeamMember, roles } = require('../policies');
const { createGroupNotice, getUsersByIds } = require('./common');
const { addHours, nowIso, randomCode, requireString } = require('../utils');

function inviteExpiryHours() {
  return Number(process.env.DEFAULT_INVITE_EXPIRES_HOURS || 24);
}

async function createTeam(ctx, event) {
  assertWritableUser(ctx);
  const currentTime = nowIso();
  const type = event.type || TEAM_TYPE.PERSISTENT;
  const sourceGroupId = event.sourceGroupId || '';
  if (![TEAM_TYPE.PERSISTENT, TEAM_TYPE.TEMPORARY].includes(type)) {
    throw new AppError('INVALID_TEAM_TYPE', 'Invalid team type');
  }

  if (sourceGroupId) {
    await requireGroupMember(ctx, sourceGroupId);
  }

  const team = await add(ctx.db, COLLECTIONS.TEAMS, {
    name: requireString(event.name, 'name', 48),
    avatarUrl: event.avatarUrl || '',
    type,
    ownerUserId: ctx.currentUser._id,
    sourceGroupId,
    status: TEAM_STATUS.ACTIVE,
    createdAt: currentTime,
    updatedAt: currentTime,
  });

  await add(ctx.db, COLLECTIONS.TEAM_MEMBERS, {
    teamId: team._id,
    userId: ctx.currentUser._id,
    role: TEAM_ROLE.OWNER,
    displayName: ctx.currentUser.nickname,
    joinedAt: currentTime,
    updatedAt: currentTime,
  });

  if (sourceGroupId) {
    await createGroupNotice(ctx.db, sourceGroupId, `创建了队伍「${team.name}」`, currentTime);
  }

  return team;
}

async function listMyTeams(ctx) {
  assertRegisteredUser(ctx);
  const memberships = await list(ctx.db, COLLECTIONS.TEAM_MEMBERS, {
    userId: ctx.currentUser._id,
  });
  const teams = await Promise.all(memberships.map((item) => getById(ctx.db, COLLECTIONS.TEAMS, item.teamId)));
  return teams.filter(Boolean).map((team) => {
    const membership = memberships.find((item) => item.teamId === team._id);
    return {
      ...team,
      membershipRole: membership ? membership.role : null,
      displayName: membership ? membership.displayName : null,
    };
  });
}

async function getTeamDetail(ctx, event) {
  assertRegisteredUser(ctx);
  const teamId = requireString(event.teamId, 'teamId');
  const team = await requireTeam(ctx.db, teamId);
  await requireTeamMember(ctx, teamId);

  const members = await list(ctx.db, COLLECTIONS.TEAM_MEMBERS, { teamId });
  const usersById = await getUsersByIds(ctx.db, members.map((item) => item.userId));

  return {
    ...team,
    members: members.map((member) => ({
      ...member,
      user: usersById.get(member.userId) || null,
    })),
  };
}

async function generateInviteCode(ctx, event) {
  assertWritableUser(ctx);
  const teamId = requireString(event.teamId, 'teamId');
  const team = await requireTeam(ctx.db, teamId);
  await requireTeamMember(ctx, teamId, roles.TEAM_ADMIN);

  const currentTime = nowIso();
  const invite = await add(ctx.db, COLLECTIONS.TEAM_INVITES, {
    teamId,
    code: randomCode(8),
    createdBy: ctx.currentUser._id,
    expiresAt: addHours(currentTime, inviteExpiryHours()),
    usedBy: '',
    usedAt: '',
    status: INVITE_STATUS.ACTIVE,
    createdAt: currentTime,
    updatedAt: currentTime,
  });

  if (team.sourceGroupId) {
    await add(ctx.db, COLLECTIONS.GROUP_MESSAGES, {
      groupId: team.sourceGroupId,
      senderUserId: ctx.currentUser._id,
      type: MESSAGE_TYPE.TEAM_INVITE_CARD,
      payload: {
        teamId,
        teamName: team.name,
        inviteCode: invite.code,
      },
      createdAt: currentTime,
    });
  }

  return invite;
}

async function joinTeamByCode(ctx, event) {
  assertWritableUser(ctx);
  const code = requireString(event.code, 'code', 16).toUpperCase();
  const invite = await findOne(ctx.db, COLLECTIONS.TEAM_INVITES, {
    code,
    status: INVITE_STATUS.ACTIVE,
  });

  if (!invite) {
    throw new AppError('INVALID_INVITE_CODE', 'Invite code is invalid');
  }
  if (new Date(invite.expiresAt).getTime() <= Date.now()) {
    await updateById(ctx.db, COLLECTIONS.TEAM_INVITES, invite._id, {
      status: INVITE_STATUS.EXPIRED,
      updatedAt: nowIso(),
    });
    throw new AppError('EXPIRED_INVITE_CODE', 'Invite code has expired');
  }

  const existing = await findOne(ctx.db, COLLECTIONS.TEAM_MEMBERS, {
    teamId: invite.teamId,
    userId: ctx.currentUser._id,
  });
  if (existing) {
    throw new AppError('ALREADY_TEAM_MEMBER', 'Already a team member');
  }

  const currentTime = nowIso();
  const member = await add(ctx.db, COLLECTIONS.TEAM_MEMBERS, {
    teamId: invite.teamId,
    userId: ctx.currentUser._id,
    role: TEAM_ROLE.MEMBER,
    displayName: ctx.currentUser.nickname,
    joinedAt: currentTime,
    updatedAt: currentTime,
  });

  await updateById(ctx.db, COLLECTIONS.TEAM_INVITES, invite._id, {
    status: INVITE_STATUS.USED,
    usedBy: ctx.currentUser._id,
    usedAt: currentTime,
    updatedAt: currentTime,
  });

  return member;
}

async function leaveTeam(ctx, event) {
  assertWritableUser(ctx);
  const teamId = requireString(event.teamId, 'teamId');
  const membership = await requireTeamMember(ctx, teamId);
  await removeById(ctx.db, COLLECTIONS.TEAM_MEMBERS, membership._id);
  return { success: true };
}

async function archiveTeam(ctx, event) {
  assertWritableUser(ctx);
  const teamId = requireString(event.teamId, 'teamId');
  await requireTeamMember(ctx, teamId, roles.TEAM_ADMIN);
  return updateById(ctx.db, COLLECTIONS.TEAMS, teamId, {
    status: TEAM_STATUS.ARCHIVED,
    updatedAt: nowIso(),
  });
}

module.exports = {
  archiveTeam,
  createTeam,
  generateInviteCode,
  getTeamDetail,
  joinTeamByCode,
  leaveTeam,
  listMyTeams,
};
