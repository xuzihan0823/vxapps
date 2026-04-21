const games = require('./seed-games.json');

function printGames() {
  process.stdout.write(`${JSON.stringify(games, null, 2)}\n`);
}

if (require.main === module) {
  printGames();
}

module.exports = {
  games,
  printGames,
};
