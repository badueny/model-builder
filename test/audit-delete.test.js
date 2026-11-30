
const assert = require('node:assert/strict');
const { Model } = require('../index');
const { db_report } = require('./config');

async function run() {
  console.log('Testing AUDIT DELETE API...\n');

  const auditTable = 'test_audit_logs';
  const testId = 9983;
  const userId = 'test-user-003';

  await db_report.query(`DROP TABLE IF EXISTS ${auditTable}`);

  await db_report.query(
    'DELETE FROM users WHERE id = ?',
    [testId]
  );

  await db_report.query(
    'INSERT INTO users (id, name) VALUES (?, ?)',
    [testId, 'Before Delete']
  );

  // DELETE dengan audit aktif
  const affected = await Model('users', db_report)
    .enableAudit(auditTable, { userId })
    .where('id', testId)
    .delete();

  assert.equal(affected, 1);
  console.log('✓ DELETE with audit enabled');

  // Pastikan data sudah terhapus
  const [users] = await db_report.query(
    'SELECT id FROM users WHERE id = ?',
    [testId]
  );

  assert.equal(users.length, 0);
  console.log('✓ DELETE data verification');

  // Periksa audit
  const [logs] = await db_report.query(
    `SELECT * FROM ${auditTable}
     WHERE record_id = ? AND action = 'delete'`,
    [String(testId)]
  );

  assert.equal(logs.length, 1);

  const before = typeof logs[0].before_data === 'string'
    ? JSON.parse(logs[0].before_data)
    : logs[0].before_data;

  assert.equal(logs[0].user_id, userId);
  assert.equal(before[0].name, 'Before Delete');
  assert.equal(logs[0].after_data, null);

  console.log('✓ Audit DELETE record');
  console.log('✓ Audit before_data');
  console.log('✓ Audit user metadata');
  console.log('✓ Audit after_data is null');

  console.log('\nAll AUDIT DELETE tests passed!');
}

run()
  .catch(err => {
    console.error('\nTEST FAILED:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await db_report.end();
  });
