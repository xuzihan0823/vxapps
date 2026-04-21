const test = require('node:test');
const assert = require('node:assert/strict');

const { USER_STATUS } = require('../shared/constants');
const { AppError } = require('../shared/errors');
const { assertRegisteredUser, assertWritableUser } = require('../shared/policies');

test('assertRegisteredUser rejects missing user profile', () => {
  assert.throws(() => {
    assertRegisteredUser({
      openid: 'openid-1',
      currentUser: null,
    });
  }, (error) => error instanceof AppError && error.code === 'USER_NOT_REGISTERED');
});

test('assertWritableUser rejects banned account', () => {
  assert.throws(() => {
    assertWritableUser({
      openid: 'openid-1',
      currentUser: {
        _id: 'user-1',
        status: USER_STATUS.BANNED,
      },
    });
  }, (error) => error instanceof AppError && error.code === 'READ_ONLY_USER');
});

test('assertWritableUser accepts active account', () => {
  assert.doesNotThrow(() => {
    assertWritableUser({
      openid: 'openid-1',
      currentUser: {
        _id: 'user-1',
        status: USER_STATUS.ACTIVE,
      },
    });
  });
});
