const { COLLECTIONS } = require('../constants');
const { updateById } = require('../dao');
const { assertRegisteredUser, assertWritableUser, requireTeamMember } = require('../policies');
const { nowIso, optionalString, requireString } = require('../utils');

async function getProfile(ctx) {
  assertRegisteredUser(ctx);
  return {
    ...ctx.currentUser,
  };
}

async function updateProfile(ctx, event) {
  assertWritableUser(ctx);

  const nickname = requireString(event.nickname, 'nickname', 32);
  const avatarUrl = optionalString(event.avatarUrl, 500);

  return updateById(ctx.db, COLLECTIONS.USERS, ctx.currentUser._id, {
    nickname,
    avatarUrl,
    updatedAt: nowIso(),
  });
}

async function setTeamDisplayName(ctx, event) {
  assertWritableUser(ctx);
  const teamId = requireString(event.teamId, 'teamId');
  const displayName = requireString(event.displayName, 'displayName', 32);
  const membership = await requireTeamMember(ctx, teamId);
  const currentTime = nowIso();

  await updateById(ctx.db, COLLECTIONS.TEAM_MEMBERS, membership._id, {
    displayName,
    updatedAt: currentTime,
  });

  const teamDisplayNames = {
    ...(ctx.currentUser.teamDisplayNames || {}),
    [teamId]: displayName,
  };

  const user = await updateById(ctx.db, COLLECTIONS.USERS, ctx.currentUser._id, {
    teamDisplayNames,
    updatedAt: currentTime,
  });

  return {
    teamId,
    displayName,
    user,
  };
}

module.exports = {
  getProfile,
  setTeamDisplayName,
  updateProfile,
};
