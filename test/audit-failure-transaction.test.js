
const assert = require('node:assert/strict');
const { withTransaction } = require('../index');
const { db_report } = require('./config');

async function run() {
  console.log('Testing AUDIT FAILURE IN TRANSACTION...\n');

  const auditTable = 'test_audit_failure_tx';
  const testId = 9983;

  await db_report.query(`DROP TABLE IF EXISTS ${auditTable}`);
  await db_report.query('DELETE FROM users WHERE id = ?', [testId]);

  // Struktur sengaja tidak sesuai agar INSERT audit gagal.
  await db_report.query(`
    CREATE TABLE ${auditTable} (
      id INT AUTO_INCREMENT PRIMARY KEY
    )
  `);

  let auditError;

  try {
    await withTransaction(async (conn, Model) => {
      await Model('users')
        .enableAudit(auditTable)
        .insert({
          id: testId,
          name: 'Audit Transaction Failure'
        });
    }, db_report);
  } catch (err) {
    auditError = err;
  }

  assert.ok(auditError, 'Seharusnya terjadi audit error');

  // Error asli diteruskan, bukan dianggap sudah committed.
  assert.notEqual(
    auditError.code,
    'AUDIT_LOG_FAILED_AFTER_COMMIT'
  );
  assert.notEqual(auditError.operationCommitted, true);

  console.log('✓ Audit failure propagated');

  // Data utama harus ikut rollback.
  const [rows] = await db_report.query(
    'SELECT * FROM users WHERE id = ?',
    [testId]
  );

  assert.equal(rows.length, 0);

  console.log('✓ Main data rolled back');
  console.log('\nAll AUDIT FAILURE TRANSACTION tests passed!');
}

run()
  .catch(err => {
    console.error('\nTEST FAILED:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await db_report.query(
      'DELETE FROM users WHERE id = ?',
      [9983]
    );
    await db_report.query(
      'DROP TABLE IF EXISTS test_audit_failure_tx'
    );
    await db_report.end();
  });
