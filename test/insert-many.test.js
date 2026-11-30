
const assert = require('node:assert/strict');
const { Model } = require('../index');
const { db_report } = require('./config');

async function run() {
  console.log('Testing INSERT MANY API...\n');

  const ids = [9911, 9912, 9913];

  // Bersihkan data pengujian
  await db_report.query(
    'DELETE FROM users WHERE id IN (?, ?, ?)',
    ids
  );

  const data = [
    { id: ids[0], name: 'Bulk Insert A' },
    { id: ids[1], name: 'Bulk Insert B' },
    { id: ids[2], name: 'Bulk Insert C' }
  ];

  // Bulk insert
  const result = await Model('users', db_report).insertMany(data);

  assert.equal(result, 3);
  console.log('✓ INSERT MANY data');

  // Verifikasi jumlah dan isi data
  const [rows] = await db_report.query(
    'SELECT id, name FROM users WHERE id IN (?, ?, ?) ORDER BY id',
    ids
  );

  assert.equal(rows.length, 3);
  assert.deepEqual(
    rows.map(row => row.name),
    ['Bulk Insert A', 'Bulk Insert B', 'Bulk Insert C']
  );
  console.log('✓ INSERT MANY data verification');

  // Input kosong
  const emptyResult = await Model('users', db_report).insertMany([]);
  assert.equal(emptyResult, 0);
  console.log('✓ INSERT MANY empty array');

  // Input bukan array
  const invalidResult = await Model('users', db_report)
    .insertMany({ id: 1 });

    assert.equal(invalidResult, 0);
    console.log('✓ INSERT MANY invalid input');

  console.log('\nAll INSERT MANY tests passed!');
}

run()
  .catch(err => {
    console.error('\nTEST FAILED:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await db_report.end();
  });
