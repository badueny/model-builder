
const assert = require('node:assert/strict');
const { Model } = require('../index');
const { db_report } = require('./config');

async function run() {
  console.log('Testing AUDIT INSERT API...\n');

  const auditTable = 'test_audit_logs';
  const testId = 9981;
  const userId = 'test-user-001';

  // Pastikan tabel audit belum ada
  await db_report.query(`DROP TABLE IF EXISTS ${auditTable}`);

  await db_report.query(
    'DELETE FROM users WHERE id = ?',
    [testId]
  );

  // INSERT dengan audit aktif
  const result = await Model('users', db_report)
    .enableAudit(auditTable, { userId })
    .insert({
      id: testId,
      name: 'Audit Insert Test'
    });

  assert.equal(result, testId);
  console.log('✓ INSERT with audit enabled');

  // Pastikan tabel audit dibuat otomatis
  const [tables] = await db_report.query(
    'SHOW TABLES LIKE ?',
    [auditTable]
  );

  assert.equal(tables.length, 1);
  console.log('✓ Audit table auto creation');

  // Periksa isi audit
  const [logs] = await db_report.query(
    `SELECT * FROM ${auditTable} WHERE record_id = ?`,
    [String(testId)]
  );

  assert.equal(logs.length, 1);
  assert.equal(logs[0].action, 'insert');
  assert.equal(logs[0].user_id, userId);

  const after = typeof logs[0].after_data === 'string'
  ? JSON.parse(logs[0].after_data)
  : logs[0].after_data;
  assert.equal(after.name, 'Audit Insert Test');

  console.log('✓ Audit INSERT record');
  console.log('✓ Audit user metadata');
  console.log('✓ Audit after_data');

  console.log('Stored table_name:', logs[0].table_name);

  console.log('\nAll AUDIT INSERT tests passed!');
}

run()
  .catch(err => {
    console.error('\nTEST FAILED:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await db_report.end();
  });
