
const assert = require('node:assert/strict');
const { Model } = require('../index');
const { db_report } = require('./config');

async function run() {
  console.log('Testing AUDIT UPDATE API...\n');

  const auditTable = 'test_audit_logs';
  const testId = 9982;
  const userId = 'test-user-002';

  // Pastikan tabel audit tersedia
  await db_report.query(`DROP TABLE IF EXISTS ${auditTable}`);

  await db_report.query(
    'DELETE FROM users WHERE id = ?',
    [testId]
  );

  await db_report.query(
    'INSERT INTO users (id, name) VALUES (?, ?)',
    [testId, 'Before Update']
  );

  // UPDATE dengan audit aktif
  const affected = await Model('users', db_report)
    .enableAudit(auditTable, { userId })
    .where('id', testId)
    .update({ name: 'After Update' });

  assert.equal(affected, 1);
  console.log('✓ UPDATE with audit enabled');

  // Ambil audit log
  const [logs] = await db_report.query(
    `SELECT * FROM ${auditTable}
     WHERE record_id = ? AND action = 'update'`,
    [String(testId)]
  );

  assert.equal(logs.length, 1);

  const parseJson = value =>
    typeof value === 'string' ? JSON.parse(value) : value;

  const before = parseJson(logs[0].before_data);
  const after = parseJson(logs[0].after_data);

  assert.equal(logs[0].action, 'update');
  assert.equal(logs[0].user_id, userId);
  assert.equal(before[0].name, 'Before Update');
  assert.equal(after[0].name, 'After Update');

  console.log('✓ Audit UPDATE record');
  console.log('✓ Audit before_data');
  console.log('✓ Audit after_data');
  console.log('✓ Audit user metadata');

  console.log('\nAll AUDIT UPDATE tests passed!');
}

run()
  .catch(err => {
    console.error('\nTEST FAILED:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await db_report.end();
  });
