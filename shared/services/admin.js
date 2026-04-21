const {
  ADMIN_ROLE,
  ADMIN_STATUS,
  AUDIT_ACTION,
  COLLECTIONS,
  USER_STATUS,
} = require('../constants');
const { add, findOne, getById, list, updateById } = require('../dao');
const { AppError } = require('../errors');
const { hasAdminRole, requireAdmin } = require('../policies');
const { getGroupsByIds, getTeamsByIds, getUsersByIds } = require('./common');
const { nowIso, paginate, requireString } = require('../utils');

async function writeAuditLog(db, operatorAdminId, action, targetType, targetId, before, after) {
  return add(db, COLLECTIONS.ADMIN_AUDIT_LOGS, {
    operatorAdminId,
    action,
    targetType,
    targetId,
    before,
    after,
    createdAt: nowIso(),
  });
}

async function getDashboard(ctx) {
  await requireAdmin(ctx);
  const [users, admins, reservations] = await Promise.all([
    list(ctx.db, COLLECTIONS.USERS),
    list(ctx.db, COLLECTIONS.ADMINS),
    list(ctx.db, COLLECTIONS.RESERVATIONS),
  ]);

  return {
    userCount: users.length,
    bannedUserCount: users.filter((item) => item.status === USER_STATUS.BANNED).length,
    adminCount: admins.filter((item) => item.status === ADMIN_STATUS.ACTIVE).length,
    reservationCount: reservations.length,
  };
}

async function listUsers(ctx, event) {
  await requireAdmin(ctx);
  const keyword = String(event.keyword || '').trim().toLowerCase();
  const status = event.status || '';
  const users = await list(ctx.db, COLLECTIONS.USERS, status ? { status } : {});

  let filteredUsers = users;
  if (keyword) {
    const teams = await list(ctx.db, COLLECTIONS.TEAMS);
    const memberships = await list(ctx.db, COLLECTIONS.TEAM_MEMBERS);
    const teamMap = new Map(teams.map((team) => [team._id, team]));
    const userTeamNames = new Map();

    for (const membership of memberships) {
      const team = teamMap.get(membership.teamId);
      if (!team) {
        continue;
      }
      const existing = userTeamNames.get(membership.userId) || [];
      existing.push(team.name.toLowerCase());
      userTeamNames.set(membership.userId, existing);
    }

    filteredUsers = users.filter((user) => {
      const teamNames = userTeamNames.get(user._id) || [];
      return user.nickname.toLowerCase().includes(keyword)
        || user.openid.toLowerCase().includes(keyword)
        || teamNames.some((name) => name.includes(keyword));
    });
  }

  return paginate(filteredUsers, event.limit, event.cursor);
}

async function getUserDetail(ctx, event) {
  await requireAdmin(ctx);
  const userId = requireString(event.userId, 'userId');
  const user = await getById(ctx.db, COLLECTIONS.USERS, userId);
  if (!user) {
    throw new AppError('NOT_FOUND', 'User not found', 404);
  }

  const [groupMemberships, teamMemberships, participants, messages] = await Promise.all([
    list(ctx.db, COLLECTIONS.GROUP_MEMBERS, { userId }),
    list(ctx.db, COLLECTIONS.TEAM_MEMBERS, { userId }),
    list(ctx.db, COLLECTIONS.RESERVATION_PARTICIPANTS, { userId }),
    list(ctx.db, COLLECTIONS.GROUP_MESSAGES, { senderUserId: userId }, {
      orderBy: { field: 'createdAt', direction: 'desc' },
      limit: 10,
    }),
  ]);

  const groupsById = await getGroupsByIds(ctx.db, groupMemberships.map((item) => item.groupId));
  const teamsById = await getTeamsByIds(ctx.db, teamMemberships.map((item) => item.teamId));
  const reservations = await Promise.all(participants.map((item) => getById(ctx.db, COLLECTIONS.RESERVATIONS, item.reservationId)));

  return {
    ...user,
    groups: groupMemberships.map((membership) => ({
      ...membership,
      group: groupsById.get(membership.groupId) || null,
    })),
    teams: teamMemberships.map((membership) => ({
      ...membership,
      team: teamsById.get(membership.teamId) || null,
    })),
    recentReservations: reservations.filter(Boolean).sort((left, right) => (
      new Date(right.scheduledAt).getTime() - new Date(left.scheduledAt).getTime()
    )).slice(0, 10),
    recentMessages: messages,
  };
}

async function banUser(ctx, event) {
  const operator = await requireAdmin(ctx);
  const userId = requireString(event.userId, 'userId');
  if (userId === ctx.currentUser._id) {
    throw new AppError('INVALID_OPERATION', 'Cannot ban yourself');
  }

  const user = await getById(ctx.db, COLLECTIONS.USERS, userId);
  if (!user) {
    throw new AppError('NOT_FOUND', 'User not found', 404);
  }
  const updated = await updateById(ctx.db, COLLECTIONS.USERS, userId, {
    status: USER_STATUS.BANNED,
    banReason: requireString(event.reason, 'reason', 200),
    updatedAt: nowIso(),
  });
  await writeAuditLog(ctx.db, operator._id, AUDIT_ACTION.BAN_USER, 'user', userId, user, updated);
  return updated;
}

