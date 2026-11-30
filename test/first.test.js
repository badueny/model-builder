
const assert = require('node:assert/strict');
const { Model } = require('../index');
const { db_report } = require('./config');

async function run() {
  console.log('Testing FIRST API...\n');

  // Mengambil satu data
  const row = await Model('users', db_report)
    .select('1 AS marker')
    .first();

  assert.ok(row);
  assert.equal(row.marker, 1);
  console.log('✓ FIRST returns object');

  // Data tidak ditemukan
  const empty = await Model('users', db_report)
    .where('id', -999999999)
    .first();

  assert.equal(empty, null);
  console.log('✓ FIRST returns null');

  
  // Builder asli tidak berubah
  const builder = Model('users', db_report)
    .where('id', 1)
    .limit(10);

  await builder.first();

    assert.equal(builder._wheres, '');
    assert.deepEqual(builder._values, []);
    assert.equal(builder._limit, '');

  console.log('✓ Original builder preserved');

  console.log('\nAll FIRST tests passed!');
}

run()
  .catch(err => {
    console.error('\nTEST FAILED:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await db_report.end();
  });
