
const assert = require('node:assert/strict');
const { Model } = require('../index');
const { db_report } = require('./config');

async function run() {
  console.log('Testing AUDIT INSERT MANY API...\n');

  const auditTable = 'test_audit_logs';
  const ids = [9984, 9985];
  const userId = 'test-user-004';

  await db_report.query(`DROP TABLE IF EXISTS ${auditTable}`);

  await db_report.query(
    'DELETE FROM users WHERE id IN (?, ?)',
    ids
  );

  const data = [
    { id: ids[0], name: 'Bulk Audit A' },
    { id: ids[1], name: 'Bulk Audit B' }
  ];

  // INSERT MANY dengan audit
  const result = await Model('users', db_report)
    .enableAudit(auditTable, { userId })
    .insertMany(data);

  assert.equal(result, 2);
  console.log('✓ INSERT MANY with audit enabled');

  // Verifikasi data
  const [users] = await db_report.query(
    'SELECT id FROM users WHERE id IN (?, ?)',
    ids
  );

  assert.equal(users.length, 2);
  console.log('✓ INSERT MANY data verification');

  // Periksa audit log
  const [logs] = await db_report.query(
    `SELECT * FROM ${auditTable} WHERE action = 'insertMany'`
  );

  console.log('Audit rows:', logs.length);

  assert.ok(logs.length >= 1);
  assert.equal(logs[0].user_id, userId);

  const after = typeof logs[0].after_data === 'string'
    ? JSON.parse(logs[0].after_data)
    : logs[0].after_data;

  assert.ok(Array.isArray(after));
  assert.equal(after.length, 2);
  assert.equal(after[0].name, 'Bulk Audit A');
  assert.equal(after[1].name, 'Bulk Audit B');

  console.log('✓ Audit INSERT MANY record');
  console.log('✓ Audit user metadata');
  console.log('✓ Audit after_data contains all rows');

  console.log('\nAll AUDIT INSERT MANY tests passed!');
}

run()
  .catch(err => {
    console.error('\nTEST FAILED:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await db_report.end();
  });
