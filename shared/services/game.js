const seedGames = require('../../scripts/seed-games.json');
const { COLLECTIONS } = require('../constants');
const { add, findOne, list } = require('../dao');
const { requireAdmin } = require('../policies');
const { nowIso } = require('../utils');

async function listGames(ctx) {
  return list(ctx.db, COLLECTIONS.GAMES, { status: 'active' }, {
    orderBy: { field: 'name', direction: 'asc' },
  });
}

async function adminSeedGames(ctx) {
  await requireAdmin(ctx);
  const created = [];
  for (const game of seedGames) {
    const existing = await findOne(ctx.db, COLLECTIONS.GAMES, { name: game.name });
    if (!existing) {
      created.push(await add(ctx.db, COLLECTIONS.GAMES, {
        ...game,
        status: 'active',
        createdAt: nowIso(),
        updatedAt: nowIso(),
      }));
    }
  }
  return {
    createdCount: created.length,
    created,
  };
}

module.exports = {
  adminSeedGames,
  listGames,
};
