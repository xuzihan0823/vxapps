const { ADMIN_ROLE, ADMIN_STATUS, COLLECTIONS, USER_STATUS } = require('../constants');
const { add, findOne } = require('../dao');
const { AppError } = require('../errors');
const { nowIso } = require('../utils');

function parseWhitelist() {
  return String(process.env.SUPER_ADMIN_OPENIDS || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

async function bootstrapAdmin(db, userId, openid) {
  const whitelist = parseWhitelist();
  if (!whitelist.includes(openid)) {
    return null;
  }

  const existing = await findOne(db, COLLECTIONS.ADMINS, { userId });
  if (existing) {
    return existing;
  }

  return add(db, COLLECTIONS.ADMINS, {
    userId,
    role: ADMIN_ROLE.SUPER_ADMIN,
    status: ADMIN_STATUS.ACTIVE,
    createdAt: nowIso(),
  });
}

async function login(ctx) {
  if (!ctx.openid) {
    throw new AppError('UNAUTHENTICATED', 'Missing OpenID', 401);
  }

  let user = ctx.currentUser;
  let isNewUser = false;
  const currentTime = nowIso();

  if (!user) {
    isNewUser = true;
    user = await add(ctx.db, COLLECTIONS.USERS, {
      openid: ctx.openid,
      nickname: `用户${ctx.openid.slice(-6)}`,
      avatarUrl: '',
      status: USER_STATUS.ACTIVE,
      banReason: '',
      teamDisplayNames: {},
      createdAt: currentTime,
      updatedAt: currentTime,
    });
  }

  const admin = (await bootstrapAdmin(ctx.db, user._id, ctx.openid))
    || await findOne(ctx.db, COLLECTIONS.ADMINS, {
      userId: user._id,
      status: ADMIN_STATUS.ACTIVE,
    });

  return {
    userId: user._id,
    isNewUser,
    userStatus: user.status,
    adminRole: admin ? admin.role : null,
  };
}

module.exports = {
  login,
};
