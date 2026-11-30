
const assert = require('node:assert/strict');
const { Model } = require('../index');
const { db_report } = require('./config');

async function run() {
  console.log('Testing INSERT API...\n');

  const testId = 9901;

  // Bersihkan data pengujian
  await db_report.query(
    'DELETE FROM users WHERE id = ?',
    [testId]
  );

  // INSERT data
  const result = await Model('users', db_report).insert({
    id: testId,
    name: 'Test Insert User'
  });

  assert.equal(result, testId);
  console.log('✓ INSERT data');

  // Verifikasi data tersimpan
  const [rows] = await db_report.query(
    'SELECT id, name FROM users WHERE id = ?',
    [testId]
  );

  assert.equal(rows.length, 1);
  assert.equal(rows[0].name, 'Test Insert User');
  console.log('✓ INSERT data verification');

  // Validasi input kosong
  await assert.rejects(
    () => Model('users', db_report).insert({}),
    /membutuhkan data/
  );
  console.log('✓ INSERT empty data validation');

  // Validasi identifier kolom
  await assert.rejects(
    () => Model('users', db_report).insert({
      'name; DROP TABLE users': 'invalid'
    }),
    /Invalid SQL identifier/
  );
  console.log('✓ INSERT column validation');

  console.log('\nAll INSERT tests passed!');
}

run()
  .catch(err => {
    console.error('\nTEST FAILED:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await db_report.end();
  });
