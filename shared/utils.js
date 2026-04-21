const { AppError } = require('./errors');

function nowIso() {
  return new Date().toISOString();
}

function addMinutes(dateLike, minutes) {
  const base = new Date(dateLike);
  return new Date(base.getTime() + minutes * 60 * 1000).toISOString();
}

function addHours(dateLike, hours) {
  return addMinutes(dateLike, hours * 60);
}

function minutesBetween(startLike, endLike) {
  return Math.floor((new Date(endLike).getTime() - new Date(startLike).getTime()) / (60 * 1000));
}

function randomCode(length = 8) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let index = 0; index < length; index += 1) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

function assert(condition, code, message, details) {
  if (!condition) {
    throw new AppError(code, message, 400, details);
  }
}

function requireString(value, fieldName, maxLength = 100) {
  assert(typeof value === 'string' && value.trim(), 'INVALID_ARGUMENT', `${fieldName} is required`);
  const normalized = value.trim();
  assert(normalized.length <= maxLength, 'INVALID_ARGUMENT', `${fieldName} is too long`);
  return normalized;
}

function optionalString(value, maxLength = 200) {
  if (value === undefined || value === null || value === '') {
    return '';
  }
  return requireString(value, 'value', maxLength);
}

function toMap(items, keyField = '_id') {
  return new Map((items || []).map((item) => [item[keyField], item]));
}

function uniq(values) {
  return Array.from(new Set((values || []).filter(Boolean)));
}

function paginate(items, limit = 20, cursor = 0) {
  const safeLimit = Math.max(1, Math.min(Number(limit) || 20, 100));
  const safeCursor = Math.max(0, Number(cursor) || 0);
  return {
    items: items.slice(safeCursor, safeCursor + safeLimit),
    nextCursor: safeCursor + safeLimit < items.length ? safeCursor + safeLimit : null,
    total: items.length,
  };
}

module.exports = {
  addHours,
  addMinutes,
  assert,
  minutesBetween,
  nowIso,
  optionalString,
  paginate,
  randomCode,
  requireString,
  toMap,
  uniq,
};
