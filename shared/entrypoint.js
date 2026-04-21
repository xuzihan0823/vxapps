const { getContext, getDb } = require('./cloud');
const { COLLECTIONS } = require('./constants');
const { findOne } = require('./dao');
const { AppError, serializeError } = require('./errors');

async function buildContext() {
  const db = getDb();
  const cloudContext = getContext();
  const openid = cloudContext.OPENID || '';
  const currentUser = openid
    ? await findOne(db, COLLECTIONS.USERS, { openid })
    : null;

  return {
    cloudContext,
    currentUser,
    db,
    openid,
  };
}

function createEntrypoint(actions) {
  return async function main(event = {}) {
    try {
      const action = event.action;
      if (!action || !actions[action]) {
        throw new AppError('UNSUPPORTED_ACTION', `Unsupported action: ${action || 'unknown'}`, 400);
      }

      const ctx = await buildContext();
      const data = await actions[action](ctx, event);
      return { ok: true, data };
    } catch (error) {
      return { ok: false, error: serializeError(error) };
    }
  };
}

module.exports = {
  createEntrypoint,
};
