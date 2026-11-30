
const assert = require('node:assert/strict');
const { Model } = require('../index');
const { db_report } = require('./config');

async function run() {
  console.log('Testing AUDIT FAILURE OUTSIDE TRANSACTION...\n');

  const auditTable = 'test_audit_failure';
  const testId = 9982;

  await db_report.query(`DROP TABLE IF EXISTS ${auditTable}`);
  await db_report.query('DELETE FROM users WHERE id = ?', [testId]);

  // Buat tabel audit dengan struktur yang sengaja tidak sesuai.
  await db_report.query(`
    CREATE TABLE ${auditTable} (
      id INT AUTO_INCREMENT PRIMARY KEY
    )
  `);

  let auditError;

  try {
    await Model('users', db_report)
      .enableAudit(auditTable)
      .insert({
        id: testId,
        name: 'Audit Failure Test'
      });
  } catch (err) {
    auditError = err;
  }

  assert.ok(auditError, 'Seharusnya terjadi audit error');
  assert.equal(
    auditError.code,
    'AUDIT_LOG_FAILED_AFTER_COMMIT'
  );
  assert.equal(auditError.operationCommitted, true);

  console.log('✓ Audit failure detected');
  console.log('✓ Error code AUDIT_LOG_FAILED_AFTER_COMMIT');
  console.log('✓ operationCommitted = true');

  // Pastikan data utama tetap tersimpan.
  const [rows] = await db_report.query(
    'SELECT * FROM users WHERE id = ?',
    [testId]
  );

  assert.equal(rows.length, 1);
  assert.equal(rows[0].name, 'Audit Failure Test');

  console.log('✓ Main data remains committed');
  console.log('\nAll AUDIT FAILURE OUTSIDE tests passed!');
}

run()
  .catch(err => {
    console.error('\nTEST FAILED:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await db_report.query(
      'DELETE FROM users WHERE id = ?',
      [9982]
    );
    await db_report.query(
      'DROP TABLE IF EXISTS test_audit_failure'
    );
    await db_report.end();
  });
