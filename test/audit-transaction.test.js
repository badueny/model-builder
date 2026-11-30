
const assert = require('node:assert/strict');
const { Model, withTransaction } = require('../index');
const { db_report } = require('./config');

async function run() {
  console.log('Testing AUDIT TRANSACTION API...\n');

  const auditTable = 'test_audit_logs';
  const rollbackId = 100101;
  const commitId = 100102;
  const userId = 'test-transaction-user';

  // Bersihkan data pengujian
  await db_report.query(`DROP TABLE IF EXISTS ${auditTable}`);

  await db_report.query(
    'DELETE FROM users WHERE id IN (?, ?)',
    [rollbackId, commitId]
  );

  // Buat tabel audit sebelum transaksi.
  // Hindari CREATE TABLE di dalam transaksi karena implicit commit.
  await db_report.query(`
    CREATE TABLE ${auditTable} (
      id INT AUTO_INCREMENT PRIMARY KEY,
      table_name VARCHAR(255),
      action VARCHAR(250),
      record_id VARCHAR(36),
      before_data JSON,
      after_data JSON,
      user_id CHAR(36),
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  console.log('✓ Audit table prepared');

  // 1. Uji ROLLBACK
  await assert.rejects(
    () => withTransaction(async (conn, TransactionModel) => {
      await TransactionModel('users', conn)
        .enableAudit(auditTable, { userId })
        .insert({
          id: rollbackId,
          name: 'Transaction Rollback'
        });

      throw new Error('TEST_AUDIT_ROLLBACK');
    }, db_report),
    /TEST_AUDIT_ROLLBACK/
  );

  console.log('✓ Transaction rollback executed');

  // Data utama harus ikut rollback
  let [users] = await db_report.query(
    'SELECT id FROM users WHERE id = ?',
    [rollbackId]
  );

  assert.equal(users.length, 0);
  console.log('✓ Main data rolled back');

  // Audit juga harus ikut rollback
  let [logs] = await db_report.query(
    `SELECT * FROM ${auditTable} WHERE record_id = ?`,
    [String(rollbackId)]
  );

  assert.equal(logs.length, 0);
  console.log('✓ Audit log rolled back');

  // 2. Uji COMMIT
  await withTransaction(async (conn, TransactionModel) => {
    await TransactionModel('users', conn)
      .enableAudit(auditTable, { userId })
      .insert({
        id: commitId,
        name: 'Transaction Commit'
      });
  }, db_report);

  console.log('✓ Transaction commit executed');

  [users] = await db_report.query(
    'SELECT id, name FROM users WHERE id = ?',
    [commitId]
  );

  assert.equal(users.length, 1);
  assert.equal(users[0].name, 'Transaction Commit');
  console.log('✓ Main data committed');

  [logs] = await db_report.query(
    `SELECT * FROM ${auditTable} WHERE record_id = ?`,
    [String(commitId)]
  );

  assert.equal(logs.length, 1);
  assert.equal(logs[0].action, 'insert');
  assert.equal(logs[0].user_id, userId);
  console.log('✓ Audit log committed');

  console.log('\nAll AUDIT TRANSACTION tests passed!');
}

run()
  .catch(err => {
    console.error('\nTEST FAILED:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await db_report.end();
  });
