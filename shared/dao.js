const { AppError } = require('./errors');

async function findOne(db, collectionName, query) {
  const result = await db.collection(collectionName).where(query).limit(1).get();
  return result.data[0] || null;
}

async function getById(db, collectionName, id) {
  try {
    const result = await db.collection(collectionName).doc(id).get();
    return result.data || null;
  } catch (error) {
    return null;
  }
}

async function list(db, collectionName, query = {}, options = {}) {
  let ref = db.collection(collectionName).where(query);

  if (options.orderBy) {
    ref = ref.orderBy(options.orderBy.field, options.orderBy.direction || 'desc');
  }
  if (options.skip) {
    ref = ref.skip(options.skip);
  }
  if (options.limit) {
    ref = ref.limit(options.limit);
  }

  const result = await ref.get();
  return result.data || [];
}

async function add(db, collectionName, data) {
  const result = await db.collection(collectionName).add({ data });
  return { ...data, _id: result._id };
}

async function updateById(db, collectionName, id, patch) {
  await db.collection(collectionName).doc(id).update({ data: patch });
  return getById(db, collectionName, id);
}

async function updateWhere(db, collectionName, query, patch) {
  await db.collection(collectionName).where(query).update({ data: patch });
}

async function removeById(db, collectionName, id) {
  await db.collection(collectionName).doc(id).remove();
}

async function ensureDocument(db, collectionName, query, createData) {
  const existing = await findOne(db, collectionName, query);
  if (existing) {
    return existing;
  }
  return add(db, collectionName, { ...query, ...createData });
}

async function requireById(db, collectionName, id, message = 'Resource not found') {
  const document = await getById(db, collectionName, id);
  if (!document) {
    throw new AppError('NOT_FOUND', message, 404);
  }
  return document;
}

module.exports = {
  add,
  ensureDocument,
  findOne,
  getById,
  list,
  removeById,
  requireById,
  updateById,
  updateWhere,
};
