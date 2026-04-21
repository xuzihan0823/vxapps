const {
  ADMIN_ROLE,
  ADMIN_STATUS,
  COLLECTIONS,
  GROUP_ROLE,
  TEAM_ROLE,
  USER_STATUS,
} = require('./constants');
const { findOne, requireById } = require('./dao');
const { AppError } = require('./errors');

function assertAuthenticated(ctx) {
  if (!ctx.openid) {
    throw new AppError('UNAUTHENTICATED', 'User is not authenticated', 401);
  }
}

function assertRegisteredUser(ctx) {
  assertAuthenticated(ctx);
  if (!ctx.currentUser) {
    throw new AppError('USER_NOT_REGISTERED', 'User profile does not exist yet', 401);
  }
}

function assertWritableUser(ctx) {
  assertRegisteredUser(ctx);
  if (ctx.currentUser.status === USER_STATUS.BANNED) {
    throw new AppError('READ_ONLY_USER', 'This account is in read-only mode');
  }
}

async function requireGroupMember(ctx, groupId, allowedRoles = []) {
  const membership = await findOne(ctx.db, COLLECTIONS.GROUP_MEMBERS, {
    groupId,
    userId: ctx.currentUser._id,
  });
  if (!membership) {
    throw new AppError('FORBIDDEN', 'You are not a member of this group', 403);
  }
  if (allowedRoles.length && !allowedRoles.includes(membership.role)) {
    throw new AppError('FORBIDDEN', 'Insufficient group permissions', 403);
  }
  return membership;
}

async function requireTeamMember(ctx, teamId, allowedRoles = []) {
  const membership = await findOne(ctx.db, COLLECTIONS.TEAM_MEMBERS, {
    teamId,
    userId: ctx.currentUser._id,
  });
  if (!membership) {
    throw new AppError('FORBIDDEN', 'You are not a member of this team', 403);
  }
  if (allowedRoles.length && !allowedRoles.includes(membership.role)) {
    throw new AppError('FORBIDDEN', 'Insufficient team permissions', 403);
  }
  return membership;
}

async function resolveAdmin(ctx) {
  assertRegisteredUser(ctx);
  const admin = await findOne(ctx.db, COLLECTIONS.ADMINS, {
    userId: ctx.currentUser._id,
    status: ADMIN_STATUS.ACTIVE,
  });
  return admin;
}

function hasAdminRole(admin, role) {
  if (!admin) {
    return false;
  }
  if (admin.role === ADMIN_ROLE.SUPER_ADMIN) {
    return true;
  }
  return admin.role === role;
}

async function requireAdmin(ctx, role = ADMIN_ROLE.ADMIN) {
  const admin = await resolveAdmin(ctx);
  if (!admin) {
    throw new AppError('FORBIDDEN', 'Admin permission required', 403);
  }
  if (role === ADMIN_ROLE.SUPER_ADMIN && admin.role !== ADMIN_ROLE.SUPER_ADMIN) {
    throw new AppError('FORBIDDEN', 'Super admin permission required', 403);
  }
  return admin;
}

async function requireGroup(db, groupId) {
  return requireById(db, COLLECTIONS.GROUPS, groupId, 'Group not found');
}

async function requireTeam(db, teamId) {
  return requireById(db, COLLECTIONS.TEAMS, teamId, 'Team not found');
}

module.exports = {
  assertAuthenticated,
  assertRegisteredUser,
  assertWritableUser,
  hasAdminRole,
  requireAdmin,
  requireGroup,
  requireGroupMember,
  requireTeam,
  requireTeamMember,
  resolveAdmin,
  roles: {
    GROUP_ADMIN: [GROUP_ROLE.OWNER, GROUP_ROLE.ADMIN],
    TEAM_ADMIN: [TEAM_ROLE.OWNER, TEAM_ROLE.ADMIN],
  },
};
