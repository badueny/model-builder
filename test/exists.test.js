
const assert = require('node:assert/strict');
const { Model } = require('../index');
const { db_report } = require('./config');

async function run() {
  console.log('Testing EXISTS API...\n');

  // Data ditemukan
  const found = await Model('users', db_report)
    .where('id', 1)
    .exists();

  assert.equal(found, true);
  console.log('✓ EXISTS returns true');

  // Data tidak ditemukan
  const missing = await Model('users', db_report)
    .where('id', -999999999)
    .exists();

  assert.equal(missing, false);
  console.log('✓ EXISTS returns false');

  // Builder asli tidak berubah
  const builder = Model('users', db_report)
    .where('id', 1)
    .limit(10);

  await builder.exists();

  assert.equal(builder._wheres, '');
    assert.deepEqual(builder._values, []);
    assert.equal(builder._limit, '');
  console.log('✓ Original builder preserved');

  console.log('\nAll EXISTS tests passed!');
}

run()
  .catch(err => {
    console.error('\nTEST FAILED:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await db_report.end();
  });
