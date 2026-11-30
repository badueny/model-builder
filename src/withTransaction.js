
function getDefaultDb() {
  return require('../../../../config/db');
}

const makeModel = require('./Model');

async function withTransaction(callback, pool = null) {
  if (typeof callback !== 'function') {
    throw new TypeError('Callback harus berupa function');
  }

  const database = pool || getDefaultDb();

  if (typeof database.getConnection !== 'function') {
    throw new TypeError('Database pool tidak valid');
  }

  const conn = await database.getConnection();
  let transactionStarted = false;

  try {
    await conn.beginTransaction();
    transactionStarted = true;

    const Model = (table) => {
      const model = makeModel(table, conn);
      model._inTransaction = true;
      return model;
    };

    const result = await callback(conn, Model);

    await conn.commit();
    transactionStarted = false;

    return result;
  } catch (err) {
    if (transactionStarted) {
      try {
        await conn.rollback();
      } catch (rollbackError) {
        err.rollbackError = rollbackError;
      }
    }

    throw err;
  } finally {
    conn.release();
  }
}

module.exports = withTransaction;
