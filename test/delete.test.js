
const assert = require('node:assert/strict');
const { Model } = require('../index');
const { db_report } = require('./config');

async function run() {
  console.log('Testing DELETE API...\n');

  const ids = [9961, 9962];

  // Siapkan data pengujian
  await db_report.query(
    'DELETE FROM users WHERE id IN (?, ?)',
    ids
  );

  await db_report.query(
    `INSERT INTO users (id, name) VALUES
     (?, ?), (?, ?)`,
    [ids[0], 'Delete Target', ids[1], 'Delete Keep']
  );

  // DELETE dengan WHERE
  const affected = await Model('users', db_report)
    .where('id', ids[0])
    .delete();

  assert.equal(affected, 1);
  console.log('✓ DELETE with WHERE');

  // Verifikasi hanya record target terhapus
  const [rows] = await db_report.query(
    'SELECT id, name FROM users WHERE id IN (?, ?) ORDER BY id',
    ids
  );

  assert.equal(rows.length, 1);
  assert.equal(rows[0].id, ids[1]);
  assert.equal(rows[0].name, 'Delete Keep');
  console.log('✓ DELETE data verification');

  // DELETE tanpa WHERE harus ditolak
  await assert.rejects(
    () => Model('users', db_report).delete(),
    /membutuhkan where/
  );
  console.log('✓ DELETE without WHERE rejected');

  console.log('\nAll DELETE tests passed!');
}

run()
  .catch(err => {
    console.error('\nTEST FAILED:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await db_report.end();
  });
