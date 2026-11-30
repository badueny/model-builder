
const assert = require('node:assert/strict');
const { Model } = require('../index');
const { db_report } = require('./config');

async function run() {
  console.log('Testing AUDIT INSERT UPDATE API...\n');

  const auditTable = 'test_audit_logs';
  const testId = 9986;
  const userId = 'test-user-005';

  await db_report.query(`DROP TABLE IF EXISTS ${auditTable}`);

  await db_report.query(
    'DELETE FROM users WHERE id = ?',
    [testId]
  );

  // INSERT record baru
  await Model('users', db_report)
    .enableAudit(auditTable, { userId })
    .insertUpdate({
      id: testId,
      name: 'InsertUpdate Original'
    });

  console.log('✓ INSERT with audit enabled');

  // UPDATE karena duplicate primary key
  await Model('users', db_report)
    .enableAudit(auditTable, { userId })
    .insertUpdate({
      id: testId,
      name: 'InsertUpdate Updated'
    });

  console.log('✓ UPDATE duplicate with audit enabled');

  // Verifikasi data terakhir
  const [users] = await db_report.query(
    'SELECT id, name FROM users WHERE id = ?',
    [testId]
  );

  assert.equal(users.length, 1);
  assert.equal(users[0].name, 'InsertUpdate Updated');
  console.log('✓ Data verification');

  // Periksa audit log
  const [logs] = await db_report.query(
    `SELECT * FROM ${auditTable}
     WHERE action = 'insertUpdate'
     ORDER BY id`
  );

  assert.equal(logs.length, 2);
  console.log('✓ Audit records count');

  const parseJson = value =>
    typeof value === 'string' ? JSON.parse(value) : value;

  const firstAfter = parseJson(logs[0].after_data);
  const secondAfter = parseJson(logs[1].after_data);

  assert.equal(firstAfter.name, 'InsertUpdate Original');
  assert.equal(secondAfter.name, 'InsertUpdate Updated');

  assert.equal(logs[0].user_id, userId);
  assert.equal(logs[1].user_id, userId);

  console.log('✓ Audit first after_data');
  console.log('✓ Audit second after_data');
  console.log('✓ Audit user metadata');

  console.log('\nAll AUDIT INSERT UPDATE tests passed!');
}

run()
  .catch(err => {
    console.error('\nTEST FAILED:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await db_report.end();
  });
