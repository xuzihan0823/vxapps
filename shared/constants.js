const USER_STATUS = {
  ACTIVE: 'active',
  BANNED: 'banned',
};

const ADMIN_ROLE = {
  SUPER_ADMIN: 'super_admin',
  ADMIN: 'admin',
};

const ADMIN_STATUS = {
  ACTIVE: 'active',
  DISABLED: 'disabled',
};

const GROUP_ROLE = {
  OWNER: 'owner',
  ADMIN: 'admin',
  MEMBER: 'member',
};

const TEAM_ROLE = {
  OWNER: 'owner',
  ADMIN: 'admin',
  MEMBER: 'member',
};

const TEAM_TYPE = {
  PERSISTENT: 'persistent',
  TEMPORARY: 'temporary',
};

const TEAM_STATUS = {
  ACTIVE: 'active',
  ARCHIVED: 'archived',
};

const INVITE_STATUS = {
  ACTIVE: 'active',
  USED: 'used',
  EXPIRED: 'expired',
  REVOKED: 'revoked',
};

const RESERVATION_STATUS = {
  SCHEDULED: 'scheduled',
  CHECKING_READY: 'checking_ready',
  IN_PROGRESS: 'in_progress',
  COMPLETED: 'completed',
  CANCELLED: 'cancelled',
};

const PARTICIPATION_STATUS = {
  INVITED: 'invited',
  ACCEPTED: 'accepted',
  DECLINED: 'declined',
};

const READY_STATUS = {
  UNKNOWN: 'unknown',
  READY: 'ready',
  NOT_READY: 'not_ready',
};

const MESSAGE_TYPE = {
  TEXT: 'text',
  TEAM_INVITE_CARD: 'team_invite_card',
  RESERVATION_CARD: 'reservation_card',
  READY_STATUS_CARD: 'ready_status_card',
  SYSTEM_NOTICE: 'system_notice',
};

const NOTIFICATION_TYPE = {
  SUBSCRIPTION: 'subscription',
  IN_APP_RING: 'in_app_ring',
  SYSTEM: 'system',
};

const NOTIFICATION_STATUS = {
  PENDING: 'pending',
  SENT: 'sent',
  FAILED: 'failed',
  ACKNOWLEDGED: 'acknowledged',
};

const AUDIT_ACTION = {
  BAN_USER: 'ban_user',
  UNBAN_USER: 'unban_user',
  ADD_ADMIN: 'add_admin',
  UPDATE_ADMIN_ROLE: 'update_admin_role',
  DISABLE_ADMIN: 'disable_admin',
};

const COLLECTIONS = {
  USERS: 'users',
  ADMINS: 'admins',
  GROUPS: 'groups',
  GROUP_MEMBERS: 'group_members',
  TEAMS: 'teams',
  TEAM_MEMBERS: 'team_members',
  TEAM_INVITES: 'team_invites',
  GAMES: 'games',
  RESERVATIONS: 'reservations',
  RESERVATION_PARTICIPANTS: 'reservation_participants',
  READY_STATUSES: 'ready_statuses',
  GROUP_MESSAGES: 'group_messages',
  NOTIFICATIONS: 'notifications',
  ADMIN_AUDIT_LOGS: 'admin_audit_logs',
};

module.exports = {
  ADMIN_ROLE,
  ADMIN_STATUS,
  AUDIT_ACTION,
  COLLECTIONS,
  GROUP_ROLE,
  INVITE_STATUS,
  MESSAGE_TYPE,
  NOTIFICATION_STATUS,
  NOTIFICATION_TYPE,
  PARTICIPATION_STATUS,
  READY_STATUS,
  RESERVATION_STATUS,
  TEAM_ROLE,
  TEAM_STATUS,
  TEAM_TYPE,
  USER_STATUS,
};
