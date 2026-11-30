
const assert = require('node:assert/strict');
const { Model } = require('../index');
const { db_report } = require('./config');

async function run() {
  console.log('Testing PLUCK API...\n');

  // Mengambil satu kolom
  const ids = await Model('users', db_report)
    .where('id', 1)
    .pluck('id');

  assert.ok(Array.isArray(ids));
  assert.ok(ids.every(id => id !== undefined));
  console.log('✓ PLUCK returns array');

  // Builder asli tidak berubah
  const builder = Model('users', db_report)
    .where('id', 1)
    .limit(10);

  await builder.pluck('id');

  assert.equal(builder._wheres, '');
    assert.deepEqual(builder._values, []);
    assert.equal(builder._limit, '');
  console.log('✓ Original builder preserved');

  console.log('\nAll PLUCK tests passed!');
}

run()
  .catch(err => {
    console.error('\nTEST FAILED:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await db_report.end();
  });
