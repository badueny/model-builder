
const assert = require('node:assert/strict');
const { Model } = require('../index');
const { db_report } = require('./config');

async function run() {
  console.log('Testing AUDIT UPSERT MANY API...\n');

  const auditTable = 'test_audit_logs';
  const ids = [9987, 9988];
  const userId = 'test-user-006';

  await db_report.query(`DROP TABLE IF EXISTS ${auditTable}`);

  await db_report.query(
    'DELETE FROM users WHERE id IN (?, ?)',
    ids
  );

  // Bulk insert dengan audit
  const initialData = [
    { id: ids[0], name: 'Upsert Audit A' },
    { id: ids[1], name: 'Upsert Audit B' }
  ];

  await Model('users', db_report)
    .enableAudit(auditTable, { userId })
    .upsertMany(initialData);

  console.log('✓ UPSERT MANY insert with audit');

  // Bulk update saat duplicate
  const updatedData = [
    { id: ids[0], name: 'Upsert Audit A Updated' },
    { id: ids[1], name: 'Upsert Audit B Updated' }
  ];

  await Model('users', db_report)
    .enableAudit(auditTable, { userId })
    .upsertMany(updatedData, ['name']);

  console.log('✓ UPSERT MANY update with audit');

  // Verifikasi data terakhir
  const [users] = await db_report.query(
    'SELECT id, name FROM users WHERE id IN (?, ?) ORDER BY id',
    ids
  );

  assert.equal(users.length, 2);
  assert.deepEqual(
    users.map(row => row.name),
    ['Upsert Audit A Updated', 'Upsert Audit B Updated']
  );

  console.log('✓ UPSERT MANY data verification');

  // Periksa audit
  const [logs] = await db_report.query(
    `SELECT * FROM ${auditTable}
     WHERE action = 'upsertMany'
     ORDER BY id`
  );

  assert.equal(logs.length, 2);

  const parseJson = value =>
    typeof value === 'string' ? JSON.parse(value) : value;

  const firstAfter = parseJson(logs[0].after_data);
  const secondAfter = parseJson(logs[1].after_data);

  assert.equal(firstAfter.length, 2);
  assert.equal(secondAfter.length, 2);

  assert.equal(firstAfter[0].name, 'Upsert Audit A');
  assert.equal(secondAfter[0].name, 'Upsert Audit A Updated');

  assert.equal(logs[0].user_id, userId);
  assert.equal(logs[1].user_id, userId);

  console.log('✓ Audit records count');
  console.log('✓ Audit first after_data');
  console.log('✓ Audit second after_data');
  console.log('✓ Audit user metadata');

  console.log('\nAll AUDIT UPSERT MANY tests passed!');
}

run()
  .catch(err => {
    console.error('\nTEST FAILED:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await db_report.end();
  });
