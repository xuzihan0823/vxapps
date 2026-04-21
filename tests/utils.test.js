const test = require('node:test');
const assert = require('node:assert/strict');

const { addHours, addMinutes, paginate, randomCode } = require('../shared/utils');

test('randomCode generates expected length with readable charset', () => {
  const code = randomCode(10);
  assert.equal(code.length, 10);
  assert.match(code, /^[A-Z2-9]+$/);
  assert.equal(code.includes('I'), false);
  assert.equal(code.includes('O'), false);
  assert.equal(code.includes('1'), false);
});

test('paginate returns stable cursor metadata', () => {
  const result = paginate([1, 2, 3, 4, 5], 2, 2);
  assert.deepEqual(result, {
    items: [3, 4],
    nextCursor: 4,
    total: 5,
  });
});

test('date helpers shift ISO timestamps correctly', () => {
  const base = '2026-04-21T10:00:00.000Z';
  assert.equal(addMinutes(base, 30), '2026-04-21T10:30:00.000Z');
  assert.equal(addHours(base, 2), '2026-04-21T12:00:00.000Z');
});