async function unbanUser(ctx, event) {
  const operator = await requireAdmin(ctx);
  const userId = requireString(event.userId, 'userId');
  const user = await getById(ctx.db, COLLECTIONS.USERS, userId);
  if (!user) {
    throw new AppError('NOT_FOUND', 'User not found', 404);
  }
  const updated = await updateById(ctx.db, COLLECTIONS.USERS, userId, {
    status: USER_STATUS.ACTIVE,
    banReason: '',
    updatedAt: nowIso(),
  });
  await writeAuditLog(ctx.db, operator._id, AUDIT_ACTION.UNBAN_USER, 'user', userId, user, updated);
  return updated;
}

async function listAdmins(ctx) {
  const operator = await requireAdmin(ctx);
  const admins = await list(ctx.db, COLLECTIONS.ADMINS, {}, {
    orderBy: { field: 'createdAt', direction: 'desc' },
  });
  const usersById = await getUsersByIds(ctx.db, admins.map((item) => item.userId));
  return {
    operatorRole: operator.role,
    items: admins.map((admin) => ({
      ...admin,
      user: usersById.get(admin.userId) || null,
    })),
  };
}

async function addAdmin(ctx, event) {
  const operator = await requireAdmin(ctx, ADMIN_ROLE.SUPER_ADMIN);
  const userId = requireString(event.userId, 'userId');
  const role = event.role === ADMIN_ROLE.SUPER_ADMIN ? ADMIN_ROLE.SUPER_ADMIN : ADMIN_ROLE.ADMIN;

  const user = await getById(ctx.db, COLLECTIONS.USERS, userId);
  if (!user) {
    throw new AppError('NOT_FOUND', 'User not found', 404);
  }

  const existing = await findOne(ctx.db, COLLECTIONS.ADMINS, { userId });
  if (existing) {
    const updated = await updateById(ctx.db, COLLECTIONS.ADMINS, existing._id, {
      role,
      status: ADMIN_STATUS.ACTIVE,
    });
    await writeAuditLog(ctx.db, operator._id, AUDIT_ACTION.ADD_ADMIN, 'admin', existing._id, existing, updated);
    return updated;
  }

  const admin = await add(ctx.db, COLLECTIONS.ADMINS, {
    userId,
    role,
    status: ADMIN_STATUS.ACTIVE,
    createdAt: nowIso(),
  });
  await writeAuditLog(ctx.db, operator._id, AUDIT_ACTION.ADD_ADMIN, 'admin', admin._id, null, admin);
  return admin;
}

async function updateAdminRole(ctx, event) {
  const operator = await requireAdmin(ctx, ADMIN_ROLE.SUPER_ADMIN);
  const adminUserId = requireString(event.adminUserId, 'adminUserId');
  if (adminUserId === ctx.currentUser._id && event.role !== ADMIN_ROLE.SUPER_ADMIN) {
    throw new AppError('INVALID_OPERATION', 'Cannot downgrade yourself');
  }

  const admin = await findOne(ctx.db, COLLECTIONS.ADMINS, { userId: adminUserId });
  if (!admin) {
    throw new AppError('NOT_FOUND', 'Admin not found', 404);
  }

  const updated = await updateById(ctx.db, COLLECTIONS.ADMINS, admin._id, {
    role: event.role === ADMIN_ROLE.SUPER_ADMIN ? ADMIN_ROLE.SUPER_ADMIN : ADMIN_ROLE.ADMIN,
  });
  await writeAuditLog(ctx.db, operator._id, AUDIT_ACTION.UPDATE_ADMIN_ROLE, 'admin', admin._id, admin, updated);
  return updated;
}

async function disableAdmin(ctx, event) {
  const operator = await requireAdmin(ctx, ADMIN_ROLE.SUPER_ADMIN);
  const adminUserId = requireString(event.adminUserId, 'adminUserId');
  if (adminUserId === ctx.currentUser._id) {
    throw new AppError('INVALID_OPERATION', 'Cannot disable yourself');
  }

  const admin = await findOne(ctx.db, COLLECTIONS.ADMINS, { userId: adminUserId });
  if (!admin) {
    throw new AppError('NOT_FOUND', 'Admin not found', 404);
  }

  if (admin.role === ADMIN_ROLE.SUPER_ADMIN && !hasAdminRole(operator, ADMIN_ROLE.SUPER_ADMIN)) {
    throw new AppError('FORBIDDEN', 'Only super admin can disable super admin', 403);
  }

  const updated = await updateById(ctx.db, COLLECTIONS.ADMINS, admin._id, {
    status: ADMIN_STATUS.DISABLED,
  });
  await writeAuditLog(ctx.db, operator._id, AUDIT_ACTION.DISABLE_ADMIN, 'admin', admin._id, admin, updated);
  return updated;
}

async function listAuditLogs(ctx, event) {
  await requireAdmin(ctx);
  const logs = await list(ctx.db, COLLECTIONS.ADMIN_AUDIT_LOGS, event.action ? { action: event.action } : {}, {
    orderBy: { field: 'createdAt', direction: 'desc' },
  });
  return paginate(logs, event.limit, event.cursor);
}

module.exports = {
  addAdmin,
  banUser,
  disableAdmin,
  getDashboard,
  getUserDetail,
  listAdmins,
  listAuditLogs,
  listUsers,
  unbanUser,
  updateAdminRole,
};
