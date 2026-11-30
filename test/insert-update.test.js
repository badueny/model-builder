
const assert = require('node:assert/strict');
const { Model } = require('../index');
const { db_report } = require('./config');

async function run() {
  console.log('Testing INSERT UPDATE API...\n');

  const testId = 9921;

  await db_report.query(
    'DELETE FROM users WHERE id = ?',
    [testId]
  );

  // INSERT data baru
  const inserted = await Model('users', db_report).insertUpdate({
    id: testId,
    name: 'UPSERT Original'
  });

  assert.ok(inserted);
  console.log('✓ INSERT new data');

  let [rows] = await db_report.query(
    'SELECT id, name FROM users WHERE id = ?',
    [testId]
  );

  assert.equal(rows.length, 1);
  assert.equal(rows[0].name, 'UPSERT Original');
  console.log('✓ INSERT verification');

  // UPDATE ketika primary key sudah ada
  const updated = await Model('users', db_report).insertUpdate({
    id: testId,
    name: 'UPSERT Updated'
  });

  assert.ok(updated);
  console.log('✓ UPDATE duplicate data');

  [rows] = await db_report.query(
    'SELECT id, name FROM users WHERE id = ?',
    [testId]
  );

  assert.equal(rows.length, 1);
  assert.equal(rows[0].name, 'UPSERT Updated');
  console.log('✓ UPDATE verification');

  // Conflict column: id tidak ikut diperbarui
  await Model('users', db_report).insertUpdate(
    {
      id: testId,
      name: 'UPSERT Should Not Change'
    },
    ['id', 'name']
  );

  [rows] = await db_report.query(
    'SELECT id, name FROM users WHERE id = ?',
    [testId]
  );

  assert.equal(rows[0].name, 'UPSERT Updated');
  console.log('✓ Conflict columns excluded from update');

  // Validasi data kosong
  await assert.rejects(
    () => Model('users', db_report).insertUpdate({}),
    /membutuhkan data/
  );
  console.log('✓ Empty data validation');

  // Validasi nama kolom
  await assert.rejects(
    () => Model('users', db_report).insertUpdate({
      'name; DROP TABLE users': 'invalid'
    }),
    /Invalid SQL identifier/
  );
  console.log('✓ Column validation');

  console.log('\nAll INSERT UPDATE tests passed!');
}

run()
  .catch(err => {
    console.error('\nTEST FAILED:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await db_report.end();
  });
