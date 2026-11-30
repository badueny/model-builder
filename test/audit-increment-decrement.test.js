
const assert = require('node:assert/strict');
const { Model } = require('../index');
const { db_report } = require('./config');

async function run() {
  console.log('Testing AUDIT INCREMENT / DECREMENT API...\n');

  const auditTable = 'test_audit_logs';
  const [[row]] = await db_report.query(`
    SELECT COALESCE(MAX(id), 0) + 100 AS next_id
    FROM users
    `);

    const testId = row.next_id;
  const userId = 'test-user-007';

  await db_report.query(`DROP TABLE IF EXISTS ${auditTable}`);

  await db_report.query(
    'DELETE FROM users WHERE id = ?',
    [testId]
  );

  await db_report.query(
    'INSERT INTO users (id, name) VALUES (?, ?)',
    [testId, 'Audit Counter']
  );

  // INCREMENT dengan audit aktif
  await Model('users', db_report)
    .enableAudit(auditTable, { userId })
    .where('id', testId)
    .increment('id', 2);

  console.log('✓ INCREMENT executed');

  // DECREMENT dengan audit aktif
  await Model('users', db_report)
    .enableAudit(auditTable, { userId })
    .where('id', testId + 2)
    .decrement('id', 1);

  console.log('✓ DECREMENT executed');

  // Verifikasi data
  const [users] = await db_report.query(
    'SELECT id, name FROM users WHERE id = ?',
    [testId + 1]
  );

  assert.equal(users.length, 1);
  console.log('✓ Data verification');

  // Periksa audit log
  const [logs] = await db_report.query(
    `SELECT * FROM ${auditTable}
     WHERE action IN ('increment', 'decrement')
     ORDER BY id`
  );

  console.log('Audit rows:', logs.length);

  assert.equal(logs.length, 2);
  console.log('✓ Audit records count');

  console.log('\nAll AUDIT INCREMENT / DECREMENT tests passed!');
}

run()
  .catch(err => {
    console.error('\nTEST FAILED:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await db_report.end();
  });
