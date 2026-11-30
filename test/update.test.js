
const assert = require('node:assert/strict');
const { Model } = require('../index');
const { db_report } = require('./config');

async function run() {
  console.log('Testing UPDATE API...\n');

  const ids = [9951, 9952];

  // Siapkan data pengujian
  await db_report.query(
    'DELETE FROM users WHERE id IN (?, ?)',
    ids
  );

  await db_report.query(
    `INSERT INTO users (id, name) VALUES
     (?, ?), (?, ?)`,
    [ids[0], 'Update Original A', ids[1], 'Update Original B']
  );

  // UPDATE dengan WHERE
  const affected = await Model('users', db_report)
    .where('id', ids[0])
    .update({ name: 'Update Changed A' });

  assert.equal(affected, 1);
  console.log('✓ UPDATE with WHERE');

  // Verifikasi hanya record target berubah
  const [rows] = await db_report.query(
    'SELECT id, name FROM users WHERE id IN (?, ?) ORDER BY id',
    ids
  );

  assert.equal(rows[0].name, 'Update Changed A');
  assert.equal(rows[1].name, 'Update Original B');
  console.log('✓ UPDATE data verification');

  // UPDATE tanpa WHERE harus ditolak
  await assert.rejects(
    () => Model('users', db_report).update({
      name: 'Should Not Update'
    }),
    /membutuhkan where/
  );
  console.log('✓ UPDATE without WHERE rejected');

  // UPDATE dengan data kosong harus ditolak
  await assert.rejects(
    () => Model('users', db_report)
      .where('id', ids[0])
      .update({}),
    /membutuhkan data/
  );
  console.log('✓ UPDATE empty data rejected');

  // Validasi nama kolom
  await assert.rejects(
    () => Model('users', db_report)
      .where('id', ids[0])
      .update({ 'name; DROP TABLE users': 'invalid' }),
    /Invalid SQL identifier/
  );
  console.log('✓ UPDATE column validation');

  console.log('\nAll UPDATE tests passed!');
}

run()
  .catch(err => {
    console.error('\nTEST FAILED:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await db_report.end();
  });
